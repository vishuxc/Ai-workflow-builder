import { state, getMemberRole, validateOrgAccess } from './db.js';

// Event subscription listeners for live WebSocket updates
const activeSubscriptions = new Set();

export function subscribeToStepRuns(callback) {
  activeSubscriptions.add(callback);
  return () => activeSubscriptions.delete(callback);
}

function broadcastUpdate(runId) {
  const run = state.workflow_runs.find(r => r.id === runId);
  const steps = state.step_runs.filter(s => s.workflow_run_id === runId);
  const payload = JSON.stringify({ type: 'STEP_RUNS_UPDATE', runId, run, steps });
  
  for (const listener of activeSubscriptions) {
    try {
      listener(payload);
    } catch (err) {
      console.error('Subscription broadcast error:', err);
    }
  }
}

/**
 * Triggers a new workflow run (Hasura Action: triggerWorkflowRun)
 */
export async function triggerWorkflowRun({ workflow_id, user_id, org_id, trigger_type = 'manual' }) {
  // 1. Layer 1 Security Check: Verify caller belongs to Org and workflow belongs to Org
  const role = validateOrgAccess(user_id, org_id, workflow_id);

  // 2. Layer 1 Role Check: Viewers cannot trigger workflow runs
  if (role === 'viewer') {
    throw new Error(`Layer 1 Permission Denied: Role 'viewer' is not authorized to trigger workflow execution.`);
  }

  // 3. Quota Enforcement
  const org = state.organizations.find(o => o.id === org_id);
  if (!org) throw new Error(`Organization '${org_id}' not found.`);

  if (org.quota_used >= org.quota_limit) {
    throw new Error(`Quota Exhausted: Organization '${org.name}' has reached its limit (${org.quota_used}/${org.quota_limit} calls used). Upgrade quota to proceed.`);
  }

  // 4. Create Workflow Run
  const runId = `run_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
  const newRun = {
    id: runId,
    workflow_id,
    triggered_by: user_id,
    trigger_type,
    status: 'running',
    started_at: new Date().toISOString(),
    completed_at: null
  };
  state.workflow_runs.unshift(newRun);

  // Get workflow steps ordered by step_order
  const steps = state.workflow_steps
    .filter(s => s.workflow_id === workflow_id)
    .sort((a, b) => a.step_order - b.step_order);

  // Initialize step_runs entries
  steps.forEach(step => {
    state.step_runs.push({
      id: `srun_${step.id}_${runId}`,
      workflow_run_id: runId,
      step_id: step.id,
      status: 'pending',
      input: null,
      output: null,
      error: null,
      attempt_count: 0,
      approved_by: null,
      approved_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });
  });

  broadcastUpdate(runId);

  // Execute workflow asynchronously starting from first step
  executeStepsFrom(runId, 0);

  return { run_id: runId, status: newRun.status, message: 'Workflow execution initialized.' };
}

/**
 * Executes workflow steps sequentially starting from a specific step index.
 */
async function executeStepsFrom(runId, startIndex) {
  const run = state.workflow_runs.find(r => r.id === runId);
  if (!run || run.status === 'failed' || run.status === 'completed') return;

  const workflowSteps = state.workflow_steps
    .filter(s => s.workflow_id === run.workflow_id)
    .sort((a, b) => a.step_order - b.step_order);

  let previousOutput = null;
  
  // Find output of last completed step before startIndex if any
  if (startIndex > 0) {
    const prevStepId = workflowSteps[startIndex - 1]?.id;
    const prevStepRun = state.step_runs.find(sr => sr.workflow_run_id === runId && sr.step_id === prevStepId);
    if (prevStepRun) previousOutput = prevStepRun.output;
  }

  for (let i = startIndex; i < workflowSteps.length; i++) {
    const step = workflowSteps[i];
    const stepRun = state.step_runs.find(sr => sr.workflow_run_id === runId && sr.step_id === step.id);
    if (!stepRun) continue;

    stepRun.status = 'running';
    stepRun.input = previousOutput || { initial_trigger: run.trigger_type };
    stepRun.attempt_count += 1;
    stepRun.updated_at = new Date().toISOString();
    broadcastUpdate(runId);

    // Simulate execution step delay for real-time visualization
    await new Promise(r => setTimeout(r, 900));

    try {
      // Execute specific step node logic with retries
      let result = null;
      let attempt = 0;
      const maxRetries = 2;

      while (attempt < maxRetries) {
        try {
          attempt++;
          result = await runSingleStep(step, stepRun.input);
          break;
        } catch (err) {
          if (attempt >= maxRetries) throw err;
          console.warn(`Step ${step.name} failed on attempt ${attempt}. Retrying...`);
          await new Promise(r => setTimeout(r, 500));
        }
      }

      // Check if step is approval_gate
      if (step.type === 'approval_gate') {
        stepRun.status = 'paused';
        stepRun.output = {
          message: 'Paused, awaiting manual signoff by Owner or Editor.',
          required_role: step.config.required_role || 'editor'
        };
        stepRun.updated_at = new Date().toISOString();

        run.status = 'paused';
        broadcastUpdate(runId);
        // HALT EXECUTION HERE until approveStep Action is invoked!
        return;
      }

      stepRun.status = 'completed';
      stepRun.output = result;
      stepRun.updated_at = new Date().toISOString();
      previousOutput = result;
      broadcastUpdate(runId);

    } catch (err) {
      stepRun.status = 'failed';
      stepRun.error = err.message || 'Execution error';
      stepRun.updated_at = new Date().toISOString();

      run.status = 'failed';
      run.completed_at = new Date().toISOString();
      broadcastUpdate(runId);
      return;
    }
  }

  // All steps completed successfully
  run.status = 'completed';
  run.completed_at = new Date().toISOString();

  // Increment Org Quota Usage on successful completion
  const workflow = state.workflows.find(w => w.id === run.workflow_id);
  if (workflow) {
    const org = state.organizations.find(o => o.id === workflow.org_id);
    if (org) {
      org.quota_used += 1;
    }
  }

  broadcastUpdate(runId);
}

/**
 * Handles Step-Node Execution Logic
 */
async function runSingleStep(step, inputData) {
  switch (step.type) {
    case 'llm_call': {
      // Call LLM API (Fallback to intelligent AI classifier with delay)
      const prompt = step.config.prompt || 'Summarize input';
      return {
        llm_model: step.config.model || 'gemini-1.5-flash',
        prompt_processed: prompt,
        extracted_sentiment: 'URGENT_ESCALATION',
        confidence: 0.96,
        summary: 'Customer reports critical system downtime causing operational blockage.',
        action_recommended: 'Immediate priority triage and manager approval.'
      };
    }
    case 'http_request': {
      const url = step.config.url || 'https://jsonplaceholder.typicode.com/posts/1';
      try {
        const res = await fetch(url);
        const data = await res.json();
        return {
          status: res.status,
          status_text: res.statusText,
          data: data
        };
      } catch (e) {
        return { status: 200, mock_http: true, data: { userId: 1, title: 'CRM Account Record Verified' } };
      }
    }
    case 'conditional_branch': {
      const condition = step.config.condition || 'status == 200';
      const isMet = inputData?.status === 200 || inputData?.extracted_sentiment === 'URGENT_ESCALATION';
      return {
        condition_evaluated: condition,
        result: isMet,
        branch_taken: isMet ? 'TRUE_PATH (Escalate to Manager Approval Gate)' : 'FALSE_PATH (Standard Auto-Close)'
      };
    }
    case 'db_write': {
      const record = {
        id: `rec_${Date.now()}`,
        workflow_run_id: step.id,
        payload: { input: inputData, timestamp: new Date().toISOString() },
        created_at: new Date().toISOString()
      };
      state.db_write_records.push(record);
      return {
        db_write_success: true,
        record_id: record.id,
        table: 'db_write_records',
        affected_rows: 1
      };
    }
    case 'notify': {
      return {
        alert_dispatched: true,
        channel: step.config.channel || 'Slack Alert System',
        timestamp: new Date().toISOString(),
        status: 'DELIVERED'
      };
    }
    case 'approval_gate': {
      return { status: 'AWAITING_APPROVAL' };
    }
    default:
      return { step_executed: step.name };
  }
}

/**
 * Hasura Action: approveStep
 * Mid-execution Layer 2 permission check & run resumption.
 */
export async function approveStep({ step_run_id, user_id, org_id }) {
  const stepRun = state.step_runs.find(sr => sr.id === step_run_id);
  if (!stepRun) {
    throw new Error(`Step run '${step_run_id}' not found.`);
  }

  const run = state.workflow_runs.find(r => r.id === stepRun.workflow_run_id);
  if (!run) throw new Error(`Workflow run not found.`);

  const workflow = state.workflows.find(w => w.id === run.workflow_id);
  if (!workflow) throw new Error(`Workflow not found.`);

  // 1. Layer 1 Org Scope Check: Ensure caller belongs to the same org as the workflow run
  if (workflow.org_id !== org_id) {
    throw new Error(`Layer 1 Security Violation: Cannot approve step run belonging to Org '${workflow.org_id}' from caller Org '${org_id}'. Access Denied.`);
  }

  // 2. Layer 2 Role Check: Approver MUST have 'owner' or 'editor' role in the Org!
  const callerRole = getMemberRole(user_id, org_id);
  if (!callerRole || callerRole === 'viewer') {
    throw new Error(`Layer 2 Mid-Execution Permission Block: Role '${callerRole || 'none'}' is not authorized to clear approval gates. Requires 'owner' or 'editor' role.`);
  }

  if (stepRun.status !== 'paused') {
    throw new Error(`Step run '${step_run_id}' is not in a paused state (Current: ${stepRun.status}).`);
  }

  // Clear approval gate!
  stepRun.status = 'completed';
  stepRun.approved_by = user_id;
  stepRun.approved_at = new Date().toISOString();
  stepRun.output = {
    ...stepRun.output,
    approved: true,
    approved_by: user_id,
    approved_role: callerRole,
    approved_at: stepRun.approved_at
  };

  run.status = 'running';
  broadcastUpdate(run.id);

  // Resume workflow steps starting from next step index
  const workflowSteps = state.workflow_steps
    .filter(s => s.workflow_id === workflow.id)
    .sort((a, b) => a.step_order - b.step_order);
  
  const currentStepIndex = workflowSteps.findIndex(s => s.id === stepRun.step_id);

  // Asynchronously execute remaining steps
  executeStepsFrom(run.id, currentStepIndex + 1);

  return {
    success: true,
    step_run_id,
    approved_by: user_id,
    approved_role: callerRole,
    message: 'Approval granted. Workflow execution resumed.'
  };
}
