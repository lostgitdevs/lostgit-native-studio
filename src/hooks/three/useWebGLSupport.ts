"use client";

import { useEffect, useState } from "react";

export function useWebGLSupport(): { supported: boolean; checked: boolean } {
  const [supported, setSupported] = useState(true);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    try {
      const canvas = document.createElement("canvas");
      const gl =
        canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false }) ||
        canvas.getContext("webgl", { failIfMajorPerformanceCaveat: false });
      setSupported(Boolean(gl));
    } catch {
      setSupported(false);
    } finally {
      setChecked(true);
    }
  }, []);

  return { supported, checked };
}
