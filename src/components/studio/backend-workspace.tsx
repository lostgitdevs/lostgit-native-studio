"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileJson,
  Filter,
  Globe,
  KeyRound,
  Lock,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Table2,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useProjectIntegrations } from "@/features/integrations/hooks/useProjectIntegrations";
import { importOpenApiSpec } from "@/features/integrations/providers/restAdapter";
import { runIntegrationDiagnostics } from "@/features/integrations/security/redaction";
import type {
  CustomerColumnSchema,
  DataSourceDefinition,
  DataSourceEnvironment,
  IntegrationProvider,
  QueryFilterOperator,
  RestHttpMethod,
} from "@/features/integrations/types";
import { uid } from "@/utils/misc";

interface BackendWorkspaceProps {
  defaultTab?: "connections" | "schema" | "queries" | "apis" | "auth" | "diagnostics";
}

export function BackendWorkspace({ defaultTab = "connections" }: BackendWorkspaceProps) {
  const { integrations, runtime, updateIntegrations, loadShoppingPreset } = useProjectIntegrations();
  const [tab, setTab] = useState(defaultTab);

  // Connection form state
  const [newName, setNewName] = useState("");
  const [newProvider, setNewProvider] = useState<IntegrationProvider>("supabase");
  const [newUrl, setNewUrl] = useState("fixture://demo.supabase.co");
  const [newPubKey, setNewPubKey] = useState("");
  const [newFirebaseId, setNewFirebaseId] = useState("");
  const [newSecretRef, setNewSecretRef] = useState("");
  const [testOutput, setTestOutput] = useState<Record<string, { ok: boolean; detail: string; latencyMs: number }>>({});

  // Schema Designer state
  const [selectedTableId, setSelectedTableId] = useState<string>(integrations.tables[0]?.id ?? "");
  const [newTableName, setNewTableName] = useState("");
  const [newColName, setNewColName] = useState("");
  const [newColType, setNewColType] = useState<CustomerColumnSchema["type"]>("text");

  // Query Builder state
  const [selectedQueryId, setSelectedQueryId] = useState<string>(integrations.queries[0]?.id ?? "");
  const [querySearchVar, setQuerySearchVar] = useState("");
  const [queryResult, setQueryResult] = useState<{ ok: boolean; rows: unknown[]; latencyMs: number; fromCache?: boolean; error?: string } | null>(null);

  // REST / GraphQL / OpenAPI state
  const [restName, setRestName] = useState("getFeaturedCatalog");
  const [restMethod, setRestMethod] = useState<RestHttpMethod>("GET");
  const [restPath, setRestPath] = useState("/products");
  const [restResult, setRestResult] = useState<string>("");
  const [openApiDraft, setOpenApiDraft] = useState("");

  // Customer Auth Sandbox state
  const [authEmail, setAuthEmail] = useState("customer@example.com");
  const [authPassword, setAuthPassword] = useState("password123");

  const diagnostics = useMemo(() => runIntegrationDiagnostics(integrations), [integrations]);
  const activeTable = integrations.tables.find((t) => t.id === selectedTableId) ?? integrations.tables[0];
  const activeQuery = integrations.queries.find((q) => q.id === selectedQueryId) ?? integrations.queries[0];

  const handleAddConnection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newUrl.trim()) {
      toast.error("Provide a connection name and base URL.");
      return;
    }
    const now = new Date().toISOString();
    const envCfg = {
      baseUrl: newUrl.trim(),
      publishableKey: newPubKey.trim() || undefined,
      firebaseProjectId: newFirebaseId.trim() || undefined,
      credentialReference: newSecretRef.trim() || undefined,
      realtimeEnabled: newProvider === "supabase",
      cachePolicy: "network-first" as const,
    };
    const ds: DataSourceDefinition = {
      id: uid("ds"),
      name: newName.trim(),
      provider: newProvider,
      activeEnvironment: "development",
      environments: {
        development: envCfg,
        staging: { ...envCfg },
        production: { ...envCfg },
      },
      status: "draft",
      createdAt: now,
      updatedAt: now,
    };
    updateIntegrations((prev) => ({ ...prev, dataSources: [...prev.dataSources, ds] }));
    setNewName("");
    toast.success(`Added ${ds.provider.toUpperCase()} connection "${ds.name}"`);
  };

  const handleSwitchEnvironment = (dsId: string, env: DataSourceEnvironment) => {
    updateIntegrations((prev) => ({
      ...prev,
      dataSources: prev.dataSources.map((d) => (d.id === dsId ? { ...d, activeEnvironment: env } : d)),
    }));
  };

  const handleTestConnection = async (dsId: string) => {
    const res = await runtime.testDataSource(dsId);
    const detail = res.ok ? res.data?.detail ?? "Connected" : res.errorMessage ?? "Connection failed";
    setTestOutput((prev) => ({
      ...prev,
      [dsId]: { ok: res.ok, detail, latencyMs: res.latencyMs },
    }));
    updateIntegrations((prev) => ({
      ...prev,
      dataSources: prev.dataSources.map((d) =>
        d.id === dsId
          ? {
              ...d,
              status: res.ok ? "connected" : "error",
              lastTestedAt: new Date().toISOString(),
              lastLatencyMs: res.latencyMs,
              lastErrorCode: res.errorCode,
              lastErrorMessage: res.errorMessage,
            }
          : d,
      ),
    }));
    if (res.ok) toast.success(`${detail} (${res.latencyMs}ms)`);
    else toast.error(detail);
  };

  const handleRunActiveQuery = async () => {
    if (!activeQuery) return;
    const res = await runtime.executeQuery(activeQuery.id, { searchQuery: querySearchVar });
    setQueryResult({
      ok: res.ok,
      rows: res.data ?? [],
      latencyMs: res.latencyMs,
      fromCache: res.fromCache,
      error: res.errorMessage,
    });
  };

  const handleCreateTable = () => {
    if (!newTableName.trim()) return;
    const dsId = integrations.dataSources[0]?.id ?? "ds_local";
    const createdId = uid("tbl");
    updateIntegrations((prev) => ({
      ...prev,
      tables: [
        ...prev.tables,
        {
          id: createdId,
          dataSourceId: dsId,
          name: newTableName.trim().toLowerCase().replace(/\s+/g, "_"),
          rlsEnabled: true,
          columns: [
            { name: "id", type: "uuid", primary: true },
            { name: "created_at", type: "timestamp" },
          ],
          sampleRows: [],
        },
      ],
    }));
    setSelectedTableId(createdId);
    setNewTableName("");
    toast.success("Table added to customer schema");
  };

  const handleAddColumn = () => {
    if (!activeTable || !newColName.trim()) return;
    const clean = newColName.trim().toLowerCase().replace(/\s+/g, "_");
    updateIntegrations((prev) => ({
      ...prev,
      tables: prev.tables.map((t) =>
        t.id === activeTable.id ? { ...t, columns: [...t.columns, { name: clean, type: newColType }] } : t,
      ),
    }));
    setNewColName("");
    toast.success(`Column "${clean}" added`);
  };

  const handleAddRestOp = () => {
    const dsId = integrations.dataSources[0]?.id;
    if (!dsId) {
      toast.error("Create a REST or Supabase connection first.");
      return;
    }
    const opId = uid("rest");
    updateIntegrations((prev) => ({
      ...prev,
      restOperations: [
        ...prev.restOperations,
        {
          id: opId,
          name: restName.trim() || "apiRequest",
          dataSourceId: dsId,
          method: restMethod,
          path: restPath.trim() || "/",
          queryParams: {},
          headers: {},
          authMode: "none",
        },
      ],
    }));
    toast.success(`Saved REST operation ${restName}`);
  };

  const handleImportOpenApi = () => {
    const dsId = integrations.dataSources[0]?.id ?? "ds_rest_imported";
    try {
      const parsed = JSON.parse(openApiDraft);
      const { operations, warnings } = importOpenApiSpec(parsed, dsId);
      if (operations.length === 0) {
        toast.error(warnings[0] ?? "No operations found.");
        return;
      }
      updateIntegrations((prev) => ({
        ...prev,
        restOperations: [...prev.restOperations, ...operations],
      }));
      setOpenApiDraft("");
      toast.success(`Imported ${operations.length} endpoint(s) from OpenAPI specification.`);
    } catch {
      toast.error("OpenAPI specification must be valid JSON.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight">Customer Application Backend Engine</h1>
            <Badge variant="outline" className="text-[10px] font-mono">
              Isolated Runtime · Phase 08
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Connect customer-owned Supabase, Firebase, REST, or GraphQL backends without mixing LostGit Studio credentials.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={runtime.isOnline() ? "outline" : "destructive"}
            className="h-8 text-xs gap-1.5"
            onClick={() => runtime.setOnline(!runtime.isOnline())}
          >
            {runtime.isOnline() ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {runtime.isOnline() ? "Online" : `Offline (${runtime.getOfflineQueue().length} queued)`}
          </Button>
          <Button size="sm" variant="secondary" className="h-8 text-xs gap-1.5" onClick={loadShoppingPreset}>
            <Sparkles className="h-3.5 w-3.5" /> Load Storefront Preset
          </Button>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1 bg-surface p-1 border border-border">
          <TabsTrigger value="connections" className="text-xs gap-1.5"><Globe className="h-3.5 w-3.5" /> Connections ({integrations.dataSources.length})</TabsTrigger>
          <TabsTrigger value="schema" className="text-xs gap-1.5"><Table2 className="h-3.5 w-3.5" /> Schema Designer ({integrations.tables.length})</TabsTrigger>
          <TabsTrigger value="queries" className="text-xs gap-1.5"><Filter className="h-3.5 w-3.5" /> Visual Query Builder ({integrations.queries.length})</TabsTrigger>
          <TabsTrigger value="apis" className="text-xs gap-1.5"><FileJson className="h-3.5 w-3.5" /> REST / OpenAPI / GraphQL</TabsTrigger>
          <TabsTrigger value="auth" className="text-xs gap-1.5"><KeyRound className="h-3.5 w-3.5" /> Customer Auth & Sync</TabsTrigger>
          <TabsTrigger value="diagnostics" className="text-xs gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" /> Diagnostics ({diagnostics.length})
          </TabsTrigger>
        </TabsList>

        {/* 1. Connections & Environments */}
        <TabsContent value="connections" className="space-y-4">
          <form onSubmit={handleAddConnection} className="rounded-xl border border-border bg-card p-4 grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
            <div className="space-y-1">
              <Label className="text-[11px]">Connection name</Label>
              <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Customer Supabase" className="h-8 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Provider</Label>
              <select
                value={newProvider}
                onChange={(e) => setNewProvider(e.target.value as IntegrationProvider)}
                className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs"
              >
                <option value="supabase">Supabase</option>
                <option value="firebase">Firebase</option>
                <option value="rest">REST API</option>
                <option value="graphql">GraphQL</option>
              </select>
            </div>
            <div className="space-y-1 md:col-span-2">
              <Label className="text-[11px]">Base URL / Fixture URL</Label>
              <Input value={newUrl} onChange={(e) => setNewUrl(e.target.value)} placeholder="https://xyz.supabase.co" className="h-8 text-xs font-mono" />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">{newProvider === "firebase" ? "Firebase Project ID" : "Publishable Key / Ref"}</Label>
              {newProvider === "firebase" ? (
                <Input value={newFirebaseId} onChange={(e) => setNewFirebaseId(e.target.value)} placeholder="my-app-prod" className="h-8 text-xs font-mono" />
              ) : (
                <Input value={newPubKey} onChange={(e) => setNewPubKey(e.target.value)} placeholder="sb_publishable_..." className="h-8 text-xs font-mono" />
              )}
            </div>
            <Button type="submit" size="sm" className="h-8 text-xs gap-1.5">
              <Plus className="h-3.5 w-3.5" /> Add Backend
            </Button>
            <div className="md:col-span-6 flex items-center gap-2 text-[11px] text-muted-foreground">
              <Lock className="h-3.5 w-3.5 text-primary shrink-0" />
              <span>Service-role and private API keys must never go into client config; pass a server secret handle (e.g.</span>
              <Input
                value={newSecretRef}
                onChange={(e) => setNewSecretRef(e.target.value)}
                placeholder="optional server credentialReference (e.g. STRIPE_API)"
                className="h-6 max-w-xs text-[11px] font-mono"
              />
              <span>) resolved by `/api/integrations/broker`.</span>
            </div>
          </form>

          {integrations.dataSources.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center space-y-2">
              <Database className="h-8 w-8 mx-auto text-muted-foreground" />
              <p className="text-sm font-medium">No customer backends configured yet</p>
              <p className="text-xs text-muted-foreground">Add a Supabase, Firebase, REST, or GraphQL connection above, or load the E-Commerce Storefront preset.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {integrations.dataSources.map((ds) => {
                const env = ds.environments[ds.activeEnvironment];
                const lastTest = testOutput[ds.id];
                return (
                  <div key={ds.id} className="rounded-xl border border-border bg-card p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm flex items-center gap-2">
                          {ds.name}
                          <Badge variant="outline" className="text-[10px] font-mono uppercase">{ds.provider}</Badge>
                        </div>
                        <div className="text-[11px] font-mono text-muted-foreground truncate max-w-[260px]">{env?.baseUrl}</div>
                      </div>
                      <Badge variant={ds.status === "connected" ? "default" : ds.status === "error" ? "destructive" : "outline"} className="text-[10px]">
                        {ds.status}
                      </Badge>
                    </div>

                    <div className="flex items-center gap-1">
                      {(["development", "staging", "production"] as const).map((eName) => (
                        <Button
                          key={eName}
                          size="sm"
                          variant={ds.activeEnvironment === eName ? "default" : "outline"}
                          className="h-6 px-2 text-[10px] capitalize"
                          onClick={() => handleSwitchEnvironment(ds.id, eName)}
                        >
                          {eName}
                        </Button>
                      ))}
                    </div>

                    {lastTest && (
                      <div className="text-[11px] font-mono rounded-lg bg-surface px-2.5 py-1.5 border border-border flex items-center justify-between">
                        <span className={lastTest.ok ? "text-success" : "text-destructive"}>{lastTest.detail}</span>
                        <span>{lastTest.latencyMs}ms</span>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <Button size="sm" variant="secondary" className="h-7 text-xs flex-1 gap-1.5" onClick={() => handleTestConnection(ds.id)}>
                        <Play className="h-3 w-3" /> Test ({ds.activeEnvironment})
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs text-destructive"
                        onClick={() =>
                          updateIntegrations((prev) => ({
                            ...prev,
                            dataSources: prev.dataSources.filter((d) => d.id !== ds.id),
                          }))
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* 2. Visual Schema Designer */}
        <TabsContent value="schema" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 rounded-xl border border-border bg-card p-4 space-y-3">
            <div className="eyebrow">Customer Tables</div>
            <div className="flex gap-1.5">
              <Input value={newTableName} onChange={(e) => setNewTableName(e.target.value)} placeholder="new_table_name" className="h-8 text-xs font-mono" />
              <Button size="sm" className="h-8 text-xs" onClick={handleCreateTable}>Create</Button>
            </div>
            <div className="space-y-1">
              {integrations.tables.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTableId(t.id)}
                  className={`w-full px-3 py-2 rounded-lg text-left text-xs flex items-center justify-between border ${
                    activeTable?.id === t.id ? "border-primary bg-primary/10 font-medium" : "border-border hover:bg-hover"
                  }`}
                >
                  <span className="font-mono">{t.name}</span>
                  <span className="text-[10px] text-muted-foreground">{t.columns.length} cols · {t.sampleRows?.length ?? 0} rows</span>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8 rounded-xl border border-border bg-card p-4 space-y-4">
            {activeTable ? (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold font-mono">{activeTable.name}</h3>
                    <p className="text-[11px] text-muted-foreground">
                      Row Level Security: {activeTable.rlsEnabled ? "Enabled (Recommended)" : "Disabled"}
                    </p>
                  </div>
                  <div className="flex gap-1.5 items-center">
                    <Input value={newColName} onChange={(e) => setNewColName(e.target.value)} placeholder="column_name" className="h-7 w-32 text-xs font-mono" />
                    <select
                      value={newColType}
                      onChange={(e) => setNewColType(e.target.value as CustomerColumnSchema["type"])}
                      className="h-7 rounded-md border border-border bg-background px-2 text-xs"
                    >
                      <option value="text">text</option>
                      <option value="number">number</option>
                      <option value="boolean">boolean</option>
                      <option value="uuid">uuid</option>
                      <option value="timestamp">timestamp</option>
                      <option value="jsonb">jsonb</option>
                    </select>
                    <Button size="sm" variant="secondary" className="h-7 text-xs" onClick={handleAddColumn}>+ Column</Button>
                  </div>
                </div>

                <div className="rounded-lg border border-border overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-surface text-left text-[11px] text-muted-foreground">
                      <tr>
                        <th className="p-2">Column</th>
                        <th className="p-2">Type</th>
                        <th className="p-2">Relation / Key</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border font-mono">
                      {activeTable.columns.map((c) => (
                        <tr key={c.name}>
                          <td className="p-2">{c.name}</td>
                          <td className="p-2 text-muted-foreground">{c.type}</td>
                          <td className="p-2 text-[11px]">
                            {c.primary && <Badge variant="outline" className="text-[10px]">PK</Badge>}
                            {c.referencesTable && <Badge variant="secondary" className="text-[10px] ml-1">FK → {c.referencesTable}.{c.referencesColumn}</Badge>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">Select or create a table to design columns and relationships.</p>
            )}
          </div>
        </TabsContent>

        {/* 3. Visual Query Builder */}
        <TabsContent value="queries" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 rounded-xl border border-border bg-card p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="eyebrow">Saved Queries</span>
              <Button
                size="sm"
                variant="outline"
                className="h-6 text-[11px]"
                onClick={() => {
                  const tbl = integrations.tables[0];
                  const dsId = integrations.dataSources[0]?.id ?? tbl?.dataSourceId ?? "ds_local";
                  const qId = uid("q");
                  updateIntegrations((prev) => ({
                    ...prev,
                    queries: [
                      ...prev.queries,
                      {
                        id: qId,
                        name: `fetch${tbl?.name ? tbl.name.charAt(0).toUpperCase() + tbl.name.slice(1) : "Items"}`,
                        dataSourceId: dsId,
                        table: tbl?.name ?? "products",
                        columns: tbl?.columns.map((c) => c.name) ?? ["*"],
                        filters: [],
                        limit: 25,
                      },
                    ],
                  }));
                  setSelectedQueryId(qId);
                }}
              >
                + Query
              </Button>
            </div>
            {integrations.queries.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setSelectedQueryId(q.id)}
                className={`w-full px-3 py-2 rounded-lg text-left text-xs border ${
                  activeQuery?.id === q.id ? "border-primary bg-primary/10" : "border-border hover:bg-hover"
                }`}
              >
                <div className="font-semibold">{q.name}</div>
                <div className="text-[11px] font-mono text-muted-foreground">FROM {q.table} ({q.filters.length} filters)</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 rounded-xl border border-border bg-card p-4 space-y-4">
            {activeQuery ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">{activeQuery.name}</h3>
                    <p className="text-[11px] font-mono text-muted-foreground">
                      SELECT {activeQuery.columns.join(", ") || "*"} FROM {activeQuery.table}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      value={querySearchVar}
                      onChange={(e) => setQuerySearchVar(e.target.value)}
                      placeholder="Test variable searchQuery..."
                      className="h-7 w-44 text-xs"
                    />
                    <Button size="sm" className="h-7 text-xs gap-1.5" onClick={handleRunActiveQuery}>
                      <Play className="h-3 w-3" /> Run Query
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-[11px]">Filter Clauses (No SQL Required)</Label>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 text-[11px]"
                      onClick={() => {
                        updateIntegrations((prev) => ({
                          ...prev,
                          queries: prev.queries.map((q) =>
                            q.id === activeQuery.id
                              ? {
                                  ...q,
                                  filters: [
                                    ...q.filters,
                                    { id: uid("flt"), field: "name", operator: "ilike", value: "searchQuery", valueSource: "variable", optional: true },
                                  ],
                                }
                              : q,
                          ),
                        }));
                      }}
                    >
                      + Add Filter
                    </Button>
                  </div>
                  {activeQuery.filters.map((f) => (
                    <div key={f.id} className="grid grid-cols-4 gap-2 items-center">
                      <Input
                        value={f.field}
                        onChange={(e) =>
                          updateIntegrations((prev) => ({
                            ...prev,
                            queries: prev.queries.map((q) =>
                              q.id === activeQuery.id
                                ? { ...q, filters: q.filters.map((fl) => (fl.id === f.id ? { ...fl, field: e.target.value } : fl)) }
                                : q,
                            ),
                          }))
                        }
                        className="h-7 text-xs font-mono"
                      />
                      <select
                        value={f.operator}
                        onChange={(e) =>
                          updateIntegrations((prev) => ({
                            ...prev,
                            queries: prev.queries.map((q) =>
                              q.id === activeQuery.id
                                ? { ...q, filters: q.filters.map((fl) => (fl.id === f.id ? { ...fl, operator: e.target.value as QueryFilterOperator } : fl)) }
                                : q,
                            ),
                          }))
                        }
                        className="h-7 rounded-md border border-border bg-background px-2 text-xs font-mono"
                      >
                        <option value="eq">eq</option>
                        <option value="neq">neq</option>
                        <option value="ilike">ilike</option>
                        <option value="contains">contains</option>
                        <option value="gt">gt</option>
                        <option value="lt">lt</option>
                      </select>
                      <Input
                        value={f.value}
                        onChange={(e) =>
                          updateIntegrations((prev) => ({
                            ...prev,
                            queries: prev.queries.map((q) =>
                              q.id === activeQuery.id
                                ? { ...q, filters: q.filters.map((fl) => (fl.id === f.id ? { ...fl, value: e.target.value } : fl)) }
                                : q,
                            ),
                          }))
                        }
                        className="h-7 text-xs font-mono"
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs text-destructive"
                        onClick={() =>
                          updateIntegrations((prev) => ({
                            ...prev,
                            queries: prev.queries.map((q) =>
                              q.id === activeQuery.id ? { ...q, filters: q.filters.filter((fl) => fl.id !== f.id) } : q,
                            ),
                          }))
                        }
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                </div>

                {queryResult && (
                  <div className="rounded-lg border border-border bg-surface p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className={queryResult.ok ? "text-success" : "text-destructive"}>
                        {queryResult.ok ? `Returned ${queryResult.rows.length} row(s)` : queryResult.error}
                      </span>
                      <span>{queryResult.fromCache ? "CACHE HIT" : "FRESH"} · {queryResult.latencyMs}ms</span>
                    </div>
                    <pre className="text-[11px] font-mono overflow-x-auto max-h-48 thin-scroll">
                      {JSON.stringify(queryResult.rows, null, 2)}
                    </pre>
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-muted-foreground">Select or add a query to build visual filters and inspect data.</p>
            )}
          </div>
        </TabsContent>

        {/* 4. REST / OpenAPI / GraphQL Console */}
        <TabsContent value="apis" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <h3 className="text-sm font-semibold">REST Operation Builder</h3>
            <div className="grid grid-cols-4 gap-2">
              <select
                value={restMethod}
                onChange={(e) => setRestMethod(e.target.value as RestHttpMethod)}
                className="h-8 rounded-md border border-border bg-background px-2 text-xs font-mono"
              >
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="PATCH">PATCH</option>
                <option value="DELETE">DELETE</option>
              </select>
              <Input value={restName} onChange={(e) => setRestName(e.target.value)} placeholder="Operation name" className="h-8 text-xs col-span-1" />
              <Input value={restPath} onChange={(e) => setRestPath(e.target.value)} placeholder="/endpoint" className="h-8 text-xs font-mono col-span-2" />
            </div>
            <Button size="sm" className="h-8 text-xs" onClick={handleAddRestOp}>Save REST Operation</Button>

            <div className="space-y-1.5 pt-2 border-t border-border">
              <Label className="text-[11px]">Saved REST Operations ({integrations.restOperations.length})</Label>
              {integrations.restOperations.map((op) => (
                <div key={op.id} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-border text-xs">
                  <span className="font-mono"><Badge variant="outline" className="mr-2 text-[10px]">{op.method}</Badge>{op.name} ({op.path})</span>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-6 text-[11px]"
                    onClick={async () => {
                      const res = await runtime.executeRest(op.id);
                      setRestResult(JSON.stringify(res, null, 2));
                    }}
                  >
                    Send
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <h3 className="text-sm font-semibold">Import OpenAPI 3.x Spec & Response Console</h3>
            <Textarea
              value={openApiDraft}
              onChange={(e) => setOpenApiDraft(e.target.value)}
              placeholder='Paste OpenAPI JSON (e.g. {"openapi":"3.0.0","paths":{"/items":{"get":{"operationId":"listItems"}}}})'
              className="min-h-[84px] text-xs font-mono"
            />
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={handleImportOpenApi}>Import OpenAPI JSON</Button>
            {restResult && (
              <pre className="p-3 rounded-lg bg-surface border border-border text-[11px] font-mono max-h-48 overflow-auto thin-scroll">
                {restResult}
              </pre>
            )}
          </div>
        </TabsContent>

        {/* 5. Customer Auth & Offline Sync */}
        <TabsContent value="auth" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <h3 className="text-sm font-semibold">Customer Application Authentication</h3>
            <p className="text-xs text-muted-foreground">
              End-user sessions here are strictly isolated from your LostGit Studio developer login.
            </p>
            {runtime.getCustomerSession() ? (
              <div className="rounded-lg border border-border bg-surface p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold flex items-center gap-1.5 text-success"><CheckCircle2 className="h-3.5 w-3.5" /> Signed In</span>
                  <Badge variant="outline" className="text-[10px] font-mono">{runtime.getCustomerSession()?.user.provider}</Badge>
                </div>
                <div className="font-mono text-[11px]">{runtime.getCustomerSession()?.user.email}</div>
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => runtime.signOutCustomer()}>Sign Out Customer</Button>
              </div>
            ) : (
              <div className="space-y-2">
                <Input value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="Customer email" className="h-8 text-xs" />
                <Input type="password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} placeholder="Password" className="h-8 text-xs" />
                <Button
                  size="sm"
                  className="h-8 text-xs"
                  onClick={async () => {
                    const res = await runtime.signInCustomer(authEmail, authPassword);
                    if (res.ok) toast.success(`Signed in customer ${authEmail}`);
                    else toast.error(res.errorMessage ?? "Auth failed");
                  }}
                >
                  Sign In Customer (Isolated Session)
                </Button>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <h3 className="text-sm font-semibold">Offline Cache & Pending Mutation Queue</h3>
            <p className="text-xs text-muted-foreground">
              Queued offline customer mutations automatically sync once connectivity returns.
            </p>
            <div className="flex items-center gap-2 text-xs font-mono">
              <Badge variant="outline">{runtime.getOfflineQueue().length} pending write(s)</Badge>
              <Button
                size="sm"
                variant="secondary"
                className="h-7 text-xs gap-1.5"
                onClick={async () => {
                  runtime.setOnline(true);
                  const out = await runtime.syncOfflineQueue();
                  toast.success(`Synced ${out.flushed} queued write(s)`);
                }}
              >
                <RefreshCw className="h-3 w-3" /> Sync Pending Queue
              </Button>
            </div>
          </div>
        </TabsContent>

        {/* 6. Diagnostics */}
        <TabsContent value="diagnostics" className="space-y-2">
          {diagnostics.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-6 text-center text-xs text-success flex items-center justify-center gap-2">
              <CheckCircle2 className="h-4 w-4" /> All integration checks, SSRF validations, and security scans passed cleanly.
            </div>
          ) : (
            diagnostics.map((d) => (
              <div key={d.id} className="rounded-xl border border-border bg-card p-3 flex items-start gap-3 text-xs">
                <AlertTriangle className={`h-4 w-4 shrink-0 mt-0.5 ${d.severity === "error" ? "text-destructive" : "text-warning"}`} />
                <div className="space-y-0.5">
                  <div className="font-semibold">{d.targetName} <Badge variant="outline" className="text-[10px] ml-1">{d.code}</Badge></div>
                  <div className="text-muted-foreground">{d.message}</div>
                  <div className="text-[11px] font-mono text-primary">Fix: {d.remediation}</div>
                </div>
              </div>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
