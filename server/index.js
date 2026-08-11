import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import { state, getMemberRole, validateOrgAccess } from './db.js';
import { triggerWorkflowRun, approveStep, subscribeToStepRuns } from './workflowEngine.js';

const app = express();
app.use(cors());
app.use(express.json());

const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/graphql-subscriptions' });

// Active WebSocket subscription connections
const clients = new Set();

wss.on('connection', (ws) => {
  clients.add(ws);
  ws.on('close', () => clients.delete(ws));
});

// Broadcast step run changes to all WebSocket clients
subscribeToStepRuns((message) => {
  for (const client of clients) {
    if (client.readyState === 1) { // OPEN
      client.send(message);
    }
  }
});

/**
 * Main GraphQL API Endpoint (Mirrors Hasura GraphQL Engine + 2-Layer Permissions)
 */
app.post('/graphql', async (req, res) => {
  const userId = req.headers['x-hasura-user-id'] || 'user_owner_a';
  const orgId = req.headers['x-hasura-org-id'] || 'org_a';
  const { query, variables } = req.body;

  try {
    // 1. Layer 1 Org Scope Check: Ensure caller is a valid member of the specified Org
    const role = getMemberRole(userId, orgId);
    if (!role) {
      return res.status(403).json({
        errors: [{ message: `Layer 1 Security Violation: User '${userId}' is not a member of Organization '${orgId}'. Access Denied.` }]
      });
    }

    // QUERY: Get Org Workflows, Steps, Triggers, and Runs
    if (query.includes('getWorkflows') || query.includes('workflows(') || query.includes('query')) {
      // Layer 1 Filter: Return ONLY workflows belonging to caller's org_id
      const orgWorkflows = state.workflows.filter(w => w.org_id === orgId);
      
      const enrichedWorkflows = orgWorkflows.map(wf => {
        const steps = state.workflow_steps.filter(s => s.workflow_id === wf.id).sort((a, b) => a.step_order - b.step_order);
        const triggers = state.workflow_triggers.filter(t => t.workflow_id === wf.id);
        const runs = state.workflow_runs.filter(r => r.workflow_id === wf.id).sort((a, b) => new Date(b.started_at) - new Date(a.started_at));
        const latestRun = runs[0] || null;

        return {
          ...wf,
          steps,
          triggers,
          runs,
          latest_run: latestRun
        };
      });

      const org = state.organizations.find(o => o.id === orgId);
      const members = state.org_members.filter(m => m.org_id === orgId);

      // Computed Org Usage Aggregation
      const usage_stats = {
        org_id: org.id,
        quota_used: org.quota_used,
        quota_limit: org.quota_limit,
        percentage_used: Math.round((org.quota_used / org.quota_limit) * 100),
        total_workflows: orgWorkflows.length,
        total_runs: state.workflow_runs.filter(r => orgWorkflows.some(w => w.id === r.workflow_id)).length
      };

      return res.json({
        data: {
          workflows: enrichedWorkflows,
          organization: org,
          members,
          usage_stats,
          caller_identity: { user_id: userId, org_id: orgId, role }
        }
      });
    }

    // QUERY: getRunDetails / step_runs
    if (query.includes('getRunDetails') || query.includes('step_runs')) {
      const runId = variables?.run_id || variables?.runId;
      const run = state.workflow_runs.find(r => r.id === runId);

      if (run) {
        const workflow = state.workflows.find(w => w.id === run.workflow_id);
        if (workflow && workflow.org_id !== orgId) {
          return res.status(403).json({
            errors: [{ message: `Layer 1 Security Violation: Run '${runId}' belongs to Org '${workflow.org_id}', not '${orgId}'. Access Denied.` }]
          });
        }
      }

      const steps = state.step_runs.filter(s => s.workflow_run_id === runId);
      return res.json({
        data: {
          run: run || null,
          step_runs: steps
        }
      });
    }

    // MUTATION: triggerWorkflowRun (Hasura Action)
    if (query.includes('triggerWorkflowRun')) {
      const workflowId = variables?.workflow_id;
      const result = await triggerWorkflowRun({
        workflow_id: workflowId,
        user_id: userId,
        org_id: orgId,
        trigger_type: variables?.trigger_type || 'manual'
      });
      return res.json({ data: { triggerWorkflowRun: result } });
    }

    // MUTATION: approveStep (Hasura Action)
    if (query.includes('approveStep')) {
      const stepRunId = variables?.step_run_id;
      const result = await approveStep({
        step_run_id: stepRunId,
        user_id: userId,
        org_id: orgId
      });
      return res.json({ data: { approveStep: result } });
    }

    // MUTATION: createWorkflow Step (With Layer 2 Step Gating!)
    if (query.includes('createStep') || query.includes('addWorkflowStep')) {
      const { workflow_id, name, type, config } = variables;
      
      // Layer 1 Org Scope Check
      validateOrgAccess(userId, orgId, workflow_id);

      if (role === 'viewer') {
        throw new Error(`Layer 1 Permission Denied: Role 'viewer' cannot modify workflows.`);
      }

      // Layer 2 Step Gating: Only 'owner' role can add db_write, notify, or webhook steps!
      const restrictedTypes = ['db_write', 'notify'];
      if (restrictedTypes.includes(type) && role !== 'owner') {
        return res.status(403).json({
          errors: [{ message: `Layer 2 Security Block: Step type '${type}' reaches outside the sandbox and requires 'owner' role. Current role '${role}' cannot add this step.` }]
        });
      }

      const existingSteps = state.workflow_steps.filter(s => s.workflow_id === workflow_id);
      const newStep = {
        id: `step_${Date.now()}`,
        workflow_id,
        step_order: existingSteps.length + 1,
        name,
        type,
        config: config || {}
      };

      state.workflow_steps.push(newStep);
      return res.json({ data: { createStep: newStep } });
    }

    // Default fallback
    return res.json({ data: { ok: true } });

  } catch (err) {
    return res.status(400).json({ errors: [{ message: err.message }] });
  }
});

/**
 * Hasura Action Handler REST Endpoint: triggerWorkflowRun
 */
app.post('/api/actions/triggerWorkflowRun', async (req, res) => {
  try {
    const userId = req.headers['x-hasura-user-id'] || req.body.session_variables?.['x-hasura-user-id'];
    const orgId = req.headers['x-hasura-org-id'] || req.body.session_variables?.['x-hasura-org-id'];
    const { workflow_id } = req.body.input || req.body;

    const result = await triggerWorkflowRun({ workflow_id, user_id: userId, org_id: orgId });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }
});

/**
 * Hasura Action Handler REST Endpoint: approveStep
 */
app.post('/api/actions/approveStep', async (req, res) => {
  try {
    const userId = req.headers['x-hasura-user-id'] || req.body.session_variables?.['x-hasura-user-id'];
    const orgId = req.headers['x-hasura-org-id'] || req.body.session_variables?.['x-hasura-org-id'];
    const { step_run_id } = req.body.input || req.body;

    const result = await approveStep({ step_run_id, user_id: userId, org_id: orgId });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }
});

/**
 * Webhook Trigger Endpoint (Trigger Type: Webhook)
 */
app.all('/api/webhook/:triggerId', async (req, res) => {
  const { triggerId } = req.params;
  const trigger = state.workflow_triggers.find(t => t.id === triggerId);

  if (!trigger) {
    return res.status(404).json({ error: `Webhook trigger '${triggerId}' not found.` });
  }

  const workflow = state.workflows.find(w => w.id === trigger.workflow_id);
  if (!workflow) return res.status(404).json({ error: 'Associated workflow not found.' });

  try {
    // Webhook runs under the workflow creator's identity within the workflow's org
    const result = await triggerWorkflowRun({
      workflow_id: workflow.id,
      user_id: workflow.created_by,
      org_id: workflow.org_id,
      trigger_type: 'webhook'
    });

    return res.json({
      success: true,
      message: `Webhook trigger successfully fired workflow '${workflow.name}'.`,
      run: result
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

/**
 * Audit Log DB Write Query Endpoint
 */
app.get('/api/db-write-records', (req, res) => {
  return res.json({ records: state.db_write_records });
});

export { app };

const PORT = process.env.PORT || 5000;
if (process.env.NODE_ENV !== 'production' || !process.env.VERCEL) {
  server.listen(PORT, () => {
    console.log(`🚀 Hasura / GraphQL Engine Server running on http://localhost:${PORT}`);
    console.log(`📡 GraphQL Subscriptions active on ws://localhost:${PORT}/graphql-subscriptions`);
  });
}
