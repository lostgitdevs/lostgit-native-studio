# Phase 04 Handoff — Visual Editor Engine

## Shared Schema Boundary
Phase 01 established `AppSchema`, `Screen`, `AppComponent`, `PlatformOverrides`, and `resolveProps()` (`src/types/index.ts`, `src/features/editor/ops.ts`).

Phase 03 follows the same separation of concerns:
```
AppSchema / ExperienceState
        ↓
Platform-specific resolution (Shared + Android/iOS overrides)
        ↓
ScreenRenderParams (ScreenRenderer.ts)
        ↓
THREE.CanvasTexture (useScreenTexture)
        ↓
3D Device Screen Mesh (DeviceModel)
```

## Integrating Phase 04 Live Editor Output
To preview live user-edited `AppSchema` screens on 3D devices in Phase 04:
1. Pass resolved `Screen` components from `useEditorStore` / `resolveProps(component, platform)` into a schema adapter for `renderAppScreenToCanvas`.
2. Reuse `DeviceModel` and `ExperienceCanvas` without changing chassis geometry, materials, or camera rigs.
3. Keep `/studio/[projectId]/design` on lightweight DOM frames while offering an optional lazy-loaded 3D preview drawer if desired.
