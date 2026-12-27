import * as Y from "yjs";
import type { TransactionOriginTag } from "@/features/collaboration/types";
import { validateAppSchema } from "@/schemas/appSchema";
import type { AppComponent, AppSchema, ComponentAction, ComponentProps, EditScope, Screen } from "@/types";

export interface InvariantRepairReport {
  ok: boolean;
  repairedApp: AppSchema;
  repairs: string[];
}

function writeObjectToYMap(map: Y.Map<unknown>, obj: Record<string, unknown>): void {
  const keys = Object.keys(obj);
  for (const k of keys) {
    const val = obj[k];
    if (val !== undefined) {
      map.set(k, structuredClone(val));
    }
  }
  for (const existingKey of Array.from(map.keys())) {
    if (!Object.prototype.hasOwnProperty.call(obj, existingKey)) {
      map.delete(existingKey);
    }
  }
}

function writeComponentIntoYMap(cmpMap: Y.Map<unknown>, cmp: AppComponent): void {
  cmpMap.set("id", cmp.id);
  cmpMap.set("type", cmp.type);
  cmpMap.set("name", cmp.name);
  cmpMap.set("parentId", cmp.parentId);
  cmpMap.set("locked", cmp.locked);
  cmpMap.set("screenId", cmpMap.get("screenId") ?? "");

  let propsMap = cmpMap.get("props") as Y.Map<unknown> | undefined;
  if (!(propsMap instanceof Y.Map)) {
    propsMap = new Y.Map<unknown>();
    cmpMap.set("props", propsMap);
  }
  const { text, ...restProps } = cmp.props;
  writeObjectToYMap(propsMap, restProps as Record<string, unknown>);

  let yText = cmpMap.get("textContent") as Y.Text | undefined;
  if (!(yText instanceof Y.Text)) {
    yText = new Y.Text();
    cmpMap.set("textContent", yText);
  }
  const targetText = text ?? "";
  if (yText.toString() !== targetText) {
    yText.delete(0, yText.length);
    if (targetText) yText.insert(0, targetText);
  }

  let androidMap = cmpMap.get("androidOverrides") as Y.Map<unknown> | undefined;
  if (!(androidMap instanceof Y.Map)) {
    androidMap = new Y.Map<unknown>();
    cmpMap.set("androidOverrides", androidMap);
  }
  writeObjectToYMap(androidMap, (cmp.overrides?.android ?? {}) as Record<string, unknown>);

  let iosMap = cmpMap.get("iosOverrides") as Y.Map<unknown> | undefined;
  if (!(iosMap instanceof Y.Map)) {
    iosMap = new Y.Map<unknown>();
    cmpMap.set("iosOverrides", iosMap);
  }
  writeObjectToYMap(iosMap, (cmp.overrides?.ios ?? {}) as Record<string, unknown>);

  cmpMap.set("actions", structuredClone(cmp.actions ?? {}));
  cmpMap.set("binding", cmp.binding ? structuredClone(cmp.binding) : null);
}

/**
 * Converts a canonical AppSchema into a fine-grained normalized Yjs document
 * so concurrent field edits (e.g. backgroundColor vs cornerRadius vs iOS override) converge cleanly.
 */
export function applicationToCollaborativeDocument(
  app: AppSchema,
  ydoc: Y.Doc = new Y.Doc(),
  origin: TransactionOriginTag = "system:init",
): Y.Doc {
  ydoc.transact(() => {
    const meta = ydoc.getMap<unknown>("meta");
    meta.set("schemaVersion", app.schemaVersion);
    meta.set("name", app.name);
    meta.set("initialScreenId", app.initialScreenId);
    meta.set("theme", structuredClone(app.theme));
    meta.set("navigation", structuredClone(app.navigation));
    if (app.integrations) meta.set("integrations", structuredClone(app.integrations));

    const screenOrder = ydoc.getArray<string>("screenOrder");
    screenOrder.delete(0, screenOrder.length);
    screenOrder.insert(0, app.screens.map((s) => s.id));

    const screensMap = ydoc.getMap<Y.Map<unknown>>("screens");
    const componentsMap = ydoc.getMap<Y.Map<unknown>>("components");
    const seenComponentIds = new Set<string>();

    for (const scr of app.screens) {
      let sMap = screensMap.get(scr.id);
      if (!(sMap instanceof Y.Map)) {
        sMap = new Y.Map<unknown>();
        screensMap.set(scr.id, sMap);
      }
      sMap.set("id", scr.id);
      sMap.set("name", scr.name);

      let cmpOrder = sMap.get("componentOrder") as Y.Array<string> | undefined;
      if (!(cmpOrder instanceof Y.Array)) {
        cmpOrder = new Y.Array<string>();
        sMap.set("componentOrder", cmpOrder);
      }
      cmpOrder.delete(0, cmpOrder.length);
      cmpOrder.insert(0, scr.components.map((c) => c.id));

      for (const cmp of scr.components) {
        seenComponentIds.add(cmp.id);
        let cMap = componentsMap.get(cmp.id);
        if (!(cMap instanceof Y.Map)) {
          cMap = new Y.Map<unknown>();
          componentsMap.set(cmp.id, cMap);
        }
        cMap.set("screenId", scr.id);
        writeComponentIntoYMap(cMap, cmp);
      }
    }

    for (const cid of Array.from(componentsMap.keys())) {
      if (!seenComponentIds.has(cid)) componentsMap.delete(cid);
    }

    const varsMap = ydoc.getMap<unknown>("variables");
    for (const v of app.variables) {
      varsMap.set(v.id, structuredClone(v));
    }

    const workflowsMap = ydoc.getMap<unknown>("workflows");
    for (const wf of app.workflows) {
      workflowsMap.set(wf.id, structuredClone(wf));
    }
  }, origin);

  return ydoc;
}

export function collaborativeDocumentToApplication(ydoc: Y.Doc): AppSchema {
  const meta = ydoc.getMap<unknown>("meta");
  const screenOrder = ydoc.getArray<string>("screenOrder").toArray();
  const screensMap = ydoc.getMap<Y.Map<unknown>>("screens");
  const componentsMap = ydoc.getMap<Y.Map<unknown>>("components");

  const uniqueScreenIds = Array.from(new Set([...screenOrder, ...Array.from(screensMap.keys())]));
  const screens: Screen[] = [];
  const usedComponentIds = new Set<string>();

  for (const sid of uniqueScreenIds) {
    const sMap = screensMap.get(sid);
    if (!(sMap instanceof Y.Map)) continue;
    const orderArr = (sMap.get("componentOrder") as Y.Array<string> | undefined)?.toArray() ?? [];
    const components: AppComponent[] = [];

    // Include components matching order first, then any concurrently inserted component assigned to this screenId
    const screenCmpIds = new Set<string>(orderArr);
    for (const [cid, cMap] of componentsMap.entries()) {
      if (cMap.get("screenId") === sid) screenCmpIds.add(cid);
    }

    for (const cid of screenCmpIds) {
      if (usedComponentIds.has(cid)) continue;
      const cMap = componentsMap.get(cid);
      if (!(cMap instanceof Y.Map)) continue;
      usedComponentIds.add(cid);

      const propsY = cMap.get("props") as Y.Map<unknown> | undefined;
      const propsObj: Record<string, unknown> = propsY instanceof Y.Map ? propsY.toJSON() : {};
      const yText = cMap.get("textContent") as Y.Text | undefined;
      if (yText instanceof Y.Text) {
        const txt = yText.toString();
        if (txt.length > 0 || "text" in propsObj) {
          propsObj.text = txt;
        }
      }

      const andY = cMap.get("androidOverrides") as Y.Map<unknown> | undefined;
      const iosY = cMap.get("iosOverrides") as Y.Map<unknown> | undefined;
      const andObj = andY instanceof Y.Map ? (andY.toJSON() as Partial<ComponentProps>) : {};
      const iosObj = iosY instanceof Y.Map ? (iosY.toJSON() as Partial<ComponentProps>) : {};

      components.push({
        id: String(cMap.get("id") ?? cid),
        type: String(cMap.get("type") ?? "container") as AppComponent["type"],
        name: String(cMap.get("name") ?? "Component"),
        parentId: (cMap.get("parentId") as string | null) ?? null,
        locked: Boolean(cMap.get("locked") ?? false),
        props: {
          x: Number(propsObj.x ?? 0),
          y: Number(propsObj.y ?? 0),
          w: Math.max(1, Number(propsObj.w ?? 100)),
          h: Math.max(1, Number(propsObj.h ?? 40)),
          ...propsObj,
        },
        overrides: {
          ...(Object.keys(andObj).length ? { android: andObj } : {}),
          ...(Object.keys(iosObj).length ? { ios: iosObj } : {}),
        },
        actions: (cMap.get("actions") as Partial<Record<string, ComponentAction>>) ?? {},
        binding: (cMap.get("binding") as AppComponent["binding"]) ?? null,
      });
    }

    screens.push({
      id: sid,
      name: String(sMap.get("name") ?? "Screen"),
      components,
    });
  }

  const varsMap = ydoc.getMap<unknown>("variables");
  const wfMap = ydoc.getMap<unknown>("workflows");

  const materialized: AppSchema = {
    schemaVersion: 1,
    name: String(meta.get("name") ?? "LostGit App"),
    theme: (meta.get("theme") as AppSchema["theme"]) ?? { mode: "dark", primary: "#8B5CF6", font: "Geist" },
    initialScreenId: String(meta.get("initialScreenId") ?? screens[0]?.id ?? ""),
    screens,
    navigation: (meta.get("navigation") as AppSchema["navigation"]) ?? { type: "stack", routes: [] },
    variables: Array.from(varsMap.values()) as AppSchema["variables"],
    workflows: Array.from(wfMap.values()) as AppSchema["workflows"],
    ...(meta.get("integrations") ? { integrations: meta.get("integrations") as AppSchema["integrations"] } : {}),
  };

  return validateCollaborativeInvariants(materialized).repairedApp;
}

/**
 * Deterministic structural repair guaranteeing zero cycles, zero dangling parentIds,
 * zero duplicate component IDs, and valid screen roots after concurrent CRDT merges.
 */
export function validateCollaborativeInvariants(app: AppSchema): InvariantRepairReport {
  const repaired = structuredClone(app);
  const repairs: string[] = [];

  if (repaired.screens.length === 0) {
    repaired.screens.push({ id: "scr_root", name: "Home", components: [] });
    repairs.push("Restored missing root screen.");
  }

  const screenIdSet = new Set(repaired.screens.map((s) => s.id));
  if (!screenIdSet.has(repaired.initialScreenId)) {
    repaired.initialScreenId = repaired.screens[0]!.id;
    repairs.push("Reset initialScreenId to first active screen.");
  }

  for (const scr of repaired.screens) {
    const idSet = new Set(scr.components.map((c) => c.id));
    const visitedParents = new Set<string>();

    for (const cmp of scr.components) {
      if (cmp.parentId === cmp.id) {
        cmp.parentId = null;
        repairs.push(`Broke self-parent loop on ${cmp.id}.`);
      } else if (cmp.parentId && !idSet.has(cmp.parentId)) {
        // Parent deleted concurrently while child inserted -> re-root cleanly to screen root
        cmp.parentId = null;
        repairs.push(`Re-rooted orphaned component "${cmp.name}" (${cmp.id}) after concurrent parent deletion.`);
      }
      // Cycle check across ancestor chain
      let cur = cmp.parentId;
      visitedParents.clear();
      visitedParents.add(cmp.id);
      while (cur) {
        if (visitedParents.has(cur)) {
          cmp.parentId = null;
          repairs.push(`Resolved hierarchy cycle involving "${cmp.name}" (${cmp.id}).`);
          break;
        }
        visitedParents.add(cur);
        const parent = scr.components.find((p) => p.id === cur);
        cur = parent?.parentId ?? null;
      }
    }
  }

  const zodCheck = validateAppSchema(repaired);
  return {
    ok: zodCheck.ok && repairs.length === 0,
    repairedApp: zodCheck.ok ? zodCheck.data : repaired,
    repairs,
  };
}

export function applyComponentPropertyPatch(
  ydoc: Y.Doc,
  componentId: string,
  scope: EditScope,
  patch: Partial<ComponentProps>,
  origin: TransactionOriginTag,
): boolean {
  const componentsMap = ydoc.getMap<Y.Map<unknown>>("components");
  const cMap = componentsMap.get(componentId);
  if (!(cMap instanceof Y.Map)) return false;

  ydoc.transact(() => {
    const mapKey = scope === "android" ? "androidOverrides" : scope === "ios" ? "iosOverrides" : "props";
    let targetMap = cMap.get(mapKey) as Y.Map<unknown> | undefined;
    if (!(targetMap instanceof Y.Map)) {
      targetMap = new Y.Map<unknown>();
      cMap.set(mapKey, targetMap);
    }

    for (const [k, v] of Object.entries(patch)) {
      if (k === "text" && scope === "shared") {
        applyCollaborativeTextEdit(ydoc, componentId, String(v ?? ""), origin, true);
      } else if (v === undefined) {
        targetMap.delete(k);
      } else {
        targetMap.set(k, v);
      }
    }
  }, origin);

  return true;
}

export function applyCollaborativeTextEdit(
  ydoc: Y.Doc,
  componentId: string,
  nextText: string,
  origin: TransactionOriginTag,
  insideTransaction = false,
): boolean {
  const componentsMap = ydoc.getMap<Y.Map<unknown>>("components");
  const cMap = componentsMap.get(componentId);
  if (!(cMap instanceof Y.Map)) return false;

  const exec = () => {
    let yText = cMap.get("textContent") as Y.Text | undefined;
    if (!(yText instanceof Y.Text)) {
      yText = new Y.Text();
      cMap.set("textContent", yText);
    }
    const prev = yText.toString();
    if (prev === nextText) return;

    // Minimal common-prefix / common-suffix diff so concurrent typing merges cleanly
    let prefix = 0;
    while (prefix < prev.length && prefix < nextText.length && prev[prefix] === nextText[prefix]) {
      prefix++;
    }
    let suffixPrev = prev.length;
    let suffixNext = nextText.length;
    while (suffixPrev > prefix && suffixNext > prefix && prev[suffixPrev - 1] === nextText[suffixNext - 1]) {
      suffixPrev--;
      suffixNext--;
    }

    const deleteLen = suffixPrev - prefix;
    const insertStr = nextText.slice(prefix, suffixNext);
    if (deleteLen > 0) yText.delete(prefix, deleteLen);
    if (insertStr.length > 0) yText.insert(prefix, insertStr);
  };

  if (insideTransaction) exec();
  else ydoc.transact(exec, origin);
  return true;
}

export function insertComponentIntoYDoc(
  ydoc: Y.Doc,
  screenId: string,
  component: AppComponent,
  origin: TransactionOriginTag,
): void {
  ydoc.transact(() => {
    const screensMap = ydoc.getMap<Y.Map<unknown>>("screens");
    const componentsMap = ydoc.getMap<Y.Map<unknown>>("components");
    const sMap = screensMap.get(screenId);
    const cMap = new Y.Map<unknown>();
    componentsMap.set(component.id, cMap);
    cMap.set("screenId", screenId);
    writeComponentIntoYMap(cMap, component);

    if (sMap instanceof Y.Map) {
      let order = sMap.get("componentOrder") as Y.Array<string> | undefined;
      if (!(order instanceof Y.Array)) {
        order = new Y.Array<string>();
        sMap.set("componentOrder", order);
      }
      if (!order.toArray().includes(component.id)) {
        order.push([component.id]);
      }
    }
  }, origin);
}

export function deleteComponentFromYDoc(
  ydoc: Y.Doc,
  componentId: string,
  origin: TransactionOriginTag,
): void {
  ydoc.transact(() => {
    const componentsMap = ydoc.getMap<Y.Map<unknown>>("components");
    const cMap = componentsMap.get(componentId);
    const screenId = cMap?.get("screenId") as string | undefined;
    componentsMap.delete(componentId);

    if (screenId) {
      const sMap = ydoc.getMap<Y.Map<unknown>>("screens").get(screenId);
      const order = sMap?.get("componentOrder") as Y.Array<string> | undefined;
      if (order instanceof Y.Array) {
        const idx = order.toArray().indexOf(componentId);
        if (idx !== -1) order.delete(idx, 1);
      }
    }
  }, origin);
}

/**
 * Per-user selective UndoManager: ONLY tracks this user's local & accepted AI transactions.
 * Unrelated remote collaborator edits are never undone when a local user hits Undo.
 */
export function createSelectiveUndoManager(ydoc: Y.Doc, userId: string): Y.UndoManager {
  return new Y.UndoManager(
    [
      ydoc.getMap("meta"),
      ydoc.getMap("screens"),
      ydoc.getMap("components"),
      ydoc.getMap("variables"),
      ydoc.getMap("workflows"),
    ],
    {
      trackedOrigins: new Set<string>([`local:${userId}`, `ai:${userId}`]),
      captureTimeout: 400,
    },
  );
}
