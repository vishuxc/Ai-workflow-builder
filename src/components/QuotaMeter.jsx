import React from 'react';
import { useOrgRole } from '../context/OrgRoleContext';
import { Activity, AlertTriangle, Database, Zap } from 'lucide-react';

export default function QuotaMeter() {
  const { graphqlData, currentUser } = useOrgRole();

  if (!graphqlData || !graphqlData.usage_stats) {
    return null;
  }

  const { quota_used, quota_limit, percentage_used, total_workflows, total_runs } = graphqlData.usage_stats;
  const isExhausted = quota_used >= quota_limit;

  return (
    <div className="glass-panel rounded-2xl p-4 mb-6 border border-slate-800 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        
        {/* Left Stats */}
        <div className="flex items-center space-x-4">
          <div className="w-12 h-12 rounded-xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center">
            <Activity className="w-6 h-6 text-brand-400" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="text-sm font-bold text-slate-100">
                {currentUser.orgName} — Quota & Usage
              </h3>
              <span className="px-2 py-0.5 text-[10px] font-mono bg-slate-800 text-slate-300 rounded border border-slate-700">
                Postgres View: org_usage_stats
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Workflows Active: <span className="text-slate-200 font-semibold">{total_workflows}</span> | Total Runs Executed: <span className="text-slate-200 font-semibold">{total_runs}</span>
            </p>
          </div>
        </div>

        {/* Meter Progress Bar */}
        <div className="flex-1 max-w-md">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-400 flex items-center space-x-1">
              <Zap className="w-3.5 h-3.5 text-brand-400" />
              <span>Monthly Call Quota</span>
            </span>
            <span className="font-mono text-slate-200 font-bold">
              {quota_used} / {quota_limit} calls ({percentage_used}%)
            </span>
          </div>

          <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden p-0.5 border border-slate-700/50">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isExhausted ? 'bg-red-500 animate-pulse' :
                percentage_used > 80 ? 'bg-amber-500' :
                'bg-gradient-to-r from-brand-500 to-indigo-400'
              }`}
              style={{ width: `${Math.min(percentage_used, 100)}%` }}
            />
          </div>
        </div>

        {/* Status Warning */}
        {isExhausted && (
          <div className="flex items-center space-x-2 bg-red-500/10 border border-red-500/30 text-red-400 px-3 py-1.5 rounded-xl text-xs font-semibold">
            <AlertTriangle className="w-4 h-4 text-red-400 animate-bounce" />
            <span>Quota Limit Exhausted!</span>
          </div>
        )}

      </div>
    </div>
  );
}
