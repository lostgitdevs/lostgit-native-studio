import type { AppComponent, ComponentType } from "@/types";
import { uid } from "@/utils/misc";

const CONTAINER_TYPES = new Set<ComponentType>([
  "row",
  "column",
  "stack",
  "container",
  "grid",
  "scroll",
  "safearea",
  "card",
]);

export function isContainerType(type: ComponentType): boolean {
  return CONTAINER_TYPES.has(type);
}

export interface TreeNode {
  component: AppComponent;
  depth: number;
  children: TreeNode[];
}

export function buildComponentTree(components: AppComponent[]): TreeNode[] {
  const byId = new Map<string, AppComponent>(components.map((c) => [c.id, c]));
  const childrenMap = new Map<string | null, AppComponent[]>();

  for (const c of components) {
    const pid = c.parentId && byId.has(c.parentId) && c.parentId !== c.id ? c.parentId : null;
    const list = childrenMap.get(pid) ?? [];
    list.push(c);
    childrenMap.set(pid, list);
  }

  const visit = (parentId: string | null, depth: number): TreeNode[] => {
    const list = childrenMap.get(parentId) ?? [];
    return list.map((c) => ({
      component: c,
      depth,
      children: visit(c.id, depth + 1),
    }));
  };

  return visit(null, 0);
}

export function flattenTree(nodes: TreeNode[]): { component: AppComponent; depth: number; hasChildren: boolean }[] {
  const out: { component: AppComponent; depth: number; hasChildren: boolean }[] = [];
  const walk = (list: TreeNode[]) => {
    for (const n of list) {
      out.push({ component: n.component, depth: n.depth, hasChildren: n.children.length > 0 });
      walk(n.children);
    }
  };
  walk(nodes);
  return out;
}

export function getDescendantIds(components: AppComponent[], rootId: string): Set<string> {
  const result = new Set<string>();
  const queue = [rootId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const c of components) {
      if (c.parentId === cur && !result.has(c.id)) {
        result.add(c.id);
        queue.push(c.id);
      }
    }
  }
  return result;
}

export function reparentComponent(
  components: AppComponent[],
  id: string,
  newParentId: string | null,
): AppComponent[] {
  if (newParentId === id) return components;
  if (newParentId && getDescendantIds(components, id).has(newParentId)) return components;
  return components.map((c) => (c.id === id ? { ...c, parentId: newParentId } : c));
}

export function deleteSubtree(components: AppComponent[], rootId: string): AppComponent[] {
  const descendants = getDescendantIds(components, rootId);
  descendants.add(rootId);
  return components.filter((c) => !descendants.has(c.id));
}

export function duplicateSubtree(components: AppComponent[], rootId: string): { next: AppComponent[]; newRootId: string | null } {
  const target = components.find((c) => c.id === rootId);
  if (!target) return { next: components, newRootId: null };

  const ids = getDescendantIds(components, rootId);
  ids.add(rootId);

  const idMap = new Map<string, string>();
  for (const oldId of ids) {
    idMap.set(oldId, uid("cmp"));
  }

  const copies: AppComponent[] = components
    .filter((c) => ids.has(c.id))
    .map((c) => {
      const mappedId = idMap.get(c.id)!;
      const mappedParent = c.id === rootId ? c.parentId : (c.parentId ? (idMap.get(c.parentId) ?? null) : null);
      return {
        ...structuredClone(c),
        id: mappedId,
        name: c.id === rootId ? `${c.name} Copy` : c.name,
        parentId: mappedParent,
        props: {
          ...c.props,
          x: c.id === rootId ? c.props.x + 12 : c.props.x,
          y: c.id === rootId ? c.props.y + 12 : c.props.y,
        },
      };
    });

  return {
    next: [...components, ...copies],
    newRootId: idMap.get(rootId) ?? null,
  };
}

export function groupComponents(
  components: AppComponent[],
  ids: string[],
): { next: AppComponent[]; groupId: string | null } {
  const targets = components.filter((c) => ids.includes(c.id));
  if (targets.length < 2) return { next: components, groupId: null };

  const minX = Math.min(...targets.map((t) => t.props.x));
  const minY = Math.min(...targets.map((t) => t.props.y));
  const maxX = Math.max(...targets.map((t) => t.props.x + t.props.w));
  const maxY = Math.max(...targets.map((t) => t.props.y + t.props.h));

  const groupId = uid("grp");
  const container: AppComponent = {
    id: groupId,
    type: "container",
    name: "Group",
    parentId: targets[0]?.parentId ?? null,
    locked: false,
    props: {
      x: minX,
      y: minY,
      w: Math.max(40, maxX - minX),
      h: Math.max(40, maxY - minY),
      autoLayout: "none",
      padding: 8,
      gap: 8,
    },
    overrides: {},
    actions: {},
    binding: null,
  };

  const updated = components.map((c) =>
    ids.includes(c.id)
      ? {
          ...c,
          parentId: groupId,
          props: { ...c.props, x: c.props.x - minX, y: c.props.y - minY },
        }
      : c,
  );

  return { next: [...updated, container], groupId };
}

export function ungroupComponent(components: AppComponent[], groupId: string): AppComponent[] {
  const group = components.find((c) => c.id === groupId);
  if (!group) return components;

  return components
    .filter((c) => c.id !== groupId)
    .map((c) =>
      c.parentId === groupId
        ? {
            ...c,
            parentId: group.parentId,
            props: {
              ...c.props,
              x: c.props.x + group.props.x,
              y: c.props.y + group.props.y,
            },
          }
        : c,
    );
}
