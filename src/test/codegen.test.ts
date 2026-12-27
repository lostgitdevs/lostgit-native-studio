import { describe, expect, it } from "vitest";
import { blankApp } from "@/data/apps";
import { generateProjectFiles } from "@/features/codegen";
import { writeProps } from "@/features/editor/ops";

describe("deterministic codegen", () => {
  it("generates Kotlin, Swift, and shared JSON files reflecting platform overrides", () => {
    const app = blankApp("Pulse", "#8B5CF6", "dark");
    const firstScreen = app.screens[0]!;
    const btn = firstScreen.components.find((c) => c.type === "button")!;
    firstScreen.components = firstScreen.components.map((c) =>
      c.id === btn.id ? writeProps(c, "ios", { text: "Continue on iOS", radius: 22 }) : c,
    );

    const files = generateProjectFiles(app, "com.lostgit.pulse", "com.lostgit.pulse");
    const kt = files.find((f) => f.path.endsWith("HomeScreen.kt"));
    const swift = files.find((f) => f.path.endsWith("HomeView.swift"));
    const json = files.find((f) => f.path === "shared/app.schema.json");

    expect(kt?.content).toContain("Get started");
    expect(swift?.content).toContain("Continue on iOS");
    expect(swift?.content).toContain("cornerRadius: 22");
    expect(json?.content).toContain('"schemaVersion": 1');
  });
});
