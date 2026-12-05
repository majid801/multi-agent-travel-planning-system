import type { WeatherDay } from '../src/types/travel.ts';

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 7000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export interface GeocodedLocation {
  name: string;
  country: string;
  lat: number;
  lng: number;
  timezone?: string;
}

export async function geocodeDestination(query: string): Promise<GeocodedLocation | null> {
  const cleanQuery = query.split(',')[0].trim();
  if (!cleanQuery) return null;
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      cleanQuery
    )}&count=1&language=en&format=json`;
    const res = await fetchWithTimeout(url, {}, 6000);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      results?: Array<{
        name: string;
        country?: string;
        latitude: number;
        longitude: number;
        timezone?: string;
      }>;
    };
    const hit = json.results?.[0];
    if (!hit) return null;
    return {
      name: hit.name,
      country: hit.country || 'Unknown',
      lat: hit.latitude,
      lng: hit.longitude,
      timezone: hit.timezone,
    };
  } catch {
    return null;
  }
}

function describeWmoCode(code: number): string {
  if (code === 0) return 'Clear sky';
  if (code === 1 || code === 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Foggy';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Rain showers';
  if (code >= 85 && code <= 86) return 'Snow showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Variable conditions';
}

export async function fetchOpenMeteoForecast(
  lat: number,
  lng: number
): Promise<WeatherDay[]> {
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,weather_code` +
      `&timezone=auto&forecast_days=14`;
    const res = await fetchWithTimeout(url, {}, 7000);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      daily?: {
        time: string[];
        temperature_2m_max: number[];
        temperature_2m_min: number[];
        precipitation_sum: number[];
        precipitation_probability_max?: number[];
        wind_speed_10m_max: number[];
        weather_code: number[];
      };
    };
    if (!json.daily?.time) return [];
    return json.daily.time.map((date, idx) => ({
      date,
      tempMaxC: Math.round((json.daily!.temperature_2m_max[idx] ?? 20) * 10) / 10,
      tempMinC: Math.round((json.daily!.temperature_2m_min[idx] ?? 12) * 10) / 10,
      precipitationMm: Math.round((json.daily!.precipitation_sum[idx] ?? 0) * 10) / 10,
      precipProbability: json.daily!.precipitation_probability_max?.[idx] ?? 0,
      windMaxKmh: Math.round(json.daily!.wind_speed_10m_max[idx] ?? 0),
      condition: describeWmoCode(json.daily!.weather_code[idx] ?? 0),
    }));
  } catch {
    return [];
  }
}

export async function fetchCurrencyRate(
  fromCurrency: string,
  toCurrency: string
): Promise<{ rate: number; date: string; live: boolean }> {
  const from = fromCurrency.toUpperCase().trim();
  const to = toCurrency.toUpperCase().trim();
  if (from === to) {
    return { rate: 1, date: new Date().toISOString().slice(0, 10), live: true };
  }
  try {
    const url = `https://api.frankfurter.app/latest?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    const res = await fetchWithTimeout(url, {}, 6000);
    if (!res.ok) {
      return { rate: 1, date: '', live: false };
    }
    const json = (await res.json()) as { date: string; rates?: Record<string, number> };
    const rate = json.rates?.[to];
    if (typeof rate !== 'number') {
      return { rate: 1, date: '', live: false };
    }
    return { rate, date: json.date, live: true };
  } catch {
    return { rate: 1, date: '', live: false };
  }
}

export async function fetchWikipediaSummary(
  placeName: string
): Promise<{ extract: string; url: string } | null> {
  const cleanTitle = placeName.split(',')[0].trim().replace(/\s+/g, '_');
  if (!cleanTitle) return null;
  try {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cleanTitle)}`;
    const res = await fetchWithTimeout(
      url,
      { headers: { 'User-Agent': 'TravelMateAI/1.0 (travel-research-agent)' } },
      5000
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      extract?: string;
      content_urls?: { desktop?: { page?: string } };
    };
    if (!json.extract) return null;
    return {
      extract: json.extract.slice(0, 800),
      url: json.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${cleanTitle}`,
    };
  } catch {
    return null;
  }
}

export async function fetchOsmNearbyAttractions(
  lat: number,
  lng: number
): Promise<Array<{ name: string; type: string; lat: number; lon: number }>> {
  try {
    const query = `[out:json][timeout:6];(node["tourism"~"museum|attraction|viewpoint|gallery"](around:4500,${lat},${lng});node["historic"~"monument|castle|ruins|memorial"](around:4500,${lat},${lng}););out body 12;`;
    const res = await fetchWithTimeout(
      'https://overpass-api.de/api/interpreter',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
      },
      6500
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      elements?: Array<{
        lat?: number;
        lon?: number;
        tags?: { name?: string; tourism?: string; historic?: string };
      }>;
    };
    const results: Array<{ name: string; type: string; lat: number; lon: number }> = [];
    const seen = new Set<string>();
    for (const el of json.elements || []) {
      const name = el.tags?.name;
      if (name && typeof el.lat === 'number' && typeof el.lon === 'number' && !seen.has(name)) {
        seen.add(name);
        results.push({
          name,
          type: el.tags?.tourism || el.tags?.historic || 'landmark',
          lat: el.lat,
          lon: el.lon,
        });
      }
    }
    return results.slice(0, 10);
  } catch {
    return [];
  }
}

export function isAmadeusConfigured(): boolean {
  const id = process.env.AMADEUS_CLIENT_ID;
  const secret = process.env.AMADEUS_CLIENT_SECRET;
  return Boolean(id && secret && id.trim() !== '' && secret.trim() !== '');
}

async function getAmadeusAccessToken(): Promise<string | null> {
  if (!isAmadeusConfigured()) return null;
  try {
    const res = await fetchWithTimeout(
      'https://test.api.amadeus.com/v1/security/oauth2/token',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'client_credentials',
          client_id: process.env.AMADEUS_CLIENT_ID!,
          client_secret: process.env.AMADEUS_CLIENT_SECRET!,
        }).toString(),
      },
      6000
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { access_token?: string };
    return json.access_token || null;
  } catch {
    return null;
  }
}

export async function queryAmadeusFlights(params: {
  originIata: string;
  destinationIata: string;
  departureDate: string;
  returnDate?: string;
  currency: string;
}) {
  const token = await getAmadeusAccessToken();
  if (!token) return null;
  try {
    const qs = new URLSearchParams({
      originLocationCode: params.originIata,
      destinationLocationCode: params.destinationIata,
      departureDate: params.departureDate,
      adults: '1',
      currencyCode: params.currency,
      max: '5',
    });
    if (params.returnDate) qs.set('returnDate', params.returnDate);
    const res = await fetchWithTimeout(
      `https://test.api.amadeus.com/v2/shopping/flight-offers?${qs.toString()}`,
      { headers: { Authorization: `Bearer ${token}` } },
      8000
    );
    if (!res.ok) return null;
    return (await res.json()) as { data?: Array<Record<string, unknown>> };
  } catch {
    return null;
  }
}

export function buildExternalFlightLinks(
  origin: string,
  destination: string,
  startDate: string,
  endDate: string
): Array<{ label: string; url: string }> {
  const q = `Flights from ${origin} to ${destination} ${startDate} to ${endDate}`.trim();
  return [
    {
      label: 'Search on Google Flights',
      url: `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}`,
    },
    {
      label: 'Compare on Skyscanner',
      url: `https://www.skyscanner.com/transport/flights/?q=${encodeURIComponent(`${origin} to ${destination}`)}`,
    },
    {
      label: 'Check Routes on Kayak',
      url: `https://www.kayak.com/flights?q=${encodeURIComponent(q)}`,
    },
  ];
}

export function buildExternalHotelLinks(
  destination: string,
  startDate: string,
  endDate: string
): Array<{ label: string; url: string }> {
  return [
    {
      label: 'Search on Google Hotels',
      url: `https://www.google.com/travel/hotels/${encodeURIComponent(destination)}?checkin=${encodeURIComponent(startDate)}&checkout=${encodeURIComponent(endDate)}`,
    },
    {
      label: 'Check Live Rates on Booking.com',
      url: `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(destination)}&checkin=${encodeURIComponent(startDate)}&checkout=${encodeURIComponent(endDate)}`,
    },
  ];
}
