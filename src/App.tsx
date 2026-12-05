import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Bookmark,
  Calendar,
  CloudRain,
  Compass,
  DollarSign,
  FileText,
  FolderOpen,
  Hotel,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plane,
  Settings,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { auth, signInWithGoogle, signOutUser } from './firebase.ts';
import {
  appendTripMessage,
  createTripPlan,
  deleteSavedDestination,
  deleteTravelReport,
  deleteTripPlan,
  ensureUserProfile,
  saveDestinationBookmark,
  saveTravelReportRecord,
  subscribeSavedDestinations,
  subscribeTravelReports,
  subscribeTripMessages,
  subscribeUserTrips,
  updateTripPlan,
  updateUserProfile,
} from './services/firestoreService.ts';
import type {
  AppSection,
  AssistantMessageDoc,
  ItineraryDay,
  SavedDestinationDoc,
  TravelPlanData,
  TravelReportDoc,
  TripPlanDoc,
  UserProfileDoc,
} from './types/travel.ts';
import { DashboardView, TravelPlannerView } from './components/PlannerWorkspace.tsx';
import {
  DestinationExplorerView,
  FlightResearchView,
  HotelResearchView,
  LocalExperiencesView,
  WeatherInformationView,
} from './components/ResearchViews.tsx';
import {
  BudgetPlannerView,
  DownloadableReportsView,
  ItineraryBuilderView,
  SavedTripsView,
  SettingsView,
  TravelAssistantView,
} from './components/TripManagementViews.tsx';

interface NavGroup {
  label: string;
  items: Array<{ id: AppSection; label: string; icon: React.ComponentType<{ className?: string }> }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Planning',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'planner', label: 'AI Travel Planner', icon: Sparkles },
      { id: 'itinerary', label: 'Itinerary Builder', icon: Calendar },
      { id: 'budget', label: 'Budget Planner', icon: DollarSign },
    ],
  },
  {
    label: 'Research Agents',
    items: [
      { id: 'destinations', label: 'Destination Explorer', icon: Compass },
      { id: 'flights', label: 'Flight Research', icon: Plane },
      { id: 'hotels', label: 'Hotel Research', icon: Hotel },
      { id: 'weather', label: 'Weather Information', icon: CloudRain },
      { id: 'experiences', label: 'Local Experiences', icon: Bookmark },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { id: 'assistant', label: 'AI Travel Assistant', icon: MessageSquare },
      { id: 'saved-trips', label: 'Saved Trips', icon: FolderOpen },
      { id: 'reports', label: 'Downloadable Reports', icon: FileText },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

const SECTION_TITLES: Record<AppSection, string> = {
  dashboard: 'Dashboard',
  planner: 'AI Travel Planner',
  destinations: 'Destination Explorer',
  flights: 'Flight Research',
  hotels: 'Hotel Research',
  itinerary: 'Itinerary Builder',
  budget: 'Budget Planner',
  weather: 'Weather Information',
  experiences: 'Local Experiences',
  assistant: 'AI Travel Assistant',
  'saved-trips': 'Saved Trips',
  reports: 'Downloadable Reports',
  settings: 'Settings',
};

export default function App() {
  const [section, setSection] = useState<AppSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileDoc | null>(null);

  const [trips, setTrips] = useState<TripPlanDoc[]>([]);
  const [savedDestinations, setSavedDestinations] = useState<SavedDestinationDoc[]>([]);
  const [reports, setReports] = useState<TravelReportDoc[]>([]);
  const [assistantMessages, setAssistantMessages] = useState<AssistantMessageDoc[]>([]);

  const [activeTripId, setActiveTripId] = useState<string | null>(null);
  const [draftPlan, setDraftPlan] = useState<TravelPlanData | null>(null);
  const [plannerSeedPrompt, setPlannerSeedPrompt] = useState('');
  const [notice, setNotice] = useState('');

  // Sync theme to document root
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        try {
          const profile = await ensureUserProfile(firebaseUser);
          setUserProfile(profile);
          if (profile.theme === 'dark' || profile.theme === 'light') {
            setTheme(profile.theme);
          }
        } catch (err) {
          console.error(err);
        }
      } else {
        setUserProfile(null);
        setTrips([]);
        setSavedDestinations([]);
        setReports([]);
        setAssistantMessages([]);
        setActiveTripId(null);
      }
    });
    return () => unsub();
  }, []);

  // Firestore Subscriptions (only attached when authReady && user)
  useEffect(() => {
    if (!authReady || !user) return;
    const unsubTrips = subscribeUserTrips(user.uid, (items) => {
      setTrips(items);
      setActiveTripId((prev) => {
        if (prev && items.some((t) => t.id === prev)) return prev;
        return items[0]?.id || null;
      });
    });
    const unsubDests = subscribeSavedDestinations(user.uid, setSavedDestinations);
    const unsubReports = subscribeTravelReports(user.uid, setReports);
    return () => {
      unsubTrips();
      unsubDests();
      unsubReports();
    };
  }, [authReady, user]);

  // Subcollection listener for active trip's assistant messages
  useEffect(() => {
    if (!authReady || !user || !activeTripId) {
      setAssistantMessages([]);
      return;
    }
    const unsub = subscribeTripMessages(user.uid, activeTripId, setAssistantMessages);
    return () => unsub();
  }, [authReady, user, activeTripId]);

  const activeTrip = trips.find((t) => t.id === activeTripId) || null;
  const activePlan = activeTrip?.planData || draftPlan;

  const showNotice = (text: string) => {
    setNotice(text);
    setTimeout(() => setNotice(''), 4000);
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Google Sign-In cancelled.');
    }
  };

  const handleToggleTheme = async (next: 'light' | 'dark') => {
    setTheme(next);
    if (user) {
      await updateUserProfile(user.uid, { theme: next });
    }
  };

  const handlePlanCompleted = async (planData: TravelPlanData, prompt: string) => {
    setDraftPlan(planData);
    if (user) {
      const saved = await createTripPlan(user.uid, planData, prompt);
      setActiveTripId(saved.id);
      showNotice(`Saved "${saved.title}" to your Trips workspace.`);
    } else {
      showNotice('Trip plan ready. Sign in with Google to persist it to Firestore.');
    }
  };

  const handleUpdateItineraryDays = async (days: ItineraryDay[]) => {
    if (activeTrip && user) {
      const updatedPlan: TravelPlanData = {
        ...activeTrip.planData,
        itineraryDays: days,
      };
      await updateTripPlan(activeTrip.id, { planData: updatedPlan });
      showNotice('Itinerary updated and saved.');
    } else if (draftPlan) {
      setDraftPlan({ ...draftPlan, itineraryDays: days });
      showNotice('Draft itinerary updated.');
    }
  };

  const navigateTo = (target: AppSection) => {
    setSection(target);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
        <div className="h-16 px-6 flex items-center border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap"
          >
            TravelMate AI
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="px-3 mb-2 text-xs font-medium text-slate-400 dark:text-slate-500">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateTo(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2 text-sm rounded-lg transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-medium'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800">
          {user ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                  {user.displayName || 'Traveler'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {user.email}
                </div>
              </div>
              <button
                type="button"
                onClick={signOutUser}
                title="Sign out"
                className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in with Google</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[82vw] bg-white dark:bg-slate-900 h-full flex flex-col border-r border-slate-200 dark:border-slate-800">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="text-base font-bold text-slate-900 dark:text-slate-100">
                TravelMate AI
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              {NAV_GROUPS.map((group) => (
                <div key={group.label}>
                  <div className="px-3 mb-1.5 text-xs font-medium text-slate-400">
                    {group.label}
                  </div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateTo(item.id)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-lg ${
                          section === item.id
                            ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-medium'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
              {SECTION_TITLES[section]}
            </div>
            {activeTrip && (
              <span className="hidden md:inline text-xs text-slate-500 dark:text-slate-400 truncate">
                / {activeTrip.title}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleToggleTheme(theme === 'light' ? 'dark' : 'light')}
              aria-label="Toggle color theme"
              className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {!user && (
              <button
                type="button"
                onClick={handleSignIn}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => navigateTo('planner')}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
            >
              New Trip Plan
            </button>
          </div>
        </header>

        {/* Active Trip Selector Strip (when multiple saved trips exist) */}
        {trips.length > 0 && section !== 'dashboard' && section !== 'planner' && (
          <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Active Trip Context
            </div>
            <select
              value={activeTripId || ''}
              onChange={(e) => setActiveTripId(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 max-w-xs"
            >
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.durationDays}d)
                </option>
              ))}
            </select>
          </div>
        )}

        {notice && (
          <div className="mx-4 lg:mx-8 mt-4 px-4 py-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-xs text-blue-900 dark:text-blue-200">
            {notice}
          </div>
        )}

        <main className="flex-1 p-4 lg:p-8 max-w-[1280px] w-full mx-auto">
          {section === 'dashboard' && (
            <DashboardView
              trips={trips}
              savedDestinations={savedDestinations}
              reports={reports}
              activeTrip={activeTrip}
              draftPlan={draftPlan}
              onSelectTrip={(t) => {
                setActiveTripId(t.id);
                navigateTo('itinerary');
              }}
              onNavigate={navigateTo}
              onQuickLaunch={(p) => {
                setPlannerSeedPrompt(p);
                navigateTo('planner');
              }}
              isAuthenticated={Boolean(user)}
              onSignIn={handleSignIn}
            />
          )}

          {section === 'planner' && (
            <TravelPlannerView
              initialPrompt={plannerSeedPrompt}
              userProfile={userProfile}
              onPlanCompleted={handlePlanCompleted}
              onNavigate={navigateTo}
              isAuthenticated={Boolean(user)}
              onSignIn={handleSignIn}
            />
          )}

          {section === 'destinations' && (
            <DestinationExplorerView
              activePlan={activePlan}
              savedDestinations={savedDestinations}
              isAuthenticated={Boolean(user)}
              onSaveDestination={async (input) => {
                if (!user) return;
                await saveDestinationBookmark(user.uid, input);
                showNotice(`Bookmarked "${input.name}" to Saved Destinations.`);
              }}
              onDeleteSavedDestination={async (id) => {
                await deleteSavedDestination(id);
                showNotice('Removed saved destination.');
              }}
              onPlanDestination={(dest) => {
                setPlannerSeedPrompt(`Plan a 5-day trip to ${dest} with cultural landmarks and local food.`);
                navigateTo('planner');
              }}
            />
          )}

          {section === 'flights' && <FlightResearchView activePlan={activePlan} />}
          {section === 'hotels' && <HotelResearchView activePlan={activePlan} />}
          {section === 'weather' && <WeatherInformationView activePlan={activePlan} />}
          {section === 'experiences' && <LocalExperiencesView activePlan={activePlan} />}

          {section === 'itinerary' && (
            <ItineraryBuilderView
              activeTrip={activeTrip}
              draftPlan={draftPlan}
              onUpdatePlanDays={handleUpdateItineraryDays}
              onNavigatePlanner={() => navigateTo('planner')}
            />
          )}

          {section === 'budget' && <BudgetPlannerView activePlan={activePlan} />}

          {section === 'assistant' && (
            <TravelAssistantView
              activeTrip={activeTrip}
              draftPlan={draftPlan}
              messages={assistantMessages}
              isAuthenticated={Boolean(user)}
              onPersistMessage={async (role, content, hasUpdate) => {
                if (user && activeTrip) {
                  await appendTripMessage(user.uid, activeTrip.id, role, content, hasUpdate);
                }
              }}
              onApplyProposedItinerary={handleUpdateItineraryDays}
            />
          )}

          {section === 'saved-trips' && (
            <SavedTripsView
              trips={trips}
              activeTrip={activeTrip}
              isAuthenticated={Boolean(user)}
              onSignIn={handleSignIn}
              onSelectTrip={(t) => {
                setActiveTripId(t.id);
                navigateTo('itinerary');
              }}
              onArchiveTrip={async (id) => {
                await updateTripPlan(id, { status: 'archived' });
                showNotice('Trip archived.');
              }}
              onDeleteTrip={async (id) => {
                await deleteTripPlan(id);
                showNotice('Trip deleted.');
              }}
            />
          )}

          {section === 'reports' && (
            <DownloadableReportsView
              activeTrip={activeTrip}
              draftPlan={draftPlan}
              reports={reports}
              isAuthenticated={Boolean(user)}
              onSaveReport={async (trip) => {
                if (!user) return;
                await saveTravelReportRecord(user.uid, trip);
                showNotice('Archived PDF-ready report snapshot.');
              }}
              onDeleteReport={async (id) => {
                await deleteTravelReport(id);
                showNotice('Report deleted.');
              }}
            />
          )}

          {section === 'settings' && (
            <SettingsView
              userProfile={userProfile}
              theme={theme}
              onToggleTheme={handleToggleTheme}
              onSaveProfile={async (updates) => {
                if (!user) return;
                await updateUserProfile(user.uid, updates);
                setUserProfile((prev) => (prev ? { ...prev, ...updates } : prev));
              }}
              isAuthenticated={Boolean(user)}
              onSignIn={handleSignIn}
            />
          )}
        </main>
      </div>
    </div>
  );
}
