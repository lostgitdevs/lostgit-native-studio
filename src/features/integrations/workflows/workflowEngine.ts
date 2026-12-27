import { evaluateExpression, isTruthy } from "@/features/integrations/bindings/expressionEngine";
import type { ApplicationDataRuntime } from "@/features/integrations/runtime/applicationDataRuntime";
import type { Workflow, WorkflowNode } from "@/types";

export interface WorkflowStepTrace {
  nodeId: string;
  label: string;
  kind: string;
  status: "ok" | "error" | "skipped";
  branchTaken?: string;
  detail: string;
  durationMs: number;
}

export interface WorkflowExecutionResult {
  ok: boolean;
  workflowId: string;
  steps: WorkflowStepTrace[];
  updatedVariables: Record<string, string>;
  navigatedScreenId?: string;
  toasts: string[];
  errorMessage?: string;
}

export interface WorkflowValidationIssue {
  severity: "error" | "warning";
  nodeId?: string;
  message: string;
}

export function validateWorkflowGraph(workflow: Workflow): WorkflowValidationIssue[] {
  const issues: WorkflowValidationIssue[] = [];
  if (workflow.nodes.length === 0) {
    issues.push({ severity: "warning", message: "Workflow has no nodes." });
    return issues;
  }

  const incomingCount = new Map<string, number>();
  for (const n of workflow.nodes) incomingCount.set(n.id, 0);
  for (const e of workflow.edges) {
    incomingCount.set(e.target, (incomingCount.get(e.target) ?? 0) + 1);
  }

  const entryNodes = workflow.nodes.filter((n) => (incomingCount.get(n.id) ?? 0) === 0);
  if (entryNodes.length === 0) {
    issues.push({ severity: "error", message: "Workflow contains a root cycle with no starting trigger node." });
  }

  for (const n of workflow.nodes) {
    if (n.category.toLowerCase() === "logic" && n.kind.toLowerCase().includes("condition")) {
      const outs = workflow.edges.filter((e) => e.source === n.id);
      if (outs.length === 0) {
        issues.push({
          severity: "warning",
          nodeId: n.id,
          message: `Condition node "${n.label}" has no outgoing branches.`,
        });
      }
    }
  }

  return issues;
}

function pickNextEdge(workflow: Workflow, currentNode: WorkflowNode, branchHint?: boolean) {
  const outs = workflow.edges.filter((e) => e.source === currentNode.id);
  if (outs.length === 0) return undefined;
  if (branchHint === undefined || outs.length === 1) return outs[0];

  const desired = branchHint ? ["yes", "true", "success", "ok"] : ["no", "false", "error", "fail"];
  const matched = outs.find((e) => {
    const lbl = (e.label ?? e.sourceHandle ?? "").trim().toLowerCase();
    return desired.includes(lbl);
  });
  return matched ?? (branchHint ? outs[0] : outs[outs.length - 1]);
}

export async function executeWorkflowDeterministically(
  workflow: Workflow,
  runtime: ApplicationDataRuntime,
  initialVariables: Record<string, string> = {},
): Promise<WorkflowExecutionResult> {
  const validation = validateWorkflowGraph(workflow);
  const fatal = validation.find((v) => v.severity === "error");
  if (fatal) {
    return {
      ok: false,
      workflowId: workflow.id,
      steps: [],
      updatedVariables: { ...initialVariables },
      toasts: [],
      errorMessage: fatal.message,
    };
  }

  const incomingCount = new Map<string, number>();
  for (const n of workflow.nodes) incomingCount.set(n.id, 0);
  for (const e of workflow.edges) incomingCount.set(e.target, (incomingCount.get(e.target) ?? 0) + 1);

  const startNode = workflow.nodes.find((n) => (incomingCount.get(n.id) ?? 0) === 0) ?? workflow.nodes[0];
  const vars: Record<string, string> = { ...initialVariables };
  const steps: WorkflowStepTrace[] = [];
  const toasts: string[] = [];
  let navigatedScreenId: string | undefined;

  let current: WorkflowNode | undefined = startNode;
  const maxSteps = 24;
  let count = 0;

  while (current && count < maxSteps) {
    count++;
    const t0 = performance.now();
    const kindLower = current.kind.toLowerCase();
    const cfg = current.config ?? {};
    let branchHint: boolean | undefined;

    if (cfg.condition || kindLower.includes("condition") || kindLower.includes("logged in")) {
      const expr = cfg.condition || "auth.isAuthenticated";
      const evaluated = evaluateExpression(expr, {
        variables: vars,
        auth: runtime.getAuthExpressionState(),
      });
      branchHint = isTruthy(evaluated);
      steps.push({
        nodeId: current.id,
        label: current.label,
        kind: current.kind,
        status: "ok",
        branchTaken: branchHint ? "Yes" : "No",
        detail: `Evaluated "${expr}" -> ${branchHint ? "true" : "false"}`,
        durationMs: Math.max(1, Math.round(performance.now() - t0)),
      });
    } else if (cfg.queryId || kindLower.includes("query") || kindLower.includes("fetch")) {
      const qId = cfg.queryId || runtime.getIntegrations().queries[0]?.id || "";
      const res = await runtime.executeQuery(qId, vars);
      branchHint = res.ok;
      steps.push({
        nodeId: current.id,
        label: current.label,
        kind: current.kind,
        status: res.ok ? "ok" : "error",
        branchTaken: res.ok ? "Yes" : "No",
        detail: res.ok
          ? `Fetched ${Array.isArray(res.data) ? res.data.length : 1} record(s) from query "${qId}"`
          : `Query "${qId}" failed: ${res.errorMessage}`,
        durationMs: res.latencyMs,
      });
      if (!res.ok && !pickNextEdge(workflow, current, false)) {
        return {
          ok: false,
          workflowId: workflow.id,
          steps,
          updatedVariables: vars,
          navigatedScreenId,
          toasts,
          errorMessage: res.errorMessage,
        };
      }
    } else if (cfg.mutationId || kindLower.includes("insert") || kindLower.includes("mutation") || kindLower.includes("order")) {
      const mId = cfg.mutationId || runtime.getIntegrations().mutations[0]?.id || "";
      const res = await runtime.executeMutation(mId, {}, vars);
      branchHint = res.ok;
      steps.push({
        nodeId: current.id,
        label: current.label,
        kind: current.kind,
        status: res.ok ? "ok" : "error",
        branchTaken: res.ok ? "Yes" : "No",
        detail: res.ok
          ? `Executed mutation "${mId}"${res.queuedOffline ? " (queued offline)" : ""}`
          : `Mutation "${mId}" failed: ${res.errorMessage}`,
        durationMs: res.latencyMs,
      });
    } else if (cfg.restOperationId) {
      const res = await runtime.executeRest(cfg.restOperationId, vars);
      branchHint = res.ok;
      steps.push({
        nodeId: current.id,
        label: current.label,
        kind: current.kind,
        status: res.ok ? "ok" : "error",
        detail: res.ok ? `REST ${cfg.restOperationId} succeeded` : `REST failed: ${res.errorMessage}`,
        durationMs: res.latencyMs,
      });
    } else if (cfg.graphqlOperationId) {
      const res = await runtime.executeGraphQL(cfg.graphqlOperationId, vars);
      branchHint = res.ok;
      steps.push({
        nodeId: current.id,
        label: current.label,
        kind: current.kind,
        status: res.ok ? "ok" : "error",
        detail: res.ok ? `GraphQL ${cfg.graphqlOperationId} succeeded` : `GraphQL failed: ${res.errorMessage}`,
        durationMs: res.latencyMs,
      });
    } else if (cfg.authEmail && cfg.authPassword) {
      const res = await runtime.signInCustomer(cfg.authEmail, cfg.authPassword);
      branchHint = res.ok;
      steps.push({
        nodeId: current.id,
        label: current.label,
        kind: current.kind,
        status: res.ok ? "ok" : "error",
        branchTaken: res.ok ? "Yes" : "No",
        detail: res.ok ? `Authenticated customer ${cfg.authEmail}` : `Auth failed: ${res.errorMessage}`,
        durationMs: res.latencyMs,
      });
    } else if (cfg.setVariableName) {
      vars[cfg.setVariableName] = String(
        evaluateExpression(cfg.setVariableValue ?? "", {
          variables: vars,
          auth: runtime.getAuthExpressionState(),
        }),
      );
      steps.push({
        nodeId: current.id,
        label: current.label,
        kind: current.kind,
        status: "ok",
        detail: `Set variable ${cfg.setVariableName} = ${vars[cfg.setVariableName]}`,
        durationMs: 1,
      });
    } else if (cfg.screenId || kindLower.includes("navigate")) {
      navigatedScreenId = cfg.screenId || current.label;
      steps.push({
        nodeId: current.id,
        label: current.label,
        kind: current.kind,
        status: "ok",
        detail: `Navigate -> ${navigatedScreenId}`,
        durationMs: 1,
      });
    } else if (cfg.toastMessage || kindLower.includes("toast")) {
      const msg = cfg.toastMessage || current.label;
      toasts.push(msg);
      steps.push({
        nodeId: current.id,
        label: current.label,
        kind: current.kind,
        status: "ok",
        detail: `Toast: "${msg}"`,
        durationMs: 1,
      });
    } else {
      steps.push({
        nodeId: current.id,
        label: current.label,
        kind: current.kind,
        status: "ok",
        detail: `Executed step ${current.label}`,
        durationMs: 1,
      });
    }

    const nextEdge = pickNextEdge(workflow, current, branchHint);
    current = nextEdge ? workflow.nodes.find((n) => n.id === nextEdge.target) : undefined;
  }

  return {
    ok: !steps.some((s) => s.status === "error"),
    workflowId: workflow.id,
    steps,
    updatedVariables: vars,
    navigatedScreenId,
    toasts,
  };
}
