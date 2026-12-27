"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { DURATIONS } from "@/lib/animations/durations";
import { EASINGS } from "@/lib/animations/easings";
import { gsap } from "@/lib/animations/gsap";
import { usePreferences } from "@/stores/preferences-store";

/**
 * Non-blocking first-visit SVG mask logo entrance for the marketing homepage.
 * Never blocks interaction (pointer-events-none) and skips when reduced motion is active
 * or once seen in the current browser session.
 */
export function EntranceIntro() {
  const reduced = useReducedMotion();
  const { introSeen, markIntroSeen } = usePreferences();
  const [visible, setVisible] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (reduced || introSeen) return;
    if (typeof window !== "undefined" && sessionStorage.getItem("lostgit-intro-seen") === "1") {
      markIntroSeen();
      return;
    }
    setVisible(true);
    sessionStorage.setItem("lostgit-intro-seen", "1");
    markIntroSeen();
  }, [reduced, introSeen, markIntroSeen]);

  useEffect(() => {
    if (!visible || !rootRef.current) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        onComplete: () => setVisible(false),
      });
      tl.fromTo(
        "[data-intro-stroke]",
        { strokeDashoffset: 90 },
        { strokeDashoffset: 0, duration: 0.45, ease: EASINGS.outStrong },
      )
        .fromTo(
          "[data-intro-node]",
          { scale: 0.2, opacity: 0, transformOrigin: "center" },
          { scale: 1, opacity: 1, duration: 0.25, ease: EASINGS.expo },
          "-=0.18",
        )
        .fromTo(
          "[data-intro-wordmark]",
          { y: 8, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.25, ease: EASINGS.out },
          "-=0.12",
        )
        .to(rootRef.current, {
          opacity: 0,
          duration: DURATIONS.page,
          delay: 0.15,
          ease: EASINGS.outSoft,
        });
    }, rootRef);

    return () => ctx.revert();
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center bg-background/85 backdrop-blur-sm"
    >
      <div className="flex items-center gap-3">
        <svg viewBox="0 0 32 32" className="h-9 w-9" fill="none">
          <rect width="32" height="32" rx="8" className="fill-surface stroke-border" />
          <rect
            data-intro-stroke
            x="11.5"
            y="6.5"
            width="14"
            height="14"
            rx="3.5"
            strokeDasharray="90"
            className="stroke-foreground/40"
            strokeWidth="2"
          />
          <path
            data-intro-stroke
            d="M8 9v11.5A3.5 3.5 0 0 0 11.5 24H23"
            strokeDasharray="90"
            className="stroke-foreground"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect data-intro-node x="15.5" y="11.5" width="6" height="6" rx="1.6" fill="#8B5CF6" />
        </svg>
        <div data-intro-wordmark className="text-base font-semibold tracking-tight text-foreground">
          LostGit <span className="text-muted-foreground font-medium">Studio</span>
        </div>
      </div>
    </div>
  );
}
