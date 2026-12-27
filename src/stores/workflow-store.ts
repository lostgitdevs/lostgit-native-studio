import { create } from "zustand";
import { loginWorkflow } from "@/data/apps";
import type { Workflow, WorkflowEdge, WorkflowNode } from "@/types";
import { uid } from "@/utils/misc";

interface WorkflowState {
  workflow: Workflow;
  selectedNodeId: string | null;
  logs: { id: string; level: "info" | "success" | "warn"; text: string; time: string }[];
  setWorkflow: (w: Workflow) => void;
  selectNode: (id: string | null) => void;
  addNode: (kind: string, category: string, position?: { x: number; y: number }) => void;
  updateNode: (id: string, patch: Partial<WorkflowNode>) => void;
  deleteNode: (id: string) => void;
  addEdge: (edge: Omit<WorkflowEdge, "id">) => void;
  deleteEdge: (id: string) => void;
  runSimulation: () => void;
}

export const useWorkflowStore = create<WorkflowState>((set, get) => ({
  workflow: structuredClone(loginWorkflow),
  selectedNodeId: "n1",
  logs: [],
  setWorkflow: (workflow) => set({ workflow }),
  selectNode: (selectedNodeId) => set({ selectedNodeId }),
  addNode: (kind, category, position) => {
    const count = get().workflow.nodes.length;
    const node: WorkflowNode = {
      id: uid("wfnode"),
      kind,
      category,
      label: kind,
      position: position ?? { x: 180 + (count % 4) * 220, y: 120 + Math.floor(count / 4) * 140 },
      config: { note: "Configured in Phase 1 demo" },
    };
    set((s) => ({
      workflow: { ...s.workflow, nodes: [...s.workflow.nodes, node] },
      selectedNodeId: node.id,
    }));
  },
  updateNode: (id, patch) =>
    set((s) => ({
      workflow: {
        ...s.workflow,
        nodes: s.workflow.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
      },
    })),
  deleteNode: (id) =>
    set((s) => ({
      workflow: {
        ...s.workflow,
        nodes: s.workflow.nodes.filter((n) => n.id !== id),
        edges: s.workflow.edges.filter((e) => e.source !== id && e.target !== id),
      },
      selectedNodeId: s.selectedNodeId === id ? null : s.selectedNodeId,
    })),
  addEdge: (edge) =>
    set((s) => ({
      workflow: { ...s.workflow, edges: [...s.workflow.edges, { ...edge, id: uid("edge") }] },
    })),
  deleteEdge: (id) =>
    set((s) => ({
      workflow: { ...s.workflow, edges: s.workflow.edges.filter((e) => e.id !== id) },
    })),
  runSimulation: () => {
    const wf = get().workflow;
    const now = () => new Date().toLocaleTimeString();
    const entries = wf.nodes.slice(0, 6).map((n, i) => ({
      id: uid("log"),
      level: (i === wf.nodes.length - 1 ? "success" : "info") as "info" | "success",
      text: `[Simulated] ${n.label} (${n.category}) -> OK`,
      time: now(),
    }));
    set({
      logs: [
        { id: uid("log"), level: "info", text: `Validating ${wf.nodes.length} nodes and ${wf.edges.length} connections...`, time: now() },
        ...entries,
        { id: uid("log"), level: "success", text: "Workflow simulation completed without errors.", time: now() },
      ],
    });
  },
}));
