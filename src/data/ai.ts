import type { AIConversation, AIProvider } from "@/types";

export const aiProviders: AIProvider[] = [
  { id: "openai", name: "OpenAI", models: ["gpt-5", "gpt-4.1", "o3-mini"], availability: "demo", note: "General app generation and vision" },
  { id: "claude", name: "Claude", models: ["claude-sonnet-4-5", "claude-opus-4-1"], availability: "demo", note: "Native Kotlin & Swift code synthesis" },
  { id: "gemini", name: "Gemini", models: ["gemini-2.5-pro", "gemini-2.5-flash"], availability: "demo", note: "Multimodal sketch & screenshot parsing" },
  { id: "antigravity", name: "Google Antigravity", models: ["antigravity-agent-v1"], availability: "planned", note: "Autonomous multi-screen agent" },
  { id: "ollama", name: "Ollama", models: ["qwen2.5-coder:32b", "llama3.3:70b"], availability: "demo", note: "Local workstation inference" },
  { id: "custom", name: "Custom provider", models: ["openai-compatible"], availability: "demo", note: "Bring your own endpoint" },
];

export const suggestedPrompts = [
  "Add a Razorpay and Apple Pay checkout card with platform styling",
  "Create a dark-mode OTP verification screen with resend timer",
  "Bind the product list to Supabase products table",
  "Add Android FAB override while keeping iOS toolbar clean",
];

export const seedConversations: AIConversation[] = [
  {
    id: "conv_1",
    title: "Platform-specific sign-in & checkout",
    messages: [
      {
        id: "m1",
        role: "user",
        mode: "Design",
        content: "Make the provider button follow Material 3 on Android and Apple HIG on iOS.",
        attachments: [],
        proposal: null,
      },
      {
        id: "m2",
        role: "assistant",
        mode: "Design",
        content:
          "Prepared a platform-override update for the primary sign-in screen. Android keeps a crisp outlined Google button (12dp radius), while iOS switches to a black Sign in with Apple capsule (20pt radius).",
        attachments: [],
        proposal: {
          summary: "Update provider sign-in overrides + add a floating action button on Android",
          screens: ["Sign in", "Home"],
          components: ["Provider sign in", "Primary action"],
          diff: {
            file: "app.schema.json",
            lines: [
              { kind: "ctx", text: '  "id": "provider_signin",' },
              { kind: "del", text: '  "overrides": {}' },
              { kind: "add", text: '  "overrides": {' },
              { kind: "add", text: '    "android": { "background": "#FFFFFF", "radius": 12 },' },
              { kind: "add", text: '    "ios": { "text": "Continue with Apple", "background": "#000000", "radius": 20 }' },
              { kind: "add", text: "  }" },
            ],
          },
          status: "pending",
          apply: "add_cta_override",
        },
      },
    ],
  },
];
