import type { AppSchema, Platform } from "@/types";
import { makeApp, type AppSpec } from "./apps";

export interface Template {
  slug: string;
  name: string;
  category: string;
  description: string;
  platforms: Platform[];
  premium: boolean;
  rank: number;
  updated: string;
  features: string[];
  spec: AppSpec;
}

export const templateCategories = [
  "E-commerce", "Food delivery", "Social media", "Education", "Healthcare", "Finance", "Fitness", "Travel",
  "Productivity", "Real estate", "Chat", "Business", "Entertainment", "AI applications",
] as const;

const t = (slug: string, name: string, category: string, description: string, premium: boolean, rank: number, updated: string, platforms: Platform[], features: string[], spec: Omit<AppSpec, "id" | "name">): Template =>
  ({ slug, name, category, description, premium, rank, updated, platforms, features, spec: { ...spec, id: `tpl_${slug}`, name } });

export const templates: Template[] = [
  t("atelier", "Atelier", "E-commerce", "A storefront with search, collections, product pages and a cart flow.", false, 1, "2026-12-12", ["android", "ios"],
    ["Product catalogue", "Search and categories", "Cart and checkout screens", "Order history"],
    { primary: "#7C3AED", mode: "light", kind: "commerce", copy: { hero: "Winter edit, now in store", heroSub: "Layered pieces for cold days", cta: "Shop now", section: "New arrivals", items: ["Wool overshirt", "Ribbed beanie", "Canvas tote", "Leather card case"], tabs: ["All", "Outerwear", "Knit", "Bags"], stat: "$128", statLabel: "$34", nav: "Shop" } }),
  t("tiffin", "Tiffin", "Food delivery", "Restaurant discovery, menus and live order tracking screens.", false, 2, "2026-12-08", ["android", "ios"],
    ["Restaurant list", "Menu with options", "Order tracking screen", "Saved addresses"],
    { primary: "#EA580C", mode: "dark", kind: "commerce", copy: { hero: "Dinner in twenty minutes", heroSub: "Free delivery on your first order", cta: "Order", section: "Popular near you", items: ["Paneer tikka bowl", "Masala dosa", "Butter naan", "Mango lassi"], tabs: ["Nearby", "Indian", "Pizza", "Healthy"], stat: "25 min · ₹249", statLabel: "30 min · ₹179", nav: "Orders" } }),
  t("murmur", "Murmur", "Social media", "A content feed with stories, posts, comments and profiles.", true, 3, "2026-11-29", ["android", "ios"],
    ["Home feed", "Post composer", "Profiles and follows", "Notifications"],
    { primary: "#DB2777", mode: "light", kind: "feed", copy: { hero: "Morning light over the ghats", heroSub: "Posted by Ishaan · 2h", cta: "Follow", section: "From people you follow", items: ["Tara shared a photo", "Dev started a thread", "Mina posted a recipe"], tabs: ["For you", "Following", "Trending"], stat: "128 likes", statLabel: "Posts", nav: "Explore" } }),
  t("syllabus", "Syllabus", "Education", "Courses, lessons, progress tracking and quizzes.", false, 4, "2026-12-01", ["android", "ios"],
    ["Course catalogue", "Lesson player", "Progress tracking", "Quizzes"],
    { primary: "#2563EB", mode: "light", kind: "feed", copy: { hero: "Algebra II — Quadratic equations", heroSub: "Lesson 4 of 12 · 18 min", cta: "Resume", section: "Continue learning", items: ["Physics: Motion in one dimension", "Chemistry: The periodic table", "History: The Mauryan empire"], tabs: ["My courses", "Browse", "Saved"], stat: "64% complete", statLabel: "Courses", nav: "Lessons" } }),
  t("ledger", "Ledger", "Finance", "Balances, spending insights, transfers and budgets.", true, 5, "2026-12-15", ["android", "ios"],
    ["Account overview", "Spending chart", "Transfers", "Budgets"],
    { primary: "#059669", mode: "dark", kind: "dashboard", copy: { hero: "Your accounts", heroSub: "Sample figures for demonstration", cta: "Send money", section: "Recent transactions", items: ["Grocery store — ₹1,240", "Metro card top-up — ₹500", "Salary credit — ₹82,000"], tabs: ["Spent", "₹18,420", "Saved", "₹9,600"], stat: "₹2,41,860", statLabel: "Total balance", nav: "Transfer" } }),
  t("stride", "Stride", "Fitness", "Workout plans, activity rings and weekly progress.", false, 6, "2026-12-05", ["android", "ios"],
    ["Daily activity", "Workout library", "Weekly trends", "Goals"],
    { primary: "#E11D48", mode: "light", kind: "dashboard", copy: { hero: "Today's activity", heroSub: "A 30 minute interval session", cta: "Start workout", section: "This week", items: ["Morning run — 5.2 km", "Strength — 40 min", "Yoga — 25 min"], tabs: ["Calories", "486", "Minutes", "52"], stat: "7,842", statLabel: "Steps today", nav: "Workouts" } }),
  t("wayfare", "Wayfare", "Travel", "Destinations, stays, itineraries and booking screens.", true, 7, "2026-11-20", ["android", "ios"],
    ["Destination search", "Stay details", "Itinerary", "Saved trips"],
    { primary: "#0891B2", mode: "light", kind: "commerce", copy: { hero: "Five days in Udaipur", heroSub: "Lakeside stays and old-city walks", cta: "Plan trip", section: "Saved trips", items: ["Lake Pichola stay", "City palace walk", "Jaipur weekend", "Goa in March"], tabs: ["Stays", "Flights", "Things to do"], stat: "From ₹6,400", statLabel: "Half day", nav: "Trips" } }),
  t("parley", "Parley", "Chat", "Conversations, groups, media sharing and read states.", false, 8, "2026-12-10", ["android", "ios"],
    ["Conversation list", "Message thread", "Group chats", "Media sharing"],
    { primary: "#4F46E5", mode: "light", kind: "chat", copy: { hero: "Messages", heroSub: "Type a message", cta: "Send", section: "Chats", items: ["Are we still on for Saturday?", "Yes, 10 at the trailhead", "Great. I will bring the stove and coffee for everyone.", "See you there"], tabs: ["Sounds good", "On my way", "Call me"], stat: "3 unread", statLabel: "Chats", nav: "Chats" } }),
  t("oracle", "Oracle", "AI applications", "A conversational assistant with suggested prompts and history.", true, 9, "2026-12-18", ["android", "ios"],
    ["Chat interface", "Suggested prompts", "Conversation history", "Provider settings"],
    { primary: "#8B5CF6", mode: "dark", kind: "chat", copy: { hero: "Assistant", heroSub: "Ask anything", cta: "Ask", section: "History", items: ["How can I help you today?", "Plan a 3 day trip to Hampi", "Day 1: Virupaksha temple and Hemakuta hill. Day 2: Vittala temple by cycle.", "Add places to eat"], tabs: ["Summarise", "Translate", "Plan"], stat: "12 chats", statLabel: "History", nav: "History" } }),
  t("docket", "Docket", "Productivity", "Tasks, projects, due dates and a focused today view.", false, 10, "2026-12-03", ["android", "ios"],
    ["Today view", "Projects", "Due dates and reminders", "Tags"],
    { primary: "#CA8A04", mode: "light", kind: "feed", copy: { hero: "Ship the onboarding flow", heroSub: "Due Friday · 3 of 5 subtasks done", cta: "Open", section: "Today", items: ["Review pull request", "Write release notes", "Call with design"], tabs: ["Today", "Upcoming", "Done"], stat: "5 tasks", statLabel: "Tasks", nav: "Projects" } }),
];

const cache = new Map<string, AppSchema>();
export function templateApp(slug: string): AppSchema | null {
  const tpl = templates.find((x) => x.slug === slug);
  if (!tpl) return null;
  let app = cache.get(slug);
  if (!app) { app = makeApp(tpl.spec); cache.set(slug, app); }
  return app;
}
export const findTemplate = (slug: string): Template | undefined => templates.find((x) => x.slug === slug);
