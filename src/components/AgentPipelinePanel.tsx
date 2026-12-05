import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Loader2, Clock } from 'lucide-react';
import type { AgentLogEntry } from '../types/travel.ts';

interface AgentPipelinePanelProps {
  logs: AgentLogEntry[];
  activePhase: string;
  isRunning: boolean;
}

const ORDERED_AGENTS = [
  { id: 'planner', name: 'Travel Planner Agent', role: 'Request analysis & coordination' },
  { id: 'destination', name: 'Destination Research Agent', role: 'Culture, history & attractions' },
  { id: 'flights', name: 'Flight Research Agent', role: 'Corridors, carriers & search portals' },
  { id: 'hotels', name: 'Hotel Research Agent', role: 'Neighborhoods & lodging bands' },
  { id: 'weather', name: 'Weather Research Agent', role: 'Open-Meteo forecast & packing' },
  { id: 'experiences', name: 'Local Experience Agent', role: 'Dining, workshops & OSM POIs' },
  { id: 'itinerary', name: 'Itinerary Planning Agent', role: 'Clustered day-by-day schedule' },
  { id: 'budget', name: 'Budget Management Agent', role: 'Cost ledger & ECB FX rates' },
  { id: 'report', name: 'Travel Report Generator', role: 'Validation, checklists & brief' },
] as const;

export const AgentPipelinePanel: React.FC<AgentPipelinePanelProps> = ({
  logs,
  activePhase,
  isRunning,
}) => {
  const logMap = new Map(logs.map((l) => [l.agentId, l]));

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Multi-Agent Orchestration Pipeline
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {activePhase || 'Ready to coordinate specialized research agents'}
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
          {logs.filter((l) => l.status === 'completed').length} / {ORDERED_AGENTS.length} completed
        </div>
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
        {ORDERED_AGENTS.map((agent, idx) => {
          const entry = logMap.get(agent.id);
          const status = entry?.status || (isRunning ? 'pending' : 'pending');

          return (
            <div
              key={agent.id}
              className="px-5 py-3 flex items-start justify-between gap-4 text-sm"
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className="mt-0.5 text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500 w-5 shrink-0">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                    {agent.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {entry?.message || agent.role}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {typeof entry?.durationMs === 'number' && (
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {(entry.durationMs / 1000).toFixed(1)}s
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
                    status === 'completed'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : status === 'running'
                      ? 'text-blue-700 dark:text-blue-400'
                      : status === 'warning'
                      ? 'text-amber-700 dark:text-amber-400'
                      : status === 'error'
                      ? 'text-red-700 dark:text-red-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {status === 'completed' && <CheckCircle2 className="w-3.5 h-3.5" />}
                  {status === 'running' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {status === 'warning' && <AlertTriangle className="w-3.5 h-3.5" />}
                  {status === 'error' && <XCircle className="w-3.5 h-3.5" />}
                  {status === 'pending' && <Clock className="w-3.5 h-3.5" />}
                  <span>
                    {status === 'completed'
                      ? 'Done'
                      : status === 'running'
                      ? 'Running'
                      : status === 'warning'
                      ? 'Fallback'
                      : status === 'error'
                      ? 'Error'
                      : 'Queued'}
                  </span>
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
