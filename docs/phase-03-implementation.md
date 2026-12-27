# Phase 03 — Immersive 3D Web Experience

## Overview
Phase 03 integrates React Three Fiber (`@react-three/fiber`), Drei (`@react-three/drei`), and Three.js (`three`) into the public marketing experience of **LostGit Studio** (`builder.lostgit.com`), while keeping `/dashboard`, `/studio/*`, `/settings/*`, and `/(auth)/*` lightweight and free of WebGL bundles.

## Implemented Experiences
- **Hero 3D Showcase** (`src/components/three/scenes/HeroScene.tsx`): Dual procedural Android and iOS devices, studio reflections, holographic grid, particle field, connection pulses, floating schema nodes, and interactive UV screen tapping synchronized with accessible HTML controls.
- **Scroll-Controlled Story** (`src/components/three/scenes/StoryStageScene.tsx`): Driven by normalized scroll progress (`0.00 -> 1.00`) across `StorytellingSection`, interpolating camera presets, horizontal device separation, and exploded UI layer assembly.
- **Interactive 3D Device Playground** (`src/components/three/scenes/PlaygroundScene.tsx`): Orbit drag-to-rotate (`enableZoom={false}` so page scroll never traps), camera presets (`front`, `rear`, `side`, `reset`), 10-screen selector, light/dark app theme, shared accent & independent Android/iOS overrides, and exploded assembly slider.
- **Fallback & Accessibility**: `ExperienceErrorBoundary`, `ExperienceFallback` (2D CSS/SVG devices), `useWebGLSupport`, `useReducedMotion`, and **Settings > Appearance > 3D Experience** (`auto`, `high`, `balanced`, `performance`, `disabled`).
