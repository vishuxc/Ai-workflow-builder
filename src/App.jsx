import React, { useState } from 'react';
import Navbar from './components/Navbar';
import QuotaMeter from './components/QuotaMeter';
import PermissionBadge from './components/PermissionBadge';
import WorkflowList from './components/WorkflowList';
import WorkflowBuilder from './components/WorkflowBuilder';
import ExecutionVisualizer from './components/ExecutionVisualizer';
import ScenarioTester from './components/ScenarioTester';

export default function App() {
  const [activeTab, setActiveTab] = useState('workflows');
  const [selectedRunId, setSelectedRunId] = useState('run_1');

  const handleSelectRun = (runId) => {
    setSelectedRunId(runId);
    setActiveTab('execution');
  };

  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-100 flex flex-col font-sans">
      
      {/* Navigation Header */}
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Quota & Permission Overview */}
        <QuotaMeter />
        <PermissionBadge />

        {/* Tab Views */}
        {activeTab === 'workflows' && (
          <WorkflowList
            onSelectRun={handleSelectRun}
            onOpenBuilder={() => setActiveTab('builder')}
          />
        )}

        {activeTab === 'builder' && (
          <WorkflowBuilder onClose={() => setActiveTab('workflows')} />
        )}

        {activeTab === 'execution' && (
          <ExecutionVisualizer runId={selectedRunId} />
        )}

        {activeTab === 'scenario' && (
          <ScenarioTester />
        )}

      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 py-6 text-center text-xs text-slate-500 bg-[#080b12]">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>AI Agent Workflow Builder — Nhost + Hasura + PostgreSQL + GraphQL</span>
          <span>Location: <code className="text-slate-400 font-mono">D:\ai-agent-workflow-builder</code></span>
        </div>
      </footer>

    </div>
  );
}
