"use client";

import { useEffect, useState, type RefObject } from "react";

export function useSceneVisibility(ref: RefObject<HTMLElement | null>): boolean {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let inViewport = true;
    let tabOpen = !document.hidden;

    const sync = () => setVisible(inViewport && tabOpen);

    const io = new IntersectionObserver(
      (entries) => {
        inViewport = entries[0]?.isIntersecting ?? true;
        sync();
      },
      { threshold: 0.02 },
    );
    io.observe(el);

    const onVis = () => {
      tabOpen = !document.hidden;
      sync();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [ref]);

  return visible;
}
