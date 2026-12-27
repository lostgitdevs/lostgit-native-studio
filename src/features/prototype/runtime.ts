import { applyPipeTransform, evaluateExpression } from "@/features/integrations/bindings/expressionEngine";
import type { AppComponent, AppSchema, ComponentAction } from "@/types";

export interface PrototypeRuntimeState {
  currentScreenId: string;
  history: string[];
  variables: Record<string, string>;
  eventLog: { id: string; text: string; at: string }[];
}

export function createRuntimeState(app: AppSchema): PrototypeRuntimeState {
  const variables: Record<string, string> = {};
  for (const v of app.variables) {
    variables[v.name] = v.value;
  }
  return {
    currentScreenId: app.initialScreenId || app.screens[0]?.id || "",
    history: [],
    variables,
    eventLog: [],
  };
}

export function evaluateBinding(
  component: AppComponent,
  variables: Record<string, string>,
  fallback: string | undefined,
  extra?: {
    queries?: Record<string, unknown>;
    apis?: Record<string, unknown>;
    auth?: { isAuthenticated: boolean; currentUser: Record<string, unknown> | null };
    currentItem?: Record<string, unknown>;
  },
): string | undefined {
  if (!component.binding || !component.binding.value.trim()) {
    return component.binding?.fallback ?? fallback;
  }
  const { kind, value, transform } = component.binding;
  if (kind === "static") {
    return value;
  }

  let rawResult: unknown;
  if (kind === "variable") {
    rawResult = Object.prototype.hasOwnProperty.call(variables, value)
      ? variables[value]
      : evaluateExpression(value, { variables, ...extra });
  } else {
    rawResult = evaluateExpression(value, { variables, ...extra });
  }

  if (rawResult === undefined || rawResult === null || rawResult === "") {
    return component.binding.fallback ?? fallback;
  }

  const transformed = transform ? applyPipeTransform(rawResult, transform) : rawResult;
  return String(transformed ?? component.binding.fallback ?? fallback ?? "");
}

export function executeComponentAction(
  state: PrototypeRuntimeState,
  action: ComponentAction,
  onToast?: (msg: string) => void,
): PrototypeRuntimeState {
  const stamp = new Date().toLocaleTimeString();
  const pushLog = (text: string) => [
    { id: `${Date.now()}_${Math.random()}`, text, at: stamp },
    ...state.eventLog.slice(0, 24),
  ];

  switch (action.type) {
    case "navigate":
      return {
        ...state,
        history: [...state.history, state.currentScreenId],
        currentScreenId: action.screenId,
        eventLog: pushLog(`Navigate -> ${action.screenId}`),
      };
    case "goBack": {
      if (state.history.length === 0) return state;
      const prev = state.history[state.history.length - 1]!;
      return {
        ...state,
        currentScreenId: prev,
        history: state.history.slice(0, -1),
        eventLog: pushLog(`Back -> ${prev}`),
      };
    }
    case "setVariable": {
      const cur = state.variables[action.name] ?? "0";
      let nextVal = action.value;
      if (action.operation === "increment") {
        nextVal = String((Number(cur) || 0) + (Number(action.value) || 1));
      } else if (action.operation === "decrement") {
        nextVal = String(Math.max(0, (Number(cur) || 0) - (Number(action.value) || 1)));
      }
      return {
        ...state,
        variables: { ...state.variables, [action.name]: nextVal },
        eventLog: pushLog(`Variable ${action.name} = ${nextVal}`),
      };
    }
    case "toast":
      onToast?.(action.message);
      return {
        ...state,
        eventLog: pushLog(`Toast: "${action.message}"`),
      };
    case "workflow":
      onToast?.(`Executed workflow ${action.workflowId} (prototype)`);
      return {
        ...state,
        eventLog: pushLog(`Workflow: ${action.workflowId}`),
      };
    case "openUrl":
      onToast?.(`Open URL: ${action.url}`);
      return {
        ...state,
        eventLog: pushLog(`Open URL: ${action.url}`),
      };
    case "none":
    default:
      return state;
  }
}
