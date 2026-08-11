import React, { createContext, useContext, useState, useEffect } from 'react';

const OrgRoleContext = createContext();

export const PRESET_USERS = [
  { id: 'user_owner_a', name: 'Alice', orgId: 'org_a', orgName: 'Acme Corp', role: 'owner', avatar: '👩‍💼' },
  { id: 'user_editor_a', name: 'Bob', orgId: 'org_a', orgName: 'Acme Corp', role: 'editor', avatar: '👨‍💻' },
  { id: 'user_viewer_a', name: 'Charlie', orgId: 'org_a', orgName: 'Acme Corp', role: 'viewer', avatar: '👁️' },
  { id: 'user_owner_b', name: 'Tony Stark', orgId: 'org_b', orgName: 'Stark Industries', role: 'owner', avatar: '🦾' }
];

export function OrgRoleProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(PRESET_USERS[0]);
  const [graphqlData, setGraphqlData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Fetch GraphQL data whenever currentUser / identity changes
  const fetchGraphQL = async (overrideHeaders = null) => {
    setLoading(true);
    setError(null);
    try {
      const headers = overrideHeaders || {
        'Content-Type': 'application/json',
        'x-hasura-user-id': currentUser.id,
        'x-hasura-org-id': currentUser.orgId,
        'x-hasura-role': currentUser.role
      };

      const res = await fetch('/graphql', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          query: `
            query getWorkflows {
              workflows {
                id
                name
                description
                org_id
                created_by
                created_at
                steps {
                  id
                  step_order
                  name
                  type
                  config
                }
                triggers {
                  id
                  trigger_type
                  config
                }
                latest_run {
                  id
                  status
                  triggered_by
                  trigger_type
                  started_at
                  completed_at
                }
              }
              usage_stats {
                org_id
                quota_used
                quota_limit
                percentage_used
                total_workflows
                total_runs
              }
            }
          `
        })
      });

      const result = await res.json();
      if (result.errors) {
        throw new Error(result.errors[0].message);
      }

      setGraphqlData(result.data);
    } catch (err) {
      console.error('GraphQL fetch error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGraphQL();
  }, [currentUser]);

  // Execute Hasura Action: triggerWorkflowRun
  const triggerRun = async (workflowId, customHeaders = null) => {
    const headers = customHeaders || {
      'Content-Type': 'application/json',
      'x-hasura-user-id': currentUser.id,
      'x-hasura-org-id': currentUser.orgId
    };

    const res = await fetch('/graphql', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        query: `
          mutation triggerWorkflowRun($workflow_id: String!) {
            triggerWorkflowRun(workflow_id: $workflow_id) {
              run_id
              status
              message
            }
          }
        `,
        variables: { workflow_id: workflowId }
      })
    });

    const result = await res.json();
    if (result.errors) {
      throw new Error(result.errors[0].message);
    }
    fetchGraphQL(); // Refresh data
    return result.data.triggerWorkflowRun;
  };

  // Execute Hasura Action: approveStep
  const approvePausedStep = async (stepRunId, customHeaders = null) => {
    const headers = customHeaders || {
      'Content-Type': 'application/json',
      'x-hasura-user-id': currentUser.id,
      'x-hasura-org-id': currentUser.orgId
    };

    const res = await fetch('/graphql', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        query: `
          mutation approveStep($step_run_id: String!) {
            approveStep(step_run_id: $step_run_id) {
              success
              step_run_id
              approved_by
              approved_role
              message
            }
          }
        `,
        variables: { step_run_id: stepRunId }
      })
    });

    const result = await res.json();
    if (result.errors) {
      throw new Error(result.errors[0].message);
    }
    fetchGraphQL();
    return result.data.approveStep;
  };

  // Create Step with Layer 2 check
  const addStep = async (workflowId, stepData) => {
    const res = await fetch('/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-hasura-user-id': currentUser.id,
        'x-hasura-org-id': currentUser.orgId
      },
      body: JSON.stringify({
        query: `
          mutation createStep($workflow_id: String!, $name: String!, $type: String!, $config: JSON) {
            createStep(workflow_id: $workflow_id, name: $name, type: $type, config: $config) {
              id
              name
              type
            }
          }
        `,
        variables: {
          workflow_id: workflowId,
          name: stepData.name,
          type: stepData.type,
          config: stepData.config
        }
      })
    });

    const result = await res.json();
    if (result.errors) {
      throw new Error(result.errors[0].message);
    }
    fetchGraphQL();
    return result.data.createStep;
  };

  return (
    <OrgRoleContext.Provider
      value={{
        currentUser,
        setCurrentUser,
        graphqlData,
        loading,
        error,
        fetchGraphQL,
        triggerRun,
        approvePausedStep,
        addStep,
        PRESET_USERS
      }}
    >
      {children}
    </OrgRoleContext.Provider>
  );
}

export function useOrgRole() {
  return useContext(OrgRoleContext);
}
