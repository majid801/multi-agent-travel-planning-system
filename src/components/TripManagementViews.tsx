import React, { useEffect, useState } from 'react';
import {
  Archive,
  ArrowRightLeft,
  Check,
  CheckCircle2,
  Download,
  FileText,
  FolderOpen,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import type {
  AssistantMessageDoc,
  ItineraryActivity,
  ItineraryDay,
  TravelMode,
  TravelPlanData,
  TravelReportDoc,
  TripPlanDoc,
  UserProfileDoc,
} from '../types/travel.ts';
import { downloadTravelReportPdf } from '../utils/pdfReport.ts';

// 6. ITINERARY BUILDER
export const ItineraryBuilderView: React.FC<{
  activeTrip: TripPlanDoc | null;
  draftPlan: TravelPlanData | null;
  onUpdatePlanDays: (days: ItineraryDay[]) => Promise<void>;
  onNavigatePlanner: () => void;
}> = ({ activeTrip, draftPlan, onUpdatePlanDays, onNavigatePlanner }) => {
  const plan = activeTrip?.planData || draftPlan;
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [saving, setSaving] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newSlot, setNewSlot] = useState<'Morning' | 'Afternoon' | 'Evening'>('Afternoon');
  const [newHours, setNewHours] = useState(2);
  const [newCost, setNewCost] = useState(20);
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({});

  if (!plan) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          No Active Itinerary Selected
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Generate a trip in the AI Travel Planner or open a saved trip to customize day-by-day activities and document checklists.
        </p>
        <button
          type="button"
          onClick={onNavigatePlanner}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
        >
          Go to AI Travel Planner
        </button>
      </div>
    );
  }

  const days = plan.itineraryDays;
  const currentDay = days[Math.min(selectedDayIdx, Math.max(0, days.length - 1))];
  const isArchived = activeTrip?.status === 'archived';

  const handleAddActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !currentDay || isArchived) return;
    setSaving(true);
    try {
      const added: ItineraryActivity = {
        timeSlot: newSlot,
        title: newTitle.trim(),
        location: newLocation.trim() || currentDay.city,
        durationHours: Math.max(0.5, newHours),
        transitNote: 'Added manually by traveler',
        estimatedCost: Math.max(0, newCost),
        category: 'Custom',
        description: 'Custom itinerary activity.',
      };
      const updated = days.map((d, idx) =>
        idx === selectedDayIdx ? { ...d, activities: [...d.activities, added] } : d
      );
      await onUpdatePlanDays(updated);
      setNewTitle('');
      setNewLocation('');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveActivity = async (actIndex: number) => {
    if (!currentDay || isArchived) return;
    setSaving(true);
    try {
      const updated = days.map((d, idx) =>
        idx === selectedDayIdx
          ? { ...d, activities: d.activities.filter((_, i) => i !== actIndex) }
          : d
      );
      await onUpdatePlanDays(updated);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {plan.parsedRequest.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {plan.parsedRequest.startDate} to {plan.parsedRequest.endDate} ·{' '}
              {plan.parsedRequest.travelMode} mode ·{' '}
              {isArchived ? 'Archived (Read-only)' : 'Interactive Schedule Editor'}
            </p>
          </div>
          {saving && (
            <span className="inline-flex items-center gap-1.5 text-xs text-blue-700 dark:text-blue-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Saving changes...
            </span>
          )}
        </div>

        {/* Day Selector Tabs */}
        <div className="mt-4 flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit">
          {days.map((d, idx) => (
            <button
              key={d.dayNumber}
              type="button"
              onClick={() => setSelectedDayIdx(idx)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
                selectedDayIdx === idx
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Day {d.dayNumber}
            </button>
          ))}
        </div>

        {currentDay && (
          <div className="mt-6 space-y-5">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Day {currentDay.dayNumber}: {currentDay.theme}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {currentDay.date} · {currentDay.city} · {currentDay.paceNote}
              </p>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
              {currentDay.activities.map((act, idx) => (
                <div
                  key={idx}
                  className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-blue-700 dark:text-blue-400">
                      {act.timeSlot} · {act.category} ·{' '}
                      <span className="font-mono tabular-nums">{act.durationHours}h</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {act.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {act.location} · {act.transitNote}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 pt-1 leading-relaxed">
                      {act.description}
                    </p>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                    <span className="text-xs font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      Est. {act.estimatedCost} {plan.budgetBreakdown.currency}
                    </span>
                    {!isArchived && (
                      <button
                        type="button"
                        onClick={() => handleRemoveActivity(idx)}
                        className="text-xs text-slate-400 hover:text-red-600 dark:hover:text-red-400 inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {!isArchived && (
              <form
                onSubmit={handleAddActivity}
                className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl space-y-3"
              >
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Add Activity to Day {currentDay.dayNumber}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  <select
                    value={newSlot}
                    onChange={(e) =>
                      setNewSlot(e.target.value as 'Morning' | 'Afternoon' | 'Evening')
                    }
                    className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Morning">Morning</option>
                    <option value="Afternoon">Afternoon</option>
                    <option value="Evening">Evening</option>
                  </select>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Activity title"
                    required
                    className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    placeholder="Neighborhood or venue"
                    className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                  />
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={0.5}
                      step={0.5}
                      value={newHours}
                      onChange={(e) => setNewHours(Number(e.target.value) || 1)}
                      title="Hours"
                      className="w-1/2 px-2.5 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 tabular-nums"
                    />
                    <input
                      type="number"
                      min={0}
                      value={newCost}
                      onChange={(e) => setNewCost(Number(e.target.value) || 0)}
                      title="Est Cost"
                      className="w-1/2 px-2.5 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 tabular-nums"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Stop</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Document Checklist */}
      {plan.documentChecklist.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Travel Document & Preparation Checklist
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {plan.documentChecklist.map((docItem) => {
              const checked = Boolean(checkedDocs[docItem.item]);
              return (
                <button
                  key={docItem.item}
                  type="button"
                  onClick={() =>
                    setCheckedDocs((prev) => ({ ...prev, [docItem.item]: !prev[docItem.item] }))
                  }
                  className="w-full py-3 flex items-start gap-3 text-left"
                >
                  <span
                    className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                      checked
                        ? 'bg-blue-700 border-blue-700 text-white'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3" />}
                  </span>
                  <div>
                    <div
                      className={`text-xs font-medium text-slate-900 dark:text-slate-100 ${
                        checked ? 'line-through opacity-60' : ''
                      }`}
                    >
                      {docItem.item} ·{' '}
                      <span className="text-slate-500 dark:text-slate-400">
                        {docItem.required ? 'Required' : 'Recommended'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {docItem.notes}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

// 7. BUDGET PLANNER & LIVE CURRENCY CONVERTER
export const BudgetPlannerView: React.FC<{
  activePlan: TravelPlanData | null;
}> = ({ activePlan }) => {
  const budget = activePlan?.budgetBreakdown || null;

  const [fxFrom, setFxFrom] = useState(budget?.currency || 'USD');
  const [fxTo, setFxTo] = useState(budget?.currency === 'EUR' ? 'USD' : 'EUR');
  const [fxAmount, setFxAmount] = useState(budget?.totalEstimatedCost || 1000);
  const [fxResult, setFxResult] = useState<{
    convertedAmount: number;
    rate: number;
    date: string;
    live: boolean;
  } | null>(null);
  const [fxLoading, setFxLoading] = useState(false);

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    setFxLoading(true);
    try {
      const res = await fetch(
        `/api/currency/convert?from=${encodeURIComponent(fxFrom)}&to=${encodeURIComponent(
          fxTo
        )}&amount=${encodeURIComponent(fxAmount)}`
      );
      const json = await res.json();
      setFxResult(json);
    } finally {
      setFxLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {budget ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Budget Management Agent Ledger
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {budget.disclaimer}
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Estimated Total vs Target
              </div>
              <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {budget.totalEstimatedCost.toLocaleString()} /{' '}
                {budget.targetBudget.toLocaleString()} {budget.currency}
              </div>
              <div
                className={`text-xs font-medium mt-0.5 ${
                  budget.withinBudget
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {budget.withinBudget
                  ? `Under target by ${Math.abs(budget.variance).toLocaleString()} ${budget.currency}`
                  : `Over target by ${Math.abs(budget.variance).toLocaleString()} ${budget.currency}`}
              </div>
            </div>
          </div>

          {/* Visual Category Distribution Bars */}
          <div className="space-y-3">
            {budget.categories.map((cat) => {
              const pct =
                budget.totalEstimatedCost > 0
                  ? Math.round((cat.estimatedAmount / budget.totalEstimatedCost) * 100)
                  : 0;
              return (
                <div key={cat.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {cat.category}
                    </span>
                    <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {cat.estimatedAmount.toLocaleString()} {budget.currency} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-700 dark:bg-blue-500 rounded-full"
                      style={{ width: `${Math.min(100, Math.max(2, pct))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Itemized Ledger Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-2.5 pr-4 font-medium">Expense Category</th>
                  <th className="py-2.5 pr-4 font-medium">Basis</th>
                  <th className="py-2.5 pr-4 font-medium">Notes</th>
                  <th className="py-2.5 font-medium text-right">Estimated ({budget.currency})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {budget.categories.map((cat) => (
                  <tr key={cat.category}>
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                      {cat.category}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 dark:text-slate-300 capitalize">
                      {cat.basis.replace(/_/g, ' ')}
                    </td>
                    <td className="py-3 pr-4 text-slate-500 dark:text-slate-400">{cat.notes}</td>
                    <td className="py-3 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      {cat.estimatedAmount.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {budget.savingsRecommendations.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Budget Optimization Suggestions
              </h3>
              <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                {budget.savingsRecommendations.map((tip, idx) => (
                  <li key={idx}>• {tip}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Generate or select a trip to view its multi-category budget breakdown. You can still use the live ECB currency converter below.
        </div>
      )}

      {/* Live ECB Currency Converter */}
      <form
        onSubmit={handleConvert}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
      >
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Live Currency Converter (Frankfurter ECB Feed)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Convert estimated trip costs using real European Central Bank reference rates.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="number"
            min={0}
            step="any"
            value={fxAmount}
            onChange={(e) => setFxAmount(Number(e.target.value) || 0)}
            className="px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 tabular-nums"
          />
          <select
            value={fxFrom}
            onChange={(e) => setFxFrom(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
          >
            {['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'SGD', 'INR'].map((c) => (
              <option key={c} value={c}>
                From {c}
              </option>
            ))}
          </select>
          <select
            value={fxTo}
            onChange={(e) => setFxTo(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
          >
            {['EUR', 'USD', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'SGD', 'INR'].map((c) => (
              <option key={c} value={c}>
                To {c}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={fxLoading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
          >
            {fxLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ArrowRightLeft className="w-4 h-4" />
            )}
            <span>Convert</span>
          </button>
        </div>

        {fxResult && (
          <div className="pt-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {fxAmount.toLocaleString()} {fxFrom} ={' '}
            <span className="font-semibold text-blue-700 dark:text-blue-400">
              {fxResult.convertedAmount.toLocaleString()} {fxTo}
            </span>{' '}
            <span className="text-xs font-sans text-slate-500 dark:text-slate-400">
              (Rate: {fxResult.rate.toFixed(4)}
              {fxResult.date ? ` · ECB ${fxResult.date}` : ''})
            </span>
          </div>
        )}
      </form>
    </div>
  );
};

// 10. AI TRAVEL ASSISTANT
export const TravelAssistantView: React.FC<{
  activeTrip: TripPlanDoc | null;
  draftPlan: TravelPlanData | null;
  messages: AssistantMessageDoc[];
  isAuthenticated: boolean;
  onPersistMessage: (role: 'user' | 'assistant', content: string, hasUpdate?: boolean) => Promise<void>;
  onApplyProposedItinerary: (days: ItineraryDay[]) => Promise<void>;
}> = ({
  activeTrip,
  draftPlan,
  messages,
  isAuthenticated,
  onPersistMessage,
  onApplyProposedItinerary,
}) => {
  const plan = activeTrip?.planData || draftPlan;
  const [localMessages, setLocalMessages] = useState<
    Array<{ role: 'user' | 'assistant'; content: string }>
  >([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [pendingProposal, setPendingProposal] = useState<{
    days: ItineraryDay[];
    summary: string;
  } | null>(null);
  const [error, setError] = useState('');

  const displayMessages =
    activeTrip && isAuthenticated
      ? messages.map((m) => ({ role: m.role, content: m.content }))
      : localMessages;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;
    setInput('');
    setError('');
    setLoading(true);

    if (activeTrip && isAuthenticated) {
      await onPersistMessage('user', text, false);
    } else {
      setLocalMessages((prev) => [...prev, { role: 'user', content: text }]);
    }

    try {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: displayMessages.slice(-8),
          tripContext: plan
            ? {
                title: plan.parsedRequest.title,
                destination: plan.parsedRequest.destination,
                durationDays: plan.parsedRequest.durationDays,
                currency: plan.budgetBreakdown.currency,
                budgetAmount: plan.budgetBreakdown.targetBudget,
                travelMode: plan.parsedRequest.travelMode,
                itineraryDays: plan.itineraryDays,
                budgetTotal: plan.budgetBreakdown.totalEstimatedCost,
              }
            : undefined,
        }),
      });
      const json = (await res.json()) as {
        reply?: string;
        proposedItineraryDays?: ItineraryDay[];
        changeSummary?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || 'Assistant failed.');

      const replyText = json.reply || 'Updated guidance generated.';
      const hasUpdate = Boolean(json.proposedItineraryDays?.length);
      if (hasUpdate && json.proposedItineraryDays) {
        setPendingProposal({
          days: json.proposedItineraryDays,
          summary: json.changeSummary || 'Proposed itinerary adjustment ready.',
        });
      }

      if (activeTrip && isAuthenticated) {
        await onPersistMessage('assistant', replyText, hasUpdate);
      } else {
        setLocalMessages((prev) => [...prev, { role: 'assistant', content: replyText }]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assistant error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col h-[640px]">
      <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            AI Travel Assistant Agent
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {plan
              ? `Context: ${plan.parsedRequest.title} (${plan.parsedRequest.durationDays} days)`
              : 'Ask general travel questions or select a trip to modify itineraries in context'}
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {displayMessages.length === 0 && (
          <div className="text-center py-12 space-y-3">
            <MessageSquare className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
              Ask why an itinerary order was chosen, request rainy-day indoor swaps, or ask for alternative neighborhoods.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {[
                'Make Day 2 more relaxed with indoor museum options',
                'Suggest local transit passes for this itinerary',
                'How can I trim 15% from this trip budget?',
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setInput(suggestion)}
                  className="px-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {displayMessages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[80%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-blue-700 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}

        {pendingProposal && activeTrip?.status !== 'archived' && (
          <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-blue-900 dark:text-blue-200">
                Proposed Itinerary Update Ready
              </div>
              <div className="text-xs text-blue-800 dark:text-blue-300 mt-0.5">
                {pendingProposal.summary}
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                await onApplyProposedItinerary(pendingProposal.days);
                setPendingProposal(null);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Apply to Itinerary</span>
            </button>
          </div>
        )}

        {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
      </div>

      <form
        onSubmit={handleSend}
        className="p-4 border-t border-slate-200 dark:border-slate-800 flex gap-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about your itinerary, alternatives, or request a schedule modification..."
          className="flex-1 px-4 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span>Send</span>
        </button>
      </form>
    </div>
  );
};

// 11. SAVED TRIPS
export const SavedTripsView: React.FC<{
  trips: TripPlanDoc[];
  activeTrip: TripPlanDoc | null;
  isAuthenticated: boolean;
  onSignIn: () => void;
  onSelectTrip: (trip: TripPlanDoc) => void;
  onArchiveTrip: (tripId: string) => Promise<void>;
  onDeleteTrip: (tripId: string) => Promise<void>;
}> = ({
  trips,
  activeTrip,
  isAuthenticated,
  onSignIn,
  onSelectTrip,
  onArchiveTrip,
  onDeleteTrip,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'planned' | 'archived'>('all');

  if (!isAuthenticated) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-4">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Sign in to Access Saved Trips
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Connect your Google account to store multi-agent itineraries, budget ledgers, and travel history in Firestore.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  const filtered = trips.filter((t) => {
    const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
    const matchesQuery =
      !searchTerm.trim() ||
      t.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.destination.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesStatus && matchesQuery;
  });

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Filter saved trips by destination or title..."
          className="flex-1 min-w-[220px] px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
        />
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {(['all', 'planned', 'archived'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize whitespace-nowrap ${
                statusFilter === s
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No matching trips found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((trip) => (
            <div
              key={trip.id}
              className={`bg-white dark:bg-slate-900 border rounded-xl p-5 flex flex-col justify-between gap-4 ${
                activeTrip?.id === trip.id
                  ? 'border-blue-600 dark:border-blue-500'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {trip.title}
                  </h3>
                  <span className="text-xs font-medium capitalize text-slate-500 dark:text-slate-400">
                    {trip.status}
                  </span>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                  {trip.origin} → {trip.destinations.join(', ')} · {trip.startDate} to {trip.endDate}
                </div>
                <div className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 mt-2">
                  {trip.durationDays} days · Target {trip.budgetAmount.toLocaleString()}{' '}
                  {trip.currency} · Est.{' '}
                  {trip.planData.budgetBreakdown.totalEstimatedCost.toLocaleString()}{' '}
                  {trip.currency}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onSelectTrip(trip)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Open in Workspace</span>
                </button>
                <div className="flex items-center gap-3">
                  {trip.status !== 'archived' && (
                    <button
                      type="button"
                      onClick={() => onArchiveTrip(trip.id)}
                      className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      <span>Archive</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteTrip(trip.id)}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600 dark:hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// 12. DOWNLOADABLE REPORTS
export const DownloadableReportsView: React.FC<{
  activeTrip: TripPlanDoc | null;
  draftPlan: TravelPlanData | null;
  reports: TravelReportDoc[];
  isAuthenticated: boolean;
  onSaveReport: (trip: TripPlanDoc) => Promise<void>;
  onDeleteReport: (id: string) => Promise<void>;
}> = ({
  activeTrip,
  draftPlan,
  reports,
  isAuthenticated,
  onSaveReport,
  onDeleteReport,
}) => {
  const currentPlan = activeTrip?.planData || draftPlan;
  const [saving, setSaving] = useState(false);

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Travel Report Generator & PDF Exports
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Compile all multi-agent findings, daily itineraries, budget ledgers, checklists, and grounded citations into a downloadable PDF.
          </p>
        </div>

        {currentPlan && (
          <div className="flex flex-wrap items-center gap-2">
            {isAuthenticated && activeTrip && (
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  try {
                    await onSaveReport(activeTrip);
                  } finally {
                    setSaving(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{saving ? 'Archiving...' : 'Archive Snapshot'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                downloadTravelReportPdf(currentPlan.parsedRequest.title, currentPlan)
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Active Trip PDF</span>
            </button>
          </div>
        )}
      </div>

      {reports.length > 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {reports.map((rep) => (
            <div
              key={rep.id}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {rep.title}
                </h3>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {rep.destination} · {rep.durationDays} days · Est.{' '}
                  {rep.estimatedTotal.toLocaleString()} {rep.currency}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 line-clamp-2 max-w-2xl">
                  {rep.summary}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => downloadTravelReportPdf(rep.title, rep.reportSnapshot)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteReport(rep.id)}
                  className="p-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                  aria-label="Delete report"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          No archived report snapshots yet. Generate a trip and click Archive Snapshot or Download Active Trip PDF.
        </div>
      )}
    </div>
  );
};

// 13. SETTINGS
export const SettingsView: React.FC<{
  userProfile: UserProfileDoc | null;
  theme: 'light' | 'dark';
  onToggleTheme: (next: 'light' | 'dark') => void;
  onSaveProfile: (updates: Partial<UserProfileDoc>) => Promise<void>;
  isAuthenticated: boolean;
  onSignIn: () => void;
}> = ({
  userProfile,
  theme,
  onToggleTheme,
  onSaveProfile,
  isAuthenticated,
  onSignIn,
}) => {
  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [homeAirport, setHomeAirport] = useState(userProfile?.homeAirport || '');
  const [preferredCurrency, setPreferredCurrency] = useState(
    userProfile?.preferredCurrency || 'USD'
  );
  const [defaultTravelMode, setDefaultTravelMode] = useState<TravelMode>(
    userProfile?.defaultTravelMode || 'solo'
  );
  const [interestsStr, setInterestsStr] = useState(
    (userProfile?.interests || ['culture', 'food', 'architecture']).join(', ')
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [health, setHealth] = useState<{
    geminiConfigured?: boolean;
    amadeusConfigured?: boolean;
    weatherProvider?: string;
    fxProvider?: string;
    mapsOsmProvider?: string;
  } | null>(null);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName);
      setHomeAirport(userProfile.homeAirport || '');
      setPreferredCurrency(userProfile.preferredCurrency);
      setDefaultTravelMode(userProfile.defaultTravelMode);
      setInterestsStr((userProfile.interests || []).join(', '));
    }
  }, [userProfile]);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setHealth(d))
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSaveProfile({
        displayName,
        homeAirport,
        preferredCurrency,
        defaultTravelMode,
        theme,
        interests: interestsStr
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 12),
      });
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <form
        onSubmit={handleSave}
        className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Traveler Profile & Preferences
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Defaults are automatically pre-filled in the AI Travel Planner.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['light', 'dark'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onToggleTheme(t)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize whitespace-nowrap ${
                  theme === t
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t} Theme
              </button>
            ))}
          </div>
        </div>

        {!isAuthenticated ? (
          <div className="py-6 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Sign in with Google to save your traveler profile and default currency preferences to Firestore.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              Sign in with Google
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Display Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Home City / Airport
                </label>
                <input
                  type="text"
                  value={homeAirport}
                  onChange={(e) => setHomeAirport(e.target.value)}
                  placeholder="e.g. SFO or London"
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Preferred Currency
                </label>
                <select
                  value={preferredCurrency}
                  onChange={(e) => setPreferredCurrency(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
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
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Default Travel Mode
                </label>
                <select
                  value={defaultTravelMode}
                  onChange={(e) => setDefaultTravelMode(e.target.value as TravelMode)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                >
                  <option value="solo">Solo</option>
                  <option value="couple">Couple</option>
                  <option value="family">Family</option>
                  <option value="group">Group</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Default Travel Interests
              </label>
              <input
                type="text"
                value={interestsStr}
                onChange={(e) => setInterestsStr(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              {savedNotice ? (
                <span className="text-xs text-emerald-700 dark:text-emerald-400">
                  Preferences saved to Firestore.
                </span>
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
              >
                {saving ? 'Saving...' : 'Save Preferences'}
              </button>
            </div>
          </>
        )}
      </form>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Connected Integrations
        </h3>
        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          <div className="py-2.5 flex justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-400">Multi-Agent AI Engine</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {health?.geminiConfigured ? 'Configured' : 'Check Server Secret'}
            </span>
          </div>
          <div className="py-2.5 flex justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-400">Weather Telemetry</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {health?.weatherProvider || 'Open-Meteo'}
            </span>
          </div>
          <div className="py-2.5 flex justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-400">Currency Exchange</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {health?.fxProvider || 'Frankfurter ECB'}
            </span>
          </div>
          <div className="py-2.5 flex justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-400">Places & Landmarks</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {health?.mapsOsmProvider || 'OSM Overpass'}
            </span>
          </div>
          <div className="py-2.5 flex justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-400">Live GDS Flights</span>
            <span className="font-medium text-slate-900 dark:text-slate-100">
              {health?.amadeusConfigured ? 'Amadeus Connected' : 'Optional (External Links)'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
