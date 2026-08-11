import React, { useState, useEffect } from 'react';
import { useOrgRole } from '../context/OrgRoleContext';
import { CheckCircle2, Clock, PauseCircle, AlertTriangle, ShieldCheck, Zap, UserCheck, ShieldAlert, ArrowRight } from 'lucide-react';

export default function ExecutionVisualizer({ runId }) {
  const { currentUser, approvePausedStep, fetchGraphQL } = useOrgRole();
  const [runData, setRunData] = useState(null);
  const [approving, setApproving] = useState(false);
  const [approvalError, setApprovalError] = useState(null);

  // Subscribe to live WebSocket updates & fetch run details
  useEffect(() => {
    let ws;
    let isMounted = true;

    const fetchRunState = async () => {
      if (!runId) return;
      try {
        const res = await fetch('/graphql', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-hasura-user-id': currentUser.id,
            'x-hasura-org-id': currentUser.orgId
          },
          body: JSON.stringify({
            query: `
              query getRunDetails($run_id: String!) {
                step_runs(where: {workflow_run_id: {_eq: $run_id}}) {
                  id
                  status
                }
              }
            `,
            variables: { run_id: runId }
          })
        });
        const result = await res.json();
        if (result.data && isMounted) {
          setRunData({ run: result.data.run, steps: result.data.step_runs || [] });
        }
      } catch (e) {
        // Silent fallback
      }
    };

    fetchRunState();

    // Connect WebSocket via Vite proxy
    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/graphql-subscriptions`;
      ws = new WebSocket(wsUrl);
      
      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.runId === runId && isMounted) {
            setRunData({ run: payload.run, steps: payload.steps });
          }
        } catch (err) {
          console.error('Subscription parse error:', err);
        }
      };

      ws.onerror = (err) => {
        console.warn('WebSocket subscription notice: Polling active.');
      };
    } catch (err) {
      console.warn('WebSocket connection error. Polling active.');
    }

    // Interval Poll fallback to guarantee instant updates
    const interval = setInterval(fetchRunState, 1500);

    return () => {
      isMounted = false;
      if (ws && ws.readyState === WebSocket.OPEN) ws.close();
      clearInterval(interval);
    };
  }, [runId, currentUser]);

  if (!runId) {
    return (
      <div className="glass-panel p-12 rounded-2xl text-center text-slate-400">
        <Zap className="w-8 h-8 text-brand-500 mx-auto mb-3 animate-bounce" />
        <h3 className="text-base font-bold text-slate-200">No Workflow Run Selected</h3>
        <p className="text-xs text-slate-400 mt-1">Select a run from the Workflows tab or click "Run Workflow" to observe live step subscriptions.</p>
      </div>
    );
  }

  const run = runData?.run;
  const stepRuns = runData?.steps || [];

  const handleApprove = async (stepRunId) => {
    setApproving(true);
    setApprovalError(null);
    try {
      await approvePausedStep(stepRunId);
    } catch (err) {
      setApprovalError(err.message);
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Execution Header */}
      <div className="glass-panel rounded-2xl p-6 border border-slate-800 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-3">
              <h2 className="text-lg font-bold text-slate-100">Live Execution Subscription</h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-brand-500/20 text-brand-400 border border-brand-500/30">
                Run ID: {runId}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Subscribed to Hasura WebSocket Engine (<code className="text-emerald-400 font-mono">ws://localhost:5000/graphql-subscriptions</code>)
            </p>
          </div>

          {/* Status Badge */}
          {run && (
            <div className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center space-x-2 ${
              run.status === 'completed' ? 'badge-completed' :
              run.status === 'paused' ? 'badge-paused' :
              run.status === 'running' ? 'badge-running' : 'badge-failed'
            }`}>
              <span className="w-2.5 h-2.5 rounded-full bg-current animate-ping"></span>
              <span>Overall Run Status: {run.status}</span>
            </div>
          )}
        </div>
      </div>

      {approvalError && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-semibold flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ShieldAlert className="w-5 h-5 text-red-400 shrink-0" />
            <span>{approvalError}</span>
          </div>
          <button onClick={() => setApprovalError(null)} className="text-slate-400 hover:text-white">✕</button>
        </div>
      )}

      {/* Live Steps Stream */}
      <div className="space-y-4">
        {stepRuns.map((sr, idx) => {
          const isPausedGate = sr.status === 'paused';

          return (
            <div
              key={sr.id}
              className={`glass-panel p-5 rounded-2xl border transition-all ${
                isPausedGate ? 'border-amber-500/50 bg-amber-500/5' :
                sr.status === 'running' ? 'border-blue-500/50 shadow-lg shadow-blue-500/10' :
                sr.status === 'completed' ? 'border-emerald-500/30' : 'border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center space-x-3">
                  <span className="w-7 h-7 rounded-full bg-slate-800 text-slate-200 text-xs font-bold flex items-center justify-center border border-slate-700">
                    Step {idx + 1}
                  </span>
                  <div>
                    <h4 className="text-sm font-bold text-slate-100">Step Run {sr.id.slice(-6)}</h4>
                    <span className="text-[10px] text-slate-400 font-mono">Attempts: {sr.attempt_count}</span>
                  </div>
                </div>

                <span className={`px-3 py-1 rounded-full text-xs font-semibold uppercase ${
                  sr.status === 'completed' ? 'badge-completed' :
                  sr.status === 'paused' ? 'badge-paused' :
                  sr.status === 'running' ? 'badge-running' : 'badge-pending'
                }`}>
                  {sr.status}
                </span>
              </div>

              {/* Input / Output Code Block */}
              {sr.output && (
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 font-mono text-[11px] text-slate-300 overflow-x-auto">
                  <div className="text-slate-400 text-[10px] uppercase font-bold mb-1">Step Output Payload:</div>
                  <pre className="whitespace-pre-wrap">{JSON.stringify(sr.output, null, 2)}</pre>
                </div>
              )}

              {/* Paused Approval Gate Banner & Action Control */}
              {isPausedGate && (
                <div className="mt-4 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start space-x-3">
                    <PauseCircle className="w-6 h-6 text-amber-400 shrink-0 mt-0.5 animate-pulse" />
                    <div>
                      <h4 className="text-xs font-bold text-amber-200">Execution Paused at Approval Gate</h4>
                      <p className="text-xs text-amber-300/80 mt-0.5">
                        Mid-Execution Layer 2 Gating: Requires explicit Hasura Action signoff by an Organization Owner or Editor.
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => handleApprove(sr.id)}
                    disabled={approving}
                    className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-extrabold text-xs rounded-xl shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center space-x-2 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>{approving ? 'Verifying Approver Role...' : 'Approve & Resume Workflow'}</span>
                  </button>
                </div>
              )}

              {/* Approval Audit Trail */}
              {sr.approved_by && (
                <div className="mt-3 text-xs text-emerald-400 flex items-center space-x-2 bg-emerald-500/10 p-2 rounded-lg border border-emerald-500/20">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Approved by user <code className="font-mono text-white">{sr.approved_by}</code> at {new Date(sr.approved_at).toLocaleTimeString()}</span>
                </div>
              )}

            </div>
          );
        })}
      </div>

    </div>
  );
}
