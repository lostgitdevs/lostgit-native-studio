import type { DatabaseTable } from "@/types";

export const seedTables: DatabaseTable[] = [
  {
    name: "users",
    columns: [
      { name: "id", type: "uuid", primary: true },
      { name: "full_name", type: "text" },
      { name: "email", type: "text" },
      { name: "plan", type: "text" },
      { name: "verified", type: "bool" },
      { name: "created_at", type: "timestamp" },
    ],
    rows: [
      { id: "usr_01", full_name: "Riya Kapoor", email: "riya@example.com", plan: "pro", verified: true, created_at: "2026-11-12" },
      { id: "usr_02", full_name: "Arjun Nair", email: "arjun@example.com", plan: "business", verified: true, created_at: "2026-11-18" },
      { id: "usr_03", full_name: "Meera Iyer", email: "meera@example.com", plan: "free", verified: true, created_at: "2026-12-01" },
      { id: "usr_04", full_name: "Kabir Shah", email: "kabir@example.com", plan: "pro", verified: false, created_at: "2026-12-14" },
    ],
  },
  {
    name: "categories",
    columns: [
      { name: "id", type: "uuid", primary: true },
      { name: "name", type: "text" },
      { name: "slug", type: "text" },
      { name: "sort_order", type: "int" },
    ],
    rows: [
      { id: "cat_01", name: "Outerwear", slug: "outerwear", sort_order: 1 },
      { id: "cat_02", name: "Knitwear", slug: "knitwear", sort_order: 2 },
      { id: "cat_03", name: "Accessories", slug: "accessories", sort_order: 3 },
    ],
  },
  {
    name: "products",
    columns: [
      { name: "id", type: "uuid", primary: true },
      { name: "title", type: "text" },
      { name: "category_id", type: "uuid", references: { table: "categories", column: "id" } },
      { name: "price_cents", type: "int" },
      { name: "in_stock", type: "bool" },
    ],
    rows: [
      { id: "prd_01", title: "Wool overshirt", category_id: "cat_01", price_cents: 12800, in_stock: true },
      { id: "prd_02", title: "Ribbed beanie", category_id: "cat_03", price_cents: 3400, in_stock: true },
      { id: "prd_03", title: "Canvas tote", category_id: "cat_03", price_cents: 4800, in_stock: true },
      { id: "prd_04", title: "Merino crewneck", category_id: "cat_02", price_cents: 9600, in_stock: false },
    ],
  },
  {
    name: "orders",
    columns: [
      { name: "id", type: "uuid", primary: true },
      { name: "user_id", type: "uuid", references: { table: "users", column: "id" } },
      { name: "total_cents", type: "int" },
      { name: "status", type: "text" },
      { name: "created_at", type: "timestamp" },
    ],
    rows: [
      { id: "ord_101", user_id: "usr_01", total_cents: 16200, status: "delivered", created_at: "2026-12-20" },
      { id: "ord_102", user_id: "usr_02", total_cents: 9600, status: "processing", created_at: "2026-12-23" },
      { id: "ord_103", user_id: "usr_03", total_cents: 4800, status: "shipped", created_at: "2026-12-24" },
    ],
  },
  {
    name: "payments",
    columns: [
      { name: "id", type: "uuid", primary: true },
      { name: "order_id", type: "uuid", references: { table: "orders", column: "id" } },
      { name: "provider", type: "text" },
      { name: "amount_cents", type: "int" },
      { name: "status", type: "text" },
    ],
    rows: [
      { id: "pay_201", order_id: "ord_101", provider: "stripe", amount_cents: 16200, status: "captured" },
      { id: "pay_202", order_id: "ord_102", provider: "razorpay", amount_cents: 9600, status: "authorized" },
      { id: "pay_203", order_id: "ord_103", provider: "apple_pay", amount_cents: 4800, status: "captured" },
    ],
  },
  {
    name: "notifications",
    columns: [
      { name: "id", type: "uuid", primary: true },
      { name: "user_id", type: "uuid", references: { table: "users", column: "id" } },
      { name: "channel", type: "text" },
      { name: "title", type: "text" },
      { name: "read", type: "bool" },
    ],
    rows: [
      { id: "ntf_01", user_id: "usr_01", channel: "apns", title: "Order ord_101 delivered", read: true },
      { id: "ntf_02", user_id: "usr_02", channel: "fcm", title: "Payment authorized", read: false },
    ],
  },
];

export const seedBuckets = [
  { name: "avatars", public: true, files: 184, sizeMb: 42.6, maxSize: "5 MB" },
  { name: "product-media", public: true, files: 640, sizeMb: 812.4, maxSize: "25 MB" },
  { name: "invoices", public: false, files: 92, sizeMb: 19.2, maxSize: "10 MB" },
];

export const seedPolicies = [
  { table: "users", name: "Users read own profile", command: "SELECT", using: "auth.uid() = id" },
  { table: "orders", name: "Users read own orders", command: "SELECT", using: "auth.uid() = user_id" },
  { table: "orders", name: "Users insert own orders", command: "INSERT", using: "auth.uid() = user_id" },
  { table: "products", name: "Public catalogue read", command: "SELECT", using: "true" },
];
