import { createComponent } from "@/config/components";
import { computeLocalDocumentDigest } from "@/features/ai/engine/contextSerializer";
import { REGISTERED_COMPONENT_TYPES, validateAIProposal } from "@/features/ai/engine/proposalSchema";
import type { AIOperation, AIProposal } from "@/features/ai/types";
import { createEmptyApplicationIntegrations } from "@/features/integrations/schemas";
import { resetOverride, writeProps } from "@/features/editor/ops";
import { deleteSubtree, reparentComponent } from "@/features/editor/tree";
import { validateAppSchema } from "@/schemas/appSchema";
import type { AppComponent, AppSchema, ComponentType } from "@/types";
import { uid } from "@/utils/misc";

export interface ProposalDiffSummary {
  addedScreens: string[];
  removedScreens: string[];
  addedComponents: string[];
  modifiedComponents: string[];
  removedComponents: string[];
  variablesAdded: string[];
  platformOverrideDeltas: string[];
  themeChanged: boolean;
  destructiveCount: number;
  isStale: boolean;
  warnings: string[];
}

export interface SimulationResult {
  ok: boolean;
  nextApp?: AppSchema;
  diff?: ProposalDiffSummary;
  error?: string;
}

const VALID_TYPE_SET = new Set<string>(REGISTERED_COMPONENT_TYPES);

/**
 * Bounded deterministic self-correction (max 2 passes) repairing common AI output issues
 * such as clamping dimensions inside mobile screen bounds or normalizing component types.
 */
export function repairProposalOperations(ops: AIOperation[]): AIOperation[] {
  return ops.map((op) => {
    if (op.type === "INSERT_COMPONENT") {
      const safeType: ComponentType = VALID_TYPE_SET.has(op.componentType) ? op.componentType : "container";
      const clampedW = Math.max(16, Math.min(360, Number(op.props.w ?? 160)));
      const clampedH = Math.max(16, Math.min(720, Number(op.props.h ?? 48)));
      const clampedX = Math.max(0, Math.min(340, Number(op.props.x ?? 20)));
      const clampedY = Math.max(0, Math.min(680, Number(op.props.y ?? 80)));
      return {
        ...op,
        componentType: safeType,
        props: { ...op.props, x: clampedX, y: clampedY, w: clampedW, h: clampedH },
      };
    }
    if (op.type === "MOVE_COMPONENT") {
      return {
        ...op,
        x: Math.max(0, Math.min(344, op.x)),
        y: Math.max(0, Math.min(700, op.y)),
      };
    }
    return op;
  });
}

export function applyOperationsToClone(
  sourceApp: AppSchema,
  proposal: AIProposal,
  selectedOpIndices?: number[],
): { ok: true; nextApp: AppSchema; warnings: string[] } | { ok: false; error: string } {
  const checked = validateAIProposal(proposal);
  if (!checked.ok) {
    return { ok: false, error: checked.error };
  }

  const next: AppSchema = structuredClone(sourceApp);
  const warnings: string[] = [];
  const tempIdMap = new Map<string, string>();
  const ops =
    selectedOpIndices && selectedOpIndices.length > 0
      ? selectedOpIndices.map((idx) => proposal.operations[idx]).filter((o): o is AIOperation => Boolean(o))
      : proposal.operations;

  const resolveRef = (id: string) => tempIdMap.get(id) ?? id;

  for (let i = 0; i < ops.length; i++) {
    const op = ops[i]!;
    switch (op.type) {
      case "CREATE_SCREEN": {
        const existing = next.screens.find((s) => s.name.toLowerCase() === op.name.toLowerCase());
        if (existing) {
          tempIdMap.set(op.temporaryId, existing.id);
          warnings.push(`Reused existing screen "${existing.name}".`);
        } else {
          const newId = uid("scr");
          tempIdMap.set(op.temporaryId, newId);
          next.screens.push({ id: newId, name: op.name, components: [] });
          if (op.setAsInitial) next.initialScreenId = newId;
        }
        break;
      }

      case "UPDATE_SCREEN": {
        const scr = next.screens.find((s) => s.id === resolveRef(op.screenId));
        if (scr) scr.name = op.name;
        break;
      }

      case "DELETE_SCREEN": {
        const targetId = resolveRef(op.screenId);
        if (next.screens.length <= 1) {
          warnings.push("Skipped deleting the final screen.");
          break;
        }
        next.screens = next.screens.filter((s) => s.id !== targetId);
        if (next.initialScreenId === targetId && next.screens[0]) {
          next.initialScreenId = next.screens[0].id;
        }
        break;
      }

      case "INSERT_COMPONENT": {
        const screenId = resolveRef(op.screenId);
        const targetScreen = next.screens.find((s) => s.id === screenId);
        if (!targetScreen) {
          warnings.push(`Skipped "${op.name}": target screen was deselected or missing.`);
          break;
        }
        const created: AppComponent = createComponent(op.componentType, {
          x: op.props.x ?? 20,
          y: op.props.y ?? 80,
        }, op.name);
        created.props = { ...created.props, ...op.props };
        if (op.parentId) created.parentId = resolveRef(op.parentId);
        if (op.overrides) {
          for (const plat of ["android", "ios"] as const) {
            const ov = op.overrides[plat];
            if (ov) created.overrides[plat] = { ...ov };
          }
        }
        if (op.actions) {
          created.actions = {
            ...op.actions,
            ...(op.actions.onClick?.type === "navigate"
              ? {
                  onClick: {
                    type: "navigate",
                    screenId: resolveRef(op.actions.onClick.screenId),
                  },
                }
              : {}),
          };
        }
        if (op.binding !== undefined) created.binding = op.binding;
        tempIdMap.set(op.temporaryId, created.id);
        targetScreen.components.push(created);
        break;
      }

      case "UPDATE_COMPONENT":
      case "UPDATE_LAYOUT":
      case "UPDATE_STYLE":
      case "UPDATE_PROPERTY": {
        const targetId = resolveRef(op.componentId);
        const scope = op.scope ?? "shared";
        for (const scr of next.screens) {
          scr.components = scr.components.map((c) => {
            if (c.id !== targetId) return c;
            const updated = writeProps(c, scope, op.props);
            return op.name ? { ...updated, name: op.name } : updated;
          });
        }
        break;
      }

      case "MOVE_COMPONENT": {
        const targetId = resolveRef(op.componentId);
        for (const scr of next.screens) {
          scr.components = scr.components.map((c) =>
            c.id === targetId
              ? writeProps(c, "shared", {
                  x: op.x,
                  y: op.y,
                  ...(op.w !== undefined ? { w: op.w } : {}),
                  ...(op.h !== undefined ? { h: op.h } : {}),
                })
              : c,
          );
        }
        break;
      }

      case "REPARENT_COMPONENT": {
        const targetId = resolveRef(op.componentId);
        const nextParent = op.parentId ? resolveRef(op.parentId) : null;
        for (const scr of next.screens) {
          scr.components = reparentComponent(scr.components, targetId, nextParent);
        }
        break;
      }

      case "REMOVE_COMPONENT": {
        const targetId = resolveRef(op.componentId);
        for (const scr of next.screens) {
          scr.components = deleteSubtree(scr.components, targetId);
        }
        break;
      }

      case "SET_PLATFORM_OVERRIDE": {
        const targetId = resolveRef(op.componentId);
        for (const scr of next.screens) {
          scr.components = scr.components.map((c) =>
            c.id === targetId ? writeProps(c, op.platform, op.props) : c,
          );
        }
        break;
      }

      case "RESET_PLATFORM_OVERRIDE": {
        const targetId = resolveRef(op.componentId);
        for (const scr of next.screens) {
          scr.components = scr.components.map((c) =>
            c.id === targetId ? resetOverride(c, op.platform, op.propKey as keyof AppComponent["props"]) : c,
          );
        }
        break;
      }

      case "CREATE_VARIABLE": {
        const existingVar = next.variables.find((v) => v.name === op.name);
        if (!existingVar) {
          next.variables.push({ id: uid("var"), name: op.name, type: op.varType, value: op.value });
        }
        break;
      }

      case "UPDATE_VARIABLE": {
        next.variables = next.variables.map((v) => (v.name === op.name ? { ...v, value: op.value } : v));
        break;
      }

      case "CREATE_ACTION":
      case "UPDATE_ACTION": {
        const targetId = resolveRef(op.componentId);
        const resolvedAction =
          op.action.type === "navigate"
            ? { type: "navigate" as const, screenId: resolveRef(op.action.screenId) }
            : op.action;
        for (const scr of next.screens) {
          scr.components = scr.components.map((c) =>
            c.id === targetId
              ? { ...c, actions: { ...c.actions, [op.event]: resolvedAction } }
              : c,
          );
        }
        break;
      }

      case "REMOVE_ACTION": {
        const targetId = resolveRef(op.componentId);
        for (const scr of next.screens) {
          scr.components = scr.components.map((c) => {
            if (c.id !== targetId) return c;
            const actionsCopy = { ...c.actions };
            delete actionsCopy[op.event];
            return { ...c, actions: actionsCopy };
          });
        }
        break;
      }

      case "CREATE_THEME_TOKEN":
      case "UPDATE_THEME_TOKEN": {
        if (op.mode) next.theme.mode = op.mode;
        if (op.primary) next.theme.primary = op.primary;
        if (op.font) next.theme.font = op.font;
        break;
      }

      case "SET_INITIAL_SCREEN": {
        const resolved = resolveRef(op.screenId);
        if (next.screens.some((s) => s.id === resolved)) {
          next.initialScreenId = resolved;
        }
        break;
      }

      case "CREATE_QUERY": {
        next.integrations = next.integrations ?? createEmptyApplicationIntegrations();
        const filtered = next.integrations.queries.filter((q) => q.id !== op.queryId);
        next.integrations.queries = [
          ...filtered,
          {
            id: op.queryId,
            name: op.name,
            dataSourceId: op.dataSourceId,
            table: op.table,
            columns: op.columns,
            filters: op.filterField
              ? [
                  {
                    id: uid("flt"),
                    field: op.filterField,
                    operator: op.filterOperator ?? "ilike",
                    value: op.filterVariable ?? "",
                    valueSource: op.filterVariable ? "variable" : "static",
                    optional: true,
                  },
                ]
              : [],
            limit: 25,
          },
        ];
        break;
      }

      case "CREATE_BINDING": {
        const targetId = resolveRef(op.componentId);
        for (const scr of next.screens) {
          scr.components = scr.components.map((c) =>
            c.id === targetId
              ? {
                  ...c,
                  binding: {
                    kind: op.kind,
                    value: op.value,
                    ...(op.sourceId ? { sourceId: op.sourceId } : {}),
                    ...(op.path ? { path: op.path } : {}),
                    ...(op.transform ? { transform: op.transform } : {}),
                    ...(op.repeatQueryId ? { repeatQueryId: op.repeatQueryId } : {}),
                  },
                }
              : c,
          );
        }
        break;
      }

      case "CONFIGURE_AUTH_FLOW": {
        next.integrations = next.integrations ?? createEmptyApplicationIntegrations();
        next.integrations.authConfig = {
          enabled: true,
          dataSourceId: op.dataSourceId,
          provider: op.provider,
          methods: op.methods,
          loginScreenId: op.loginScreenId ? resolveRef(op.loginScreenId) : undefined,
          authenticatedHomeScreenId: op.authenticatedHomeScreenId
            ? resolveRef(op.authenticatedHomeScreenId)
            : undefined,
          sessionPersistence: "local",
        };
        break;
      }

      case "CREATE_WORKFLOW": {
        const nodes = op.steps.map((s, idx) => ({
          id: `${op.workflowId}_n${idx + 1}`,
          kind: s.kind,
          category: s.category,
          label: s.label,
          position: { x: 180 + (idx % 3) * 220, y: 120 + Math.floor(idx / 3) * 140 },
          config: s.config ?? {},
        }));
        const edges = nodes.slice(0, -1).map((n, idx) => ({
          id: `${op.workflowId}_e${idx + 1}`,
          source: n.id,
          target: nodes[idx + 1]!.id,
          sourceHandle: null,
          label: null,
        }));
        next.workflows = [
          ...next.workflows.filter((w) => w.id !== op.workflowId),
          { id: op.workflowId, name: op.name, nodes, edges },
        ];
        break;
      }
    }
  }

  // Reconcile navigation tab bar screen targets if new routes were added
  const appValid = validateAppSchema(next);
  if (!appValid.ok) {
    return { ok: false, error: `Resulting document validation failed: ${appValid.error}` };
  }
  return { ok: true, nextApp: appValid.data, warnings };
}

export function simulateProposal(
  currentApp: AppSchema,
  proposal: AIProposal,
  selectedOpIndices?: number[],
): SimulationResult {
  const applied = applyOperationsToClone(currentApp, proposal, selectedOpIndices);
  if (!applied.ok) return { ok: false, error: applied.error };

  const currentDigest = computeLocalDocumentDigest(currentApp);
  const isStale = Boolean(proposal.baseLocalRevision && proposal.baseLocalRevision !== currentDigest);

  const curScreens = new Map(currentApp.screens.map((s) => [s.id, s]));
  const nextScreens = new Map(applied.nextApp.screens.map((s) => [s.id, s]));
  const curCmps = new Map(currentApp.screens.flatMap((s) => s.components.map((c) => [c.id, c] as const)));
  const nextCmps = new Map(applied.nextApp.screens.flatMap((s) => s.components.map((c) => [c.id, c] as const)));

  const addedScreens = applied.nextApp.screens.filter((s) => !curScreens.has(s.id)).map((s) => s.name);
  const removedScreens = currentApp.screens.filter((s) => !nextScreens.has(s.id)).map((s) => s.name);
  const addedComponents = Array.from(nextCmps.values()).filter((c) => !curCmps.has(c.id)).map((c) => c.name);
  const removedComponents = Array.from(curCmps.values()).filter((c) => !nextCmps.has(c.id)).map((c) => c.name);
  const modifiedComponents: string[] = [];
  const platformOverrideDeltas: string[] = [];

  for (const [id, cmp] of nextCmps.entries()) {
    const prev = curCmps.get(id);
    if (!prev) continue;
    if (JSON.stringify(cmp.props) !== JSON.stringify(prev.props) || JSON.stringify(cmp.actions) !== JSON.stringify(prev.actions)) {
      modifiedComponents.push(cmp.name);
    }
    if (JSON.stringify(cmp.overrides) !== JSON.stringify(prev.overrides)) {
      platformOverrideDeltas.push(`${cmp.name} overrides updated`);
    }
  }

  const curVars = new Set(currentApp.variables.map((v) => v.name));
  const variablesAdded = applied.nextApp.variables.filter((v) => !curVars.has(v.name)).map((v) => v.name);

  return {
    ok: true,
    nextApp: applied.nextApp,
    diff: {
      addedScreens,
      removedScreens,
      addedComponents,
      modifiedComponents,
      removedComponents,
      variablesAdded,
      platformOverrideDeltas,
      themeChanged: JSON.stringify(currentApp.theme) !== JSON.stringify(applied.nextApp.theme),
      destructiveCount: removedScreens.length + removedComponents.length,
      isStale,
      warnings: applied.warnings,
    },
  };
}
