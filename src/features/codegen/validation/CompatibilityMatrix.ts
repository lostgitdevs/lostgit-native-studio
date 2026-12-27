import { REGISTERED_COMPONENT_TYPES } from "@/features/ai/engine/proposalSchema";
import type { ComponentType } from "@/types";

export type ComponentSupportStatus = "supported" | "partial" | "planned_backend";

export interface ComponentCapabilityEntry {
  type: ComponentType;
  androidCompose: string;
  iosSwiftUI: string;
  androidStatus: ComponentSupportStatus;
  iosStatus: ComponentSupportStatus;
  note?: string;
}

const PARTIAL_MAP: Partial<Record<ComponentType, { android: string; ios: string; status: ComponentSupportStatus; note: string }>> = {
  video: { android: "Surface (Video Placeholder)", ios: "RoundedRectangle (Video Placeholder)", status: "partial", note: "Media3 / AVKit player bindings added in Phase 08" },
  audio: { android: "Surface (Audio Card)", ios: "HStack (Audio Placeholder)", status: "partial", note: "Playback stream integration planned for Phase 08" },
  map: { android: "Box (Map Region)", ios: "RoundedRectangle (Map Placeholder)", status: "partial", note: "Requires Google Maps SDK / MapKit token" },
  camera: { android: "Box (Camera Preview Stub)", ios: "RoundedRectangle (Camera Stub)", status: "partial", note: "Requires explicit permission opt-in & CameraX / AVFoundation" },
  qr: { android: "Box (QR Pattern Card)", ios: "Image(systemName: \"qrcode\")", status: "partial", note: "Live scanner hooks planned for Phase 08" },
  webview: { android: "Surface (Web Container Stub)", ios: "RoundedRectangle (WebView Stub)", status: "partial", note: "WebKit / AndroidView wrapper optional in Phase 08" },
  payment: { android: "Button (Checkout Trigger)", ios: "Button (Checkout Trigger)", status: "planned_backend", note: "UI button generated; real Razorpay/Stripe SDK connected in Phase 08/10" },
};

export const COMPONENT_COMPATIBILITY_MATRIX: ComponentCapabilityEntry[] = REGISTERED_COMPONENT_TYPES.map((type) => {
  const custom = PARTIAL_MAP[type];
  if (custom) {
    return {
      type,
      androidCompose: custom.android,
      iosSwiftUI: custom.ios,
      androidStatus: custom.status,
      iosStatus: custom.status,
      note: custom.note,
    };
  }
  const map: Record<string, [string, string]> = {
    text: ["Text", "Text"],
    heading: ["Text (headline)", "Text (.title2)"],
    button: ["Button", "Button"],
    icon: ["Icon", "Image(systemName:)"],
    image: ["Box / Image", "Image / Placeholder"],
    divider: ["HorizontalDivider", "Divider"],
    spacer: ["Spacer", "Spacer"],
    row: ["Row", "HStack"],
    column: ["Column", "VStack"],
    stack: ["Box", "ZStack"],
    container: ["Box / Surface", "VStack"],
    grid: ["Column / Row Grid", "LazyVGrid"],
    scroll: ["Column(verticalScroll)", "ScrollView"],
    safearea: ["Box(systemBarsPadding)", "VStack"],
    card: ["Card", "VStack (Surface)"],
    input: ["OutlinedTextField", "TextField"],
    password: ["OutlinedTextField(Password)", "SecureField"],
    checkbox: ["Checkbox + Row", "Toggle(.checkbox)"],
    radio: ["RadioButton + Row", "Picker / Button"],
    switch: ["Switch", "Toggle"],
    dropdown: ["ExposedDropdownMenu / Card", "Picker / Menu"],
    slider: ["Slider", "Slider"],
    datepicker: ["OutlinedCard (Date Picker)", "DatePicker"],
    timepicker: ["OutlinedCard (Time Picker)", "DatePicker(.hourAndMinute)"],
    otp: ["Row of OutlinedTextField", "TextField (oneTimeCode)"],
    appbar: ["TopAppBar", ".navigationTitle"],
    bottomnav: ["NavigationBar", "TabView"],
    drawer: ["ModalNavigationDrawer / Column", "List (Sidebar)"],
    tabs: ["TabRow", "Picker(.segmented)"],
    navrail: ["NavigationRail", "VStack (Rail)"],
    list: ["Column / LazyColumn", "VStack / List rows"],
    chart: ["Canvas / Surface Card", "VStack (Chart Card)"],
    calendar: ["Surface (Calendar Grid)", "DatePicker(.graphical)"],
  };
  const pair = map[type] ?? ["Box", "VStack"];
  return {
    type,
    androidCompose: pair[0],
    iosSwiftUI: pair[1],
    androidStatus: "supported",
    iosStatus: "supported",
  };
});

export function getCompatibilityEntry(type: ComponentType): ComponentCapabilityEntry | undefined {
  return COMPONENT_COMPATIBILITY_MATRIX.find((e) => e.type === type);
}
