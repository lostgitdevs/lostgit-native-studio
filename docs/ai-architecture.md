# AI Architecture — LostGit Native Studio

## Provider-Independent Structured Generation Pipeline
User Prompts, Screenshots & Konva Sketches -> Scoped Context Builder (`src/features/ai/engine/contextSerializer.ts`, strips secret tokens) -> Authenticated AI Gateway (`/api/ai/generate` & `supabase/functions/ai-generate`) -> Intent Classifier & Model Router (`src/features/ai/agents/intentAndRouter.ts`) -> Server Provider Adapters (OpenAI / Anthropic Claude / Google Gemini / Deterministic Test Provider) -> Zod Proposal Validation (`src/features/ai/engine/proposalSchema.ts`) & Bounded Self-Repair (`repairProposalOperations`) -> Isolated Diff Simulation (`simulateProposal`) -> Interactive Review UI -> Single-Transaction Editor Commit (`replaceApp` with full Undo/Redo).

## Key Guarantees
- Raw model output never mutates `AppSchema` directly; only validated discriminated union `AIOperation` arrays resolved against temporary IDs can mutate state.
- Multi-screen requests present an editable **Application Plan** card first so users can add/remove screens before component generation.
- Deterministic fast-paths handle accessibility/layout audits (`runApplicationReview`) and Konva vector sketch interpretation (`interpretKonvaShapes`) locally with zero paid token usage.
