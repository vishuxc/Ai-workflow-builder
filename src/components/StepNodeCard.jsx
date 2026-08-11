import React from 'react';
import { Bot, Globe, Database, Bell, GitFork, ShieldAlert, ArrowDown } from 'lucide-react';

export const STEP_TYPE_CONFIGS = {
  llm_call: {
    label: 'LLM Call',
    icon: Bot,
    color: 'from-purple-500/20 to-indigo-500/20 text-purple-400 border-purple-500/30',
    restricted: false
  },
  http_request: {
    label: 'HTTP Request',
    icon: Globe,
    color: 'from-blue-500/20 to-cyan-500/20 text-blue-400 border-blue-500/30',
    restricted: false
  },
  db_write: {
    label: 'DB Write',
    icon: Database,
    color: 'from-emerald-500/20 to-teal-500/20 text-emerald-400 border-emerald-500/30',
    restricted: true // Layer 2 Owner Only!
  },
  notify: {
    label: 'Notification',
    icon: Bell,
    color: 'from-amber-500/20 to-orange-500/20 text-amber-400 border-amber-500/30',
    restricted: true // Layer 2 Owner Only!
  },
  conditional_branch: {
    label: 'Conditional Branch',
    icon: GitFork,
    color: 'from-pink-500/20 to-rose-500/20 text-pink-400 border-pink-500/30',
    restricted: false
  },
  approval_gate: {
    label: 'Approval Gate',
    icon: ShieldAlert,
    color: 'from-red-500/20 to-amber-500/20 text-amber-400 border-amber-500/30',
    restricted: false
  }
};

export default function StepNodeCard({ step, isLast }) {
  const config = STEP_TYPE_CONFIGS[step.type] || STEP_TYPE_CONFIGS.llm_call;
  const Icon = config.icon;

  return (
    <div className="flex flex-col items-center w-full">
      <div className="node-card w-full rounded-xl p-4 bg-slate-900/90 border border-slate-800 relative group">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-3">
            <span className="w-6 h-6 rounded-full bg-slate-800 text-slate-300 text-xs font-mono font-bold flex items-center justify-center border border-slate-700">
              {step.step_order}
            </span>
            <div className={`p-1.5 rounded-lg bg-gradient-to-r ${config.color} border`}>
              <Icon className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-100">{step.name}</h4>
              <span className="text-[10px] text-slate-400 font-mono uppercase">{step.type}</span>
            </div>
          </div>

          {/* Layer 2 Warning Tag for Privileged Nodes */}
          {config.restricted && (
            <span className="px-2 py-0.5 rounded text-[9px] font-semibold bg-purple-500/10 text-purple-400 border border-purple-500/30">
              Layer 2: Owner Only
            </span>
          )}
        </div>

        {/* Configuration Details Preview */}
        <div className="bg-slate-950/80 rounded-lg p-2.5 mt-2 border border-slate-800/80 font-mono text-[11px] text-slate-300 overflow-x-auto">
          {step.type === 'llm_call' && (
            <div>
              <span className="text-purple-400">Prompt: </span>
              <span className="text-slate-300">{step.config.prompt || 'Synthesize input context'}</span>
            </div>
          )}

          {step.type === 'http_request' && (
            <div className="flex items-center space-x-2">
              <span className="px-1.5 py-0.5 bg-blue-500/20 text-blue-300 rounded text-[10px]">{step.config.method || 'GET'}</span>
              <span className="text-slate-300 truncate">{step.config.url}</span>
            </div>
          )}

          {step.type === 'conditional_branch' && (
            <div>
              <span className="text-pink-400">Condition: </span>
              <code className="text-amber-300">{step.config.condition || 'status == 200'}</code>
            </div>
          )}

          {step.type === 'approval_gate' && (
            <div className="text-amber-400 font-sans text-xs">
              ⚠️ Pauses execution until Owner / Editor explicitly approves.
            </div>
          )}

          {step.type === 'db_write' && (
            <div className="text-emerald-400 font-sans text-xs">
              💾 Writes execution payload into PostgreSQL table <code className="text-slate-200">{step.config.table || 'db_write_records'}</code>.
            </div>
          )}

          {step.type === 'notify' && (
            <div className="text-amber-400 font-sans text-xs">
              🔔 Triggers Slack alert notification to <code className="text-slate-200">{step.config.channel || '#alerts'}</code>.
            </div>
          )}
        </div>

      </div>

      {/* Downward Connector Arrow if not last node */}
      {!isLast && (
        <div className="my-1.5 flex flex-col items-center">
          <div className="w-0.5 h-4 bg-slate-700"></div>
          <ArrowDown className="w-3.5 h-3.5 text-slate-500 -mt-1" />
        </div>
      )}
    </div>
  );
}
