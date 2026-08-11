# AI Agent Workflow Builder (Mini n8n for AI Agents)

Full-stack AI Agent Workflow Builder built with **React.js + Vite + Tailwind CSS + Hasura / GraphQL Engine + Express/Node.js + PostgreSQL Schema**.

Located at: `D:\ai-agent-workflow-builder`

---

## Technical Stack & Architecture

- **Frontend**: React.js (Vite) + Tailwind CSS (v3) + Lucide Icons
- **Backend / GraphQL Engine**: Node.js / Express GraphQL Server + Hasura Action Handlers + WebSockets for Subscriptions
- **Database Schema**: PostgreSQL Schema + Hasura Metadata Export + Computed Views (`org_usage_stats`)
- **Security**: 2-Layer Permission System (Layer 1 Org Scoping + Layer 2 Step Gating)

---

## Step & Trigger Node Types

### Supported Step Types:
1. `llm_call`: Real external API call or LLM classifier with prompt processing and automatic retries.
2. `http_request`: Generic external API fetch (`GET`, `POST`, `PUT`).
3. `db_write`: Persists step outputs into PostgreSQL table (`db_write_records`). *(Layer 2: Owner Only)*
4. `notify`: Dispatches Slack/Email alert triggers. *(Layer 2: Owner Only)*
5. `conditional_branch`: Dynamic if/else branching based on previous step results.
6. `approval_gate`: Mid-execution pause point requiring explicit Owner/Editor signoff via `approveStep` Action.

### Supported Triggers:
1. `manual`: Run button inside authorized dashboard.
2. `webhook`: Inbound HTTP endpoint (`/api/webhook/:triggerId`). *(Layer 2: Owner Only)*
3. `scheduled`: Cron-based automated runner.
4. `db_event`: Database row mutation watcher.

---

## 2-Layer Permission Model

| Role | Layer 1 Scope | Layer 2 Definition Gating | Layer 2 Mid-Execution Approval |
| :--- | :--- | :--- | :--- |
| **Owner** | Scoped to own Org | Full access to create all steps (`db_write`, `notify`) & triggers (`webhook`) | Authorized to approve paused steps |
| **Editor** | Scoped to own Org | Can build standard steps (`llm_call`, `http_request`, `branch`, `gate`). Restricted from `db_write`, `notify`, `webhook`. | Authorized to approve paused steps |
| **Viewer** | Scoped to own Org | Read-only. Cannot create/edit steps. | Blocked from triggering or approving runs. |

---

## Local Setup & Quickstart

### 1. Install Dependencies
```bash
cd D:\ai-agent-workflow-builder
npm install
```

### 2. Start Backend Server (Hasura Engine & Actions Proxy)
```bash
npm run server
# Starts server on http://localhost:5000
# GraphQL Subscriptions on ws://localhost:5000/graphql-subscriptions
```

### 3. Start Frontend Development Server
```bash
npm run dev
# Starts React Vite frontend on http://localhost:3000
```

---

## Final Task Automated Verification Suite

1. Open `http://localhost:3000`.
2. Click on the **Final Task Scenario** tab in the top navbar.
3. Click **Run Live Verification Suite**.
4. The suite executes all 6 assignment requirements live in sequence:
   - Verifies Multi-Org context (`Org A` Acme Corp vs `Org B` Stark Industries).
   - Verifies 3+ step nodes including LLM call, HTTP request, Branch, and Approval Gate.
   - Executes run via Webhook trigger and Manual trigger.
   - Streams live subscription updates until halting at `paused` state.
   - Proves Viewer approval fails with 403, then Editor approves step to completion.
   - Switches identity to Org B Owner and proves Org B user CANNOT view, trigger, or approve anything in Org A (direct ID guessing attack rejected).

---

## Documentation & Architecture Writeup

Detailed architecture explanation, schema reasoning, and permission layer diagrams are available in [`docs/architecture_writeup.md`](docs/architecture_writeup.md).
