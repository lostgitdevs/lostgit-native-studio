# 3D Architecture

## Layer Separation
- **Core (`src/components/three/core/`)**: `ExperienceCanvas`, `CameraRig`, `SceneLighting`, `RenderController`, `ExperienceErrorBoundary`, `ExperienceFallback`.
- **Devices (`src/components/three/devices/`)**: `DeviceModel` (shared procedural beveled chassis, rounded UV screen, glass overlay, side buttons, USB-C port, platform rear camera modules), `AndroidDevice`, `IOSDevice`.
- **Screens (`src/components/three/screens/`)**: `ScreenRenderer.ts` draws 10 sample e-commerce screens (`Splash` through `Settings`) onto offscreen HTML canvases with Material 3 vs. Apple HIG layouts, uploaded only on state changes via `useScreenTexture`.
- **Shaders & Effects (`src/components/three/shaders/`, `src/components/three/effects/`)**: Typed GLSL shaders for ambient radial gradients, distance-faded technical grids, particle flow, and animated connection pulses (`HolographicGrid`, `ParticleField`, `ConnectionLines`, `FloatingComponents`).
- **State (`src/stores/experienceStore.ts`)**: Holds quality preferences, shared application demo properties, independent platform overrides, playground camera state, and normalized scroll progress (`0..1`).

## Adding a New Device Model or Screen
1. **New device model**: Extend `DEVICE_DIMENSIONS` in `src/lib/three/constants.ts`, configure materials in `src/lib/three/materials.ts`, and create a wrapper alongside `AndroidDevice.tsx` / `IOSDevice.tsx`.
2. **New screen**: Append its name to `ECOMMERCE_SCREENS` in `src/stores/experienceStore.ts` and add a matching branch in `renderAppScreenToCanvas()` inside `src/components/three/screens/ScreenRenderer.ts`.
