import type { ActionEvent, AppSchema, ComponentAction, ComponentProps, ComponentType, DataBinding, EditScope, Platform } from "@/types";

export type AIProviderId = "openai" | "anthropic" | "gemini" | "test-fixture";
export type ModelRoutingMode = "auto" | "fast" | "balanced" | "advanced";

export type AIErrorCode =
  | "AI_PROVIDER_NOT_CONFIGURED"
  | "AI_PROVIDER_UNAVAILABLE"
  | "AI_MODEL_UNSUPPORTED"
  | "AI_REQUEST_INVALID"
  | "AI_CONTEXT_TOO_LARGE"
  | "AI_ATTACHMENT_INVALID"
  | "AI_PERMISSION_DENIED"
  | "AI_RATE_LIMITED"
  | "AI_BUDGET_EXCEEDED"
  | "AI_GENERATION_TIMEOUT"
  | "AI_GENERATION_CANCELLED"
  | "AI_OUTPUT_INVALID"
  | "AI_PROPOSAL_STALE"
  | "AI_DOCUMENT_CONFLICT"
  | "AI_VALIDATION_FAILED"
  | "AI_APPLICATION_FAILED";

export interface ModelCapabilities {
  providerId: AIProviderId;
  modelId: string;
  label: string;
  text: boolean;
  structuredOutput: boolean;
  vision: boolean;
  streaming: boolean;
  toolCalling: boolean;
  contextWindow: number;
  maxOutputTokens: number;
  inputCostPer1MUsd: number;
  outputCostPer1MUsd: number;
  isTestFixture?: boolean;
}

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  cachedTokens?: number;
  imageUnits?: number;
  estimatedCostUsd: number;
}

export type AIIntent =
  | "generate_application"
  | "generate_screen"
  | "modify_component"
  | "modify_layout"
  | "modify_theme"
  | "platform_customization"
  | "logic_and_variables"
  | "screenshot_to_app"
  | "sketch_to_app"
  | "review_and_accessibility"
  | "explain";

export interface ApplicationPlanScreen {
  id: string;
  name: string;
  purpose: string;
  keyComponents: string[];
}

export interface ApplicationPlan {
  id: string;
  appName: string;
  category: string;
  targetUsers: string;
  designDirection: string;
  supportedPlatforms: Platform[];
  palette: { primary: string; mode: "light" | "dark"; accent: string };
  typography: { headingFont: string; bodyFont: string };
  navigationType: "tabs" | "stack";
  screens: ApplicationPlanScreen[];
  variables: { name: string; type: "string" | "number" | "boolean"; initialValue: string }[];
  notes: string[];
  approved: boolean;
}

export type AIOperation =
  | { type: "CREATE_SCREEN"; temporaryId: string; name: string; setAsInitial?: boolean }
  | { type: "UPDATE_SCREEN"; screenId: string; name: string }
  | { type: "DELETE_SCREEN"; screenId: string }
  | {
      type: "INSERT_COMPONENT";
      temporaryId: string;
      screenId: string;
      parentId?: string | null;
      componentType: ComponentType;
      name: string;
      props: Partial<ComponentProps>;
      overrides?: Partial<Record<Platform, Partial<ComponentProps>>>;
      actions?: Partial<Record<ActionEvent, ComponentAction>>;
      binding?: DataBinding | null;
    }
  | {
      type: "UPDATE_COMPONENT" | "UPDATE_LAYOUT" | "UPDATE_STYLE" | "UPDATE_PROPERTY";
      componentId: string;
      scope?: EditScope;
      props: Partial<ComponentProps>;
      name?: string;
    }
  | { type: "MOVE_COMPONENT"; componentId: string; x: number; y: number; w?: number; h?: number }
  | { type: "REPARENT_COMPONENT"; componentId: string; parentId: string | null }
  | { type: "REMOVE_COMPONENT"; componentId: string }
  | { type: "SET_PLATFORM_OVERRIDE"; componentId: string; platform: Platform; props: Partial<ComponentProps> }
  | { type: "RESET_PLATFORM_OVERRIDE"; componentId: string; platform: Platform; propKey: keyof ComponentProps }
  | { type: "CREATE_VARIABLE"; name: string; varType: "string" | "number" | "boolean" | "list"; value: string }
  | { type: "UPDATE_VARIABLE"; name: string; value: string }
  | { type: "CREATE_ACTION" | "UPDATE_ACTION"; componentId: string; event: ActionEvent; action: ComponentAction }
  | { type: "REMOVE_ACTION"; componentId: string; event: ActionEvent }
  | { type: "CREATE_THEME_TOKEN" | "UPDATE_THEME_TOKEN"; mode?: "light" | "dark"; primary?: string; font?: string }
  | { type: "SET_INITIAL_SCREEN"; screenId: string }
  | {
      type: "CREATE_QUERY";
      queryId: string;
      name: string;
      dataSourceId: string;
      table: string;
      columns: string[];
      filterField?: string;
      filterOperator?: "eq" | "ilike" | "contains";
      filterVariable?: string;
    }
  | {
      type: "CREATE_BINDING";
      componentId: string;
      kind: "static" | "dynamic" | "variable" | "database" | "api" | "conditional";
      value: string;
      sourceId?: string;
      path?: string;
      transform?: string;
      repeatQueryId?: string;
    }
  | {
      type: "CONFIGURE_AUTH_FLOW";
      dataSourceId: string;
      provider: "supabase" | "firebase";
      methods: ("email_password" | "magic_link" | "oauth_google" | "oauth_github")[];
      loginScreenId?: string;
      authenticatedHomeScreenId?: string;
    }
  | {
      type: "CREATE_WORKFLOW";
      workflowId: string;
      name: string;
      steps: { label: string; kind: string; category: string; config?: Record<string, string> }[];
    };

export interface AIWarning {
  severity: "info" | "warning" | "destructive";
  message: string;
  operationIndex?: number;
}

export interface AIAssetRequest {
  placeholderId: string;
  description: string;
  suggestedType: "Image" | "Icon";
}

export interface AIProposal {
  id: string;
  schemaVersion: 1;
  projectId: string;
  baseRevision: number;
  baseLocalRevision: string;
  title: string;
  summary: string;
  intent: AIIntent;
  providerId: AIProviderId;
  modelId: string;
  isSimulated: boolean;
  operations: AIOperation[];
  warnings: AIWarning[];
  requiredAssets: AIAssetRequest[];
  plan?: ApplicationPlan;
  status: "pending" | "accepted" | "partially_accepted" | "rejected" | "stale";
}

export interface AIStreamEvent {
  type:
    | "request_started"
    | "context_prepared"
    | "plan_ready"
    | "generation_started"
    | "screen_generated"
    | "component_group_generated"
    | "validation_started"
    | "validation_completed"
    | "proposal_ready"
    | "usage_updated"
    | "completed"
    | "cancelled"
    | "failed";
  label: string;
  timestamp: string;
  usage?: TokenUsage;
  proposal?: AIProposal;
  errorCode?: AIErrorCode;
}

export interface AIReviewFinding {
  id: string;
  severity: "critical" | "high" | "medium" | "low" | "suggestion";
  category: "accessibility" | "navigation" | "layout" | "design" | "platform";
  title: string;
  description: string;
  screenId: string;
  screenName: string;
  componentId?: string;
  componentName?: string;
  fixProposal?: AIProposal;
}

export interface AIProjectMemoryItem {
  id: string;
  projectId: string;
  memoryType: "design_style" | "palette" | "typography" | "android_pref" | "ios_pref" | "architecture" | "requirement";
  content: string;
  approved: boolean;
  createdAt: string;
}

export interface AIUsageRecord {
  id: string;
  projectId: string;
  providerId: AIProviderId;
  modelId: string;
  intent: AIIntent;
  usage: TokenUsage;
  isSimulated: boolean;
  createdAt: string;
}

export interface AIContextPayload {
  projectId: string;
  projectName: string;
  baseRevision: number;
  baseLocalRevision: string;
  theme: AppSchema["theme"];
  activeScreenId: string;
  activeScreenName: string;
  screensSummary: { id: string; name: string; componentCount: number }[];
  selectedComponents: { id: string; name: string; type: ComponentType; props: ComponentProps; overrides: unknown }[];
  activeScreenComponents: { id: string; name: string; type: ComponentType; parentId: string | null }[];
  variables: AppSchema["variables"];
  memory: AIProjectMemoryItem[];
  mentions: string[];
  estimatedTokens: number;
}
