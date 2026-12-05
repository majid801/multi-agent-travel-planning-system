import React, { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Compass,
  DollarSign,
  Download,
  FileText,
  Loader2,
  MapPin,
  Plane,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  AgentLogEntry,
  AppSection,
  SavedDestinationDoc,
  TravelMode,
  TravelPlanData,
  TravelReportDoc,
  TripPlanDoc,
  UserProfileDoc,
} from '../types/travel.ts';
import { AgentPipelinePanel } from './AgentPipelinePanel.tsx';
import { ResilientImage } from './ResilientImage.tsx';
import { downloadTravelReportPdf } from '../utils/pdfReport.ts';

interface DashboardViewProps {
  trips: TripPlanDoc[];
  savedDestinations: SavedDestinationDoc[];
  reports: TravelReportDoc[];
  activeTrip: TripPlanDoc | null;
  draftPlan: TravelPlanData | null;
  onSelectTrip: (trip: TripPlanDoc) => void;
  onNavigate: (section: AppSection) => void;
  onQuickLaunch: (prompt: string) => void;
  isAuthenticated: boolean;
  onSignIn: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  trips,
  savedDestinations,
  reports,
  activeTrip,
  draftPlan,
  onSelectTrip,
  onNavigate,
  onQuickLaunch,
  isAuthenticated,
  onSignIn,
}) => {
  const [quickPrompt, setQuickPrompt] = useState('');
  const currentPlan = activeTrip?.planData || draftPlan;

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPrompt.trim()) return;
    onQuickLaunch(quickPrompt.trim());
  };

  return (
    <div className="space-y-8">
      {/* Architectural Hero Banner */}
      <section className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[320px] flex items-end">
        <div className="absolute inset-0">
          <ResilientImage
            src="/src/assets/images/hero_travel_panorama_1796177007810.jpg"
            alt="Mediterranean coastal stone terrace at golden hour"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-slate-950/20" />
        </div>

        <div className="relative z-10 w-full p-6 md:p-10 max-w-4xl">
          <p className="text-xs font-medium tracking-wide text-blue-200 mb-2">
            Autonomous Multi-Agent Travel Workspace
          </p>
          <h1
            className="text-2xl md:text-4xl font-semibold text-white tracking-tight leading-tight max-w-2xl"
            style={{ textWrap: 'balance' }}
          >
            Research destinations, build clustered itineraries, and plan budgets with ten coordinated AI agents.
          </h1>

          <form
            onSubmit={handleQuickSubmit}
            className="mt-6 flex flex-col sm:flex-row gap-3 max-w-2xl"
          >
            <input
              type="text"
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              placeholder="Describe a trip, e.g. 6-day cultural trip to Kyoto and Nara from Seattle, $3,800 budget"
              className="flex-1 px-4 py-3 text-sm rounded-lg bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 border border-white/20 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              className="px-5 py-3 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <span>Launch Planner</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Saved Trips</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {trips.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {isAuthenticated ? 'Synced with Firestore' : 'Sign in to sync trips'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Bookmarked Places</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {savedDestinations.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Researched destinations
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Generated Reports</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {reports.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Archived PDF-ready briefs
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Active Trip Estimate</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {currentPlan
              ? `${currentPlan.budgetBreakdown.totalEstimatedCost.toLocaleString()} ${currentPlan.budgetBreakdown.currency}`
              : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {currentPlan
              ? `${currentPlan.parsedRequest.durationDays} days · ${currentPlan.parsedRequest.destination}`
              : 'No active plan loaded'}
          </div>
        </div>
      </section>

      {/* Active Workspace & Quick Links */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {currentPlan ? currentPlan.parsedRequest.title : 'Start Your Next Travel Plan'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {currentPlan
                  ? `${currentPlan.parsedRequest.origin} → ${currentPlan.parsedRequest.destinations.join(' / ')} · ${currentPlan.parsedRequest.startDate} to ${currentPlan.parsedRequest.endDate} · ${currentPlan.parsedRequest.travelMode} mode`
                  : 'Run the multi-agent planner or explore destinations, weather, and exchange rates.'}
              </p>
            </div>
            {currentPlan && (
              <button
                type="button"
                onClick={() =>
                  downloadTravelReportPdf(currentPlan.parsedRequest.title, currentPlan)
                }
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export PDF
              </button>
            )}
          </div>

          {currentPlan ? (
            <div className="mt-5 space-y-5">
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {currentPlan.reportSummary || currentPlan.destinationResearch.overview}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('itinerary')}
                  className="text-left p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-600 dark:hover:border-blue-500 transition-colors"
                >
                  <Calendar className="w-4 h-4 text-blue-700 dark:text-blue-400 mb-2" />
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Itinerary
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                    {currentPlan.itineraryDays.length} days planned
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('budget')}
                  className="text-left p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-600 dark:hover:border-blue-500 transition-colors"
                >
                  <DollarSign className="w-4 h-4 text-blue-700 dark:text-blue-400 mb-2" />
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Budget Ledger
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                    {currentPlan.budgetBreakdown.withinBudget ? 'Within target' : 'Above target'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('flights')}
                  className="text-left p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-600 dark:hover:border-blue-500 transition-colors"
                >
                  <Plane className="w-4 h-4 text-blue-700 dark:text-blue-400 mb-2" />
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Flights & Hotels
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {currentPlan.flightResearch.recommendedCarriers.length} carriers noted
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('assistant')}
                  className="text-left p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-600 dark:hover:border-blue-500 transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-blue-700 dark:text-blue-400 mb-2" />
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    AI Assistant
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Modify or ask questions
                  </div>
                </button>
              </div>
            </div>
          ) : (
            <div className="py-10 text-center space-y-4">
              <Compass className="w-10 h-10 text-slate-400 mx-auto" />
              <div className="max-w-md mx-auto">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Use the AI Travel Planner to coordinate destination research, Open-Meteo weather forecasts, route analysis, local experiences, and a day-by-day schedule.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('planner')}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  Open AI Travel Planner
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('destinations')}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  Explore Destinations
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Recent Saved Trips */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Recent Trips
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('saved-trips')}
              className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              View all
            </button>
          </div>

          {!isAuthenticated ? (
            <div className="py-8 text-center space-y-3 my-auto">
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Sign in with Google to save trips, bookmark destinations, and sync reports across sessions.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
              >
                Sign in with Google
              </button>
            </div>
          ) : trips.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 my-auto">
              No trips saved yet. Generate your first travel plan to store it here.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-2">
              {trips.slice(0, 5).map((trip) => (
                <button
                  key={trip.id}
                  type="button"
                  onClick={() => onSelectTrip(trip)}
                  className={`w-full text-left py-3 px-2 rounded-lg transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                    activeTrip?.id === trip.id ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {trip.title}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                      {trip.durationDays}d
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 truncate">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span className="truncate">{trip.destination}</span>
                    <span>·</span>
                    <span className="tabular-nums">
                      {trip.budgetAmount.toLocaleString()} {trip.currency}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface TravelPlannerViewProps {
  initialPrompt?: string;
  userProfile: UserProfileDoc | null;
  onPlanCompleted: (planData: TravelPlanData, prompt: string) => Promise<void>;
  onNavigate: (section: AppSection) => void;
  isAuthenticated: boolean;
  onSignIn: () => void;
}

export const TravelPlannerView: React.FC<TravelPlannerViewProps> = ({
  initialPrompt = '',
  userProfile,
  onPlanCompleted,
  onNavigate,
  isAuthenticated,
  onSignIn,
}) => {
  const defaultStart = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  })();

  const [prompt, setPrompt] = useState(
    initialPrompt ||
      'Plan a 5-day cultural and food-focused trip to Kyoto and Osaka with balanced pacing and local dining highlights.'
  );
  const [origin, setOrigin] = useState(userProfile?.homeAirport || 'San Francisco, USA');
  const [destination, setDestination] = useState('Kyoto, Japan');
  const [startDate, setStartDate] = useState(defaultStart);
  const [durationDays, setDurationDays] = useState(5);
  const [budgetAmount, setBudgetAmount] = useState(3500);
  const [currency, setCurrency] = useState(userProfile?.preferredCurrency || 'USD');
  const [travelMode, setTravelMode] = useState<TravelMode>(
    userProfile?.defaultTravelMode || 'couple'
  );
  const [preferencesText, setPreferencesText] = useState(
    (userProfile?.interests || ['culture', 'food', 'architecture']).join(', ')
  );

  const [isRunning, setIsRunning] = useState(false);
  const [activePhase, setActivePhase] = useState('');
  const [logs, setLogs] = useState<AgentLogEntry[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [completedPlan, setCompletedPlan] = useState<TravelPlanData | null>(null);

  const handleRunOrchestrator = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsRunning(true);
    setLogs([]);
    setCompletedPlan(null);
    setActivePhase('Connecting to Multi-Agent Orchestrator...');

    try {
      const response = await fetch('/api/planner/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          origin,
          destination,
          startDate,
          durationDays,
          budgetAmount,
          currency,
          travelMode,
          preferences: preferencesText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });

      if (!response.ok) {
        const errJson = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || `Server returned status ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Streaming response body unavailable.');
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let finalPlan: TravelPlanData | null = null;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() || '';

        for (const chunk of parts) {
          const line = chunk.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;

          const evt = JSON.parse(jsonStr) as {
            type: 'agent_update' | 'phase' | 'complete' | 'error';
            log?: AgentLogEntry;
            phase?: string;
            planData?: TravelPlanData;
            message?: string;
          };

          if (evt.type === 'phase' && evt.phase) {
            setActivePhase(evt.phase);
          } else if (evt.type === 'agent_update' && evt.log) {
            setLogs((prev) => {
              const idx = prev.findIndex((item) => item.agentId === evt.log!.agentId);
              if (idx >= 0) {
                const next = [...prev];
                next[idx] = evt.log!;
                return next;
              }
              return [...prev, evt.log!];
            });
          } else if (evt.type === 'error') {
            throw new Error(evt.message || 'Multi-agent execution error.');
          } else if (evt.type === 'complete' && evt.planData) {
            finalPlan = evt.planData;
            setCompletedPlan(evt.planData);
            setActivePhase('All agents completed and validated');
          }
        }
      }

      if (finalPlan) {
        await onPlanCompleted(finalPlan, prompt);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to run AI Travel Planner.');
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleRunOrchestrator}
          className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
        >
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Autonomous Multi-Agent Trip Planner
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Enter natural-language instructions and structured constraints. Independent agents run concurrently before itinerary synthesis and budget validation.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Natural-Language Travel Brief
            </label>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              placeholder="Describe your trip goals, pace, dietary needs, or multi-city stops..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Departure Origin
              </label>
              <input
                type="text"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Primary Destination(s)
              </label>
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                required
                className="w-full px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Duration (Days)
              </label>
              <input
                type="number"
                min={1}
                max={14}
                value={durationDays}
                onChange={(e) => setDurationDays(Number(e.target.value) || 5)}
                className="w-full px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Target Budget
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={100}
                  step={50}
                  value={budgetAmount}
                  onChange={(e) => setBudgetAmount(Number(e.target.value) || 1000)}
                  className="flex-1 px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 tabular-nums"
                />
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                >
                  {['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'CHF', 'SGD', 'INR', 'AED'].map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Travel Mode
              </label>
              <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(['solo', 'couple', 'family', 'group'] as TravelMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setTravelMode(mode)}
                    className={`py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                      travelMode === mode
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Interests & Preferences (comma-separated)
            </label>
            <input
              type="text"
              value={preferencesText}
              onChange={(e) => setPreferencesText(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              <span>
                {isAuthenticated
                  ? 'Results auto-save to your Firestore Trips workspace'
                  : 'Sign in with Google to save generated plans'}
              </span>
            </div>

            <button
              type="submit"
              disabled={isRunning}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              {isRunning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Orchestrating Agents...</span>
                </>
              ) : (
                <>
                  <span>Generate Travel Plan</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </form>

        <div className="xl:col-span-5">
          <AgentPipelinePanel logs={logs} activePhase={activePhase} isRunning={isRunning} />
        </div>
      </div>

      {completedPlan && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {completedPlan.parsedRequest.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {completedPlan.parsedRequest.startDate} to {completedPlan.parsedRequest.endDate} · Est. Total:{' '}
                <span className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200">
                  {completedPlan.budgetBreakdown.totalEstimatedCost.toLocaleString()}{' '}
                  {completedPlan.budgetBreakdown.currency}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isAuthenticated && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-3.5 py-2 text-xs font-medium text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40 whitespace-nowrap"
                >
                  Sign in to Save Trip
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('itinerary')}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                Open Itinerary Builder
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTravelReportPdf(completedPlan.parsedRequest.title, completedPlan)
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                Download PDF Report
              </button>
            </div>
          </div>

          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {completedPlan.reportSummary}
          </p>

          {completedPlan.validationNotes.length > 0 && (
            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-1.5">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Result Validation & Source Integrity Notes
              </div>
              <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                {completedPlan.validationNotes.map((note, idx) => (
                  <li key={idx}>• {note}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
