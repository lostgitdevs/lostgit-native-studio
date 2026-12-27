# Performance Budget & Adaptive Quality

## Quality Profiles (`src/lib/three/qualityPresets.ts`)
| Profile | DPR Cap | Shadows | Particles | Curve Segments | Physical Materials | Shaders |
| --- | --- | --- | --- | --- | --- | --- |
| `ultra` | `[1, 2]` | Enabled | 96 | 18 | `MeshPhysicalMaterial` | Enabled |
| `high` | `[1, 1.75]` | Enabled | 64 | 14 | `MeshPhysicalMaterial` | Enabled |
| `medium` | `[1, 1.35]` | Disabled | 28 | 10 | `MeshStandardMaterial` | Enabled |
| `low` | `[1, 1]` | Disabled | 0 | 6 | 2D CSS/SVG Fallback | Disabled |

## Runtime Protections
- **Hysteresis**: `useAdaptiveQuality` downgrades `ultra -> high -> medium` only after 45 consecutive slow frames (`> 38ms`), avoiding rapid oscillation.
- **Visibility Pausing**: `ExperienceCanvas` switches R3F `frameloop` to `"never"` whenever the section leaves the viewport or `document.hidden` is true (`useSceneVisibility`).
- **Resource Disposal**: `DeviceModel` and `useScreenTexture` dispose geometries, materials, and `CanvasTexture` instances on unmount.
- **Route Isolation**: Heavy Three.js modules are dynamically imported (`ssr: false`) only on the marketing homepage.
