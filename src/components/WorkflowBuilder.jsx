import React, { useState } from 'react';
import { useOrgRole } from '../context/OrgRoleContext';
import { STEP_TYPE_CONFIGS } from './StepNodeCard';
import { Plus, Trash2, Lock, ShieldAlert, ArrowLeft, Bot, Globe, Database, Bell, GitFork, Check } from 'lucide-react';

export default function WorkflowBuilder({ onClose }) {
  const { currentUser, addStep, fetchGraphQL } = useOrgRole();
  const [name, setName] = useState('New Custom Agent Pipeline');
  const [description, setDescription] = useState('Automates multi-agent tasks with human approval check.');
  const [steps, setSteps] = useState([
    { id: '1', type: 'llm_call', name: 'LLM Task Classifier', config: { prompt: 'Classify incoming ticket urgency.' } },
    { id: '2', type: 'http_request', name: 'Verify Customer API', config: { url: 'https://jsonplaceholder.typicode.com/posts/1', method: 'GET' } },
    { id: '3', type: 'approval_gate', name: 'Executive Signoff', config: { required_role: 'editor' } }
  ]);
  const [triggerType, setTriggerType] = useState('manual');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleAddStep = (type) => {
    // Layer 2 Check: Restricted node types require 'owner' role!
    if ((type === 'db_write' || type === 'notify') && currentUser.role !== 'owner') {
      setError(`Layer 2 Security Block: Step type '${type}' reaches outside the sandbox. Only Organization Owners can add this step. Current role: '${currentUser.role}'.`);
      return;
    }

    setError(null);
    const newStep = {
      id: String(Date.now()),
      type,
      name: `New ${type.replace('_', ' ').toUpperCase()}`,
      config: type === 'llm_call' ? { prompt: 'Analyze payload context' } :
              type === 'http_request' ? { url: 'https://jsonplaceholder.typicode.com/posts/1', method: 'GET' } :
              type === 'conditional_branch' ? { condition: 'status == 200' } : {}
    };

    setSteps([...steps, newStep]);
  };

  const handleRemoveStep = (index) => {
    setSteps(steps.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (currentUser.role === 'viewer') {
      setError('Viewers cannot create workflows.');
      return;
    }

    // Layer 2 Check on Triggers: Webhook trigger creation requires 'owner' role!
    if (triggerType === 'webhook' && currentUser.role !== 'owner') {
      setError("Layer 2 Security Block: Creating Webhook triggers requires Organization Owner role.");
      return;
    }

    setSubmitting(true);
    try {
      // Create Workflow via GraphQL mutation
      const workflowId = `wf_${Date.now()}`;
      for (const step of steps) {
        await addStep(workflowId, step);
      }
      await fetchGraphQL();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="glass-panel rounded-2xl p-6 border border-slate-800 max-w-4xl mx-auto">
      <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-6">
        <div className="flex items-center space-x-3">
          <button onClick={onClose} className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-lg font-bold text-slate-100">Workflow Studio Builder</h2>
            <p className="text-xs text-slate-400">Configure multi-step agent node pipelines</p>
          </div>
        </div>
        <span className="px-3 py-1 bg-brand-500/10 text-brand-400 border border-brand-500/20 rounded-full text-xs font-semibold">
          Org: {currentUser.orgName} ({currentUser.role.toUpperCase()})
        </span>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ShieldAlert className="w-5 h-5 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-slate-400 hover:text-white">✕</button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        
        {/* Name & Description */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Workflow Title</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Trigger Type</label>
            <select
              value={triggerType}
              onChange={(e) => setTriggerType(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 focus:ring-2 focus:ring-brand-500 cursor-pointer"
            >
              <option value="manual">Manual (User Clicks Run)</option>
              <option value="webhook">
                {currentUser.role === 'owner' ? 'Inbound Webhook' : '🔒 Inbound Webhook (Owner Only)'}
              </option>
            </select>
          </div>
        </div>

        {/* Node Palette (Add Steps) */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-2">Add Step Node to Chain:</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {Object.entries(STEP_TYPE_CONFIGS).map(([type, cfg]) => {
              const Icon = cfg.icon;
              const isLocked = cfg.restricted && currentUser.role !== 'owner';

              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => handleAddStep(type)}
                  className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between ${
                    isLocked
                      ? 'bg-slate-900/50 border-slate-800 text-slate-500 opacity-60 cursor-not-allowed'
                      : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center space-x-2">
                    <Icon className="w-4 h-4 text-brand-400" />
                    <span className="text-xs font-medium">{cfg.label}</span>
                  </div>
                  {isLocked && <Lock className="w-3.5 h-3.5 text-purple-400" title="Owner Only" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Steps List */}
        <div>
          <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-3">Pipeline Node Sequence ({steps.length} Steps)</h3>
          <div className="space-y-3">
            {steps.map((st, idx) => (
              <div key={st.id} className="bg-slate-900 p-3 rounded-xl border border-slate-800 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <span className="w-6 h-6 rounded-full bg-slate-800 text-slate-300 text-xs font-bold flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-slate-200">{st.name}</h4>
                    <span className="text-[10px] font-mono text-slate-400 uppercase">{st.type}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveStep(idx)}
                  className="p-1.5 text-slate-500 hover:text-red-400 rounded-lg hover:bg-slate-800"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Submit */}
        <div className="flex justify-end space-x-3 pt-4 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || steps.length === 0}
            className="px-5 py-2 bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-brand-500/20"
          >
            {submitting ? 'Creating Workflow...' : 'Save & Publish Workflow'}
          </button>
        </div>

      </form>
    </div>
  );
}
