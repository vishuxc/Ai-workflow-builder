// Database state for Nhost / Hasura Engine backend
export const state = {
  organizations: [
    { id: 'org_a', name: 'Acme Corp', quota_limit: 50, quota_used: 12, created_at: new Date(Date.now() - 30 * 86400000).toISOString() },
    { id: 'org_b', name: 'Stark Industries', quota_limit: 20, quota_used: 18, created_at: new Date(Date.now() - 60 * 86400000).toISOString() }
  ],
  org_members: [
    { id: 'mem_1', org_id: 'org_a', user_id: 'user_owner_a', user_name: 'Alice (Owner)', role: 'owner' },
    { id: 'mem_2', org_id: 'org_a', user_id: 'user_editor_a', user_name: 'Bob (Editor)', role: 'editor' },
    { id: 'mem_3', org_id: 'org_a', user_id: 'user_viewer_a', user_name: 'Charlie (Viewer)', role: 'viewer' },
    { id: 'mem_4', org_id: 'org_b', user_id: 'user_owner_b', user_name: 'Tony Stark (Owner)', role: 'owner' }
  ],
  workflows: [
    {
      id: 'wf_acme_1',
      org_id: 'org_a',
      name: 'Customer Support Escalation AI',
      description: 'Chains LLM analysis, external API check, conditional routing, and Human Approval gate before DB logging.',
      created_by: 'user_owner_a',
      created_at: new Date(Date.now() - 5 * 86400000).toISOString()
    },
    {
      id: 'wf_acme_2',
      org_id: 'org_a',
      name: 'Inbound Webhook Lead Enrichment',
      description: 'Triggered via incoming HTTP webhook to enrich lead data via LLM.',
      created_by: 'user_editor_a',
      created_at: new Date(Date.now() - 2 * 86400000).toISOString()
    },
    {
      id: 'wf_stark_1',
      org_id: 'org_b',
      name: 'JARVIS Arc Reactor Diagnostic',
      description: 'Confidential Stark Industries automated defense diagnostics.',
      created_by: 'user_owner_b',
      created_at: new Date(Date.now() - 10 * 86400000).toISOString()
    }
  ],
  workflow_steps: [
    // Workflow 1 (Acme Corp)
    {
      id: 'step_101',
      workflow_id: 'wf_acme_1',
      step_order: 1,
      name: 'AI Sentiment & Intent Classifier',
      type: 'llm_call',
      config: {
        model: 'gemini-1.5-flash',
        prompt: 'Analyze customer message: "System is down and customer accounts are inaccessible!" Classify sentiment and extract urgency level.'
      }
    },
    {
      id: 'step_102',
      workflow_id: 'wf_acme_1',
      step_order: 2,
      name: 'Fetch Account CRM Details',
      type: 'http_request',
      config: {
        url: 'https://jsonplaceholder.typicode.com/posts/1',
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      }
    },
    {
      id: 'step_103',
      workflow_id: 'wf_acme_1',
      step_order: 3,
      name: 'Check Urgency Condition',
      type: 'conditional_branch',
      config: {
        condition: 'status == 200',
        true_step_order: 4,
        false_step_order: 5
      }
    },
    {
      id: 'step_104',
      workflow_id: 'wf_acme_1',
      step_order: 4,
      name: 'Owner / Editor Approval Gate',
      type: 'approval_gate',
      config: {
        required_role: 'editor',
        message: 'Requires explicit manager approval before executing database logging and alert notifications.'
      }
    },
    {
      id: 'step_105',
      workflow_id: 'wf_acme_1',
      step_order: 5,
      name: 'Log Escalation to DB',
      type: 'db_write',
      config: {
        table: 'db_write_records',
        action: 'INSERT'
      }
    },

    // Workflow 2 (Acme Corp - Webhook)
    {
      id: 'step_201',
      workflow_id: 'wf_acme_2',
      step_order: 1,
      name: 'LLM Lead Evaluator',
      type: 'llm_call',
      config: { prompt: 'Score inbound lead quality based on payload.' }
    },
    {
      id: 'step_202',
      workflow_id: 'wf_acme_2',
      step_order: 2,
      name: 'Send Slack Notification Alert',
      type: 'notify',
      config: { channel: '#sales-leads', template: 'New Lead Qualified: {{score}}' }
    },

    // Workflow 3 (Stark Industries - Org B)
    {
      id: 'step_301',
      workflow_id: 'wf_stark_1',
      step_order: 1,
      name: 'Arc Core Diagnostics',
      type: 'llm_call',
      config: { prompt: 'Evaluate output power integrity.' }
    }
  ],
  workflow_triggers: [
    { id: 'trig_1', workflow_id: 'wf_acme_1', trigger_type: 'manual', config: {} },
    { id: 'trig_2', workflow_id: 'wf_acme_1', trigger_type: 'webhook', config: { endpoint: '/api/webhook/trig_2' } },
    { id: 'trig_3', workflow_id: 'wf_acme_2', trigger_type: 'webhook', config: { endpoint: '/api/webhook/trig_3' } },
    { id: 'trig_4', workflow_id: 'wf_stark_1', trigger_type: 'manual', config: {} }
  ],
  workflow_runs: [],
  step_runs: [],
  db_write_records: []
};

/**
 * Layer 1 Security helper: Validates caller has access to the org.
 */
export function getMemberRole(userId, orgId) {
  const member = state.org_members.find(m => m.user_id === userId && m.org_id === orgId);
  return member ? member.role : null;
}

/**
 * Layer 1 Security helper: Asserts that workflow belongs to caller's org.
 */
export function validateOrgAccess(userId, orgId, workflowId) {
  const role = getMemberRole(userId, orgId);
  if (!role) {
    throw new Error(`Layer 1 Permission Denied: User '${userId}' is not a member of Organization '${orgId}'.`);
  }
  
  if (workflowId) {
    const workflow = state.workflows.find(w => w.id === workflowId);
    if (!workflow) {
      throw new Error(`Workflow '${workflowId}' not found.`);
    }
    if (workflow.org_id !== orgId) {
      throw new Error(`Layer 1 Security Violation: Workflow '${workflowId}' belongs to Org '${workflow.org_id}', but caller provided Org '${orgId}'. Access blocked.`);
    }
  }
  return role;
}
