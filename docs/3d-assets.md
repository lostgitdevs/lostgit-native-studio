# 3D Assets & Licensing

All 3D devices, studio lighting environments, shaders, and screen textures in Phase 03 are **100% procedurally generated** in-repo with zero external runtime model/HDR URLs and zero third-party commercial asset dependencies:

- **Smartphone Models**: Procedurally constructed via `THREE.ExtrudeGeometry` and `THREE.ShapeGeometry` (`src/lib/three/geometry.ts`) with original LostGit Android and iOS proportions.
- **Studio Environment**: Generated locally at mount via `@react-three/drei` `<Environment>` + `<Lightformer>` panels (`src/components/three/core/SceneLighting.tsx`).
- **Device Screens**: Rasterized locally via HTML5 2D Canvas (`src/components/three/screens/ScreenRenderer.ts`) into `THREE.CanvasTexture`.
- **GLSL Shaders**: Authored directly in `src/components/three/shaders/index.ts`.
