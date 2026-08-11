import React from 'react';
import { useOrgRole } from '../context/OrgRoleContext';
import { ShieldCheck, User, Building, Zap, CheckCircle2, Lock } from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab }) {
  const { currentUser, setCurrentUser, PRESET_USERS } = useOrgRole();

  return (
    <header className="sticky top-0 z-50 glass-panel border-b border-slate-800 bg-[#0b0f19]/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Logo & Branding */}
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-indigo-400 p-0.5 shadow-lg shadow-brand-500/20">
              <div className="w-full h-full bg-dark-bg rounded-[10px] flex items-center justify-center">
                <Zap className="w-5 h-5 text-brand-500 fill-brand-500/20" />
              </div>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-extrabold text-lg bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-200 to-slate-400">
                  AI Agent Builder
                </span>
                <span className="px-2 py-0.5 text-[10px] font-mono uppercase bg-brand-500/10 text-brand-500 border border-brand-500/20 rounded-full font-bold">
                  Nhost + Hasura
                </span>
              </div>
              <p className="text-xs text-slate-400">2-Layer Permissions & Approval Gates Engine</p>
            </div>
          </div>

          {/* Nav Tabs */}
          <nav className="hidden md:flex items-center space-x-1 bg-slate-900/60 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => setActiveTab('workflows')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTab === 'workflows'
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              Workflows
            </button>
            <button
              onClick={() => setActiveTab('builder')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTab === 'builder'
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              Workflow Builder
            </button>
            <button
              onClick={() => setActiveTab('execution')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTab === 'execution'
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              Live Monitor
            </button>
            <button
              onClick={() => setActiveTab('scenario')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center space-x-1.5 ${
                activeTab === 'scenario'
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20'
                  : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/30'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Final Task Scenario</span>
            </button>
          </nav>

          {/* User / Org Context Switcher */}
          <div className="flex items-center space-x-3">
            <div className="flex flex-col items-end">
              <div className="flex items-center space-x-1.5 text-xs font-semibold text-slate-200">
                <Building className="w-3.5 h-3.5 text-brand-500" />
                <span>{currentUser.orgName}</span>
                <span className={`ml-1.5 px-2 py-0.5 rounded-full text-[10px] uppercase font-bold tracking-wider ${
                  currentUser.role === 'owner' ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30' :
                  currentUser.role === 'editor' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' :
                  'bg-slate-700/50 text-slate-400 border border-slate-600/30'
                }`}>
                  {currentUser.role}
                </span>
              </div>
              <span className="text-[11px] text-slate-400">User: {currentUser.name}</span>
            </div>

            {/* Quick Switcher Select */}
            <div className="relative">
              <select
                value={currentUser.id}
                onChange={(e) => {
                  const target = PRESET_USERS.find(u => u.id === e.target.value);
                  if (target) setCurrentUser(target);
                }}
                className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-xl px-3 py-2 focus:ring-2 focus:ring-brand-500 focus:outline-none cursor-pointer"
              >
                <option value="user_owner_a">👩‍💼 Alice (Org A - Owner)</option>
                <option value="user_editor_a">👨‍💻 Bob (Org A - Editor)</option>
                <option value="user_viewer_a">👁️ Charlie (Org A - Viewer)</option>
                <option value="user_owner_b">🦾 Tony Stark (Org B - Owner)</option>
              </select>
            </div>

          </div>
        </div>
      </div>
    </header>
  );
}
