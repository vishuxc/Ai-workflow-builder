import React, { useState } from 'react';
import { useOrgRole } from '../context/OrgRoleContext';
import StepNodeCard from './StepNodeCard';
import { Play, Copy, Check, Workflow, Globe, Zap, AlertCircle, ArrowRight, Eye, ShieldAlert } from 'lucide-react';

export default function WorkflowList({ onSelectRun, onOpenBuilder }) {
  const { graphqlData, currentUser, triggerRun, loading, error } = useOrgRole();
  const [triggeringId, setTriggeringId] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  if (loading && !graphqlData) {
    return (
      <div className="flex items-center justify-center p-12 text-slate-400">
        <Zap className="w-6 h-6 animate-spin text-brand-500 mr-2" />
        <span>Loading Workflows via Hasura GraphQL Engine...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass-panel p-6 rounded-2xl border-red-500/30 bg-red-500/10 text-red-400 text-sm">
        <AlertCircle className="w-5 h-5 inline mr-2 text-red-400" />
        <strong>GraphQL Layer 1 Access Error:</strong> {error}
      </div>
    );
  }

  const workflows = graphqlData?.workflows || [];

  const handleRun = async (workflowId) => {
    setTriggeringId(workflowId);
    setActionError(null);
    try {
      const result = await triggerRun(workflowId);
      onSelectRun(result.run_id);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setTriggeringId(null);
    }
  };

  const copyWebhook = (endpoint, triggerId) => {
    const fullUrl = `${window.location.origin}${endpoint}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedId(triggerId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 flex items-center space-x-2">
            <Workflow className="w-5 h-5 text-brand-500" />
            <span>Workflows in {currentUser.orgName}</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Scoped to Organization <code className="text-brand-400 font-mono">{currentUser.orgId}</code>.
            {currentUser.role === 'viewer' ? ' (Read-Only Mode: Run actions hidden)' : ''}
          </p>
        </div>

        {currentUser.role !== 'viewer' && (
          <button
            onClick={onOpenBuilder}
            className="px-4 py-2 bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-brand-500/20 transition-all flex items-center space-x-2"
          >
            <span>+ Create Workflow</span>
          </button>
        )}
      </div>

      {actionError && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-medium flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button onClick={() => setActionError(null)} className="text-slate-400 hover:text-white">✕</button>
        </div>
      )}

      {/* Workflow Cards */}
      <div className="grid grid-cols-1 gap-6">
        {workflows.map((wf) => {
          const webhookTrigger = wf.triggers.find(t => t.trigger_type === 'webhook');

          return (
            <div key={wf.id} className="glass-panel rounded-2xl p-6 border border-slate-800 hover:border-slate-700 transition-all">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4 pb-4 border-b border-slate-800">
                
                {/* Title & Description */}
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-base font-bold text-slate-100">{wf.name}</h3>
                    <span className="text-[10px] font-mono bg-slate-800 text-slate-400 px-2 py-0.5 rounded border border-slate-700">
                      ID: {wf.id}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">{wf.description}</p>
                </div>

                {/* Controls & Run Action */}
                <div className="flex items-center space-x-3">
                  
                  {/* Latest Run Status Badge */}
                  {wf.latest_run ? (
                    <button
                      onClick={() => onSelectRun(wf.latest_run.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 cursor-pointer transition-all ${
                        wf.latest_run.status === 'completed' ? 'badge-completed' :
                        wf.latest_run.status === 'paused' ? 'badge-paused' :
                        wf.latest_run.status === 'running' ? 'badge-running' : 'badge-failed'
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full bg-current animate-ping"></span>
                      <span>Run #{wf.latest_run.id.slice(-4)}: {wf.latest_run.status.toUpperCase()}</span>
                      <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </button>
                  ) : (
                    <span className="text-xs text-slate-500 italic">No runs yet</span>
                  )}

                  {/* Manual Run Button (Hidden for viewers!) */}
                  {currentUser.role !== 'viewer' ? (
                    <button
                      onClick={() => handleRun(wf.id)}
                      disabled={triggeringId === wf.id}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-md shadow-emerald-600/20 transition-all flex items-center space-x-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{triggeringId === wf.id ? 'Initializing...' : 'Run Workflow'}</span>
                    </button>
                  ) : (
                    <div className="px-3 py-1.5 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-400 text-xs font-medium flex items-center space-x-1.5" title="Run action disabled for Viewers">
                      <Eye className="w-3.5 h-3.5 text-amber-400" />
                      <span>View-Only Role</span>
                    </div>
                  )}

                </div>
              </div>

              {/* Webhook Endpoint Bar if trigger attached */}
              {webhookTrigger && (
                <div className="mb-4 bg-slate-950/80 p-2.5 rounded-xl border border-slate-800 flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2">
                    <Globe className="w-4 h-4 text-brand-400" />
                    <span className="text-slate-400">Webhook Endpoint:</span>
                    <code className="text-brand-300 font-mono text-[11px]">{webhookTrigger.config.endpoint}</code>
                  </div>
                  <button
                    onClick={() => copyWebhook(webhookTrigger.config.endpoint, webhookTrigger.id)}
                    className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] rounded-lg transition-all flex items-center space-x-1"
                  >
                    {copiedId === webhookTrigger.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedId === webhookTrigger.id ? 'Copied' : 'Copy Endpoint'}</span>
                  </button>
                </div>
              )}

              {/* Steps Flow Chain */}
              <div className="mt-4">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-3">
                  Step Pipeline Chain ({wf.steps.length} Nodes)
                </h4>
                <div className="space-y-1">
                  {wf.steps.map((step, idx) => (
                    <StepNodeCard key={step.id} step={step} isLast={idx === wf.steps.length - 1} />
                  ))}
                </div>
              </div>

            </div>
          );
        })}
      </div>

    </div>
  );
}
