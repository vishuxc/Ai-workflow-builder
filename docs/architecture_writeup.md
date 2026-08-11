# AI Agent Workflow Builder — Architecture Write-Up

## 1. Schema Reasoning & Technical Design

The data model is engineered specifically for multi-tenant AI workflow orchestration, where workflows are composed of heterogeneous step types, triggered through multiple entry points, and tracked asynchronously.

- **`organizations` & `org_members`**: Establishes tenant boundary. The `quota_limit` and `quota_used` columns enable real-time quota tracking. `org_members` links `user_id`, `org_id`, and `role` (`owner`, `editor`, `viewer`).
- **`workflows` & `workflow_steps`**: `workflows` belong strictly to an `org_id`. `workflow_steps` contain an explicit `step_order` integer and a flexible `config` JSONB column supporting distinct step configurations (`llm_call`, `http_request`, `db_write`, `notify`, `conditional_branch`, `approval_gate`).
- **`workflow_triggers`**: Decouples trigger mechanisms (`manual`, `webhook`, `scheduled`, `db_event`) from the workflow definition.
- **`workflow_runs` & `step_runs`**: `workflow_runs` record overall execution state (supporting a `paused` state). `step_runs` capture granular step execution inputs, outputs, errors, attempt retry counts, and audit metadata (`approved_by`, `approved_at`).
- **`db_write_records`**: Dedicated target table for validating `db_write` node execution.
- **`org_usage_stats`**: PostgreSQL view computing month-to-date call aggregations, workflow counts, and percentage quota used.

---

## 2. Enforcement of the Two Permission Layers

Security is enforced across two distinct architectural layers:

```
                          Incoming GraphQL / Action Request
                                          |
                                          v
                +---------------------------------------------------+
                |   LAYER 1: Org + Role Scoping (Hasura RLS)        |
                |   - Checks X-Hasura-Org-Id & X-Hasura-User-Id     |
                |   - Filters all queries/mutations to caller's org |
                |   - Prevents cross-tenant data leaks & ID guessing|
                +-------------------------+-------------------------+
                                          | (Passes Layer 1)
                                          v
                +---------------------------------------------------+
                |   LAYER 2: Step-Level Gating & Mid-Execution      |
                |   - Definition: Only 'owner' can add db_write,   |
                |     notify, or webhook steps/triggers             |
                |   - Execution: approveStep Action checks caller's  |
                |     role ('owner'/'editor') before resuming run   |
                +---------------------------------------------------+
```

### Layer 1: Org + Role Scoping (Hasura RLS)
- **Mechanism**: Enforced automatically on all database queries and mutations using session variables (`X-Hasura-User-Id`, `X-Hasura-Org-Id`, `X-Hasura-Role`).
- **Isolation Guarantee**: Every row query includes an implicit `WHERE org_id = session.X-Hasura-Org-Id`. An Editor or Owner in Org A guessing a Workflow ID or Step Run ID in Org B receives a `403 Forbidden` or `null` result.

### Layer 2: Step-Level Gating & Mid-Execution Control
- **Definition-Time Gating**: privileged step types (`db_write`, `notify`) and privileged triggers (`webhook`) reach outside the sandbox. When creating or updating steps, the system checks `org_members.role == 'owner'`. Attempts by `editor` or `viewer` roles are rejected with a 403 error.
- **Mid-Execution Gating (`approval_gate`)**: Database permissions alone cannot handle mid-execution pause/resumption decisions. The `approveStep` Hasura Action inspects caller identity in real-time, verifying that the approver holds an `owner` or `editor` role in THAT specific organization before unblocking the workflow runner.

---

## 3. Approval-Gate Pause/Resume Implementation

1. **Pause Phase**:
   - As the workflow execution runner iterates through `workflow_steps`, it encounters an `approval_gate` node.
   - The runner sets `step_runs.status = 'paused'`, sets `workflow_runs.status = 'paused'`, broadcasts a WebSocket notification to live subscribers, and halts the execution loop.

2. **Awaiting Approval**:
   - The frontend UI receives the subscription update and displays an interactive **Approval Gate Action Card** with real-time status.

3. **Resume Phase (`approveStep` Action)**:
   - When an authorized user invokes `approveStep(step_run_id)`:
     1. Action handler verifies caller's `org_id` matches workflow run `org_id`.
     2. Queries `org_members` to verify caller's role is `owner` or `editor`.
     3. Marks `step_runs.approved_by`, `step_runs.approved_at`, and updates status to `completed`.
     4. Resumes workflow execution loop asynchronously starting from step index `i + 1`.
     5. Updates `workflow_runs.status` to `completed` and increments `organizations.quota_used`.
