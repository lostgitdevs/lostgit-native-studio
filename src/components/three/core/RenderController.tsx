"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { useExperienceStore } from "@/stores/experienceStore";

export function RenderController({
  reportFrameDelta,
}: {
  reportFrameDelta: (delta: number) => void;
}) {
  const { gl } = useThree();
  const setContextLost = useExperienceStore((s) => s.setContextLost);

  useEffect(() => {
    const dom = gl.domElement;
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    dom.addEventListener("webglcontextlost", onLost);
    dom.addEventListener("webglcontextrestored", onRestored);
    return () => {
      dom.removeEventListener("webglcontextlost", onLost);
      dom.removeEventListener("webglcontextrestored", onRestored);
    };
  }, [gl, setContextLost]);

  useFrame((_, delta) => {
    reportFrameDelta(delta);
  });

  return null;
}
