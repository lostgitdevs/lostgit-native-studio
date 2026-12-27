import { z } from "zod";
import { ApplicationIntegrationsZod } from "@/features/integrations/schemas";
import type { AppSchema, Project } from "@/types";

export const ComponentPropsSchema = z
  .object({
    x: z.number(),
    y: z.number(),
    w: z.number().positive(),
    h: z.number().positive(),
    background: z.string().optional(),
    color: z.string().optional(),
    fontFamily: z.string().optional(),
    fontSize: z.number().optional(),
    fontWeight: z.number().optional(),
    borderWidth: z.number().optional(),
    borderColor: z.string().optional(),
    radius: z.number().optional(),
    opacity: z.number().optional(),
    shadow: z.enum(["none", "sm", "md", "lg"]).optional(),
    icon: z.string().optional(),
    align: z.enum(["left", "center", "right"]).optional(),
    padding: z.number().optional(),
    margin: z.number().optional(),
    gap: z.number().optional(),
    minW: z.number().optional(),
    minH: z.number().optional(),
    maxW: z.number().optional(),
    maxH: z.number().optional(),
    position: z.enum(["absolute", "flow"]).optional(),
    constraintH: z.enum(["left", "right", "center", "stretch"]).optional(),
    constraintV: z.enum(["top", "bottom", "center", "stretch"]).optional(),
    autoLayout: z.enum(["none", "horizontal", "vertical", "grid"]).optional(),
    responsive: z.enum(["fixed", "fill", "hug"]).optional(),
    text: z.string().optional(),
    placeholder: z.string().optional(),
    hidden: z.boolean().optional(),
    items: z.array(z.string()).optional(),
    active: z.number().optional(),
    src: z.string().optional(),
    assetId: z.string().optional(),
  })
  .passthrough();

export const ComponentActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("none") }),
  z.object({ type: z.literal("navigate"), screenId: z.string() }),
  z.object({ type: z.literal("goBack") }),
  z.object({ type: z.literal("workflow"), workflowId: z.string() }),
  z.object({
    type: z.literal("setVariable"),
    name: z.string(),
    operation: z.enum(["set", "increment", "decrement"]),
    value: z.string(),
  }),
  z.object({ type: z.literal("toast"), message: z.string() }),
  z.object({ type: z.literal("openUrl"), url: z.string() }),
]);

export const AppComponentSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  name: z.string().min(1),
  parentId: z.string().nullable().default(null),
  locked: z.boolean().default(false),
  props: ComponentPropsSchema,
  overrides: z
    .object({
      android: ComponentPropsSchema.partial().optional(),
      ios: ComponentPropsSchema.partial().optional(),
    })
    .default({}),
  actions: z.record(z.string(), ComponentActionSchema).default({}),
  binding: z
    .object({
      kind: z.enum(["static", "dynamic", "variable", "database", "api", "conditional"]),
      value: z.string(),
      sourceId: z.string().optional(),
      path: z.string().optional(),
      transform: z.string().optional(),
      itemAlias: z.string().optional(),
      fallback: z.string().optional(),
      repeatQueryId: z.string().optional(),
    })
    .nullable()
    .default(null),
});

export const ScreenSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  components: z.array(AppComponentSchema),
});

export const AppSchemaZod = z.object({
  schemaVersion: z.literal(1).default(1),
  name: z.string().min(1),
  theme: z.object({
    mode: z.enum(["light", "dark"]),
    primary: z.string(),
    font: z.string().default("Geist"),
  }),
  initialScreenId: z.string().min(1),
  screens: z.array(ScreenSchema).min(1),
  navigation: z
    .object({
      type: z.enum(["tabs", "stack"]),
      routes: z.array(
        z.object({
          screenId: z.string(),
          label: z.string(),
          icon: z.string(),
        }),
      ),
    })
    .default({ type: "stack", routes: [] }),
  variables: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        type: z.enum(["string", "number", "boolean", "list"]),
        value: z.string(),
      }),
    )
    .default([]),
  workflows: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        nodes: z.array(
          z.object({
            id: z.string(),
            kind: z.string(),
            category: z.string(),
            label: z.string(),
            position: z.object({ x: z.number(), y: z.number() }),
            config: z.record(z.string(), z.string()),
          }),
        ),
        edges: z.array(
          z.object({
            id: z.string(),
            source: z.string(),
            target: z.string(),
            sourceHandle: z.string().nullable(),
            label: z.string().nullable(),
          }),
        ),
      }),
    )
    .default([]),
  integrations: ApplicationIntegrationsZod.optional(),
});

export const ProjectExportSchema = z.object({
  format: z.literal("lostgit-studio-project"),
  exportedAt: z.string(),
  project: z.object({
    name: z.string().min(1),
    appName: z.string().min(1),
    description: z.string().default(""),
    packageName: z.string().min(1),
    bundleId: z.string().min(1),
    platforms: z.array(z.enum(["android", "ios"])).min(1),
    backend: z.string().default("Supabase"),
    aiProvider: z.string().default("Claude"),
  }),
  app: AppSchemaZod,
});

export function validateAppSchema(raw: unknown): { ok: true; data: AppSchema } | { ok: false; error: string } {
  const res = AppSchemaZod.safeParse(raw);
  if (!res.success) {
    const issue = res.error.issues[0];
    return {
      ok: false,
      error: issue ? `${issue.path.join(".") || "schema"}: ${issue.message}` : "Invalid AppSchema",
    };
  }
  return { ok: true, data: res.data as unknown as AppSchema };
}

export function validateProjectExport(
  raw: unknown,
): { ok: true; projectMeta: Partial<Project>; app: AppSchema } | { ok: false; error: string } {
  // Accept either wrapped ProjectExportSchema or raw AppSchema v1
  const wrapped = ProjectExportSchema.safeParse(raw);
  if (wrapped.success) {
    return {
      ok: true,
      projectMeta: wrapped.data.project,
      app: wrapped.data.app as unknown as AppSchema,
    };
  }
  const direct = validateAppSchema(raw);
  if (direct.ok) {
    return {
      ok: true,
      projectMeta: { name: direct.data.name, appName: direct.data.name },
      app: direct.data,
    };
  }
  return { ok: false, error: direct.error };
}
