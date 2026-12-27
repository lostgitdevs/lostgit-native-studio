import type { Integration } from "@/types";

export const integrationCategories = [
  "AI and machine learning",
  "Database",
  "Authentication",
  "Cloud storage",
  "Payments",
  "Analytics",
  "Notifications",
  "Maps",
  "Communication",
  "Version control",
  "Deployment",
  "Custom APIs",
] as const;

export const integrations: Integration[] = [
  {
    slug: "supabase",
    name: "Supabase",
    description: "PostgreSQL database, row-level auth, edge functions, realtime and file storage.",
    category: "Database",
    availability: "demo",
    fields: [
      { key: "projectUrl", label: "Project URL", placeholder: "https://your-project.supabase.co", secret: false },
      { key: "publishableKey", label: "Publishable key", placeholder: "sb_publishable_demo_key", secret: false },
    ],
    steps: [
      "Create a Supabase project and copy the Project URL from Project Settings -> API.",
      "Paste the publishable client key for mobile targets. Never embed secret keys in generated apps.",
      "Enable Row Level Security (RLS) on every table exposed to Android and iOS clients.",
    ],
  },
  {
    slug: "firebase",
    name: "Firebase",
    description: "Authentication, Cloud Firestore, Cloud Messaging (FCM), Crashlytics and Remote Config.",
    category: "Authentication",
    availability: "demo",
    fields: [
      { key: "projectId", label: "Firebase Project ID", placeholder: "lostgit-demo-app", secret: false },
      { key: "apiKey", label: "Web / Mobile API Key", placeholder: "AIzaSyDemoKeyPlaceholder", secret: true },
    ],
    steps: [
      "Register Android and iOS apps in the Firebase Console.",
      "Provide google-services.json (Android) and GoogleService-Info.plist (iOS) in Build settings.",
      "Configure Firestore security rules before shipping production builds.",
    ],
  },
  {
    slug: "openai",
    name: "OpenAI",
    description: "GPT-5 and multimodal vision models for prompt-to-app, sketch parsing and in-app AI.",
    category: "AI and machine learning",
    availability: "demo",
    fields: [
      { key: "model", label: "Default model", placeholder: "gpt-5", secret: false },
      { key: "apiKey", label: "API key (demo)", placeholder: "sk-demo-placeholder", secret: true },
    ],
    steps: [
      "Select OpenAI as an AI provider in workspace or project preferences.",
      "Store server keys on the Next.js AI gateway — never ship AI provider secrets in mobile bundles.",
    ],
  },
  {
    slug: "claude",
    name: "Claude",
    description: "Anthropic Claude models for Kotlin, Swift, refactoring and complex workflow generation.",
    category: "AI and machine learning",
    availability: "demo",
    fields: [
      { key: "model", label: "Model", placeholder: "claude-sonnet-4-5", secret: false },
      { key: "apiKey", label: "API key (demo)", placeholder: "sk-ant-demo-placeholder", secret: true },
    ],
    steps: [
      "Connect your Anthropic workspace key on the server gateway.",
      "Choose Claude in the Studio AI assistant provider switcher.",
    ],
  },
  {
    slug: "gemini",
    name: "Google Gemini",
    description: "Gemini multimodal vision for screenshot-to-app, sketch analysis and structured schema edits.",
    category: "AI and machine learning",
    availability: "demo",
    fields: [
      { key: "model", label: "Model", placeholder: "gemini-2.5-pro", secret: false },
      { key: "apiKey", label: "API key (demo)", placeholder: "AIzaDemoPlaceholder", secret: true },
    ],
    steps: [
      "Enable the Gemini Developer API in Google AI Studio.",
      "Route sketch and screenshot uploads through your server-side vision endpoint.",
    ],
  },
  {
    slug: "antigravity",
    name: "Google Antigravity",
    description: "Autonomous coding agents for multi-screen generation, schema refactors and verification.",
    category: "AI and machine learning",
    availability: "planned",
    fields: [
      { key: "endpoint", label: "Agent service URL", placeholder: "https://agents.internal.lostgit.com", secret: false },
      { key: "token", label: "Service token (demo)", placeholder: "ag_demo_token", secret: true },
    ],
    steps: [
      "Run the isolated Python agent service alongside your studio deployment.",
      "Configure repository write permissions and schema validation checks.",
    ],
  },
  {
    slug: "github",
    name: "GitHub",
    description: "Two-way repository sync, branch previews, pull requests and macOS runner triggers.",
    category: "Version control",
    availability: "demo",
    fields: [
      { key: "repo", label: "Repository", placeholder: "lostgit-solutions/atelier-mobile", secret: false },
      { key: "branch", label: "Default branch", placeholder: "main", secret: false },
    ],
    steps: [
      "Authorize the LostGit Studio GitHub App for your organization.",
      "Map Android (/android) and iOS (/ios) subdirectories or export as a monorepo.",
    ],
  },
  {
    slug: "stripe",
    name: "Stripe",
    description: "PaymentSheet, Apple Pay, Google Pay and subscription billing for mobile apps.",
    category: "Payments",
    availability: "demo",
    fields: [
      { key: "publishableKey", label: "Publishable key", placeholder: "pk_test_demo_placeholder", secret: false },
      { key: "merchantId", label: "Apple Merchant ID", placeholder: "merchant.com.northwind.app", secret: false },
    ],
    steps: [
      "Use test-mode publishable keys during development.",
      "Create PaymentIntents on your backend server and pass the client secret to the native SDK.",
    ],
  },
  {
    slug: "razorpay",
    name: "Razorpay",
    description: "UPI, cards, netbanking and wallets for native Android and iOS checkouts.",
    category: "Payments",
    availability: "demo",
    fields: [
      { key: "keyId", label: "Key ID", placeholder: "rzp_test_demo_placeholder", secret: false },
      { key: "currency", label: "Default currency", placeholder: "INR", secret: false },
    ],
    steps: [
      "Generate a Razorpay Key ID in Test Mode.",
      "Verify payment signatures on your server before marking orders as paid.",
    ],
  },
  {
    slug: "cloudinary",
    name: "Cloudinary",
    description: "Image and video optimization, responsive transforms and upload presets.",
    category: "Cloud storage",
    availability: "available",
    fields: [
      { key: "cloudName", label: "Cloud name", placeholder: "lostgit-demo", secret: false },
      { key: "uploadPreset", label: "Unsigned preset", placeholder: "mobile_uploads", secret: false },
    ],
    steps: [
      "Create an unsigned upload preset restricted to allowed image/video formats.",
      "Bind Image components directly to Cloudinary transformation URLs.",
    ],
  },
  {
    slug: "cloudflare-r2",
    name: "Cloudflare R2",
    description: "Zero-egress object storage for generated source bundles, build artifacts and media.",
    category: "Cloud storage",
    availability: "planned",
    fields: [
      { key: "bucket", label: "Bucket name", placeholder: "lostgit-assets", secret: false },
      { key: "publicUrl", label: "Custom domain", placeholder: "https://assets.lostgit.com", secret: false },
    ],
    steps: [
      "Create an R2 bucket and attach a custom public or signed-URL worker domain.",
      "Use presigned URLs from your API server for direct mobile uploads.",
    ],
  },
  {
    slug: "google-maps",
    name: "Google Maps",
    description: "Native Maps SDK for Android and iOS with markers, routes and place autocomplete.",
    category: "Maps",
    availability: "demo",
    fields: [
      { key: "androidKey", label: "Android SDK key", placeholder: "AIzaDemoAndroidMaps", secret: true },
      { key: "iosKey", label: "iOS SDK key", placeholder: "AIzaDemoIosMaps", secret: true },
    ],
    steps: [
      "Restrict Android keys by package name + SHA-1 fingerprint and iOS keys by bundle ID.",
      "Drop a Map component onto any screen to bind marker coordinates.",
    ],
  },
  {
    slug: "mapbox",
    name: "Mapbox",
    description: "Custom vector map styles, turn-by-turn navigation and offline tiles.",
    category: "Maps",
    availability: "available",
    fields: [
      { key: "publicToken", label: "Public access token", placeholder: "pk.demo_mapbox_token", secret: false },
      { key: "styleUrl", label: "Style URL", placeholder: "mapbox://styles/mapbox/dark-v11", secret: false },
    ],
    steps: [
      "Create a scoped public token in your Mapbox account.",
      "Choose a light or dark vector style matching your AppTheme.",
    ],
  },
  {
    slug: "resend",
    name: "Resend",
    description: "Transactional email delivery for OTP codes, order receipts and team invites.",
    category: "Communication",
    availability: "demo",
    fields: [
      { key: "fromEmail", label: "Sender address", placeholder: "noreply@builder.lostgit.com", secret: false },
      { key: "domain", label: "Verified domain", placeholder: "builder.lostgit.com", secret: false },
    ],
    steps: [
      "Verify DNS records (SPF/DKIM) for your sending domain.",
      "Trigger emails from server-side workflow actions.",
    ],
  },
  {
    slug: "twilio",
    name: "Twilio",
    description: "SMS OTP verification, WhatsApp notifications and programmable voice alerts.",
    category: "Notifications",
    availability: "planned",
    fields: [
      { key: "serviceSid", label: "Verify Service SID", placeholder: "VAdemo000000000000000000000", secret: false },
      { key: "sender", label: "Sender ID / Phone", placeholder: "+15550100", secret: false },
    ],
    steps: [
      "Create a Twilio Verify service for OTP authentication flows.",
      "Connect the OTP field component to your verification workflow.",
    ],
  },
  {
    slug: "sentry",
    name: "Sentry",
    description: "Native Kotlin and Swift crash reporting, breadcrumbs and release health.",
    category: "Analytics",
    availability: "available",
    fields: [
      { key: "dsn", label: "Client DSN", placeholder: "https://demo@o0.ingest.sentry.io/0", secret: false },
      { key: "environment", label: "Environment", placeholder: "production", secret: false },
    ],
    steps: [
      "Paste the Sentry DSN for automatic Android & iOS SDK initialization.",
      "Upload ProGuard mappings and dSYMs during cloud release builds.",
    ],
  },
  {
    slug: "postgresql",
    name: "PostgreSQL",
    description: "Connect existing Postgres databases through a secured server-side API gateway.",
    category: "Database",
    availability: "planned",
    fields: [
      { key: "host", label: "Proxy endpoint", placeholder: "https://api.builder.lostgit.com/pg", secret: false },
      { key: "schema", label: "Default schema", placeholder: "public", secret: false },
    ],
    steps: [
      "Expose read/write endpoints behind authenticated server routes.",
      "Introspect tables visually in the LostGit Studio Database workspace.",
    ],
  },
  {
    slug: "rest-api",
    name: "REST API",
    description: "Connect any HTTP endpoint with typed headers, query params and JSON path mapping.",
    category: "Custom APIs",
    availability: "available",
    fields: [
      { key: "baseUrl", label: "Base URL", placeholder: "https://api.example.com/v1", secret: false },
      { key: "authHeader", label: "Auth header name", placeholder: "Authorization", secret: false },
    ],
    steps: [
      "Define endpoint methods (GET, POST, PUT, DELETE) in the API panel.",
      "Bind response fields directly to Lists, Cards and Text components.",
    ],
  },
  {
    slug: "graphql",
    name: "GraphQL",
    description: "Introspect GraphQL schemas and bind typed queries and mutations to screens.",
    category: "Custom APIs",
    availability: "demo",
    fields: [
      { key: "endpoint", label: "GraphQL endpoint", placeholder: "https://api.example.com/graphql", secret: false },
      { key: "headers", label: "Default headers", placeholder: "{\"x-client\":\"lostgit-mobile\"}", secret: false },
    ],
    steps: [
      "Paste your GraphQL endpoint URL to load available queries and mutations.",
      "Attach queries to On Page Load or button workflow triggers.",
    ],
  },
];

export const findIntegration = (slug: string): Integration | undefined =>
  integrations.find((i) => i.slug === slug);
