import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { MarketingFooter } from "@/components/marketing/footer";
import { useAppReady } from "@/stores/app-ready";
import { usePreferences } from "@/stores/preferences-store";
import { useProjectsStore } from "@/stores/projects-store";

describe("Phase 13.1 — SSR & Hydration Consistency", () => {
  it("renders deterministic server markup without browser-extension body attributes like cz-shortcut-listen", () => {
    const footerHtml = renderToStaticMarkup(<MarketingFooter />);
    expect(footerHtml).not.toContain("cz-shortcut-listen");
    expect(footerHtml).toContain("LostGit Solutions");
    expect(footerHtml).toContain("/refund-policy");

    const toggleHtml = renderToStaticMarkup(<ThemeToggle compact />);
    expect(toggleHtml).toContain("Switch theme");
    expect(toggleHtml).not.toContain("undefined");
  });

  it("initializes persisted Zustand stores with skipHydration so SSR matches initial client state", () => {
    expect(useProjectsStore.persist.getOptions().skipHydration).toBe(true);
    expect(usePreferences.persist.getOptions().skipHydration).toBe(true);
    expect(useAppReady.getState().ready).toBe(false);
  });
});
