import { Type, ThinkingLevel } from '@google/genai';
import type {
  AgentId,
  AgentLogEntry,
  BudgetBreakdown,
  DestinationResearch,
  DocumentChecklistItem,
  FlightResearch,
  HotelResearch,
  ItineraryDay,
  LocalExperiencesResult,
  SourceCitation,
  TravelMode,
  TravelPlanData,
  WeatherResearch,
} from '../src/types/travel.ts';
import {
  generateGroundedJson,
  generateStructuredJson,
  getGeminiClient,
  DEFAULT_GEMINI_MODEL,
  LITE_GEMINI_MODEL,
  withRetry,
} from './geminiClient.ts';
import {
  buildExternalFlightLinks,
  buildExternalHotelLinks,
  fetchCurrencyRate,
  fetchOpenMeteoForecast,
  fetchOsmNearbyAttractions,
  fetchWikipediaSummary,
  geocodeDestination,
  isAmadeusConfigured,
  queryAmadeusFlights,
} from './integrations.ts';

export interface PlannerInput {
  prompt: string;
  origin?: string;
  destination?: string;
  startDate?: string;
  durationDays?: number;
  budgetAmount?: number;
  currency?: string;
  travelMode?: TravelMode;
  preferences?: string[];
}

export type ProgressEmitter = (event: {
  type: 'agent_update' | 'phase' | 'complete' | 'error';
  log?: AgentLogEntry;
  phase?: string;
  planData?: TravelPlanData;
  message?: string;
}) => void;

function addDaysIso(startIso: string, daysToAdd: number): string {
  const d = new Date(`${startIso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) {
    const fallback = new Date();
    fallback.setUTCDate(fallback.getUTCDate() + daysToAdd);
    return fallback.toISOString().slice(0, 10);
  }
  d.setUTCDate(d.getUTCDate() + daysToAdd);
  return d.toISOString().slice(0, 10);
}

function defaultStartDateIso(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 14);
  return d.toISOString().slice(0, 10);
}

function makeLog(
  agentId: AgentId,
  agentName: string,
  status: AgentLogEntry['status'],
  message: string,
  startedAt: string,
  durationMs?: number
): AgentLogEntry {
  return {
    agentId,
    agentName,
    status,
    message,
    startedAt,
    ...(status === 'completed' || status === 'warning' || status === 'error'
      ? { finishedAt: new Date().toISOString(), durationMs }
      : {}),
  };
}

// AGENT 1: TRAVEL PLANNER AGENT
async function runTravelPlannerAgent(
  input: PlannerInput
): Promise<TravelPlanData['parsedRequest']> {
  const fallbackStart = input.startDate || defaultStartDateIso();
  const schema = {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING },
      destination: { type: Type.STRING },
      destinations: { type: Type.ARRAY, items: { type: Type.STRING } },
      origin: { type: Type.STRING },
      startDate: { type: Type.STRING },
      endDate: { type: Type.STRING },
      durationDays: { type: Type.INTEGER },
      budgetAmount: { type: Type.NUMBER },
      currency: { type: Type.STRING },
      travelMode: { type: Type.STRING },
      preferences: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
    required: [
      'title',
      'destination',
      'destinations',
      'origin',
      'startDate',
      'endDate',
      'durationDays',
      'budgetAmount',
      'currency',
      'travelMode',
      'preferences',
    ],
  };

  const today = new Date().toISOString().slice(0, 10);
  const parsed = await generateStructuredJson<TravelPlanData['parsedRequest']>({
    model: LITE_GEMINI_MODEL,
    systemInstruction:
      'You are the Travel Planner Agent. Parse the user travel request into clean structured trip parameters. Today is ' +
      today +
      '. If dates are omitted, schedule starting on ' +
      fallbackStart +
      '. Clamp durationDays between 1 and 14. Default currency to USD if unspecified. travelMode must be one of: solo, couple, family, group.',
    prompt: JSON.stringify({
      naturalLanguagePrompt: input.prompt,
      explicitFields: {
        origin: input.origin || '',
        destination: input.destination || '',
        startDate: input.startDate || '',
        durationDays: input.durationDays || null,
        budgetAmount: input.budgetAmount || null,
        currency: input.currency || '',
        travelMode: input.travelMode || '',
        preferences: input.preferences || [],
      },
    }),
    responseSchema: schema,
  });

  const duration = Math.max(1, Math.min(14, Math.round(parsed.durationDays || input.durationDays || 5)));
  const start = input.startDate || parsed.startDate || fallbackStart;
  const end = addDaysIso(start, duration - 1);
  const validModes: TravelMode[] = ['solo', 'couple', 'family', 'group'];
  const mode = validModes.includes(parsed.travelMode)
    ? parsed.travelMode
    : input.travelMode || 'solo';

  return {
    title: parsed.title || `${parsed.destination} ${duration}-Day Plan`,
    destination: input.destination?.trim() || parsed.destination || 'Kyoto, Japan',
    destinations:
      parsed.destinations?.length > 0
        ? parsed.destinations.slice(0, 6)
        : [input.destination?.trim() || parsed.destination || 'Kyoto, Japan'],
    origin: input.origin?.trim() || parsed.origin || 'New York, USA',
    startDate: start,
    endDate: end,
    durationDays: duration,
    budgetAmount: Math.max(100, input.budgetAmount ?? parsed.budgetAmount ?? 2500),
    currency: (input.currency || parsed.currency || 'USD').toUpperCase().slice(0, 5),
    travelMode: mode,
    preferences:
      parsed.preferences?.length > 0
        ? parsed.preferences.slice(0, 8)
        : input.preferences || ['culture', 'food', 'sightseeing'],
  };
}

// AGENT 2: DESTINATION RESEARCH AGENT
export async function runDestinationResearchAgent(params: {
  destination: string;
  destinations: string[];
  preferences: string[];
  travelMode: TravelMode;
}): Promise<DestinationResearch> {
  const [geo, wiki] = await Promise.all([
    geocodeDestination(params.destination),
    fetchWikipediaSummary(params.destination),
  ]);

  const fallbackSchema = {
    type: Type.OBJECT,
    properties: {
      overview: { type: Type.STRING },
      culturalNotes: { type: Type.STRING },
      historicalSites: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            eraOrTheme: { type: Type.STRING },
            summary: { type: Type.STRING },
            neighborhood: { type: Type.STRING },
          },
        },
      },
      popularAttractions: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            category: { type: Type.STRING },
            estimatedHours: { type: Type.NUMBER },
            estimatedTicketCost: { type: Type.NUMBER },
            bestTimeOfDay: { type: Type.STRING },
            notes: { type: Type.STRING },
          },
        },
      },
      travelTips: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
    required: ['overview', 'culturalNotes', 'historicalSites', 'popularAttractions', 'travelTips'],
  };

  const { data, sources } = await generateGroundedJson<{
    overview: string;
    culturalNotes: string;
    historicalSites: DestinationResearch['historicalSites'];
    popularAttractions: DestinationResearch['popularAttractions'];
    travelTips: string[];
  }>({
    agentName: 'Destination Research Agent',
    systemInstruction:
      'You are the Destination Research Agent. Provide accurate, grounded cultural context, historical sites, and real attractions. Return JSON with keys: overview, culturalNotes, historicalSites (array of {name, eraOrTheme, summary, neighborhood}), popularAttractions (array of {name, category, estimatedHours, estimatedTicketCost, bestTimeOfDay, notes} with cost in USD), travelTips (string array).',
    prompt: `Research destination(s): ${params.destinations.join(', ')}. Travel mode: ${params.travelMode}. User interests: ${params.preferences.join(', ')}. ${
      wiki ? `Reference context: ${wiki.extract}` : ''
    }`,
    fallbackSchema,
  });

  const allSources: SourceCitation[] = [...sources];
  if (wiki) {
    allSources.unshift({
      title: `Wikipedia: ${params.destination}`,
      url: wiki.url,
      domain: 'en.wikipedia.org',
      agent: 'Destination Research Agent',
    });
  }

  return {
    overview: data.overview || wiki?.extract || `Travel overview for ${params.destination}.`,
    culturalNotes: data.culturalNotes || '',
    historicalSites: (data.historicalSites || []).slice(0, 6),
    popularAttractions: (data.popularAttractions || []).slice(0, 10),
    travelTips: (data.travelTips || []).slice(0, 6),
    ...(geo
      ? {
          coordinates: {
            lat: geo.lat,
            lng: geo.lng,
            country: geo.country,
            timezone: geo.timezone,
          },
        }
      : {}),
    ...(wiki ? { wikipediaExtract: wiki.extract } : {}),
    sources: allSources.slice(0, 8),
  };
}

// AGENT 3: FLIGHT RESEARCH AGENT
export async function runFlightResearchAgent(params: {
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  currency: string;
}): Promise<FlightResearch> {
  const externalSearchLinks = buildExternalFlightLinks(
    params.origin,
    params.destination,
    params.startDate,
    params.endDate
  );

  const flightSchema = {
    type: Type.OBJECT,
    properties: {
      originAirport: { type: Type.STRING },
      destinationAirport: { type: Type.STRING },
      recommendedCarriers: { type: Type.ARRAY, items: { type: Type.STRING } },
      typicalFlightDuration: { type: Type.STRING },
      routeGuidance: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            airline: { type: Type.STRING },
            route: { type: Type.STRING },
            departureWindow: { type: Type.STRING },
            arrivalWindow: { type: Type.STRING },
            durationEstimate: { type: Type.STRING },
            stops: { type: Type.STRING },
            notes: { type: Type.STRING },
          },
          required: ['airline', 'route', 'departureWindow', 'arrivalWindow', 'durationEstimate', 'stops', 'notes'],
        },
      },
    },
    required: ['originAirport', 'destinationAirport', 'recommendedCarriers', 'typicalFlightDuration', 'routeGuidance'],
  };

  const data = await generateStructuredJson<{
    originAirport: string;
    destinationAirport: string;
    recommendedCarriers: string[];
    typicalFlightDuration: string;
    routeGuidance: Array<{
      airline: string;
      route: string;
      departureWindow: string;
      arrivalWindow: string;
      durationEstimate: string;
      stops: string;
      notes: string;
    }>;
  }>({
    model: LITE_GEMINI_MODEL,
    systemInstruction:
      'You are the Flight Research Agent. Identify real primary IATA airport codes (e.g. "SFO San Francisco"), real airlines that operate the corridor, and 2-4 typical carrier route patterns. CRITICAL RULE: NEVER invent live ticket prices, seat counts, or exact flight availability.',
    prompt: `Analyze air travel corridor from ${params.origin} to ${params.destination} for dates ${params.startDate} to ${params.endDate}. Provide real airport IATA codes, 3-5 real carriers, typical duration, and 3 typical routeGuidance patterns.`,
    responseSchema: flightSchema,
  });
  const sources: SourceCitation[] = [];

  // Optional real Amadeus API check if keys exist
  let liveApiAvailable = false;
  let liveOptions: FlightResearch['options'] = [];
  if (isAmadeusConfigured()) {
    const originCode = data.originAirport?.slice(0, 3).toUpperCase();
    const destCode = data.destinationAirport?.slice(0, 3).toUpperCase();
    if (originCode && destCode && /^[A-Z]{3}$/.test(originCode) && /^[A-Z]{3}$/.test(destCode)) {
      const amadeusResp = await queryAmadeusFlights({
        originIata: originCode,
        destinationIata: destCode,
        departureDate: params.startDate,
        returnDate: params.endDate,
        currency: params.currency,
      });
      if (amadeusResp?.data && amadeusResp.data.length > 0) {
        liveApiAvailable = true;
        liveOptions = amadeusResp.data.slice(0, 5).map((offer) => {
          const price = offer.price as { total?: string; currency?: string } | undefined;
          const itineraries = offer.itineraries as Array<{
            duration?: string;
            segments?: Array<{ carrierCode?: string; departure?: { iataCode?: string; at?: string }; arrival?: { iataCode?: string; at?: string } }>;
          }> | undefined;
          const segs = itineraries?.[0]?.segments || [];
          const first = segs[0];
          const last = segs[segs.length - 1];
          return {
            airline: first?.carrierCode || 'Carrier',
            route: `${first?.departure?.iataCode || originCode} -> ${last?.arrival?.iataCode || destCode}`,
            departureWindow: first?.departure?.at?.slice(11, 16) || 'Scheduled',
            arrivalWindow: last?.arrival?.at?.slice(11, 16) || 'Scheduled',
            durationEstimate: itineraries?.[0]?.duration?.replace('PT', '').toLowerCase() || 'See offer',
            stops: segs.length > 1 ? `${segs.length - 1} stop(s)` : 'Nonstop',
            priceDisplay: price?.total ? `${price.currency || params.currency} ${price.total}` : 'Live offer',
            priceType: 'live_api',
            notes: 'Retrieved from Amadeus Flight Offers API',
          };
        });
      }
    }
  }

  const options: FlightResearch['options'] =
    liveOptions.length > 0
      ? liveOptions
      : (data.routeGuidance || []).slice(0, 4).map((r) => ({
          airline: r.airline,
          route: r.route,
          departureWindow: r.departureWindow || 'Multiple daily windows',
          arrivalWindow: r.arrivalWindow || 'Varies by schedule',
          durationEstimate: r.durationEstimate || data.typicalFlightDuration || 'Varies',
          stops: r.stops || 'Nonstop or 1-stop',
          priceDisplay: 'Live fare unavailable',
          priceType: 'unavailable',
          notes: r.notes || 'Verify live schedules and pricing on external search portals.',
        }));

  return {
    liveApiAvailable,
    providerNote: liveApiAvailable
      ? 'Live flight offers retrieved via Amadeus API.'
      : 'Live GDS flight inventory API is not connected. Real airline corridors and airports are shown below without fabricated ticket prices—use the verified search links to view live fares.',
    originAirport: data.originAirport || params.origin,
    destinationAirport: data.destinationAirport || params.destination,
    recommendedCarriers: (data.recommendedCarriers || []).slice(0, 6),
    typicalFlightDuration: data.typicalFlightDuration || 'Varies by routing',
    options,
    externalSearchLinks,
    sources,
  };
}

// AGENT 4: HOTEL RESEARCH AGENT
export async function runHotelResearchAgent(params: {
  destination: string;
  startDate: string;
  endDate: string;
  budgetAmount: number;
  durationDays: number;
  currency: string;
  travelMode: TravelMode;
}): Promise<HotelResearch> {
  const externalSearchLinks = buildExternalHotelLinks(
    params.destination,
    params.startDate,
    params.endDate
  );

  const nightlyBudgetHint = Math.max(40, Math.round((params.budgetAmount * 0.35) / Math.max(1, params.durationDays)));
  const hotelSchema = {
    type: Type.OBJECT,
    properties: {
      recommendedNeighborhoods: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            vibe: { type: Type.STRING },
            transitAccess: { type: Type.STRING },
          },
          required: ['name', 'vibe', 'transitAccess'],
        },
      },
      options: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            neighborhood: { type: Type.STRING },
            category: { type: Type.STRING },
            ratingDisplay: { type: Type.STRING },
            estimatedNightlyRange: { type: Type.STRING },
            amenities: { type: Type.ARRAY, items: { type: Type.STRING } },
            proximityNote: { type: Type.STRING },
          },
          required: ['name', 'neighborhood', 'category', 'ratingDisplay', 'estimatedNightlyRange', 'amenities', 'proximityNote'],
        },
      },
    },
    required: ['recommendedNeighborhoods', 'options'],
  };

  const data = await generateStructuredJson<{
    recommendedNeighborhoods: HotelResearch['recommendedNeighborhoods'];
    options: Array<{
      name: string;
      neighborhood: string;
      category: string;
      ratingDisplay: string;
      estimatedNightlyRange: string;
      amenities: string[];
      proximityNote: string;
    }>;
  }>({
    model: LITE_GEMINI_MODEL,
    systemInstruction:
      'You are the Hotel Research Agent. Identify 3 real neighborhoods and 4 real, established hotels/accommodations in the destination. CRITICAL RULE: Never claim live room availability or confirmed booking prices. Clearly frame nightly rates as broad estimated reference bands (e.g., "~140-210 USD/night (est.)") and set ratingDisplay to "Check live reviews".',
    prompt: `Find 3 real accommodation neighborhoods and 4 established properties in ${params.destination} suited for ${params.travelMode} travel around ${params.startDate} to ${params.endDate}. Target lodging budget ~${nightlyBudgetHint} ${params.currency}/night.`,
    responseSchema: hotelSchema,
  });
  const sources: SourceCitation[] = [];

  return {
    liveApiAvailable: false,
    providerNote:
      'Live hotel inventory and real-time room pricing require a live OTA partner feed. Properties below show real neighborhoods and historical reference rate bands—confirm live availability and final rates via the external search links.',
    recommendedNeighborhoods: (data.recommendedNeighborhoods || []).slice(0, 4),
    options: (data.options || []).slice(0, 5).map((h) => ({
      name: h.name,
      neighborhood: h.neighborhood,
      category: h.category || 'Hotel',
      ratingDisplay: h.ratingDisplay || 'Verify live guest rating',
      estimatedNightlyRange: h.estimatedNightlyRange || 'Reference band unavailable',
      priceType: 'estimated_reference',
      amenities: (h.amenities || []).slice(0, 5),
      proximityNote: h.proximityNote || '',
    })),
    externalSearchLinks,
    sources,
  };
}

// AGENT 7: WEATHER RESEARCH AGENT
export async function runWeatherResearchAgent(params: {
  destination: string;
  startDate: string;
  endDate: string;
}): Promise<WeatherResearch> {
  const geo = await geocodeDestination(params.destination);
  const liveDays = geo ? await fetchOpenMeteoForecast(geo.lat, geo.lng) : [];

  const locationLabel = geo ? `${geo.name}, ${geo.country}` : params.destination;
  const hasLive = liveDays.length > 0;

  const adviceSchema = {
    type: Type.OBJECT,
    properties: {
      summary: { type: Type.STRING },
      recommendedDatesNote: { type: Type.STRING },
      preparationAdvice: { type: Type.ARRAY, items: { type: Type.STRING } },
      packingChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
    required: ['summary', 'recommendedDatesNote', 'preparationAdvice', 'packingChecklist'],
  };

  const advice = await generateStructuredJson<{
    summary: string;
    recommendedDatesNote: string;
    preparationAdvice: string[];
    packingChecklist: string[];
  }>({
    model: LITE_GEMINI_MODEL,
    systemInstruction:
      'You are the Weather Research Agent. Summarize weather conditions cleanly using the supplied Open-Meteo data when provided, or clearly state seasonal climate patterns if the trip dates are beyond the 14-day forecast horizon. Return practical preparation advice and a packing checklist.',
    prompt: JSON.stringify({
      destination: locationLabel,
      tripDates: `${params.startDate} to ${params.endDate}`,
      openMeteo14DayForecast: liveDays.slice(0, 10),
    }),
    responseSchema: adviceSchema,
  });

  return {
    dataSource: hasLive ? 'open_meteo_live' : 'seasonal_guidance',
    locationLabel,
    summary: advice.summary,
    forecastDays: liveDays.slice(0, 10),
    recommendedDatesNote: advice.recommendedDatesNote,
    preparationAdvice: (advice.preparationAdvice || []).slice(0, 6),
    packingChecklist: (advice.packingChecklist || []).slice(0, 10),
  };
}

// AGENT 8: LOCAL EXPERIENCE AGENT
export async function runLocalExperienceAgent(params: {
  destination: string;
  preferences: string[];
  travelMode: TravelMode;
}): Promise<LocalExperiencesResult> {
  const geo = await geocodeDestination(params.destination);
  const osmSpots = geo ? await fetchOsmNearbyAttractions(geo.lat, geo.lng) : [];

  const expSchema = {
    type: Type.OBJECT,
    properties: {
      culinaryHighlights: { type: Type.ARRAY, items: { type: Type.STRING } },
      experiences: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            type: { type: Type.STRING },
            area: { type: Type.STRING },
            priceTier: { type: Type.STRING },
            description: { type: Type.STRING },
            whyRecommended: { type: Type.STRING },
            mapQuery: { type: Type.STRING },
          },
          required: ['name', 'type', 'area', 'priceTier', 'description', 'whyRecommended', 'mapQuery'],
        },
      },
    },
    required: ['culinaryHighlights', 'experiences'],
  };

  const data = await generateStructuredJson<{
    culinaryHighlights: string[];
    experiences: LocalExperiencesResult['experiences'];
  }>({
    model: LITE_GEMINI_MODEL,
    systemInstruction:
      'You are the Local Experience Agent. Recommend 4-6 authentic local restaurants, cultural workshops, neighborhood walks, and hidden gems tailored to user interests. Each type must be one of: "Dining", "Culture", "Neighborhood", "Outdoor", "Workshop".',
    prompt: `Destination: ${params.destination}. Travel mode: ${params.travelMode}. Interests: ${params.preferences.join(', ')}. ${
      osmSpots.length > 0 ? `Nearby OpenStreetMap landmarks: ${osmSpots.map((s) => s.name).join(', ')}` : ''
    }`,
    responseSchema: expSchema,
  });
  const sources: SourceCitation[] = [];

  return {
    culinaryHighlights: (data.culinaryHighlights || []).slice(0, 6),
    experiences: (data.experiences || []).slice(0, 8),
    ...(osmSpots.length > 0 ? { osmNearbySpots: osmSpots } : {}),
    sources,
  };
}

// AGENT 5: ITINERARY PLANNING AGENT
async function runItineraryPlanningAgent(params: {
  parsed: TravelPlanData['parsedRequest'];
  destinationResearch: DestinationResearch;
  hotelResearch: HotelResearch;
  weatherResearch: WeatherResearch;
  localExperiences: LocalExperiencesResult;
}): Promise<ItineraryDay[]> {
  const schema = {
    type: Type.OBJECT,
    properties: {
      days: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            dayNumber: { type: Type.INTEGER },
            date: { type: Type.STRING },
            city: { type: Type.STRING },
            theme: { type: Type.STRING },
            paceNote: { type: Type.STRING },
            activities: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  timeSlot: { type: Type.STRING },
                  title: { type: Type.STRING },
                  location: { type: Type.STRING },
                  durationHours: { type: Type.NUMBER },
                  transitNote: { type: Type.STRING },
                  estimatedCost: { type: Type.NUMBER },
                  category: { type: Type.STRING },
                  description: { type: Type.STRING },
                },
                required: [
                  'timeSlot',
                  'title',
                  'location',
                  'durationHours',
                  'transitNote',
                  'estimatedCost',
                  'category',
                  'description',
                ],
              },
            },
          },
          required: ['dayNumber', 'date', 'city', 'theme', 'paceNote', 'activities'],
        },
      },
    },
    required: ['days'],
  };

  const result = await generateStructuredJson<{ days: ItineraryDay[] }>({
    systemInstruction:
      'You are the Itinerary Planning Agent. Build a realistic, geographically clustered day-by-day itinerary with exactly ' +
      params.parsed.durationDays +
      ' days. Group nearby attractions on the same day, avoid over-scheduling, include realistic transit notes, and adapt pacing for travelMode: ' +
      params.parsed.travelMode +
      '. Each day should have Morning, Afternoon, and Evening activities. estimatedCost should be in ' +
      params.parsed.currency +
      '.',
    prompt: JSON.stringify({
      trip: params.parsed,
      attractions: params.destinationResearch.popularAttractions,
      historicalSites: params.destinationResearch.historicalSites,
      recommendedNeighborhoods: params.hotelResearch.recommendedNeighborhoods,
      weatherSummary: params.weatherResearch.summary,
      localExperiences: params.localExperiences.experiences.slice(0, 6),
    }),
    responseSchema: schema,
    thinkingLevel: ThinkingLevel.LOW,
  });

  return (result.days || []).map((day, idx) => ({
    ...day,
    dayNumber: idx + 1,
    date: addDaysIso(params.parsed.startDate, idx),
    activities: (day.activities || []).map((act) => ({
      ...act,
      timeSlot:
        act.timeSlot === 'Morning' || act.timeSlot === 'Afternoon' || act.timeSlot === 'Evening'
          ? act.timeSlot
          : 'Afternoon',
      durationHours: Math.max(0.5, Number(act.durationHours) || 2),
      estimatedCost: Math.max(0, Math.round(Number(act.estimatedCost) || 0)),
    })),
  }));
}

// AGENT 6: BUDGET MANAGEMENT AGENT
async function runBudgetManagementAgent(params: {
  parsed: TravelPlanData['parsedRequest'];
  itineraryDays: ItineraryDay[];
  hotelResearch: HotelResearch;
}): Promise<BudgetBreakdown> {
  const fx = await fetchCurrencyRate('USD', params.parsed.currency);
  const multiplier = fx.live ? fx.rate : 1;

  const activitySum = params.itineraryDays.reduce(
    (sum, day) =>
      sum + day.activities.reduce((dSum, act) => dSum + (Number(act.estimatedCost) || 0), 0),
    0
  );

  const schema = {
    type: Type.OBJECT,
    properties: {
      transportEstimate: { type: Type.NUMBER },
      accommodationEstimate: { type: Type.NUMBER },
      foodEstimate: { type: Type.NUMBER },
      activitiesEstimate: { type: Type.NUMBER },
      localTransitAndMisc: { type: Type.NUMBER },
      savingsRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
    required: [
      'transportEstimate',
      'accommodationEstimate',
      'foodEstimate',
      'activitiesEstimate',
      'localTransitAndMisc',
      'savingsRecommendations',
    ],
  };

  let est: {
    transportEstimate: number;
    accommodationEstimate: number;
    foodEstimate: number;
    activitiesEstimate: number;
    localTransitAndMisc: number;
    savingsRecommendations: string[];
  };
  try {
    est = await generateStructuredJson({
      model: LITE_GEMINI_MODEL,
      systemInstruction: `You are the Budget Management Agent. Estimate realistic trip expenses in ${params.parsed.currency} for ${params.parsed.durationDays} days (${params.parsed.travelMode} mode). Return numeric estimates calibrated to the destination's actual cost of living and user's target budget (${params.parsed.budgetAmount} ${params.parsed.currency}).`,
      prompt: JSON.stringify({
        origin: params.parsed.origin,
        destinations: params.parsed.destinations,
        durationDays: params.parsed.durationDays,
        targetBudget: params.parsed.budgetAmount,
        currency: params.parsed.currency,
        travelMode: params.parsed.travelMode,
        hotelReferenceBands: params.hotelResearch.options.map((o) => o.estimatedNightlyRange),
        itineraryActivityCostSum: activitySum,
        usdToCurrencyFxRate: multiplier,
      }),
      responseSchema: schema,
    });
  } catch {
    const nights = Math.max(1, params.parsed.durationDays - 1);
    const target = params.parsed.budgetAmount;
    est = {
      transportEstimate: Math.round(target * 0.32),
      accommodationEstimate: Math.round(nights * (target * 0.34 / Math.max(1, nights))),
      foodEstimate: Math.round(params.parsed.durationDays * 65 * multiplier),
      activitiesEstimate: Math.max(activitySum, Math.round(params.parsed.durationDays * 40 * multiplier)),
      localTransitAndMisc: Math.round(target * 0.08),
      savingsRecommendations: [
        'Book intercity rail and museum timed-entry passes directly in advance.',
        'Compare neighborhood stays slightly outside primary tourist squares for better nightly value.',
      ],
    };
  }

  const categories: BudgetBreakdown['categories'] = [
    {
      category: 'Flights & Intercity Transport',
      estimatedAmount: Math.max(0, Math.round(est.transportEstimate)),
      basis: 'estimated_range',
      notes: 'Estimated corridor cost; live airfares must be verified via flight search links.',
    },
    {
      category: 'Accommodation',
      estimatedAmount: Math.max(0, Math.round(est.accommodationEstimate)),
      basis: 'estimated_range',
      notes: `${Math.max(1, params.parsed.durationDays - 1)} nights reference lodging estimate.`,
    },
    {
      category: 'Dining & Local Food',
      estimatedAmount: Math.max(0, Math.round(est.foodEstimate)),
      basis: fx.live ? 'live_fx_converted' : 'estimated_range',
      notes: fx.live
        ? `Estimated daily meals & cafes (ECB FX rate ${fx.rate.toFixed(3)} on ${fx.date}).`
        : 'Estimated daily meals, cafes, and local markets.',
    },
    {
      category: 'Attractions & Experiences',
      estimatedAmount: Math.max(activitySum, Math.round(est.activitiesEstimate)),
      basis: 'estimated_range',
      notes: 'Museum tickets, guided tours, and cultural activities from itinerary.',
    },
    {
      category: 'Local Transit & Contingency',
      estimatedAmount: Math.max(0, Math.round(est.localTransitAndMisc)),
      basis: 'estimated_range',
      notes: 'Metro/rail passes, airport transfers, SIM/eSIM, and 10% buffer.',
    },
  ];

  const totalEstimatedCost = categories.reduce((sum, c) => sum + c.estimatedAmount, 0);
  const variance = Math.round(params.parsed.budgetAmount - totalEstimatedCost);

  return {
    currency: params.parsed.currency,
    targetBudget: params.parsed.budgetAmount,
    totalEstimatedCost,
    variance,
    withinBudget: totalEstimatedCost <= params.parsed.budgetAmount,
    dailyAverage: Math.round(totalEstimatedCost / Math.max(1, params.parsed.durationDays)),
    ...(fx.live ? { fxRateFromUsd: fx.rate } : {}),
    disclaimer:
      'All figures are planning estimates based on regional cost benchmarks and live ECB currency rates. They are not confirmed airline or hotel quotes.',
    categories,
    savingsRecommendations: (est.savingsRecommendations || []).slice(0, 5),
  };
}

// AGENT 10: TRAVEL REPORT GENERATOR & VALIDATION GATE
async function runReportGeneratorAgent(params: {
  parsed: TravelPlanData['parsedRequest'];
  destinationResearch: DestinationResearch;
  weatherResearch: WeatherResearch;
  budgetBreakdown: BudgetBreakdown;
}): Promise<{ documentChecklist: DocumentChecklistItem[]; reportSummary: string }> {
  const schema = {
    type: Type.OBJECT,
    properties: {
      reportSummary: { type: Type.STRING },
      documentChecklist: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            item: { type: Type.STRING },
            required: { type: Type.BOOLEAN },
            notes: { type: Type.STRING },
          },
          required: ['item', 'required', 'notes'],
        },
      },
    },
    required: ['reportSummary', 'documentChecklist'],
  };

  return generateStructuredJson<{
    documentChecklist: DocumentChecklistItem[];
    reportSummary: string;
  }>({
    systemInstruction:
      'You are the Travel Report Generator Agent. Write a crisp executive summary of the complete travel plan and a practical travel document checklist (passport validity, visa/entry authorization note, travel insurance, offline maps, booking confirmations).',
    prompt: JSON.stringify({
      origin: params.parsed.origin,
      destinations: params.parsed.destinations,
      dates: `${params.parsed.startDate} to ${params.parsed.endDate}`,
      travelMode: params.parsed.travelMode,
      budget: `${params.budgetBreakdown.totalEstimatedCost} ${params.budgetBreakdown.currency} vs target ${params.budgetBreakdown.targetBudget}`,
      weather: params.weatherResearch.summary,
      overview: params.destinationResearch.overview,
    }),
    responseSchema: schema,
  });
}

// CENTRAL MULTI-AGENT ORCHESTRATOR
export async function orchestrateTravelPlan(
  input: PlannerInput,
  emit?: ProgressEmitter
): Promise<TravelPlanData> {
  const logs: AgentLogEntry[] = [];
  const pushLog = (log: AgentLogEntry) => {
    const idx = logs.findIndex((l) => l.agentId === log.agentId);
    if (idx >= 0) logs[idx] = log;
    else logs.push(log);
    emit?.({ type: 'agent_update', log });
  };

  // Phase 1: Agent 1 - Travel Planner Agent
  emit?.({ type: 'phase', phase: 'Analyzing request & extracting trip constraints' });
  const t1 = Date.now();
  const s1 = new Date().toISOString();
  pushLog(makeLog('planner', 'Travel Planner Agent', 'running', 'Parsing request, dates, budget, and preferences...', s1));
  const parsedRequest = await runTravelPlannerAgent(input);
  pushLog(
    makeLog(
      'planner',
      'Travel Planner Agent',
      'completed',
      `Planned ${parsedRequest.durationDays}-day ${parsedRequest.travelMode} trip to ${parsedRequest.destinations.join(', ')} (${parsedRequest.budgetAmount} ${parsedRequest.currency}).`,
      s1,
      Date.now() - t1
    )
  );

  // Phase 2: Concurrent Research Agents (2, 3, 4, 7, 8)
  emit?.({ type: 'phase', phase: 'Running independent research agents concurrently' });

  const startConcurrent = <T>(
    agentId: AgentId,
    agentName: string,
    startMsg: string,
    fn: () => Promise<T>,
    successMsg: (res: T) => string,
    fallbackValue: T
  ): Promise<T> => {
    const startMs = Date.now();
    const startIso = new Date().toISOString();
    pushLog(makeLog(agentId, agentName, 'running', startMsg, startIso));
    return fn()
      .then((res) => {
        pushLog(makeLog(agentId, agentName, 'completed', successMsg(res), startIso, Date.now() - startMs));
        return res;
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : 'Agent error';
        pushLog(makeLog(agentId, agentName, 'warning', `Partial fallback used: ${msg}`, startIso, Date.now() - startMs));
        return fallbackValue;
      });
  };

  const [destinationResearch, flightResearch, hotelResearch, weatherResearch, localExperiences] =
    await Promise.all([
      startConcurrent<DestinationResearch>(
        'destination',
        'Destination Research Agent',
        `Researching attractions & history for ${parsedRequest.destination}...`,
        () =>
          runDestinationResearchAgent({
            destination: parsedRequest.destination,
            destinations: parsedRequest.destinations,
            preferences: parsedRequest.preferences,
            travelMode: parsedRequest.travelMode,
          }),
        (r) => `Found ${r.popularAttractions.length} attractions and ${r.sources.length} verified sources.`,
        {
          overview: `Travel research for ${parsedRequest.destination}.`,
          culturalNotes: '',
          historicalSites: [],
          popularAttractions: [],
          travelTips: [],
          sources: [],
        }
      ),
      startConcurrent<FlightResearch>(
        'flights',
        'Flight Research Agent',
        `Evaluating air routes from ${parsedRequest.origin} to ${parsedRequest.destination}...`,
        () =>
          runFlightResearchAgent({
            origin: parsedRequest.origin,
            destination: parsedRequest.destination,
            startDate: parsedRequest.startDate,
            endDate: parsedRequest.endDate,
            currency: parsedRequest.currency,
          }),
        (r) =>
          r.liveApiAvailable
            ? `Retrieved ${r.options.length} live flight offers.`
            : `Identified ${r.recommendedCarriers.length} carriers (${r.originAirport} -> ${r.destinationAirport}); live fare links ready.`,
        {
          liveApiAvailable: false,
          providerNote: 'Flight API temporarily unavailable; use external search links.',
          originAirport: parsedRequest.origin,
          destinationAirport: parsedRequest.destination,
          recommendedCarriers: [],
          typicalFlightDuration: 'Varies',
          options: [],
          externalSearchLinks: buildExternalFlightLinks(
            parsedRequest.origin,
            parsedRequest.destination,
            parsedRequest.startDate,
            parsedRequest.endDate
          ),
          sources: [],
        }
      ),
      startConcurrent<HotelResearch>(
        'hotels',
        'Hotel Research Agent',
        `Researching neighborhoods & accommodations in ${parsedRequest.destination}...`,
        () =>
          runHotelResearchAgent({
            destination: parsedRequest.destination,
            startDate: parsedRequest.startDate,
            endDate: parsedRequest.endDate,
            budgetAmount: parsedRequest.budgetAmount,
            durationDays: parsedRequest.durationDays,
            currency: parsedRequest.currency,
            travelMode: parsedRequest.travelMode,
          }),
        (r) => `Identified ${r.recommendedNeighborhoods.length} districts and ${r.options.length} reference accommodations.`,
        {
          liveApiAvailable: false,
          providerNote: 'Hotel inventory lookup unavailable; use external search links.',
          recommendedNeighborhoods: [],
          options: [],
          externalSearchLinks: buildExternalHotelLinks(
            parsedRequest.destination,
            parsedRequest.startDate,
            parsedRequest.endDate
          ),
          sources: [],
        }
      ),
      startConcurrent<WeatherResearch>(
        'weather',
        'Weather Research Agent',
        `Fetching Open-Meteo forecast for ${parsedRequest.destination}...`,
        () =>
          runWeatherResearchAgent({
            destination: parsedRequest.destination,
            startDate: parsedRequest.startDate,
            endDate: parsedRequest.endDate,
          }),
        (r) =>
          r.dataSource === 'open_meteo_live'
            ? `Retrieved ${r.forecastDays.length}-day live Open-Meteo forecast for ${r.locationLabel}.`
            : `Prepared seasonal climate & packing guidance for ${r.locationLabel}.`,
        {
          dataSource: 'seasonal_guidance',
          locationLabel: parsedRequest.destination,
          summary: 'Check local forecast closer to departure.',
          forecastDays: [],
          recommendedDatesNote: '',
          preparationAdvice: [],
          packingChecklist: [],
        }
      ),
      startConcurrent<LocalExperiencesResult>(
        'experiences',
        'Local Experience Agent',
        `Discovering local dining & cultural experiences in ${parsedRequest.destination}...`,
        () =>
          runLocalExperienceAgent({
            destination: parsedRequest.destination,
            preferences: parsedRequest.preferences,
            travelMode: parsedRequest.travelMode,
          }),
        (r) => `Curated ${r.experiences.length} local experiences and ${r.culinaryHighlights.length} culinary highlights.`,
        {
          culinaryHighlights: [],
          experiences: [],
          sources: [],
        }
      ),
    ]);

  // Phase 3: Itinerary Planning Agent (Agent 5)
  emit?.({ type: 'phase', phase: 'Synthesizing geographic day-by-day itinerary' });
  const t5 = Date.now();
  const s5 = new Date().toISOString();
  pushLog(makeLog('itinerary', 'Itinerary Planning Agent', 'running', 'Sequencing daily schedule & transit times...', s5));
  const itineraryDays = await runItineraryPlanningAgent({
    parsed: parsedRequest,
    destinationResearch,
    hotelResearch,
    weatherResearch,
    localExperiences,
  });
  pushLog(
    makeLog(
      'itinerary',
      'Itinerary Planning Agent',
      'completed',
      `Built ${itineraryDays.length}-day clustered schedule with ${itineraryDays.reduce((a, d) => a + d.activities.length, 0)} activities.`,
      s5,
      Date.now() - t5
    )
  );

  // Phase 4: Budget Management Agent (Agent 6)
  emit?.({ type: 'phase', phase: 'Calculating budget breakdown & live FX conversion' });
  const t6 = Date.now();
  const s6 = new Date().toISOString();
  pushLog(makeLog('budget', 'Budget Management Agent', 'running', 'Computing itemized expenses & checking target budget...', s6));
  const budgetBreakdown = await runBudgetManagementAgent({
    parsed: parsedRequest,
    itineraryDays,
    hotelResearch,
  });
  pushLog(
    makeLog(
      'budget',
      'Budget Management Agent',
      'completed',
      `Estimated total ${budgetBreakdown.totalEstimatedCost} ${budgetBreakdown.currency} (${budgetBreakdown.withinBudget ? 'within budget' : 'over target budget'}).`,
      s6,
      Date.now() - t6
    )
  );

  // Phase 5: Result Validation Gate & Travel Report Generator (Agent 10)
  emit?.({ type: 'phase', phase: 'Validating outputs & compiling final travel report' });
  const t10 = Date.now();
  const s10 = new Date().toISOString();
  pushLog(makeLog('report', 'Travel Report Generator', 'running', 'Validating cross-agent data & generating checklists...', s10));

  const validationNotes: string[] = [];
  if (!flightResearch.liveApiAvailable) {
    validationNotes.push('Flights: Live GDS fares unavailable; external search links provided without fabricated ticket pricing.');
  }
  if (!hotelResearch.liveApiAvailable) {
    validationNotes.push('Hotels: Nightly rates are reference bands only; confirm live availability via booking links.');
  }
  if (weatherResearch.dataSource === 'open_meteo_live') {
    validationNotes.push('Weather: Live 14-day meteorological forecast verified via Open-Meteo.');
  }
  if (budgetBreakdown.fxRateFromUsd) {
    validationNotes.push(`Currency: Live ECB exchange rate applied via Frankfurter API (1 USD = ${budgetBreakdown.fxRateFromUsd.toFixed(4)} ${budgetBreakdown.currency}).`);
  }

  const reportMeta = await runReportGeneratorAgent({
    parsed: parsedRequest,
    destinationResearch,
    weatherResearch,
    budgetBreakdown,
  });

  // Deduplicate all source citations across agents
  const seenUrls = new Set<string>();
  const allSources: SourceCitation[] = [];
  for (const src of [
    ...destinationResearch.sources,
    ...flightResearch.sources,
    ...hotelResearch.sources,
    ...localExperiences.sources,
  ]) {
    if (src.url && !seenUrls.has(src.url)) {
      seenUrls.add(src.url);
      allSources.push(src);
    }
  }

  pushLog(
    makeLog(
      'report',
      'Travel Report Generator',
      'completed',
      `Compiled complete travel report with ${reportMeta.documentChecklist.length} checklist items and ${allSources.length} sources.`,
      s10,
      Date.now() - t10
    )
  );

  const planData: TravelPlanData = {
    parsedRequest,
    destinationResearch,
    flightResearch,
    hotelResearch,
    itineraryDays,
    budgetBreakdown,
    weatherResearch,
    localExperiences,
    documentChecklist: reportMeta.documentChecklist,
    reportSummary: reportMeta.reportSummary,
    validationNotes,
    agentLogs: logs,
    allSources,
  };

  emit?.({ type: 'complete', planData });
  return planData;
}

// AGENT 9: TRAVEL ASSISTANT AGENT
export async function runTravelAssistantAgent(params: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  tripContext?: {
    title: string;
    destination: string;
    durationDays: number;
    currency: string;
    budgetAmount: number;
    travelMode: TravelMode;
    itineraryDays: ItineraryDay[];
    budgetTotal: number;
  };
}): Promise<{
  reply: string;
  proposedItineraryDays?: ItineraryDay[];
  changeSummary?: string;
}> {
  const ai = getGeminiClient();

  const wantsModification = /\b(modify|change|swap|replace|add|remove|adjust|update|reschedule|move|rainy|cheaper|relax)\b/i.test(
    params.message
  );

  if (wantsModification && params.tripContext && params.tripContext.itineraryDays.length > 0) {
    const schema = {
      type: Type.OBJECT,
      properties: {
        reply: { type: Type.STRING },
        shouldUpdateItinerary: { type: Type.BOOLEAN },
        changeSummary: { type: Type.STRING },
        updatedDays: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              dayNumber: { type: Type.INTEGER },
              date: { type: Type.STRING },
              city: { type: Type.STRING },
              theme: { type: Type.STRING },
              paceNote: { type: Type.STRING },
              activities: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    timeSlot: { type: Type.STRING },
                    title: { type: Type.STRING },
                    location: { type: Type.STRING },
                    durationHours: { type: Type.NUMBER },
                    transitNote: { type: Type.STRING },
                    estimatedCost: { type: Type.NUMBER },
                    category: { type: Type.STRING },
                    description: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      },
      required: ['reply', 'shouldUpdateItinerary'],
    };

    const structured = await generateStructuredJson<{
      reply: string;
      shouldUpdateItinerary: boolean;
      changeSummary?: string;
      updatedDays?: ItineraryDay[];
    }>({
      systemInstruction:
        'You are the Travel Assistant Agent. Answer the user using their active trip itinerary context. If they ask to modify the itinerary, set shouldUpdateItinerary=true, provide a clear changeSummary, and return the complete updatedDays array preserving existing unchanged days.',
      prompt: JSON.stringify({
        tripContext: params.tripContext,
        recentHistory: params.history.slice(-6),
        userRequest: params.message,
      }),
      responseSchema: schema,
      thinkingLevel: ThinkingLevel.LOW,
    });

    return {
      reply: structured.reply,
      ...(structured.shouldUpdateItinerary && structured.updatedDays?.length
        ? {
            proposedItineraryDays: structured.updatedDays,
            changeSummary: structured.changeSummary || 'Updated itinerary schedule based on your request.',
          }
        : {}),
    };
  }

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: DEFAULT_GEMINI_MODEL,
      contents: [
        ...params.history.slice(-8).map((h) => ({
          role: h.role === 'assistant' ? ('model' as const) : ('user' as const),
          parts: [{ text: h.content }],
        })),
        { role: 'user' as const, parts: [{ text: params.message }] },
      ],
      config: {
        systemInstruction:
          'You are TravelMate AI Assistant Agent. Provide helpful, grounded, concise travel advice. Never invent live flight availability or confirmed hotel prices. ' +
          (params.tripContext
            ? `Active Trip Context: ${JSON.stringify({
                title: params.tripContext.title,
                destination: params.tripContext.destination,
                durationDays: params.tripContext.durationDays,
                budget: `${params.tripContext.budgetAmount} ${params.tripContext.currency}`,
                estimatedTotal: `${params.tripContext.budgetTotal} ${params.tripContext.currency}`,
                travelMode: params.tripContext.travelMode,
                daysSummary: params.tripContext.itineraryDays.map((d) => ({
                  day: d.dayNumber,
                  theme: d.theme,
                  activities: d.activities.map((a) => `${a.timeSlot}: ${a.title}`),
                })),
              })}`
            : 'No active trip is currently selected.'),
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );

  return {
    reply: response.text || 'I could not generate a response. Please try rephrasing your travel question.',
  };
}
