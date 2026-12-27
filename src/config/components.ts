import {
  AlignJustify, AppWindow, AudioLines, BarChart3, CalendarDays, Camera, CheckSquare, ChevronDownSquare, CircleDot,
  Clock, Columns3, CreditCard, Globe, Grid3x3, Heading1, Image, KeyRound, LayoutList, Layers, Map, Menu, Minus,
  MousePointerClick, PanelBottom, PanelLeft, PanelsTopLeft, PlaySquare, QrCode, RectangleHorizontal, Rows3, ScrollText,
  Shield, SlidersHorizontal, Smile, Space, SquareAsterisk, SquareStack, TextCursorInput, ToggleRight, Type, Hash,
  type LucideIcon,
} from "lucide-react";
import type { AppComponent, ComponentCategory, ComponentProps, ComponentType } from "@/types";
import { uid } from "@/utils/misc";

export interface ComponentDef {
  type: ComponentType;
  label: string;
  category: ComponentCategory;
  icon: LucideIcon;
  w: number;
  h: number;
  props: Partial<ComponentProps>;
}

const d = (type: ComponentType, label: string, category: ComponentCategory, icon: LucideIcon, w: number, h: number, props: Partial<ComponentProps> = {}): ComponentDef =>
  ({ type, label, category, icon, w, h, props });

export const componentDefs: ComponentDef[] = [
  d("text", "Text", "Basic", Type, 200, 24, { text: "Body text", fontSize: 15 }),
  d("heading", "Heading", "Basic", Heading1, 240, 36, { text: "Heading", fontSize: 26, fontWeight: 700 }),
  d("button", "Button", "Basic", MousePointerClick, 160, 48, { text: "Continue" }),
  d("icon", "Icon", "Basic", Smile, 32, 32, { icon: "star" }),
  d("image", "Image", "Basic", Image, 160, 120, { radius: 12 }),
  d("divider", "Divider", "Basic", Minus, 312, 1),
  d("spacer", "Spacer", "Basic", Space, 312, 24),
  d("row", "Row", "Layout", Columns3, 220, 80, { autoLayout: "horizontal", gap: 12, padding: 10 }),
  d("column", "Column", "Layout", Rows3, 160, 120, { autoLayout: "vertical", gap: 12, padding: 10 }),
  d("stack", "Stack", "Layout", SquareStack, 180, 140, { autoLayout: "none", padding: 10 }),
  d("container", "Container", "Layout", RectangleHorizontal, 160, 120, { autoLayout: "none", padding: 10 }),
  d("grid", "Grid", "Layout", Grid3x3, 240, 160, { autoLayout: "grid", columns: 2, gap: 12, padding: 10 }),
  d("scroll", "Scroll view", "Layout", ScrollText, 312, 240),
  d("safearea", "Safe area", "Layout", Shield, 360, 720),
  d("card", "Card", "Layout", PanelsTopLeft, 312, 140),
  d("input", "Text input", "Forms", TextCursorInput, 312, 56, { text: "Email", placeholder: "you@example.com" }),
  d("password", "Password input", "Forms", KeyRound, 312, 56, { text: "Password" }),
  d("checkbox", "Checkbox", "Forms", CheckSquare, 200, 28, { text: "Remember me" }),
  d("radio", "Radio button", "Forms", CircleDot, 200, 28, { text: "Option" }),
  d("switch", "Switch", "Forms", ToggleRight, 312, 36, { text: "Notifications" }),
  d("dropdown", "Dropdown", "Forms", ChevronDownSquare, 312, 56, { text: "Country", placeholder: "Select" }),
  d("slider", "Slider", "Forms", SlidersHorizontal, 312, 32),
  d("datepicker", "Date picker", "Forms", CalendarDays, 312, 56, { text: "Date" }),
  d("timepicker", "Time picker", "Forms", Clock, 312, 56, { text: "Time" }),
  d("otp", "OTP field", "Forms", SquareAsterisk, 264, 56),
  d("appbar", "App bar", "Navigation", PanelsTopLeft, 360, 56, { text: "Title" }),
  d("bottomnav", "Bottom navigation", "Navigation", PanelBottom, 360, 64, { items: ["Home", "Search", "Profile"], active: 0 }),
  d("drawer", "Drawer", "Navigation", PanelLeft, 260, 400, { items: ["Home", "Orders", "Settings", "Help"] }),
  d("tabs", "Tabs", "Navigation", AlignJustify, 312, 44, { items: ["First", "Second", "Third"], active: 0 }),
  d("navrail", "Navigation rail", "Navigation", Menu, 72, 320, { items: ["Home", "Search", "Saved"] }),
  d("list", "List view", "Advanced", LayoutList, 312, 196, { items: ["First item", "Second item", "Third item"] }),
  d("video", "Video player", "Advanced", PlaySquare, 312, 176, { radius: 12 }),
  d("audio", "Audio player", "Advanced", AudioLines, 312, 64),
  d("map", "Map", "Advanced", Map, 312, 180, { radius: 12 }),
  d("chart", "Chart", "Advanced", BarChart3, 312, 160),
  d("calendar", "Calendar", "Advanced", CalendarDays, 312, 240),
  d("qr", "QR code", "Advanced", QrCode, 140, 140),
  d("camera", "Camera", "Advanced", Camera, 312, 220, { radius: 12 }),
  d("webview", "Web view", "Advanced", Globe, 312, 220),
  d("payment", "Payment button", "Advanced", CreditCard, 312, 50, { text: "Pay" }),
];

export const componentCategories: ComponentCategory[] = ["Basic", "Layout", "Forms", "Navigation", "Advanced"];
export const componentDef = (type: ComponentType): ComponentDef =>
  componentDefs.find((c) => c.type === type) ?? (componentDefs[0] as ComponentDef);

export const typeIcon = (type: ComponentType): LucideIcon => componentDef(type).icon;
export { Layers as LayersIcon, AppWindow as ScreenIcon, Hash as VariableIcon };

export function createComponent(type: ComponentType, at: { x: number; y: number }, name?: string): AppComponent {
  const def = componentDef(type);
  return {
    id: uid("cmp"),
    type,
    name: name ?? def.label,
    parentId: null,
    locked: false,
    props: { x: Math.round(at.x), y: Math.round(at.y), w: def.w, h: def.h, ...def.props },
    overrides: {},
    actions: {},
    binding: null,
  };
}
