export const faqs = [
  {
    q: "How does one project generate both Android and iOS native apps?",
    a: "Every screen, component, style token, workflow, and data binding is saved in a single shared JSON application schema. Platform overrides let you diverge on Material 3 or Apple HIG behaviors without duplicating the project.",
  },
  {
    q: "Does LostGit Studio export real Kotlin and Swift code?",
    a: "Yes. The deterministic compiler compiles your live AppSchema IR into complete Kotlin (Jetpack Compose + Gradle Kotlin DSL + Material 3 + JUnit) and Swift (SwiftUI + Package.swift + XcodeGen + XCTest) ZIP bundles with line-level source maps.",
  },
  {
    q: "What features are live locally vs dependent on cloud runners and keys?",
    a: "Visual editing, Dexie/IndexedDB persistence, Yjs CRDT collaboration, deterministic AI proposals, Kotlin/Swift ZIP generation, queue orchestration, and Razorpay/Stripe test-mode webhooks run locally. Live LLM inference, remote Supabase DB, persistent Redis WebSockets, and binary APK/AAB/IPA builds activate once cloud runners and keys are connected.",
  },
  {
    q: "Can I customize Android without changing iOS?",
    a: "Yes. Switch the inspector scope between Shared, Android, and iOS. Shared edits update both frames; Android or iOS overrides apply only to that platform and show an override indicator with one-click reset.",
  },
  {
    q: "Which AI providers and backends are planned?",
    a: "LostGit Studio is architected for OpenAI, Anthropic Claude, Google Gemini, Google Antigravity autonomous agents, and local Ollama models, alongside Supabase, Firebase, PostgreSQL, REST, and GraphQL backends.",
  },
  {
    q: "Can I bring my own API keys?",
    a: "Yes — Business and Enterprise plans (and the planned BYOK gateway) keep provider keys on the server-side Next.js AI gateway so credentials are never embedded into exported mobile binaries.",
  },
];

export const docsArticles = [
  {
    slug: "getting-started",
    title: "Getting started with LostGit Studio",
    category: "Fundamentals",
    readTime: "4 min",
    summary: "Create your first dual-platform project, switch between Shared, Android, and iOS scopes, and export sample source.",
    sections: [
      {
        heading: "1. Shared JSON application schema",
        body: "LostGit Studio stores screens, component layouts, theme tokens, variables, and workflows in a single typed AppSchema. Instead of maintaining two separate codebases, your team edits one source of truth.",
      },
      {
        heading: "2. Platform inheritance",
        body: "Use Shared mode for layout and copy, then switch to Android or iOS to override corner radii, colors, typography, visibility, or native navigation patterns.",
      },
      {
        heading: "3. Inspecting generated code",
        body: "Open the Code mode inside any project to browse deterministic Kotlin (Jetpack Compose) and Swift (SwiftUI) outputs side by side with the shared JSON schema.",
      },
    ],
  },
  {
    slug: "platform-overrides",
    title: "Platform-specific customization (Android & iOS)",
    category: "Visual Builder",
    readTime: "5 min",
    summary: "Understand Shared, Android, and iOS scopes, override badges, copying styles between platforms, and hiding platform-only controls.",
    sections: [
      {
        heading: "Scope resolution",
        body: "Resolved properties merge shared defaults with platform-specific overrides: resolveProps(component, platform) = { ...component.props, ...component.overrides[platform] }.",
      },
      {
        heading: "Material 3 vs. Apple HIG",
        body: "Typical overrides include 12dp vs. 20pt button corner radii, Floating Action Buttons visible only on Android, and Google Sign-In vs. Sign in with Apple providers.",
      },
    ],
  },
  {
    slug: "visual-workflows",
    title: "Visual workflows and action triggers",
    category: "Logic",
    readTime: "6 min",
    summary: "Wire button taps and screen loads to validation, authentication, database queries, conditions, and navigation branches.",
    sections: [
      {
        heading: "Node categories",
        body: "Connect Triggers, Authentication, Conditions, Database, REST API, Navigation, Notifications, Payments, and AI Actions in the React Flow canvas.",
      },
      {
        heading: "Testing and live execution",
        body: "Execute workflow runs directly against the deterministic runtime or brokered customer endpoints before generating native Kotlin and Swift handlers.",
      },
    ],
  },
  {
    slug: "supabase-firebase",
    title: "Connecting Supabase & Firebase",
    category: "Backends",
    readTime: "5 min",
    summary: "Separate builder platform storage from customer app backends and enforce Row Level Security.",
    sections: [
      {
        heading: "Two-backend boundary",
        body: "LostGit Studio manages your projects and versions on its own backend, while every customer mobile app connects to its own Supabase, Firebase, or REST/GraphQL endpoint.",
      },
      {
        heading: "Client key safety",
        body: "Only publishable client keys belong in mobile app configurations. Privileged AI keys and service-role secrets remain strictly on server routes.",
      },
    ],
  },
  {
    slug: "native-code-export",
    title: "Native Kotlin & Swift code generation",
    category: "Code & Builds",
    readTime: "4 min",
    summary: "How deterministic templates translate your visual components into Jetpack Compose and SwiftUI.",
    sections: [
      {
        heading: "Deterministic templates",
        body: "Rather than asking an LLM to rewrite entire screens on every edit, LostGit Studio maps validated JSON nodes directly into structured Compose and SwiftUI views.",
      },
    ],
  },
];

export const blogPosts = [
  {
    slug: "one-vision-two-native-experiences",
    title: "One Vision. Two Native Experiences: Why we chose a shared schema over a single runtime",
    date: "2026-12-18",
    author: "LostGit Engineering",
    tag: "Architecture",
    readTime: "6 min",
    excerpt: "How a single typed JSON definition lets teams ship idiomatic Jetpack Compose and SwiftUI apps without compromise.",
    body: [
      "Cross-platform wrappers often force teams into a lowest-common-denominator UI. Android users expect Material 3 navigation bars, system back behavior, and Google Pay; iOS users expect SwiftUI TabViews, swipe gestures, and Sign in with Apple.",
      "LostGit Studio takes a different approach: a single shared JSON application schema with first-class platform overrides. One project stores your screens, tokens, workflows, and data bindings, while deterministic generators produce native Kotlin and Swift source.",
    ],
  },
  {
    slug: "five-ways-to-build-native-apps",
    title: "Five ways to go from idea to native mobile interface",
    date: "2026-12-10",
    author: "Product Design",
    tag: "Workflow",
    readTime: "5 min",
    excerpt: "Combining prompts, drag-and-drop, freehand drawing, screenshot import, and direct code editing in one studio.",
    body: [
      "Different builders start differently. Sometimes you have a clear prompt, sometimes a whiteboard sketch on a tablet, and sometimes a precise component hierarchy.",
      "By funneling all five entry points into the exact same editable component tree, nothing is thrown away when you switch from sketching to visual editing or code inspection.",
    ],
  },
  {
    slug: "designing-platform-inheritance",
    title: "Designing platform inheritance in the visual inspector",
    date: "2026-11-28",
    author: "Design Systems",
    tag: "UI/UX",
    readTime: "4 min",
    excerpt: "Making Shared, Android, and iOS overrides legible without cluttering the properties panel.",
    body: [
      "When a property can live in three scopes — Shared, Android, or iOS — clarity matters more than density. Subtle accent dots mark overridden fields, and a single click resets any value back to its shared baseline.",
    ],
  },
];

export const changelogEntries = [
  {
    version: "1.0.0-rc — Phase 12 Launch Readiness",
    date: "2026-12-27",
    tag: "Release Candidate",
    highlights: [
      "Audited Phases 01–11 end-to-end with health endpoint, runtime env guard, security headers, and Journeys 01–12 acceptance suite",
      "Added authorized build download routes (/api/builds/[buildId]/download), live /dashboard/builds queue view, /refund-policy, sitemap, and CI workflow",
    ],
  },
  {
    version: "0.9.0 — Multiplayer Collaboration & SaaS Billing",
    date: "2026-12-26",
    tag: "Feature",
    highlights: [
      "Launched Yjs CRDT real-time editing, per-user selective Undo, component locking, comments, design branching & 3-way merge",
      "Added integer minor-unit INR/USD pricing, Razorpay/Stripe webhook verification, atomic credit wallet, and protected /admin dashboard",
    ],
  },
  {
    version: "0.7.0 — Native Codegen, Backends & Cloud Builds",
    date: "2026-12-25",
    tag: "Release",
    highlights: [
      "Added Kotlin/Jetpack Compose + SwiftUI generators with Gradle/XcodeGen ZIP export and backend integration broker",
      "Added durable SKIP LOCKED build queue, Docker/macOS worker adapters, and expiring artifact share links",
    ],
  },
];

export const roadmapItems = [
  { phase: "Phase 01–03", title: "UI/UX, GSAP/Lenis Motion & 3D Device Showcase", status: "Completed", detail: "Marketing showcase, visual shell, custom GLSL shaders, and 10-screen procedural device mockups." },
  { phase: "Phase 04", title: "Visual Application Editor & Prototype Runtime", status: "Completed", detail: "DnD Kit, nested auto-layout layers, Immer patch history, Dexie autosave, Shared/Android/iOS overrides." },
  { phase: "Phase 05", title: "Supabase Auth, Workspaces, RLS & Cloud Sync", status: "Completed", detail: "16 PostgreSQL migrations, RBAC permissions, private asset buckets, version history, and hybrid sync." },
  { phase: "Phase 06", title: "Multi-Provider AI Agents & Sketch/Vision", status: "Completed", detail: "OpenAI/Claude/Gemini/test-fixture gateway, strict schema validation, single-transaction apply, a11y audit." },
  { phase: "Phase 07", title: "Native Kotlin & Swift Codegen Engine", status: "Completed", detail: "Typed IR, Jetpack Compose + Gradle, SwiftUI + SPM/XcodeGen, source maps, DiffEditor & ZIP export." },
  { phase: "Phase 08", title: "Visual Backend Integration Engine", status: "Completed", detail: "Customer Supabase, Firebase, REST/OpenAPI, GraphQL adapters, SSRF-guarded broker & native network gen." },
  { phase: "Phase 09", title: "Cloud Compilation & Build Infrastructure", status: "Completed (Source ZIP Verified)", detail: "Durable SKIP LOCKED queue, Docker/macOS workers, vault signing refs & diagnostics (binary runners external)." },
  { phase: "Phase 10", title: "Commercial SaaS Billing & Super Admin", status: "Completed (Test Mode)", detail: "INR/USD plans, Razorpay/Stripe HMAC webhooks, atomic credit ledger, coupons, invoices & /admin analytics." },
  { phase: "Phase 11", title: "Real-Time Multiplayer Collaboration", status: "Completed", detail: "Normalized Yjs CRDT, authenticated ws room manager, locking, presence, reviews & 3-way merge." },
  { phase: "Phase 12", title: "Production Readiness, QA & Launch Prep", status: "In progress", detail: "Repository audit, defect remediation, CI/CD, security hardening, acceptance verification & QA sign-off." },
];

export const workflowNodeCatalog = [
  { category: "Triggers", items: ["Button tap", "Screen load", "Form submit", "App launch", "Pull to refresh"] },
  { category: "Authentication", items: ["Sign in with email", "Sign up", "Google Sign-In", "Sign in with Apple", "Verify OTP", "Sign out"] },
  { category: "Navigation", items: ["Navigate", "Go back", "Replace screen", "Open sheet", "Open URL"] },
  { category: "Database", items: ["Query rows", "Insert row", "Update row", "Delete row", "Realtime subscribe"] },
  { category: "REST API", items: ["HTTP GET", "HTTP POST", "HTTP PUT", "GraphQL query"] },
  { category: "Conditions", items: ["Validate input", "Condition", "Switch branch", "Loop items"] },
  { category: "Variables", items: ["Set variable", "Reset state", "Read storage"] },
  { category: "Notifications", items: ["Show message", "Show dialog", "Send push", "Haptic feedback"] },
  { category: "Device features", items: ["Open camera", "Get GPS location", "Biometric prompt", "Scan QR"] },
  { category: "Payments", items: ["Razorpay checkout", "Stripe PaymentSheet", "Apple Pay", "Google Pay"] },
  { category: "AI actions", items: ["Generate text", "Analyze image", "Classify intent"] },
  { category: "File storage", items: ["Upload file", "Download asset", "Delete file"] },
];
