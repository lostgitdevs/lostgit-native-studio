# Structured AI Command Schema (`src/features/ai/engine/proposalSchema.ts`)

Every AI proposal wraps versioned, bounded operations (`max 250 operations`):
- **Screens**: `CREATE_SCREEN`, `UPDATE_SCREEN`, `DELETE_SCREEN`, `SET_INITIAL_SCREEN`
- **Components & Hierarchy**: `INSERT_COMPONENT` (validated strictly against the 40 `REGISTERED_COMPONENT_TYPES`), `UPDATE_COMPONENT`, `UPDATE_LAYOUT`, `UPDATE_STYLE`, `UPDATE_PROPERTY`, `MOVE_COMPONENT`, `REPARENT_COMPONENT`, `REMOVE_COMPONENT`
- **Dual-Platform Overrides**: `SET_PLATFORM_OVERRIDE` (`android` / `ios`), `RESET_PLATFORM_OVERRIDE`
- **Theme Tokens & State/Logic**: `CREATE_THEME_TOKEN`, `UPDATE_THEME_TOKEN`, `CREATE_VARIABLE`, `UPDATE_VARIABLE`, `CREATE_ACTION`, `UPDATE_ACTION`, `REMOVE_ACTION`

Proposals carry `baseRevision` and `baseLocalRevision` so manual concurrent edits trigger a stale-proposal warning prior to applying.
