import type {
  AIContextPayload,
  AIIntent,
  AIOperation,
  AIProposal,
  ApplicationPlan,
  AIProviderId,
} from "@/features/ai/types";
import { uid } from "@/utils/misc";

const COLOR_MAP: Record<string, string> = {
  blue: "#2563EB",
  "dark blue": "#1E3A8A",
  green: "#16A34A",
  red: "#DC2626",
  purple: "#7C3AED",
  orange: "#EA580C",
  black: "#09090B",
  white: "#FFFFFF",
};

function detectColor(prompt: string, fallback = "#2563EB"): string {
  const lower = prompt.toLowerCase();
  for (const [name, hex] of Object.entries(COLOR_MAP)) {
    if (lower.includes(name)) return hex;
  }
  const hexMatch = prompt.match(/#[0-9a-fA-F]{6}/);
  return hexMatch ? hexMatch[0] : fallback;
}

export function generateApplicationPlan(prompt: string, ctx: AIContextPayload): ApplicationPlan {
  const isShopping = /shop|commerce|store|cart|product|checkout/i.test(prompt);
  const isFood = /food|restaurant|delivery/i.test(prompt);
  const darkTheme = /dark/i.test(prompt) || ctx.theme.mode === "dark";
  const primary = detectColor(prompt, /dark blue/i.test(prompt) ? "#1D4ED8" : ctx.theme.primary);

  const screens = isShopping
    ? [
        { id: "plan_home", name: "Home", purpose: "Featured collections, search, and product cards", keyComponents: ["App bar", "Search", "Product Grid", "Bottom nav"] },
        { id: "plan_details", name: "Product Details", purpose: "Gallery, variants, pricing, and Add to Cart", keyComponents: ["Image", "Title", "Add to Cart Button"] },
        { id: "plan_cart", name: "Shopping Cart", purpose: "Line items, cartCount total, and Checkout CTA", keyComponents: ["List view", "Cart counter", "Checkout Button"] },
        { id: "plan_checkout", name: "Checkout", purpose: "Shipping details and payment action", keyComponents: ["Address Input", "Payment Button"] },
        { id: "plan_profile", name: "Profile", purpose: "Account orders and theme settings", keyComponents: ["Avatar", "Orders List", "Dark Mode Switch"] },
      ]
    : isFood
      ? [
          { id: "plan_home", name: "Restaurants", purpose: "Nearby restaurant cards & search", keyComponents: ["App bar", "Search", "Restaurant Cards", "Bottom nav"] },
          { id: "plan_menu", name: "Menu Details", purpose: "Menu items & add to order", keyComponents: ["Cover", "Menu List", "Add Button"] },
          { id: "plan_cart", name: "Cart & Track", purpose: "Order summary & live tracking status", keyComponents: ["Order Summary", "Place Order Button"] },
          { id: "plan_profile", name: "Profile", purpose: "Saved addresses & preferences", keyComponents: ["Profile Card", "Settings List"] },
        ]
      : [
          { id: "plan_home", name: "Home", purpose: "Primary dashboard & quick actions", keyComponents: ["App bar", "Summary Card", "Primary CTA", "Bottom nav"] },
          { id: "plan_detail", name: "Details", purpose: "Focused detail editor and form inputs", keyComponents: ["Header", "Input fields", "Save Button"] },
          { id: "plan_profile", name: "Profile", purpose: "User profile & preferences", keyComponents: ["Avatar", "Settings List"] },
        ];

  return {
    id: uid("plan"),
    appName: isShopping ? "LostGit Shopping App" : isFood ? "FoodExpress" : ctx.projectName,
    category: isShopping ? "E-Commerce" : isFood ? "Food Delivery" : "Custom Mobile App",
    targetUsers: "Android & iOS mobile users",
    designDirection: `${darkTheme ? "Dark" : "Light"} minimalist native hierarchy`,
    supportedPlatforms: ["android", "ios"],
    palette: { primary, mode: darkTheme ? "dark" : "light", accent: "#60A5FA" },
    typography: { headingFont: ctx.theme.font || "Geist", bodyFont: ctx.theme.font || "Geist" },
    navigationType: "tabs",
    screens,
    variables: [{ name: "cartCount", type: "number", initialValue: "0" }],
    notes: [
      "Android uses Material 3 card elevation & 12dp button corners; iOS uses 24pt rounded buttons & flat borders.",
      "Generated screens use local sample data; payment & live backend hooks require Phase 08.",
    ],
    approved: false,
  };
}

export function buildDeterministicProposal(params: {
  prompt: string;
  intent: AIIntent;
  ctx: AIContextPayload;
  providerId: AIProviderId;
  modelId: string;
  isSimulated: boolean;
  plan?: ApplicationPlan;
}): AIProposal {
  const { prompt, intent, ctx, providerId, modelId, isSimulated } = params;
  const ops: AIOperation[] = [];
  let title = "AI Proposal";
  let summary = "";

  const firstSelected = ctx.selectedComponents[0];

  if (intent === "generate_application") {
    const plan = params.plan ?? generateApplicationPlan(prompt, ctx);
    title = `Generate ${plan.appName} (${plan.screens.length} screens)`;
    summary = `Creates ${plan.screens.map((s) => s.name).join(", ")} with ${plan.palette.mode} theme (${plan.palette.primary}), shared variables, and Android/iOS overrides.`;

    ops.push({ type: "UPDATE_THEME_TOKEN", mode: plan.palette.mode, primary: plan.palette.primary });
    for (const v of plan.variables) {
      ops.push({ type: "CREATE_VARIABLE", name: v.name, varType: v.type, value: v.initialValue });
    }

    const screenTempIds: Record<string, string> = {};
    plan.screens.forEach((scr, idx) => {
      const tid = `tmp_scr_${idx}`;
      screenTempIds[scr.name] = tid;
      ops.push({ type: "CREATE_SCREEN", temporaryId: tid, name: scr.name, setAsInitial: idx === 0 });
    });

    const firstScreenId = screenTempIds[plan.screens[0]?.name ?? "Home"] ?? ctx.activeScreenId;
    const secondScreenId = screenTempIds[plan.screens[1]?.name ?? "Product Details"] ?? firstScreenId;
    const cartScreenId = screenTempIds["Shopping Cart"] ?? secondScreenId;

    // Home screen components
    ops.push(
      { type: "INSERT_COMPONENT", temporaryId: "tmp_home_bar", screenId: firstScreenId, componentType: "appbar", name: "App Bar", props: { x: 0, y: 0, w: 360, h: 56, text: plan.appName } },
      { type: "INSERT_COMPONENT", temporaryId: "tmp_home_search", screenId: firstScreenId, componentType: "input", name: "Search", props: { x: 16, y: 68, w: 328, h: 48, text: "Search", placeholder: "Search catalog..." } },
      { type: "INSERT_COMPONENT", temporaryId: "tmp_home_card1", screenId: firstScreenId, componentType: "card", name: "Featured Product Card", props: { x: 16, y: 128, w: 328, h: 170, background: plan.palette.primary, radius: 16 } },
      { type: "INSERT_COMPONENT", temporaryId: "tmp_home_h1", screenId: firstScreenId, componentType: "heading", name: "Promo Heading", props: { x: 32, y: 148, w: 280, h: 36, text: "New Season Drop", color: "#FFFFFF", fontSize: 22, fontWeight: 700 } },
      {
        type: "INSERT_COMPONENT",
        temporaryId: "tmp_home_cta",
        screenId: firstScreenId,
        componentType: "button",
        name: "Explore Product CTA",
        props: { x: 32, y: 230, w: 160, h: 44, text: "View Product", background: "#FFFFFF", color: plan.palette.primary, radius: 12 },
        overrides: { android: { radius: 12 }, ios: { radius: 22 } },
        actions: { onClick: { type: "navigate", screenId: secondScreenId } },
      },
      { type: "INSERT_COMPONENT", temporaryId: "tmp_home_img", screenId: firstScreenId, componentType: "image", name: "Product Thumb 1", props: { x: 16, y: 314, w: 156, h: 120, radius: 12 } },
      { type: "INSERT_COMPONENT", temporaryId: "tmp_home_img2", screenId: firstScreenId, componentType: "image", name: "Product Thumb 2", props: { x: 188, y: 314, w: 156, h: 120, radius: 12 } },
      { type: "INSERT_COMPONENT", temporaryId: "tmp_home_nav", screenId: firstScreenId, componentType: "bottomnav", name: "Bottom Navigation", props: { x: 0, y: 656, w: 360, h: 64, items: ["Home", "Cart", "Profile"], active: 0, color: plan.palette.primary } },
    );

    // Secondary screens (Product Details + Cart + remaining screens)
    plan.screens.slice(1).forEach((scr, i) => {
      const sid = screenTempIds[scr.name]!;
      ops.push(
        { type: "INSERT_COMPONENT", temporaryId: `tmp_s${i}_bar`, screenId: sid, componentType: "appbar", name: `${scr.name} Bar`, props: { x: 0, y: 0, w: 360, h: 56, text: scr.name } },
        { type: "INSERT_COMPONENT", temporaryId: `tmp_s${i}_title`, screenId: sid, componentType: "heading", name: `${scr.name} Title`, props: { x: 20, y: 80, w: 320, h: 36, text: scr.name, fontSize: 24, fontWeight: 700 } },
      );

      if (scr.name === "Product Details") {
        ops.push(
          { type: "INSERT_COMPONENT", temporaryId: `tmp_pd_img`, screenId: sid, componentType: "image", name: "Product Hero", props: { x: 20, y: 128, w: 320, h: 180, radius: 14 } },
          { type: "INSERT_COMPONENT", temporaryId: `tmp_pd_cnt`, screenId: sid, componentType: "text", name: "Cart Counter", props: { x: 20, y: 322, w: 320, h: 24, text: "0", fontSize: 14, color: plan.palette.primary, fontWeight: 600 }, binding: { kind: "variable", value: "cartCount" } },
          {
            type: "INSERT_COMPONENT",
            temporaryId: `tmp_pd_btn`,
            screenId: sid,
            componentType: "button",
            name: "Add to Cart",
            props: { x: 20, y: 560, w: 320, h: 50, text: "Add to Cart", background: plan.palette.primary, color: "#FFFFFF", radius: 12 },
            overrides: { android: { radius: 12 }, ios: { radius: 24 } },
            actions: { onClick: { type: "setVariable", name: "cartCount", operation: "increment", value: "1" } },
          },
          {
            type: "INSERT_COMPONENT",
            temporaryId: `tmp_pd_go_cart`,
            screenId: sid,
            componentType: "button",
            name: "Go to Cart",
            props: { x: 20, y: 620, w: 320, h: 44, text: "Open Shopping Cart", background: "transparent", color: plan.palette.primary, borderWidth: 1, borderColor: plan.palette.primary, radius: 12 },
            actions: { onClick: { type: "navigate", screenId: cartScreenId } },
          },
        );
      } else {
        ops.push({
          type: "INSERT_COMPONENT",
          temporaryId: `tmp_s${i}_btn`,
          screenId: sid,
          componentType: "button",
          name: `${scr.name} Action`,
          props: { x: 20, y: 560, w: 320, h: 48, text: scr.name === "Checkout" ? "Place Order (Demo)" : "Continue", background: plan.palette.primary, color: "#FFFFFF", radius: 12 },
          overrides: { android: { radius: 12 }, ios: { radius: 24 } },
          actions: { onClick: { type: "navigate", screenId: firstScreenId } },
        });
      }
    });
  } else if (intent === "platform_customization") {
    const androidRadius = Number(prompt.match(/android[^0-9]*(\d+)/i)?.[1] ?? 12);
    const iosRadius = Number(prompt.match(/ios[^0-9]*(\d+)/i)?.[1] ?? 24);
    const targetBtns = firstSelected
      ? [firstSelected]
      : ctx.activeScreenComponents.filter((c) => c.type === "button" || c.type === "card");

    title = `Platform overrides (Android ${androidRadius}dp / iOS ${iosRadius}pt)`;
    summary = `Applies independent corner radii to ${targetBtns.length || 1} target component(s) while preserving shared labels and layout.`;

    if (targetBtns.length > 0) {
      for (const btn of targetBtns) {
        ops.push(
          { type: "SET_PLATFORM_OVERRIDE", componentId: btn.id, platform: "android", props: { radius: androidRadius } },
          { type: "SET_PLATFORM_OVERRIDE", componentId: btn.id, platform: "ios", props: { radius: iosRadius } },
        );
      }
    } else {
      ops.push({
        type: "INSERT_COMPONENT",
        temporaryId: "tmp_plat_btn",
        screenId: ctx.activeScreenId,
        componentType: "button",
        name: "Platform Styled Button",
        props: { x: 24, y: 240, w: 312, h: 50, text: "Continue", background: ctx.theme.primary, color: "#FFFFFF" },
        overrides: { android: { radius: androidRadius }, ios: { radius: iosRadius } },
      });
    }
  } else if (intent === "logic_and_variables") {
    if (/search|filter|query|supabase|database/i.test(prompt)) {
      title = "Add product search filter & backend query";
      summary = "Adds searchQuery variable, binds a search input, and creates fetchProductsByName Supabase query.";
      ops.push(
        { type: "CREATE_VARIABLE", name: "searchQuery", varType: "string", value: "" },
        {
          type: "INSERT_COMPONENT",
          temporaryId: "tmp_search_input",
          screenId: ctx.activeScreenId,
          componentType: "input",
          name: "Product Search Input",
          props: { x: 16, y: 68, w: 328, h: 46, placeholder: "Search products..." },
          binding: { kind: "variable", value: "searchQuery" },
        },
        {
          type: "CREATE_QUERY",
          queryId: "q_products_filtered",
          name: "fetchProductsByName",
          dataSourceId: "ds_supabase_shop",
          table: "products",
          columns: ["id", "name", "category", "price", "in_stock"],
          filterField: "name",
          filterOperator: "ilike",
          filterVariable: "searchQuery",
        },
      );
      const listTarget = ctx.activeScreenComponents.find((c) => c.type === "list" || c.type === "grid");
      if (listTarget) {
        ops.push({
          type: "CREATE_BINDING",
          componentId: listTarget.id,
          kind: "database",
          value: "queries.fetchProductsByName",
          sourceId: "ds_supabase_shop",
          repeatQueryId: "q_products_filtered",
        });
      }
    } else {
      title = "Wire cartCount increment & Cart navigation";
      summary = "Adds numeric variable cartCount and binds Add to Cart button press.";
      ops.push({ type: "CREATE_VARIABLE", name: "cartCount", varType: "number", value: "0" });

      const btn = firstSelected ?? ctx.activeScreenComponents.find((c) => c.type === "button");
      if (btn) {
        ops.push({
          type: "UPDATE_ACTION",
          componentId: btn.id,
          event: "onClick",
          action: { type: "setVariable", name: "cartCount", operation: "increment", value: "1" },
        });
      } else {
        ops.push({
          type: "INSERT_COMPONENT",
          temporaryId: "tmp_cart_btn",
          screenId: ctx.activeScreenId,
          componentType: "button",
          name: "Add to Cart",
          props: { x: 24, y: 540, w: 312, h: 50, text: "Add to Cart", background: ctx.theme.primary, color: "#FFFFFF" },
          actions: { onClick: { type: "setVariable", name: "cartCount", operation: "increment", value: "1" } },
        });
      }
    }
  } else if (intent === "generate_screen") {
    const cleanName = /profile/i.test(prompt) ? "Profile" : /checkout/i.test(prompt) ? "Checkout" : "Generated Screen";
    title = `Create ${cleanName} screen`;
    summary = `Generates editable ${cleanName} layout reusing project theme (${ctx.theme.primary}).`;
    ops.push(
      { type: "CREATE_SCREEN", temporaryId: "tmp_new_scr", name: cleanName },
      { type: "INSERT_COMPONENT", temporaryId: "tmp_ns_bar", screenId: "tmp_new_scr", componentType: "appbar", name: "Top Bar", props: { x: 0, y: 0, w: 360, h: 56, text: cleanName } },
      { type: "INSERT_COMPONENT", temporaryId: "tmp_ns_h", screenId: "tmp_new_scr", componentType: "heading", name: "Screen Heading", props: { x: 24, y: 84, w: 312, h: 36, text: cleanName, fontSize: 24, fontWeight: 700 } },
      { type: "INSERT_COMPONENT", temporaryId: "tmp_ns_list", screenId: "tmp_new_scr", componentType: "list", name: "Details List", props: { x: 24, y: 140, w: 312, h: 200, items: ["Account settings", "Saved addresses", "Preferences"] } },
      { type: "INSERT_COMPONENT", temporaryId: "tmp_ns_nav", screenId: "tmp_new_scr", componentType: "bottomnav", name: "Bottom Bar", props: { x: 0, y: 656, w: 360, h: 64, items: ["Home", "Search", "Profile"], active: 2, color: ctx.theme.primary } },
    );
  } else if (intent === "modify_theme") {
    const mode = /light/i.test(prompt) ? "light" : "dark";
    const primary = detectColor(prompt, ctx.theme.primary);
    title = `Update theme (${mode}, ${primary})`;
    summary = `Updates global theme tokens without removing existing components.`;
    ops.push({ type: "UPDATE_THEME_TOKEN", mode, primary });
  } else {
    // Targeted selected component or quick action update (e.g., "Make this button green and increase its corner radius")
    const color = detectColor(prompt, "");
    const target = firstSelected ?? ctx.activeScreenComponents.find((c) => c.type === "button") ?? ctx.activeScreenComponents[0];
    const patch: Record<string, unknown> = {};
    if (color) patch.background = color;
    if (/radius|round/i.test(prompt)) patch.radius = 20;
    if (/height|tall|bigger/i.test(prompt)) patch.h = Math.min(96, (firstSelected?.props.h ?? 48) + 12);
    if (/spacing|padding/i.test(prompt)) {
      patch.padding = 16;
      patch.gap = 12;
    }

    if (target) {
      title = `Update "${target.name}" properties`;
      summary = `Applies style updates to ${target.name} while preserving existing label and actions.`;
      ops.push({
        type: "UPDATE_STYLE",
        componentId: target.id,
        scope: "shared",
        props: Object.keys(patch).length > 0 ? (patch as Record<string, never>) : { radius: 16 },
      });
    } else {
      title = "Insert AI Button Component";
      summary = `Adds a new editable button on ${ctx.activeScreenName}.`;
      ops.push({
        type: "INSERT_COMPONENT",
        temporaryId: "tmp_cmp_1",
        screenId: ctx.activeScreenId,
        componentType: "button",
        name: "AI Button",
        props: { x: 24, y: 240, w: 312, h: 52, text: "Continue", background: color || ctx.theme.primary, color: "#FFFFFF", radius: 14 },
      });
    }
  }

  return {
    id: uid("prop"),
    schemaVersion: 1,
    projectId: ctx.projectId,
    baseRevision: ctx.baseRevision,
    baseLocalRevision: ctx.baseLocalRevision,
    title,
    summary,
    intent,
    providerId,
    modelId,
    isSimulated,
    operations: ops,
    warnings: isSimulated
      ? [{ severity: "info", message: "Generated using Deterministic Test Provider (no paid API credits used)." }]
      : [],
    requiredAssets: [],
    plan: params.plan,
    status: "pending",
  };
}
