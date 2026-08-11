import React from 'react';
import { useOrgRole } from '../context/OrgRoleContext';
import { ShieldCheck, Lock, AlertCircle, Info } from 'lucide-react';

export default function PermissionBadge() {
  const { currentUser } = useOrgRole();

  return (
    <div className="glass-panel rounded-xl p-3 mb-6 bg-slate-900/80 border border-slate-800">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        
        {/* Layer 1 Info */}
        <div className="flex items-start space-x-2.5">
          <ShieldCheck className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
          <div>
            <span className="font-bold text-slate-200">Layer 1 (Org Scoping): </span>
            <span className="text-slate-400">
              Session header <code className="bg-slate-800 px-1 py-0.5 rounded text-emerald-300">X-Hasura-Org-Id: {currentUser.orgId}</code> enforces strict RLS. Data outside {currentUser.orgName} is invisible.
            </span>
          </div>
        </div>

        {/* Layer 2 Info */}
        <div className="flex items-start space-x-2.5 sm:border-l sm:border-slate-800 sm:pl-3">
          <Lock className="w-4 h-4 text-purple-400 mt-0.5 shrink-0" />
          <div>
            <span className="font-bold text-slate-200">Layer 2 (Step Gating): </span>
            <span className="text-slate-400">
              {currentUser.role === 'owner' && <span className="text-purple-300 font-semibold">Owner Permission: Full node & trigger creation authority.</span>}
              {currentUser.role === 'editor' && <span className="text-blue-300 font-semibold">Editor Permission: Can build & trigger workflows. Restricted from db_write & notify nodes.</span>}
              {currentUser.role === 'viewer' && <span className="text-amber-300 font-semibold">Viewer Permission: Read-only sandbox access. Run & approval buttons hidden.</span>}
            </span>
          </div>
        </div>

      </div>
    </div>
  );
}
