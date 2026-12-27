import { z } from "zod";
import type { ComponentType } from "@/types";
import type { AIProposal } from "@/features/ai/types";

export const REGISTERED_COMPONENT_TYPES: readonly ComponentType[] = [
  "text", "heading", "button", "icon", "image", "divider", "spacer",
  "row", "column", "stack", "container", "grid", "scroll", "safearea", "card",
  "input", "password", "checkbox", "radio", "switch", "dropdown", "slider",
  "datepicker", "timepicker", "otp",
  "appbar", "bottomnav", "drawer", "tabs", "navrail",
  "list", "video", "audio", "map", "chart", "calendar", "qr", "camera", "webview", "payment",
] as const;

const ComponentTypeEnum = z.enum(REGISTERED_COMPONENT_TYPES as [ComponentType, ...ComponentType[]]);
const PlatformEnum = z.enum(["android", "ios"]);
const EditScopeEnum = z.enum(["shared", "android", "ios"]);
const ActionEventEnum = z.enum(["onClick", "onLongPress", "onChange", "onSubmit", "onFocus", "onPageLoad"]);

const PartialPropsSchema = z
  .object({
    x: z.number().finite().min(-1000).max(2000).optional(),
    y: z.number().finite().min(-1000).max(5000).optional(),
    w: z.number().finite().min(1).max(1200).optional(),
    h: z.number().finite().min(1).max(2000).optional(),
    background: z.string().max(64).optional(),
    color: z.string().max(64).optional(),
    fontFamily: z.string().max(80).optional(),
    fontSize: z.number().min(8).max(96).optional(),
    fontWeight: z.number().min(100).max(900).optional(),
    borderWidth: z.number().min(0).max(24).optional(),
    borderColor: z.string().max(64).optional(),
    radius: z.number().min(0).max(200).optional(),
    opacity: z.number().min(0).max(100).optional(),
    shadow: z.enum(["none", "sm", "md", "lg"]).optional(),
    icon: z.string().max(64).optional(),
    align: z.enum(["left", "center", "right"]).optional(),
    padding: z.number().min(0).max(120).optional(),
    margin: z.number().min(0).max(120).optional(),
    gap: z.number().min(0).max(120).optional(),
    autoLayout: z.enum(["none", "horizontal", "vertical"]).optional(),
    responsive: z.enum(["fixed", "fill", "hug"]).optional(),
    text: z.string().max(2000).optional(),
    placeholder: z.string().max(500).optional(),
    hidden: z.boolean().optional(),
    items: z.array(z.string().max(200)).max(50).optional(),
    active: z.number().int().min(0).max(49).optional(),
    src: z.string().max(100_000).optional(),
    assetId: z.string().max(120).optional(),
  })
  .strict();

const ActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("none") }),
  z.object({ type: z.literal("navigate"), screenId: z.string().min(1) }),
  z.object({ type: z.literal("goBack") }),
  z.object({ type: z.literal("workflow"), workflowId: z.string().min(1) }),
  z.object({
    type: z.literal("setVariable"),
    name: z.string().min(1).max(64),
    operation: z.enum(["set", "increment", "decrement"]),
    value: z.string().max(500),
  }),
  z.object({ type: z.literal("toast"), message: z.string().max(300) }),
  z.object({ type: z.literal("openUrl"), url: z.string().max(500) }),
]);

export const AIOperationSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("CREATE_SCREEN"),
    temporaryId: z.string().min(1),
    name: z.string().min(1).max(80),
    setAsInitial: z.boolean().optional(),
  }),
  z.object({
    type: z.literal("UPDATE_SCREEN"),
    screenId: z.string().min(1),
    name: z.string().min(1).max(80),
  }),
  z.object({
    type: z.literal("DELETE_SCREEN"),
    screenId: z.string().min(1),
  }),
  z.object({
    type: z.literal("INSERT_COMPONENT"),
    temporaryId: z.string().min(1),
    screenId: z.string().min(1),
    parentId: z.string().nullable().optional(),
    componentType: ComponentTypeEnum,
    name: z.string().min(1).max(80),
    props: PartialPropsSchema,
    overrides: z
      .object({
        android: PartialPropsSchema.optional(),
        ios: PartialPropsSchema.optional(),
      })
      .optional(),
    actions: z.record(z.string(), ActionSchema).optional(),
    binding: z
      .object({
        kind: z.enum(["static", "dynamic", "variable", "database", "api", "conditional"]),
        value: z.string().max(500),
      })
      .nullable()
      .optional(),
  }),
  z.object({
    type: z.enum(["UPDATE_COMPONENT", "UPDATE_LAYOUT", "UPDATE_STYLE", "UPDATE_PROPERTY"]),
    componentId: z.string().min(1),
    scope: EditScopeEnum.optional(),
    props: PartialPropsSchema,
    name: z.string().min(1).max(80).optional(),
  }),
  z.object({
    type: z.literal("MOVE_COMPONENT"),
    componentId: z.string().min(1),
    x: z.number().finite().min(-1000).max(2000),
    y: z.number().finite().min(-1000).max(5000),
    w: z.number().finite().min(1).max(1200).optional(),
    h: z.number().finite().min(1).max(2000).optional(),
  }),
  z.object({
    type: z.literal("REPARENT_COMPONENT"),
    componentId: z.string().min(1),
    parentId: z.string().nullable(),
  }),
  z.object({ type: z.literal("REMOVE_COMPONENT"), componentId: z.string().min(1) }),
  z.object({
    type: z.literal("SET_PLATFORM_OVERRIDE"),
    componentId: z.string().min(1),
    platform: PlatformEnum,
    props: PartialPropsSchema,
  }),
  z.object({
    type: z.literal("RESET_PLATFORM_OVERRIDE"),
    componentId: z.string().min(1),
    platform: PlatformEnum,
    propKey: z.string().min(1),
  }),
  z.object({
    type: z.literal("CREATE_VARIABLE"),
    name: z.string().min(1).max(64),
    varType: z.enum(["string", "number", "boolean", "list"]),
    value: z.string().max(500),
  }),
  z.object({ type: z.literal("UPDATE_VARIABLE"), name: z.string().min(1), value: z.string().max(500) }),
  z.object({
    type: z.enum(["CREATE_ACTION", "UPDATE_ACTION"]),
    componentId: z.string().min(1),
    event: ActionEventEnum,
    action: ActionSchema,
  }),
  z.object({
    type: z.literal("REMOVE_ACTION"),
    componentId: z.string().min(1),
    event: ActionEventEnum,
  }),
  z.object({
    type: z.enum(["CREATE_THEME_TOKEN", "UPDATE_THEME_TOKEN"]),
    mode: z.enum(["light", "dark"]).optional(),
    primary: z.string().max(64).optional(),
    font: z.string().max(80).optional(),
  }),
  z.object({ type: z.literal("SET_INITIAL_SCREEN"), screenId: z.string().min(1) }),
  z.object({
    type: z.literal("CREATE_QUERY"),
    queryId: z.string().min(1).max(64),
    name: z.string().min(1).max(80),
    dataSourceId: z.string().min(1).max(64),
    table: z.string().min(1).max(64),
    columns: z.array(z.string().min(1).max(64)).min(1),
    filterField: z.string().max(64).optional(),
    filterOperator: z.enum(["eq", "ilike", "contains"]).optional(),
    filterVariable: z.string().max(64).optional(),
  }),
  z.object({
    type: z.literal("CREATE_BINDING"),
    componentId: z.string().min(1),
    kind: z.enum(["static", "dynamic", "variable", "database", "api", "conditional"]),
    value: z.string().max(500),
    sourceId: z.string().max(64).optional(),
    path: z.string().max(200).optional(),
    transform: z.string().max(80).optional(),
    repeatQueryId: z.string().max(64).optional(),
  }),
  z.object({
    type: z.literal("CONFIGURE_AUTH_FLOW"),
    dataSourceId: z.string().min(1),
    provider: z.enum(["supabase", "firebase"]),
    methods: z.array(z.enum(["email_password", "magic_link", "oauth_google", "oauth_github"])).min(1),
    loginScreenId: z.string().optional(),
    authenticatedHomeScreenId: z.string().optional(),
  }),
  z.object({
    type: z.literal("CREATE_WORKFLOW"),
    workflowId: z.string().min(1).max(64),
    name: z.string().min(1).max(80),
    steps: z
      .array(
        z.object({
          label: z.string().min(1).max(80),
          kind: z.string().min(1).max(64),
          category: z.string().min(1).max(40),
          config: z.record(z.string(), z.string()).optional(),
        }),
      )
      .min(1),
  }),
]);

export const AIProposalZod = z.object({
  id: z.string().min(1),
  schemaVersion: z.literal(1),
  projectId: z.string().min(1),
  baseRevision: z.number().int().min(1),
  baseLocalRevision: z.string(),
  title: z.string().min(1).max(160),
  summary: z.string().max(1000),
  intent: z.string().min(1),
  providerId: z.enum(["openai", "anthropic", "gemini", "test-fixture"]),
  modelId: z.string().min(1),
  isSimulated: z.boolean(),
  operations: z.array(AIOperationSchema).max(250),
  warnings: z
    .array(
      z.object({
        severity: z.enum(["info", "warning", "destructive"]),
        message: z.string(),
        operationIndex: z.number().int().optional(),
      }),
    )
    .default([]),
  requiredAssets: z
    .array(
      z.object({
        placeholderId: z.string(),
        description: z.string(),
        suggestedType: z.enum(["Image", "Icon"]),
      }),
    )
    .default([]),
  plan: z.unknown().optional(),
  status: z.enum(["pending", "accepted", "partially_accepted", "rejected", "stale"]).default("pending"),
});

export function validateAIProposal(
  raw: unknown,
): { ok: true; proposal: AIProposal } | { ok: false; error: string; operationIndex?: number } {
  const parsed = AIProposalZod.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const opIdx = issue?.path[0] === "operations" && typeof issue.path[1] === "number" ? issue.path[1] : undefined;
    return {
      ok: false,
      error: issue ? `${issue.path.join(".")}: ${issue.message}` : "Invalid AI proposal structure.",
      operationIndex: opIdx,
    };
  }
  return { ok: true, proposal: parsed.data as unknown as AIProposal };
}
