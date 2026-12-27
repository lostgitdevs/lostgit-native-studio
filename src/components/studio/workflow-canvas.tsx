"use client";

import { useMemo, useState } from "react";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  addEdge,
  type Connection,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Play, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { workflowNodeCatalog } from "@/data/marketing";
import { useProjectIntegrations } from "@/features/integrations/hooks/useProjectIntegrations";
import { executeWorkflowDeterministically, type WorkflowStepTrace } from "@/features/integrations/workflows/workflowEngine";
import { useEditorStore } from "@/stores/editor-store";
import { useWorkflowStore } from "@/stores/workflow-store";

export default function WorkflowCanvas() {
  const { workflow, selectedNodeId, logs, selectNode, addNode, updateNode, deleteNode, addEdge: storeAddEdge, runSimulation } =
    useWorkflowStore();
  const { runtime } = useProjectIntegrations();
  const rawVariables = useEditorStore((s) => s.app?.variables);
  const variables = useMemo(() => rawVariables ?? [], [rawVariables]);
  const [search, setSearch] = useState("");
  const [execSteps, setExecSteps] = useState<WorkflowStepTrace[]>([]);

  const handleRunWorkflow = async () => {
    const varMap: Record<string, string> = {};
    for (const v of variables) varMap[v.name] = v.value;
    const result = await executeWorkflowDeterministically(workflow, runtime, varMap);
    setExecSteps(result.steps);
    runSimulation();
    if (result.ok) {
      toast.success(`Executed ${result.steps.length} workflow step(s) deterministically.`);
    } else {
      toast.error(result.errorMessage ?? "Workflow execution halted on error.");
    }
  };

  const rfNodes: Node[] = useMemo(
    () =>
      workflow.nodes.map((n) => ({
        id: n.id,
        position: n.position,
        data: { label: `${n.category}: ${n.label}` },
        style: {
          background: n.id === selectedNodeId ? "#202024" : "#111114",
          color: "#FAFAFA",
          border: n.id === selectedNodeId ? "1px solid #8B5CF6" : "1px solid #27272A",
          borderRadius: 10,
          fontSize: 12,
          padding: "8px 12px",
        },
      })),
    [workflow.nodes, selectedNodeId],
  );

  const rfEdges: Edge[] = useMemo(
    () =>
      workflow.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.label ?? undefined,
        animated: true,
        style: { stroke: "#8B5CF6" },
      })),
    [workflow.edges],
  );

  const selectedNode = workflow.nodes.find((n) => n.id === selectedNodeId) ?? null;

  const onConnect = (conn: Connection) => {
    if (!conn.source || !conn.target) return;
    const added = addEdge(conn, rfEdges);
    if (added.length > rfEdges.length) {
      storeAddEdge({
        source: conn.source,
        target: conn.target,
        sourceHandle: conn.sourceHandle ?? null,
        label: null,
      });
      toast.success("Connected workflow nodes");
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row bg-background">
      {/* Node Library */}
      <aside className="w-full lg:w-64 border-b lg:border-b-0 lg:border-r border-border bg-surface flex flex-col max-h-60 lg:max-h-none">
        <div className="p-3 border-b border-border space-y-2">
          <div className="eyebrow">Node Library</div>
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search actions..." className="h-7 pl-8 text-xs" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto thin-scroll p-3 space-y-3">
          {workflowNodeCatalog.map((cat) => {
            const items = cat.items.filter((i) =>
              search.trim() ? `${i} ${cat.category}`.toLowerCase().includes(search.toLowerCase()) : true,
            );
            if (items.length === 0) return null;
            return (
              <div key={cat.category} className="space-y-1">
                <div className="text-[10px] font-mono uppercase text-muted-foreground">{cat.category}</div>
                {items.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      addNode(item, cat.category);
                      toast.success(`Added ${item} node`);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-card hover:bg-hover text-left text-xs flex items-center justify-between"
                  >
                    <span>{item}</span>
                    <Plus className="h-3 w-3 text-muted-foreground" />
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </aside>

      {/* Flow Graph */}
      <div className="flex-1 min-w-0 min-h-[360px] flex flex-col">
        <div className="px-4 py-2 border-b border-border bg-surface flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold">{workflow.name}</span>
            <Badge variant="outline" className="text-[10px] font-mono">
              {workflow.nodes.length} nodes · {workflow.edges.length} edges
            </Badge>
          </div>
          <Button size="sm" className="h-7 text-xs gap-1.5" onClick={handleRunWorkflow}>
            <Play className="h-3 w-3" /> Run & Validate Workflow
          </Button>
        </div>

        <div className="flex-1 min-h-0">
          <ReactFlow
            nodes={rfNodes}
            edges={rfEdges}
            onConnect={onConnect}
            onNodeClick={(_, node) => selectNode(node.id)}
            onNodeDragStop={(_, node) => updateNode(node.id, { position: node.position })}
            fitView
          >
            <Background />
            <Controls />
            <MiniMap />
          </ReactFlow>
        </div>

        {(execSteps.length > 0 || logs.length > 0) && (
          <div className="h-40 border-t border-border bg-surface p-3 overflow-y-auto thin-scroll font-mono text-[11px] space-y-1">
            {execSteps.map((s, idx) => (
              <div key={`${s.nodeId}_${idx}`} className={s.status === "error" ? "text-destructive" : "text-success"}>
                [{idx + 1}] {s.label} {s.branchTaken ? `[Branch: ${s.branchTaken}]` : ""} → {s.detail} ({s.durationMs}ms)
              </div>
            ))}
            {execSteps.length === 0 &&
              logs.map((l) => (
                <div key={l.id} className={l.level === "success" ? "text-success" : "text-muted-foreground"}>
                  [{l.time}] {l.text}
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Node Configuration Inspector */}
      <aside className="w-full lg:w-72 border-t lg:border-t-0 lg:border-l border-border bg-surface p-4 space-y-4">
        <div className="eyebrow">Node Inspector</div>
        {selectedNode ? (
          <div className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label className="text-[11px]">Label</Label>
              <Input
                value={selectedNode.label}
                onChange={(e) => updateNode(selectedNode.id, { label: e.target.value })}
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Category</Label>
              <Input value={selectedNode.category} disabled className="h-8 text-xs font-mono" />
            </div>
            {Object.entries(selectedNode.config).map(([k, v]) => (
              <div key={k} className="space-y-1">
                <Label className="text-[11px] capitalize">{k}</Label>
                <Input
                  value={v}
                  onChange={(e) =>
                    updateNode(selectedNode.id, { config: { ...selectedNode.config, [k]: e.target.value } })
                  }
                  className="h-8 text-xs font-mono"
                />
              </div>
            ))}
            <Button
              size="sm"
              variant="destructive"
              className="w-full gap-1.5 text-xs"
              onClick={() => deleteNode(selectedNode.id)}
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete node
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Select a workflow node to configure parameters.</p>
        )}
      </aside>
    </div>
  );
}
