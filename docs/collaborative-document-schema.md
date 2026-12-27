# Collaborative Document Schema (Phase 11)

- Components are keyed by stable ID inside `ydoc.getMap("components")` with granular nested maps (`props`, `androidOverrides`, `iosOverrides`, `actions`, `binding`) and character-merged `textContent: Y.Text`.
- Concurrent property changes (e.g., `background` vs `radius` vs `iosOverrides` vs `androidOverrides`) converge cleanly across disconnected peers without clobbering unrelated fields.
- Bidirectional converters: `applicationToCollaborativeDocument` and `collaborativeDocumentToApplication`.
