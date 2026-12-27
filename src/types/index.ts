import type { ApplicationIntegrations } from "@/features/integrations/types";

// Shared domain types for LostGit Studio. UI components import from here only.

export type Platform = "android" | "ios";
export type EditScope = "shared" | Platform;
export type PlatformView = Platform | "both";
export type Availability = "available" | "demo" | "planned";

export type ComponentType =
  | "text" | "heading" | "button" | "icon" | "image" | "divider" | "spacer"
  | "row" | "column" | "stack" | "container" | "grid" | "scroll" | "safearea" | "card"
  | "input" | "password" | "checkbox" | "radio" | "switch" | "dropdown" | "slider"
  | "datepicker" | "timepicker" | "otp"
  | "appbar" | "bottomnav" | "drawer" | "tabs" | "navrail"
  | "list" | "video" | "audio" | "map" | "chart" | "calendar" | "qr" | "camera" | "webview" | "payment";

export type ComponentCategory = "Basic" | "Layout" | "Forms" | "Navigation" | "Advanced";

export interface ComponentStyle {
  background?: string;
  color?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  lineHeight?: number;
  letterSpacing?: number;
  textDecoration?: "none" | "underline" | "line-through";
  textOverflow?: "clip" | "ellipsis";
  borderWidth?: number;
  borderColor?: string;
  radius?: number;
  cornerTopLeft?: number;
  cornerTopRight?: number;
  cornerBottomLeft?: number;
  cornerBottomRight?: number;
  opacity?: number;
  shadow?: "none" | "sm" | "md" | "lg";
  gradient?: string;
  icon?: string;
  align?: "left" | "center" | "right";
  padding?: number;
  margin?: number;
  gap?: number;
}

export interface Layout {
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;
  minW?: number;
  minH?: number;
  maxW?: number;
  maxH?: number;
  aspectRatioLocked?: boolean;
  position?: "absolute" | "flow";
  constraintH?: "left" | "right" | "center" | "stretch";
  constraintV?: "top" | "bottom" | "center" | "stretch";
  autoLayout?: "none" | "horizontal" | "vertical" | "grid";
  alignItems?: "start" | "center" | "end" | "stretch";
  justifyContent?: "start" | "center" | "end" | "between";
  flexWrap?: boolean;
  columns?: number;
  overflow?: "hidden" | "visible" | "scroll";
  responsive?: "fixed" | "fill" | "hug";
}

export interface ComponentContent {
  text?: string;
  placeholder?: string;
  hidden?: boolean;
  items?: string[];
  active?: number;
  src?: string;
  assetId?: string;
}

export type ComponentProps = ComponentStyle & Layout & ComponentContent;
export type PropKey = keyof ComponentProps;
export type PlatformOverrides = Partial<Record<Platform, Partial<ComponentProps>>>;

export type ActionEvent = "onClick" | "onLongPress" | "onChange" | "onSubmit" | "onFocus" | "onPageLoad";
export type ComponentAction =
  | { type: "none" }
  | { type: "navigate"; screenId: string }
  | { type: "goBack" }
  | { type: "workflow"; workflowId: string }
  | { type: "setVariable"; name: string; operation: "set" | "increment" | "decrement"; value: string }
  | { type: "toast"; message: string }
  | { type: "openUrl"; url: string };

export type BindingKind = "static" | "dynamic" | "variable" | "database" | "api" | "conditional";
export interface DataBinding {
  kind: BindingKind;
  value: string;
  sourceId?: string;
  path?: string;
  transform?: string;
  itemAlias?: string;
  fallback?: string;
  repeatQueryId?: string;
}

export interface AppComponent {
  id: string;
  type: ComponentType;
  name: string;
  parentId: string | null;
  locked: boolean;
  props: ComponentProps;
  overrides: PlatformOverrides;
  actions: Partial<Record<ActionEvent, ComponentAction>>;
  binding: DataBinding | null;
}

export interface Screen {
  id: string;
  name: string;
  components: AppComponent[];
}

export interface AppVariable {
  id: string;
  name: string;
  type: "string" | "number" | "boolean" | "list";
  value: string;
}

export interface AppTheme {
  mode: "light" | "dark";
  primary: string;
  font: string;
}

export interface WorkflowNode {
  id: string;
  kind: string;
  category: string;
  label: string;
  position: { x: number; y: number };
  config: Record<string, string>;
}
export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle: string | null;
  label: string | null;
}
export interface Workflow {
  id: string;
  name: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

/** The shared JSON application definition both native targets are generated from. */
export interface AppSchema {
  schemaVersion: 1;
  name: string;
  theme: AppTheme;
  initialScreenId: string;
  screens: Screen[];
  navigation: { type: "tabs" | "stack"; routes: { screenId: string; label: string; icon: string }[] };
  variables: AppVariable[];
  workflows: Workflow[];
  integrations?: ApplicationIntegrations;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: "Owner" | "Admin" | "Editor" | "Viewer";
  hue: number;
}

export interface Organization {
  id: string;
  name: string;
  plan: PlanId;
  members: User[];
}

export type BuildStatus = "success" | "failed" | "running" | "queued" | "none";

export interface Project {
  id: string;
  name: string;
  appName: string;
  description: string;
  packageName: string;
  bundleId: string;
  platforms: Platform[];
  favorite: boolean;
  trashed: boolean;
  archived: boolean;
  shared: boolean;
  collaborators: string[];
  buildStatus: BuildStatus;
  backend: string;
  aiProvider: string;
  createdAt: string;
  updatedAt: string;
  app: AppSchema;
}

export interface Integration {
  slug: string;
  name: string;
  description: string;
  category: string;
  availability: Availability;
  fields: { key: string; label: string; placeholder: string; secret: boolean }[];
  steps: string[];
}

export interface DatabaseColumn {
  name: string;
  type: "uuid" | "text" | "int" | "numeric" | "bool" | "timestamp" | "jsonb";
  primary?: boolean;
  nullable?: boolean;
  references?: { table: string; column: string };
}
export type DatabaseRow = Record<string, string | number | boolean | null>;
export interface DatabaseTable {
  name: string;
  columns: DatabaseColumn[];
  rows: DatabaseRow[];
}

export interface AIProvider {
  id: string;
  name: string;
  models: string[];
  availability: Availability;
  note: string;
}
export type AIMode = "Ask" | "Design" | "Build" | "Debug" | "Agent";
export interface AIProposal {
  summary: string;
  screens: string[];
  components: string[];
  diff: { file: string; lines: { kind: "add" | "del" | "ctx"; text: string }[] };
  status: "pending" | "accepted" | "rejected";
  apply: string;
}
export interface AIMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode: AIMode;
  attachments: string[];
  proposal: AIProposal | null;
}
export interface AIConversation {
  id: string;
  title: string;
  messages: AIMessage[];
}

export interface BuildJob {
  id: string;
  platform: Platform;
  version: string;
  kind: string;
  status: BuildStatus;
  createdBy: string;
  duration: string;
  createdAt: string;
}

export type PlanId = "free" | "pro" | "business" | "enterprise";
export interface Subscription {
  plan: PlanId;
  renewsOn: string;
  aiCredits: { used: number; limit: number };
  builds: { used: number; limit: number };
  storageGb: { used: number; limit: number };
  projects: { used: number; limit: number };
  seats: { used: number; limit: number };
}
