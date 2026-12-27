// Builds demonstration application schemas. Deterministic: no randomness at module scope.
import type { AppComponent, AppSchema, ComponentProps, ComponentType, Screen, Workflow } from "@/types";

export type AppKind = "commerce" | "feed" | "dashboard" | "chat";
export interface AppCopy {
  hero: string;
  heroSub: string;
  cta: string;
  section: string;
  items: string[];
  tabs: string[];
  stat: string;
  statLabel: string;
  nav: string;
}
export interface AppSpec {
  id: string;
  name: string;
  primary: string;
  mode: "light" | "dark";
  kind: AppKind;
  copy: AppCopy;
}

type Extra = Partial<Pick<AppComponent, "overrides" | "actions" | "binding">>;
type Make = (type: ComponentType, name: string, x: number, y: number, w: number, h: number, props?: Partial<ComponentProps>, extra?: Extra) => AppComponent;

function maker(prefix: string): Make {
  let i = 0;
  return (type, name, x, y, w, h, props = {}, extra = {}) => ({
    id: `${prefix}_${++i}`, type, name, parentId: null, locked: false,
    props: { x, y, w, h, ...props }, overrides: extra.overrides ?? {}, actions: extra.actions ?? {}, binding: extra.binding ?? null,
  });
}

const MUTED = "#8A8A93";
const WHITE = "#FFFFFF";

export const loginWorkflow: Workflow = {
  id: "wf_login",
  name: "Sign in",
  nodes: [
    { id: "n1", kind: "Button tap", category: "Triggers", label: "Sign in tapped", position: { x: 0, y: 140 }, config: { component: "Sign in button" } },
    { id: "n2", kind: "Validate input", category: "Conditions", label: "Fields valid?", position: { x: 240, y: 140 }, config: { rule: "email and password not empty" } },
    { id: "n3", kind: "Sign in with email", category: "Authentication", label: "Authenticate", position: { x: 500, y: 60 }, config: { provider: "Email and password" } },
    { id: "n4", kind: "Condition", category: "Conditions", label: "Signed in?", position: { x: 760, y: 60 }, config: { expression: "auth.success == true" } },
    { id: "n5", kind: "Query rows", category: "Database", label: "Load profile", position: { x: 1020, y: -20 }, config: { table: "users", filter: "id = auth.userId" } },
    { id: "n6", kind: "Navigate", category: "Navigation", label: "Go to Home", position: { x: 1280, y: -20 }, config: { screen: "Home" } },
    { id: "n7", kind: "Show message", category: "Notifications", label: "Show error", position: { x: 1020, y: 180 }, config: { message: "Email or password is incorrect" } },
    { id: "n8", kind: "Show message", category: "Notifications", label: "Ask to fill fields", position: { x: 500, y: 260 }, config: { message: "Enter your email and password" } },
  ],
  edges: [
    { id: "e1", source: "n1", target: "n2", sourceHandle: null, label: null },
    { id: "e2", source: "n2", target: "n3", sourceHandle: "yes", label: "Valid" },
    { id: "e3", source: "n2", target: "n8", sourceHandle: "no", label: "Invalid" },
    { id: "e4", source: "n3", target: "n4", sourceHandle: null, label: null },
    { id: "e5", source: "n4", target: "n5", sourceHandle: "yes", label: "Success" },
    { id: "e6", source: "n4", target: "n7", sourceHandle: "no", label: "Failure" },
    { id: "e7", source: "n5", target: "n6", sourceHandle: null, label: null },
  ],
};

function signIn(s: AppSpec, c: Make): Screen {
  return {
    id: `${s.id}_signin`, name: "Sign in",
    components: [
      c("heading", "Title", 24, 56, 312, 40, { text: `Welcome to ${s.name}`, fontSize: 28, fontWeight: 700 }),
      c("text", "Subtitle", 24, 102, 312, 44, { text: "Sign in to pick up where you left off.", color: MUTED, fontSize: 15 }),
      c("input", "Email field", 24, 172, 312, 56, { text: "Email", placeholder: "you@example.com" }),
      c("password", "Password field", 24, 240, 312, 56, { text: "Password" }),
      c("checkbox", "Remember me", 24, 310, 170, 28, { text: "Remember me" }),
      c("text", "Forgot password", 196, 312, 140, 24, { text: "Forgot password?", color: s.primary, align: "right", fontSize: 14, fontWeight: 500 }),
      c("button", "Sign in button", 24, 364, 312, 50, { text: "Sign in", background: s.primary, color: WHITE },
        { actions: { onClick: { type: "navigate", screenId: `${s.id}_home` } } }),
      c("divider", "Divider", 24, 442, 312, 1),
      c("button", "Provider sign in", 24, 468, 312, 50, { text: "Continue with Google" }, {
        overrides: {
          android: { background: WHITE, color: "#1F1F1F", borderWidth: 1, borderColor: "#DADCE0" },
          ios: { text: "Continue with Apple", background: "#000000", color: WHITE },
        },
        actions: { onClick: { type: "navigate", screenId: `${s.id}_home` } },
      }),
      c("text", "Create account", 24, 660, 312, 24, { text: "New here? Create an account", align: "center", color: MUTED, fontSize: 14 }),
    ],
  };
}

function nav(s: AppSpec, c: Make, active: number): AppComponent {
  return c("bottomnav", "Bottom navigation", 0, 656, 360, 64, { items: ["Home", s.copy.nav, "Profile"], active, color: s.primary });
}

function home(s: AppSpec, c: Make): Screen {
  const t = s.copy;
  const id = `${s.id}_home`;
  const detail = { actions: { onClick: { type: "navigate" as const, screenId: `${s.id}_detail` } } };
  let components: AppComponent[];
  if (s.kind === "commerce") {
    components = [
      c("appbar", "App bar", 0, 0, 360, 56, { text: s.name }),
      c("input", "Search", 16, 66, 328, 48, { text: "Search", placeholder: `Search ${t.section.toLowerCase()}` }),
      c("card", "Hero card", 16, 126, 328, 152, { background: s.primary, radius: 16, borderWidth: 0 }),
      c("heading", "Hero title", 32, 144, 230, 56, { text: t.hero, color: WHITE, fontSize: 21, fontWeight: 700 }),
      c("text", "Hero subtitle", 32, 204, 240, 20, { text: t.heroSub, color: WHITE, fontSize: 13, opacity: 85 }),
      c("button", "Hero action", 32, 234, 116, 32, { text: t.cta, background: WHITE, color: s.primary, fontSize: 13 }, detail),
      c("tabs", "Categories", 16, 292, 328, 40, { items: t.tabs, active: 0, color: s.primary }),
      c("image", "Item image", 16, 346, 158, 118, { radius: 12 }, detail),
      c("text", "Item name", 16, 470, 158, 20, { text: t.items[0] ?? "Item", fontSize: 14, fontWeight: 600 }),
      c("text", "Item detail", 16, 492, 158, 18, { text: t.stat, color: MUTED, fontSize: 13 }),
      c("image", "Item image", 186, 346, 158, 118, { radius: 12 }, detail),
      c("text", "Item name", 186, 470, 158, 20, { text: t.items[1] ?? "Item", fontSize: 14, fontWeight: 600 }),
      c("text", "Item detail", 186, 492, 158, 18, { text: t.statLabel, color: MUTED, fontSize: 13 }),
      c("heading", "Section title", 16, 532, 200, 24, { text: t.section, fontSize: 17, fontWeight: 600 }),
      c("list", "Section list", 16, 562, 328, 84, { items: t.items.slice(2, 4) }),
    ];
  } else if (s.kind === "feed") {
    components = [
      c("appbar", "App bar", 0, 0, 360, 56, { text: s.name }),
      c("tabs", "Feed tabs", 0, 56, 360, 44, { items: t.tabs, active: 0, color: s.primary }),
      c("card", "Featured card", 16, 114, 328, 206, { radius: 16 }),
      c("image", "Featured image", 16, 114, 328, 128, { radius: 16 }, detail),
      c("heading", "Featured title", 30, 252, 300, 24, { text: t.hero, fontSize: 17, fontWeight: 600 }),
      c("text", "Featured meta", 30, 280, 300, 20, { text: t.heroSub, color: MUTED, fontSize: 13 }),
      c("heading", "Section title", 16, 338, 200, 24, { text: t.section, fontSize: 17, fontWeight: 600 }),
      c("list", "Feed list", 16, 370, 328, 212, { items: t.items }),
      c("button", "Compose", 284, 584, 56, 56, { text: "+", background: s.primary, color: WHITE, fontSize: 24, shadow: "md" }, {
        overrides: { android: { radius: 16 }, ios: { radius: 28 } },
      }),
    ];
  } else if (s.kind === "dashboard") {
    components = [
      c("text", "Greeting", 20, 26, 320, 20, { text: "Good morning", color: MUTED, fontSize: 14 }),
      c("heading", "Title", 20, 48, 320, 34, { text: t.hero, fontSize: 26, fontWeight: 700 }),
      c("card", "Summary card", 20, 100, 320, 176, { background: s.primary, radius: 20, borderWidth: 0 }),
      c("text", "Summary label", 38, 118, 200, 20, { text: t.statLabel, color: WHITE, fontSize: 13, opacity: 85 }),
      c("heading", "Summary value", 38, 140, 240, 44, { text: t.stat, color: WHITE, fontSize: 34, fontWeight: 700 }),
      c("chart", "Trend", 38, 192, 284, 70, { color: WHITE }),
      c("card", "Stat card", 20, 290, 152, 88, { radius: 16 }),
      c("text", "Stat label", 34, 304, 120, 18, { text: t.tabs[0] ?? "", color: MUTED, fontSize: 12 }),
      c("heading", "Stat value", 34, 328, 120, 30, { text: t.tabs[1] ?? "", fontSize: 22, fontWeight: 700 }),
      c("card", "Stat card", 188, 290, 152, 88, { radius: 16 }),
      c("text", "Stat label", 202, 304, 120, 18, { text: t.tabs[2] ?? "", color: MUTED, fontSize: 12 }),
      c("heading", "Stat value", 202, 328, 120, 30, { text: t.tabs[3] ?? "", fontSize: 22, fontWeight: 700 }),
      c("heading", "Section title", 20, 396, 200, 24, { text: t.section, fontSize: 17, fontWeight: 600 }),
      c("list", "Activity", 20, 428, 320, 212, { items: t.items }, detail),
    ];
  } else {
    components = [
      c("appbar", "App bar", 0, 0, 360, 56, { text: s.name }),
      c("card", "Message in", 16, 72, 250, 62, { radius: 18 }),
      c("text", "Message text", 30, 84, 222, 40, { text: t.items[0] ?? "", fontSize: 14 }),
      c("card", "Message out", 110, 146, 234, 44, { background: s.primary, radius: 18, borderWidth: 0 }),
      c("text", "Message text", 124, 158, 206, 20, { text: t.items[1] ?? "", color: WHITE, fontSize: 14 }),
      c("card", "Message in", 16, 202, 270, 82, { radius: 18 }),
      c("text", "Message text", 30, 214, 242, 60, { text: t.items[2] ?? "", fontSize: 14 }),
      c("card", "Message out", 150, 296, 194, 44, { background: s.primary, radius: 18, borderWidth: 0 }),
      c("text", "Message text", 164, 308, 166, 20, { text: t.items[3] ?? "", color: WHITE, fontSize: 14 }),
      c("tabs", "Suggestions", 16, 536, 328, 40, { items: t.tabs, active: 0, color: s.primary }),
      c("input", "Composer", 16, 590, 262, 52, { text: "Message", placeholder: t.heroSub }),
      c("button", "Send", 288, 592, 56, 48, { text: "Send", background: s.primary, color: WHITE, fontSize: 13 }),
    ];
  }
  return { id, name: "Home", components: [...components, nav(s, c, 0)] };
}

function detail(s: AppSpec, c: Make): Screen {
  const t = s.copy;
  const isCommerce = s.kind === "commerce";
  return {
    id: `${s.id}_detail`, name: t.nav,
    components: [
      c("appbar", "App bar", 0, 0, 360, 56, { text: t.nav }),
      c("image", "Cover", 0, 56, 360, 200, { radius: 0 }),
      c("heading", "Title", 20, 272, 320, 30, { text: t.items[0] ?? t.hero, fontSize: 22, fontWeight: 700 }),
      c("text", "Description", 20, 308, 320, 44, { text: t.heroSub, color: MUTED, fontSize: 14 }),
      c("heading", "Value", 20, 364, 150, 30, { text: t.stat, fontSize: 20, fontWeight: 700, color: s.primary }),
      ...(isCommerce
        ? [
            c("text", "Cart count", 180, 368, 160, 24, { text: "2", align: "right", fontSize: 13, fontWeight: 600, color: s.primary }, {
              binding: { kind: "variable", value: "cartCount" },
            }),
          ]
        : []),
      c("dropdown", "Option", 20, 408, 320, 56, { text: "Option", placeholder: t.tabs[0] ?? "Select" }),
      c("switch", "Notify me", 20, 478, 320, 36, { text: "Notify me about updates", color: s.primary }),
      c("slider", "Amount", 20, 528, 320, 32, { color: s.primary }),
      ...(isCommerce
        ? [
            c("button", "Add to bag", 20, 584, 154, 52, { text: t.cta, background: s.primary, color: WHITE },
              { actions: { onClick: { type: "setVariable", name: "cartCount", operation: "increment", value: "1" } } }),
            c("button", "Checkout", 186, 584, 154, 52, { text: "Checkout", background: "transparent", color: s.primary, borderWidth: 1, borderColor: s.primary },
              { actions: { onClick: { type: "navigate", screenId: `${s.id}_checkout` } } }),
          ]
        : [
            c("button", "Primary action", 20, 584, 320, 52, { text: t.cta, background: s.primary, color: WHITE },
              { actions: { onClick: { type: "toast", message: `${t.cta} — demo action` } } }),
          ]),
      nav(s, c, 1),
    ],
  };
}

function checkout(s: AppSpec, c: Make): Screen {
  return {
    id: `${s.id}_checkout`, name: "Checkout",
    components: [
      c("appbar", "Checkout bar", 0, 0, 360, 56, { text: "Checkout" }),
      c("card", "Bag summary", 20, 76, 320, 120, { radius: 14 }),
      c("heading", "Order summary", 36, 92, 288, 28, { text: "Order summary", fontSize: 18, fontWeight: 700 }),
      c("text", "Bag items", 36, 128, 288, 22, { text: "2", fontSize: 14, color: s.primary, fontWeight: 600 }, {
        binding: { kind: "variable", value: "cartCount" },
      }),
      c("text", "Delivery", 36, 156, 288, 20, { text: "Express delivery included", fontSize: 12, color: MUTED }),
      c("input", "Shipping address", 20, 216, 320, 56, { text: "Shipping address", placeholder: "221B Mercer Street, NY" }),
      c("input", "Payment method", 20, 288, 320, 56, { text: "Payment card", placeholder: "•••• 4242" }),
      c("button", "Place order", 20, 584, 320, 52, { text: "Place order", background: s.primary, color: WHITE }, {
        actions: { onClick: { type: "navigate", screenId: `${s.id}_confirmed` } },
      }),
      nav(s, c, 1),
    ],
  };
}

function orderConfirmed(s: AppSpec, c: Make): Screen {
  return {
    id: `${s.id}_confirmed`, name: "Order Confirmed",
    components: [
      c("appbar", "Confirmed bar", 0, 0, 360, 56, { text: "Order Confirmed" }),
      c("card", "Confirmation card", 20, 110, 320, 210, { background: s.primary, radius: 18, borderWidth: 0 }),
      c("heading", "Confirmed title", 36, 138, 288, 36, { text: "Order confirmed", color: WHITE, fontSize: 24, fontWeight: 700 }),
      c("text", "Confirmed subtitle", 36, 184, 288, 44, { text: "Your demo order has been recorded locally.", color: WHITE, fontSize: 14, opacity: 90 }),
      c("text", "Confirmed count", 36, 240, 288, 24, { text: "2", color: WHITE, fontSize: 14, fontWeight: 600 }, {
        binding: { kind: "variable", value: "cartCount" },
      }),
      c("button", "Back to store", 20, 584, 320, 52, { text: "Continue shopping", background: s.primary, color: WHITE }, {
        actions: { onClick: { type: "navigate", screenId: `${s.id}_home` } },
      }),
      nav(s, c, 0),
    ],
  };
}

function profile(s: AppSpec, c: Make): Screen {
  return {
    id: `${s.id}_profile`, name: "Profile",
    components: [
      c("appbar", "App bar", 0, 0, 360, 56, { text: "Profile" }),
      c("image", "Avatar", 136, 76, 88, 88, { radius: 44 }),
      c("heading", "Name", 20, 176, 320, 28, { text: "Sam Carter", align: "center", fontSize: 20, fontWeight: 700 }),
      c("text", "Email", 20, 206, 320, 20, { text: "sam@example.com", align: "center", color: MUTED, fontSize: 14 }),
      c("list", "Settings list", 20, 250, 320, 196, { items: ["Account", "Notifications", "Privacy"] }),
      c("switch", "Dark mode", 20, 462, 320, 36, { text: "Dark mode", color: s.primary }),
      c("datepicker", "Birthday", 20, 510, 320, 56, { text: "Birthday" }),
      c("button", "Sign out", 20, 586, 320, 48, { text: "Sign out", background: "transparent", color: s.primary, borderWidth: 1, borderColor: s.primary },
        { actions: { onClick: { type: "navigate", screenId: `${s.id}_signin` } } }),
      nav(s, c, 2),
    ],
  };
}

export function makeApp(s: AppSpec): AppSchema {
  const c = maker(s.id);
  const screens = [
    home(s, c),
    signIn(s, c),
    detail(s, c),
    ...(s.kind === "commerce" ? [checkout(s, c), orderConfirmed(s, c)] : []),
    profile(s, c),
  ];
  return {
    schemaVersion: 1,
    name: s.name,
    theme: { mode: s.mode, primary: s.primary, font: "Geist" },
    initialScreenId: `${s.id}_home`,
    screens,
    navigation: {
      type: "tabs",
      routes: [
        { screenId: `${s.id}_home`, label: "Home", icon: "home" },
        { screenId: `${s.id}_detail`, label: s.copy.nav, icon: "search" },
        { screenId: `${s.id}_profile`, label: "Profile", icon: "user" },
      ],
    },
    variables: [
      { id: "v1", name: "isSignedIn", type: "boolean", value: "false" },
      { id: "v2", name: "userName", type: "string", value: "Sam" },
      { id: "v3", name: "cartCount", type: "number", value: "2" },
    ],
    workflows: [loginWorkflow],
  };
}

export function blankApp(name: string, primary: string, mode: "light" | "dark"): AppSchema {
  const c = maker("blank");
  return {
    schemaVersion: 1, name, theme: { mode, primary, font: "Geist" }, initialScreenId: "screen_home",
    screens: [{ id: "screen_home", name: "Home", components: [
      c("appbar", "App bar", 0, 0, 360, 56, { text: name }),
      c("heading", "Title", 24, 96, 312, 36, { text: "Your first screen", fontSize: 26, fontWeight: 700 }),
      c("text", "Hint", 24, 138, 312, 44, { text: "Drag components from the library or ask the assistant.", color: MUTED }),
      c("button", "Button", 24, 204, 160, 48, { text: "Get started", background: primary, color: WHITE }),
    ] }],
    navigation: { type: "stack", routes: [{ screenId: "screen_home", label: "Home", icon: "home" }] },
    variables: [], workflows: [loginWorkflow],
  };
}
