# Data Binding & Safe Expression Engine (Phase 08)

## Safe Expression Evaluator (`src/features/integrations/bindings/expressionEngine.ts`)
Evaluates dynamic bindings deterministically without `eval` or `new Function`:
- **Templates**: `"Hello {{auth.currentUser.email | uppercase}}"`, `"{{currentItem.price | currency:USD}}"`
- **Scoped Paths**: `variables.*`, `queries.*`, `apis.*`, `auth.currentUser.*`, `currentItem.*`, `inputs.*`
- **Prototype-Pollution Guard**: Blocks `__proto__`, `constructor`, and `prototype` property lookups
- **Logic & Math**: Comparisons (`==`, `!=`, `>`, `<`, `>=`, `<=`), boolean ops (`&&`, `||`, `!`), ternary (`cond ? a : b`), and arithmetic (`+`, `-`, `*`)
- **Pipe Transforms**: `uppercase`, `lowercase`, `trim`, `capitalize`, `truncate:N`, `currency:CODE`, `fixed:N`, `round`, `number`, `dateShort`, `dateIso`, `count`, `first`, `join:SEP`, `filterEmpty`, `default:FALLBACK`

Integrated into `evaluateBinding()` (`src/features/prototype/runtime.ts`) and configured visually in the Data Binding Picker inside `src/components/studio/visual-builder.tsx`.
