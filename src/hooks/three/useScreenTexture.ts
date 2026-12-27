"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { SCREEN_TEX_SIZE } from "@/lib/three/constants";
import { renderAppScreenToCanvas, type ScreenRenderParams } from "@/components/three/screens/ScreenRenderer";
import type { QualityProfile } from "@/stores/experienceStore";

export function useScreenTexture(params: ScreenRenderParams, profile: QualityProfile): THREE.CanvasTexture {
  const size = SCREEN_TEX_SIZE[profile];

  const canvas = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = size.w;
    c.height = size.h;
    return c;
  }, [size.w, size.h]);

  const textureRef = useRef<THREE.CanvasTexture | null>(null);
  if (!textureRef.current) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    textureRef.current = tex;
  }

  const { platform, screenIndex, mode, title, accent, radius } = params;

  useEffect(() => {
    const tex = textureRef.current;
    if (!tex) return;
    if (tex.image !== canvas) {
      tex.image = canvas;
    }
    renderAppScreenToCanvas(canvas, { platform, screenIndex, mode, title, accent, radius });
    tex.needsUpdate = true;
  }, [canvas, platform, screenIndex, mode, title, accent, radius]);

  useEffect(() => {
    return () => {
      textureRef.current?.dispose();
    };
  }, []);

  return textureRef.current;
}
