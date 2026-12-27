import type { MetadataRoute } from "next";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://builder.lostgit.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    "",
    "/features",
    "/solutions",
    "/templates",
    "/showcase",
    "/integrations",
    "/pricing",
    "/enterprise",
    "/docs",
    "/blog",
    "/changelog",
    "/roadmap",
    "/about",
    "/contact",
    "/security",
    "/privacy",
    "/terms",
    "/refund-policy",
  ];

  const now = new Date("2026-12-27T00:00:00Z");
  return routes.map((route) => ({
    url: `${BASE_URL}${route}`,
    lastModified: now,
    changeFrequency: route === "" || route === "/pricing" ? "weekly" : "monthly",
    priority: route === "" ? 1.0 : route === "/pricing" || route === "/features" ? 0.9 : 0.7,
  }));
}
