import type { AIReviewFinding } from "@/features/ai/types";
import { computeLocalDocumentDigest } from "@/features/ai/engine/contextSerializer";
import type { AppSchema } from "@/types";
import { uid } from "@/utils/misc";

function hexLuminance(hex?: string): number | null {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return null;
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const toLin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function contrastRatio(fg?: string, bg?: string): number | null {
  const l1 = hexLuminance(fg);
  const l2 = hexLuminance(bg);
  if (l1 === null || l2 === null) return null;
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Deterministic Accessibility, Navigation & Layout Inspector auditing the full AppSchema
 * and emitting one-click validated AIProposals for actionable fixes.
 */
export function runApplicationReview(projectId: string, app: AppSchema, baseRevision = 1): AIReviewFinding[] {
  const findings: AIReviewFinding[] = [];
  const screenIds = new Set(app.screens.map((s) => s.id));
  const reachable = new Set<string>([app.initialScreenId]);
  const baseLocalRevision = computeLocalDocumentDigest(app);

  for (const scr of app.screens) {
    for (const cmp of scr.components) {
      // 1. Small interactive touch target check (< 44px recommended minimum)
      if ((cmp.type === "button" || cmp.type === "input" || cmp.type === "switch") && cmp.props.h < 44) {
        findings.push({
          id: uid("rev"),
          severity: "high",
          category: "accessibility",
          title: `Touch target "${cmp.name}" height (${cmp.props.h}px) is below 44px`,
          description: "Mobile accessibility guidelines recommend at least 44px tap targets on Android and iOS.",
          screenId: scr.id,
          screenName: scr.name,
          componentId: cmp.id,
          componentName: cmp.name,
          fixProposal: {
            id: uid("prop"),
            schemaVersion: 1,
            projectId,
            baseRevision,
            baseLocalRevision,
            title: `Increase "${cmp.name}" height to 48px`,
            summary: "Improves touch accessibility compliance on mobile devices.",
            intent: "review_and_accessibility",
            providerId: "test-fixture",
            modelId: "lostgit-fixture-v1",
            isSimulated: false,
            operations: [{ type: "UPDATE_LAYOUT", componentId: cmp.id, props: { h: 48 } }],
            warnings: [],
            requiredAssets: [],
            status: "pending",
          },
        });
      }

      // 2. Contrast check on buttons with explicit hex colors
      if (cmp.type === "button" && cmp.props.background && cmp.props.color) {
        const ratio = contrastRatio(cmp.props.color, cmp.props.background);
        if (ratio !== null && ratio < 4.5) {
          findings.push({
            id: uid("rev"),
            severity: "medium",
            category: "accessibility",
            title: `Low text contrast (${ratio.toFixed(1)}:1) on "${cmp.name}"`,
            description: "Foreground vs background contrast is below WCAG AA 4.5:1 threshold.",
            screenId: scr.id,
            screenName: scr.name,
            componentId: cmp.id,
            componentName: cmp.name,
            fixProposal: {
              id: uid("prop"),
              schemaVersion: 1,
              projectId,
              baseRevision,
              baseLocalRevision,
              title: `Improve contrast on "${cmp.name}"`,
              summary: "Sets crisp white text on dark primary fill for WCAG AA contrast.",
              intent: "review_and_accessibility",
              providerId: "test-fixture",
              modelId: "lostgit-fixture-v1",
              isSimulated: false,
              operations: [{ type: "UPDATE_STYLE", componentId: cmp.id, props: { color: "#FFFFFF", background: "#1D4ED8" } }],
              warnings: [],
              requiredAssets: [],
              status: "pending",
            },
          });
        }
      }

      // 3. Input label completeness
      if ((cmp.type === "input" || cmp.type === "password") && !cmp.props.text?.trim()) {
        findings.push({
          id: uid("rev"),
          severity: "medium",
          category: "accessibility",
          title: `Missing accessible label on "${cmp.name}"`,
          description: "Form fields need a persistent label for screen readers.",
          screenId: scr.id,
          screenName: scr.name,
          componentId: cmp.id,
          componentName: cmp.name,
        });
      }

      // 4. Out-of-bounds horizontal overflow (> 360px frame width)
      if (cmp.parentId === null && cmp.props.x + cmp.props.w > 362) {
        findings.push({
          id: uid("rev"),
          severity: "high",
          category: "layout",
          title: `"${cmp.name}" overflows horizontal 360px viewport`,
          description: `Component extends to x=${cmp.props.x + cmp.props.w}px.`,
          screenId: scr.id,
          screenName: scr.name,
          componentId: cmp.id,
          componentName: cmp.name,
          fixProposal: {
            id: uid("prop"),
            schemaVersion: 1,
            projectId,
            baseRevision,
            baseLocalRevision,
            title: `Clamp "${cmp.name}" inside viewport width`,
            summary: "Adjusts width so component fits within 360px canvas.",
            intent: "review_and_accessibility",
            providerId: "test-fixture",
            modelId: "lostgit-fixture-v1",
            isSimulated: false,
            operations: [{ type: "UPDATE_LAYOUT", componentId: cmp.id, props: { w: Math.max(40, 344 - cmp.props.x) } }],
            warnings: [],
            requiredAssets: [],
            status: "pending",
          },
        });
      }

      // 5. Navigation integrity check
      for (const act of Object.values(cmp.actions ?? {})) {
        if (act?.type === "navigate") {
          if (!screenIds.has(act.screenId)) {
            findings.push({
              id: uid("rev"),
              severity: "critical",
              category: "navigation",
              title: `Broken navigation target on "${cmp.name}"`,
              description: `Points to missing screen ID "${act.screenId}".`,
              screenId: scr.id,
              screenName: scr.name,
              componentId: cmp.id,
              componentName: cmp.name,
            });
          } else {
            reachable.add(act.screenId);
          }
        }
      }
    }
  }

  for (const r of app.navigation.routes) {
    reachable.add(r.screenId);
  }

  for (const scr of app.screens) {
    if (!reachable.has(scr.id)) {
      findings.push({
        id: uid("rev"),
        severity: "low",
        category: "navigation",
        title: `Unreachable screen "${scr.name}"`,
        description: "No navigation route or button currently links to this screen.",
        screenId: scr.id,
        screenName: scr.name,
      });
    }
  }

  return findings;
}
