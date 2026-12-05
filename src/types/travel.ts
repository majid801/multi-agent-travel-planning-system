export type TravelMode = 'solo' | 'couple' | 'family' | 'group';
export type TripStatus = 'draft' | 'planned' | 'archived';

export type AgentId =
  | 'planner'
  | 'destination'
  | 'flights'
  | 'hotels'
  | 'itinerary'
  | 'budget'
  | 'weather'
  | 'experiences'
  | 'assistant'
  | 'report';

export interface AgentLogEntry {
  agentId: AgentId;
  agentName: string;
  status: 'pending' | 'running' | 'completed' | 'warning' | 'error';
  message: string;
  durationMs?: number;
  startedAt: string;
  finishedAt?: string;
}

export interface SourceCitation {
  title: string;
  url: string;
  domain?: string;
  agent: string;
}

export interface DestinationResearch {
  overview: string;
  culturalNotes: string;
  historicalSites: Array<{
    name: string;
    eraOrTheme: string;
    summary: string;
    neighborhood: string;
  }>;
  popularAttractions: Array<{
    name: string;
    category: string;
    estimatedHours: number;
    estimatedTicketCost: number;
    bestTimeOfDay: string;
    notes: string;
  }>;
  travelTips: string[];
  coordinates?: {
    lat: number;
    lng: number;
    country: string;
    timezone?: string;
  };
  wikipediaExtract?: string;
  sources: SourceCitation[];
}

export interface FlightOption {
  airline: string;
  route: string;
  departureWindow: string;
  arrivalWindow: string;
  durationEstimate: string;
  stops: string;
  priceDisplay: string;
  priceType: 'live_api' | 'unavailable';
  notes: string;
}

export interface FlightResearch {
  liveApiAvailable: boolean;
  providerNote: string;
  originAirport: string;
  destinationAirport: string;
  recommendedCarriers: string[];
  typicalFlightDuration: string;
  options: FlightOption[];
  externalSearchLinks: Array<{
    label: string;
    url: string;
  }>;
  sources: SourceCitation[];
}

export interface HotelOption {
  name: string;
  neighborhood: string;
  category: string;
  ratingDisplay: string;
  estimatedNightlyRange: string;
  priceType: 'live_api' | 'estimated_reference';
  amenities: string[];
  proximityNote: string;
}

export interface HotelResearch {
  liveApiAvailable: boolean;
  providerNote: string;
  recommendedNeighborhoods: Array<{
    name: string;
    vibe: string;
    transitAccess: string;
  }>;
  options: HotelOption[];
  externalSearchLinks: Array<{
    label: string;
    url: string;
  }>;
  sources: SourceCitation[];
}

export interface ItineraryActivity {
  timeSlot: 'Morning' | 'Afternoon' | 'Evening';
  title: string;
  location: string;
  durationHours: number;
  transitNote: string;
  estimatedCost: number;
  category: string;
  description: string;
}

export interface ItineraryDay {
  dayNumber: number;
  date: string;
  city: string;
  theme: string;
  paceNote: string;
  activities: ItineraryActivity[];
}

export interface BudgetCategory {
  category: string;
  estimatedAmount: number;
  basis: 'estimated_range' | 'live_fx_converted' | 'confirmed_quote';
  notes: string;
}

export interface BudgetBreakdown {
  currency: string;
  targetBudget: number;
  totalEstimatedCost: number;
  variance: number;
  withinBudget: boolean;
  dailyAverage: number;
  fxRateFromUsd?: number;
  disclaimer: string;
  categories: BudgetCategory[];
  savingsRecommendations: string[];
}

export interface WeatherDay {
  date: string;
  tempMaxC: number;
  tempMinC: number;
  precipitationMm: number;
  precipProbability: number;
  windMaxKmh: number;
  condition: string;
}

export interface WeatherResearch {
  dataSource: 'open_meteo_live' | 'seasonal_guidance';
  locationLabel: string;
  summary: string;
  forecastDays: WeatherDay[];
  recommendedDatesNote: string;
  preparationAdvice: string[];
  packingChecklist: string[];
}

export interface LocalExperienceItem {
  name: string;
  type: 'Dining' | 'Culture' | 'Neighborhood' | 'Outdoor' | 'Workshop';
  area: string;
  priceTier: string;
  description: string;
  whyRecommended: string;
  mapQuery: string;
}

export interface LocalExperiencesResult {
  culinaryHighlights: string[];
  experiences: LocalExperienceItem[];
  osmNearbySpots?: Array<{
    name: string;
    type: string;
    lat: number;
    lon: number;
  }>;
  sources: SourceCitation[];
}

export interface DocumentChecklistItem {
  item: string;
  required: boolean;
  notes: string;
}

export interface TravelPlanData {
  parsedRequest: {
    title: string;
    destination: string;
    destinations: string[];
    origin: string;
    startDate: string;
    endDate: string;
    durationDays: number;
    budgetAmount: number;
    currency: string;
    travelMode: TravelMode;
    preferences: string[];
  };
  destinationResearch: DestinationResearch;
  flightResearch: FlightResearch;
  hotelResearch: HotelResearch;
  itineraryDays: ItineraryDay[];
  budgetBreakdown: BudgetBreakdown;
  weatherResearch: WeatherResearch;
  localExperiences: LocalExperiencesResult;
  documentChecklist: DocumentChecklistItem[];
  reportSummary: string;
  validationNotes: string[];
  agentLogs: AgentLogEntry[];
  allSources: SourceCitation[];
}

export interface TripPlanDoc {
  id: string;
  userId: string;
  title: string;
  destination: string;
  destinations: string[];
  origin: string;
  startDate: string;
  endDate: string;
  durationDays: number;
  budgetAmount: number;
  currency: string;
  travelMode: TravelMode;
  status: TripStatus;
  prompt?: string;
  notes?: string;
  planData: TravelPlanData;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfileDoc {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  homeAirport?: string;
  preferredCurrency: string;
  defaultTravelMode: TravelMode;
  theme: 'light' | 'dark';
  interests?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavedDestinationDoc {
  id: string;
  userId: string;
  name: string;
  country: string;
  summary: string;
  highlights: string[];
  bestSeason?: string;
  imageUrl?: string;
  sourceUrl?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TravelReportDoc {
  id: string;
  userId: string;
  tripId: string;
  title: string;
  destination: string;
  durationDays: number;
  estimatedTotal: number;
  currency: string;
  summary: string;
  reportSnapshot: TravelPlanData;
  createdAt?: unknown;
}

export interface AssistantMessageDoc {
  id: string;
  tripId: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  hasProposedUpdate?: boolean;
  createdAt?: unknown;
}

export type AppSection =
  | 'dashboard'
  | 'planner'
  | 'destinations'
  | 'flights'
  | 'hotels'
  | 'itinerary'
  | 'budget'
  | 'weather'
  | 'experiences'
  | 'assistant'
  | 'saved-trips'
  | 'reports'
  | 'settings';
