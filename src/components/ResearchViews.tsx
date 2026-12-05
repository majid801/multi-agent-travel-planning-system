import React, { useState } from 'react';
import {
  Bookmark,
  Check,
  CloudRain,
  ExternalLink,
  Hotel,
  Loader2,
  MapPin,
  Plane,
  Search,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import type {
  DestinationResearch,
  FlightResearch,
  HotelResearch,
  LocalExperiencesResult,
  SavedDestinationDoc,
  TravelPlanData,
  WeatherResearch,
} from '../types/travel.ts';
import { ResilientImage } from './ResilientImage.tsx';

const FEATURED_DESTINATIONS = [
  {
    name: 'Kyoto',
    country: 'Japan',
    season: 'March – May & Oct – Nov',
    summary:
      'Historic imperial capital known for preserved wooden machiya townhouses, Zen temple gardens, and kaiseki cuisine.',
    highlights: ['Fushimi Inari', 'Arashiyama Bamboo Grove', 'Gion District'],
    imageUrl: '/src/assets/images/dest_kyoto_temple_1796177009208.jpg',
  },
  {
    name: 'Zermatt & Graubünden',
    country: 'Switzerland',
    season: 'June – Sept & Dec – March',
    summary:
      'High-altitude alpine valleys connected by scenic panoramic railways, mountain passes, and car-free villages.',
    highlights: ['Bernina Express', 'Gornergrat Ridge', 'Engadin Lakes'],
    imageUrl: '/src/assets/images/dest_swiss_alps_1796177009412.jpg',
  },
  {
    name: 'Amalfi Coast',
    country: 'Italy',
    season: 'May – June & Sept – Oct',
    summary:
      'Steep Mediterranean limestone cliffs dotted with coastal towns, lemon terraces, and historic maritime routes.',
    highlights: ['Positano', 'Ravello Gardens', 'Path of the Gods'],
    imageUrl: '/src/assets/images/dest_amalfi_coast_1796177009495.jpg',
  },
  {
    name: 'Marrakech',
    country: 'Morocco',
    season: 'March – May & Oct – Nov',
    summary:
      'Walled medina of geometric zellige courtyard riads, spice markets, Atlas Mountain day routes, and Moorish gardens.',
    highlights: ['Bahia Palace', 'Jardin Majorelle', 'Medina Souks'],
    imageUrl: '/src/assets/images/dest_marrakech_riad_1796177011011.jpg',
  },
];

// 3. DESTINATION EXPLORER
export const DestinationExplorerView: React.FC<{
  activePlan: TravelPlanData | null;
  savedDestinations: SavedDestinationDoc[];
  isAuthenticated: boolean;
  onSaveDestination: (input: {
    name: string;
    country: string;
    summary: string;
    highlights: string[];
    bestSeason?: string;
    imageUrl?: string;
    sourceUrl?: string;
  }) => Promise<void>;
  onDeleteSavedDestination: (id: string) => Promise<void>;
  onPlanDestination: (dest: string) => void;
}> = ({
  activePlan,
  savedDestinations,
  isAuthenticated,
  onSaveDestination,
  onDeleteSavedDestination,
  onPlanDestination,
}) => {
  const [query, setQuery] = useState(activePlan?.parsedRequest.destination || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<DestinationResearch | null>(
    activePlan?.destinationResearch || null
  );
  const [researchedName, setResearchedName] = useState(
    activePlan?.parsedRequest.destination || ''
  );

  const handleResearch = async (targetName: string) => {
    if (!targetName.trim()) return;
    setLoading(true);
    setError('');
    setResearchedName(targetName.trim());
    try {
      const res = await fetch('/api/agents/destination', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destination: targetName.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Research failed.');
      setResult(json as DestinationResearch);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to research destination.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Destination Research Agent
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Discover historical landmarks, cultural etiquette, coordinates, and grounded web sources for any destination.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleResearch(query);
          }}
          className="mt-4 flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter city, island, or region (e.g. Lisbon, Portugal)"
            className="flex-1 px-4 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            <span>Research Destination</span>
          </button>
        </form>
        {error && <p className="mt-3 text-xs text-red-600 dark:text-red-400">{error}</p>}
      </div>

      {/* Curated Destination Visual Grid */}
      <div>
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
          Featured Regions
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURED_DESTINATIONS.map((dest) => (
            <div
              key={dest.name}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] w-full overflow-hidden">
                <ResilientImage src={dest.imageUrl} alt={`${dest.name}, ${dest.country}`} />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {dest.name}
                  </h4>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {dest.country} · {dest.season}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                    {dest.summary}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setQuery(`${dest.name}, ${dest.country}`);
                      handleResearch(`${dest.name}, ${dest.country}`);
                    }}
                    className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
                  >
                    Deep Research
                  </button>
                  <button
                    type="button"
                    onClick={() => onPlanDestination(`${dest.name}, ${dest.country}`)}
                    className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
                  >
                    Plan Trip →
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Research Output */}
      {result && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {researchedName || 'Destination Intelligence'}
              </h3>
              {result.coordinates && (
                <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-1">
                  {result.coordinates.country} · {result.coordinates.lat.toFixed(3)},{' '}
                  {result.coordinates.lng.toFixed(3)}
                  {result.coordinates.timezone ? ` · ${result.coordinates.timezone}` : ''}
                </p>
              )}
            </div>
            {isAuthenticated && (
              <button
                type="button"
                onClick={() =>
                  onSaveDestination({
                    name: researchedName || 'Destination',
                    country: result.coordinates?.country || 'International',
                    summary: result.overview,
                    highlights: result.popularAttractions.slice(0, 5).map((a) => a.name),
                    sourceUrl: result.sources[0]?.url,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Bookmark className="w-3.5 h-3.5" />
                Save Destination
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Overview & Cultural Context
              </h4>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {result.overview}
              </p>
              {result.culturalNotes && (
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {result.culturalNotes}
                </p>
              )}
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Historical Sites
              </h4>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {result.historicalSites.map((site, i) => (
                  <div key={i} className="py-2.5">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {site.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {site.eraOrTheme} · {site.neighborhood}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{site.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Key Attractions
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Attraction</th>
                    <th className="py-2 pr-4 font-medium">Category</th>
                    <th className="py-2 pr-4 font-medium">Best Window</th>
                    <th className="py-2 pr-4 font-medium text-right">Est. Hours</th>
                    <th className="py-2 font-medium text-right">Est. Entry (USD)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {result.popularAttractions.map((attr, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">
                        <div>{attr.name}</div>
                        <div className="font-normal text-slate-500 dark:text-slate-400">
                          {attr.notes}
                        </div>
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">
                        {attr.category}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">
                        {attr.bestTimeOfDay}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {attr.estimatedHours}h
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        ${attr.estimatedTicketCost}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {result.sources.length > 0 && (
            <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Verified Sources
              </div>
              <div className="flex flex-wrap gap-4">
                {result.sources.map((src, i) => (
                  <a
                    key={i}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    <span>{src.title}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bookmarked Destinations from Firestore */}
      {savedDestinations.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Saved Destinations ({savedDestinations.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {savedDestinations.map((item) => (
              <div
                key={item.id}
                className="p-4 border border-slate-200 dark:border-slate-800 rounded-lg flex items-start justify-between gap-4"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.name} · {item.country}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                    {item.summary}
                  </p>
                  {item.highlights.length > 0 && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                      {item.highlights.join(' · ')}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteSavedDestination(item.id)}
                  aria-label={`Remove ${item.name}`}
                  className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// 4. FLIGHT RESEARCH
export const FlightResearchView: React.FC<{ activePlan: TravelPlanData | null }> = ({
  activePlan,
}) => {
  const [origin, setOrigin] = useState(activePlan?.parsedRequest.origin || 'New York, USA');
  const [destination, setDestination] = useState(
    activePlan?.parsedRequest.destination || 'Kyoto / Osaka, Japan'
  );
  const [startDate, setStartDate] = useState(
    activePlan?.parsedRequest.startDate || new Date().toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(
    activePlan?.parsedRequest.endDate || new Date().toISOString().slice(0, 10)
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [flights, setFlights] = useState<FlightResearch | null>(
    activePlan?.flightResearch || null
  );

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/agents/flights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          origin,
          destination,
          startDate,
          endDate,
          currency: activePlan?.parsedRequest.currency || 'USD',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Flight research failed.');
      setFlights(json as FlightResearch);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to research flights.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSearch}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
      >
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Flight Research Agent
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Analyzes primary airports, airlines, and routing durations. Never invents unverified ticket prices or seat inventory.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            placeholder="Origin city or IATA"
            className="px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
          />
          <input
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="Destination city or IATA"
            className="px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
          />
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 tabular-nums"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plane className="w-4 h-4" />}
            <span>Analyze Routes</span>
          </button>
        </div>
        {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
      </form>

      {flights && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-700 dark:text-slate-300">
              <span className="font-semibold">
                {flights.liveApiAvailable ? 'Live GDS Feed Active:' : 'Live Fare Feed Unavailable:'}
              </span>{' '}
              {flights.providerNote}
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
              {flights.originAirport} → {flights.destinationAirport} · {flights.typicalFlightDuration}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-2.5 pr-4 font-medium">Carrier</th>
                  <th className="py-2.5 pr-4 font-medium">Corridor</th>
                  <th className="py-2.5 pr-4 font-medium">Typical Window</th>
                  <th className="py-2.5 pr-4 font-medium">Duration / Stops</th>
                  <th className="py-2.5 font-medium text-right">Pricing Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {flights.options.map((opt, idx) => (
                  <tr key={idx}>
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                      {opt.airline}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                      <div>{opt.route}</div>
                      <div className="text-slate-500 dark:text-slate-400">{opt.notes}</div>
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {opt.departureWindow} → {opt.arrivalWindow}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                      {opt.durationEstimate} · {opt.stops}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200">
                      {opt.priceDisplay}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Verify live ticket prices:
            </span>
            {flights.externalSearchLinks.map((link) => (
              <a
                key={link.label}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40 whitespace-nowrap"
              >
                <span>{link.label}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// 5. HOTEL RESEARCH
export const HotelResearchView: React.FC<{ activePlan: TravelPlanData | null }> = ({
  activePlan,
}) => {
  const [destination, setDestination] = useState(
    activePlan?.parsedRequest.destination || 'Kyoto, Japan'
  );
  const [budgetAmount, setBudgetAmount] = useState(
    activePlan?.parsedRequest.budgetAmount || 3000
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hotels, setHotels] = useState<HotelResearch | null>(
    activePlan?.hotelResearch || null
  );

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/agents/hotels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination,
          budgetAmount,
          durationDays: activePlan?.parsedRequest.durationDays || 5,
          currency: activePlan?.parsedRequest.currency || 'USD',
          travelMode: activePlan?.parsedRequest.travelMode || 'couple',
          startDate: activePlan?.parsedRequest.startDate || new Date().toISOString().slice(0, 10),
          endDate: activePlan?.parsedRequest.endDate || new Date().toISOString().slice(0, 10),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Hotel research failed.');
      setHotels(json as HotelResearch);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to research hotels.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="aspect-[4/3] lg:aspect-auto lg:h-full">
          <ResilientImage
            src="/src/assets/images/hotel_boutique_suite_1796177011348.jpg"
            alt="Boutique hotel suite with sunlit terrace"
          />
        </div>
        <form onSubmit={handleSearch} className="lg:col-span-2 p-6 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Hotel & Neighborhood Research Agent
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Identifies strategic neighborhoods near transit and landmarks, plus reference property tiers with direct booking verification links.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Destination"
              className="px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
            <input
              type="number"
              value={budgetAmount}
              onChange={(e) => setBudgetAmount(Number(e.target.value) || 2000)}
              placeholder="Total trip budget"
              className="px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 tabular-nums"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Hotel className="w-4 h-4" />}
              <span>Research Stays</span>
            </button>
          </div>
          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
        </form>
      </div>

      {hotels && (
        <div className="space-y-6">
          <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
            <span className="font-semibold">Reference Pricing Disclaimer:</span>{' '}
            {hotels.providerNote}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {hotels.recommendedNeighborhoods.map((nb, idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4"
              >
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {nb.name}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{nb.vibe}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                  Transit: {nb.transitAccess}
                </p>
              </div>
            ))}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Established Property Options
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {hotels.options.map((opt, idx) => (
                <div
                  key={idx}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {opt.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {opt.neighborhood} · {opt.category} · {opt.ratingDisplay}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      {opt.proximityNote}
                    </p>
                    {opt.amenities.length > 0 && (
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {opt.amenities.join(' · ')}
                      </div>
                    )}
                  </div>
                  <div className="sm:text-right shrink-0">
                    <div className="text-sm font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      {opt.estimatedNightlyRange}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Estimated reference band
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Check live room rates:
              </span>
              {hotels.externalSearchLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40 whitespace-nowrap"
                >
                  <span>{link.label}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// 8. WEATHER INFORMATION
export const WeatherInformationView: React.FC<{ activePlan: TravelPlanData | null }> = ({
  activePlan,
}) => {
  const [destination, setDestination] = useState(
    activePlan?.parsedRequest.destination || 'Tokyo, Japan'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [weather, setWeather] = useState<WeatherResearch | null>(
    activePlan?.weatherResearch || null
  );
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  const handleFetchWeather = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/agents/weather', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination,
          startDate: activePlan?.parsedRequest.startDate || new Date().toISOString().slice(0, 10),
          endDate: activePlan?.parsedRequest.endDate || new Date().toISOString().slice(0, 10),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Weather lookup failed.');
      setWeather(json as WeatherResearch);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Weather request failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleFetchWeather}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4"
      >
        <div className="flex-1">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Weather Research Agent (Live Open-Meteo)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Fetches live 14-day meteorological data and generates climate preparation and packing checklists.
          </p>
          <input
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="City name (e.g. Zurich, Switzerland)"
            className="mt-3 w-full max-w-md px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
          />
          {error && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>}
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <CloudRain className="w-4 h-4" />
          )}
          <span>Check Live Forecast</span>
        </button>
      </form>

      {weather && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {weather.locationLabel}
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {weather.dataSource === 'open_meteo_live'
                  ? 'Live Open-Meteo Telemetry'
                  : 'Seasonal Guidance'}
              </span>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {weather.summary}
            </p>
            {weather.recommendedDatesNote && (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {weather.recommendedDatesNote}
              </p>
            )}

            {weather.forecastDays.length > 0 && (
              <div className="overflow-x-auto pt-2">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-2 pr-4 font-medium">Date</th>
                      <th className="py-2 pr-4 font-medium">Condition</th>
                      <th className="py-2 pr-4 font-medium text-right">High / Low</th>
                      <th className="py-2 pr-4 font-medium text-right">Precip</th>
                      <th className="py-2 font-medium text-right">Wind</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {weather.forecastDays.map((d) => (
                      <tr key={d.date}>
                        <td className="py-2.5 pr-4 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {d.date}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-700 dark:text-slate-300">
                          {d.condition}
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {d.tempMaxC}° / {d.tempMinC}°C
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {d.precipProbability}% ({d.precipitationMm}mm)
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {d.windMaxKmh} km/h
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
                Preparation Advice
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                {weather.preparationAdvice.map((tip, idx) => (
                  <li key={idx}>• {tip}</li>
                ))}
              </ul>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2.5">
                Interactive Packing Checklist
              </h3>
              <div className="space-y-2">
                {weather.packingChecklist.map((item) => {
                  const checked = Boolean(checkedItems[item]);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() =>
                        setCheckedItems((prev) => ({ ...prev, [item]: !prev[item] }))
                      }
                      className="w-full flex items-center gap-2.5 text-left text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          checked
                            ? 'bg-blue-700 border-blue-700 text-white'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </span>
                      <span className={checked ? 'line-through opacity-60' : ''}>{item}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// 9. LOCAL EXPERIENCES
export const LocalExperiencesView: React.FC<{ activePlan: TravelPlanData | null }> = ({
  activePlan,
}) => {
  const [destination, setDestination] = useState(
    activePlan?.parsedRequest.destination || 'Kyoto, Japan'
  );
  const [interests, setInterests] = useState(
    activePlan?.parsedRequest.preferences.join(', ') || 'street food, craft workshops, historic alleys'
  );
  const [filterType, setFilterType] = useState<string>('All');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<LocalExperiencesResult | null>(
    activePlan?.localExperiences || null
  );

  const handleDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/agents/experiences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination,
          preferences: interests
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          travelMode: activePlan?.parsedRequest.travelMode || 'solo',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Discovery failed.');
      setData(json as LocalExperiencesResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to discover local experiences.');
    } finally {
      setLoading(false);
    }
  };

  const types = ['All', 'Dining', 'Culture', 'Neighborhood', 'Outdoor', 'Workshop'];
  const filteredExperiences =
    data?.experiences.filter((exp) => filterType === 'All' || exp.type === filterType) || [];

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleDiscover}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
      >
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Local Experience Agent
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Combines OpenStreetMap nearby landmarks with grounded local dining, cultural workshops, and neighborhood walks.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="Destination"
            className="px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
          />
          <input
            type="text"
            value={interests}
            onChange={(e) => setInterests(e.target.value)}
            placeholder="Interests (food, pottery, jazz...)"
            className="px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>Discover Local Life</span>
          </button>
        </div>
        {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
      </form>

      {data && (
        <div className="space-y-6">
          {data.culinaryHighlights.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
                <Utensils className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                <span>Culinary Specialties to Seek Out</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {data.culinaryHighlights.join(' · ')}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit">
            {types.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterType(t)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  filterType === t
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredExperiences.map((exp, idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-3"
              >
                <div>
                  <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {exp.name}
                  </h4>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {exp.type} · {exp.area} · {exp.priceTier}
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 mt-2 leading-relaxed">
                    {exp.description}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                    Why recommended: {exp.whyRecommended}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <a
                    href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(
                      exp.mapQuery || `${exp.name} ${destination}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>View Location on OpenStreetMap</span>
                  </a>
                </div>
              </div>
            ))}
          </div>

          {data.osmNearbySpots && data.osmNearbySpots.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                OpenStreetMap Verified Nearby Points of Interest
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs text-slate-600 dark:text-slate-400">
                {data.osmNearbySpots.map((spot, i) => (
                  <div key={i} className="truncate">
                    • {spot.name} ({spot.type})
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
