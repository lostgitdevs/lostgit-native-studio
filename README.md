# LostGit Studio

**One Vision. Two Native Experiences.**  
*Design visually. Build natively. Ship everywhere.*

LostGit Studio by **LostGit Solutions** is an AI-powered no-code and low-code native mobile application builder built with **Next.js (App Router)**, **React**, **TypeScript**, and **Tailwind CSS**.

## Phase 1 Scope

This repository implements **Phase 1 — Complete Frontend & UI/UX**:

- Public marketing site with 14-section landing page, feature/solution/template/integration/pricing/docs/legal routes
- Demonstration authentication & 7-step onboarding wizard
- Application dashboard with project management, multi-step project creator, and `Ctrl/Cmd+K` command palette
- Visual Application Builder (`/studio/[projectId]/design`) with drag-and-drop components, Android & iOS device frames, alignment snapping, and platform-override inheritance (`Shared / Android / iOS`)
- Drawing Workspace (`/draw`), Visual Workflow Builder (`/workflows`), Database Manager (`/database`), Monaco Code Editor (`/code`) with Kotlin/Swift/JSON generation & ZIP export, Interactive Preview (`/preview`), Build & Publish Center (`/build`, `/publish`), Version History (`/history`), and Account Settings (`/settings/*`)

> All AI responses, builds, database queries, authentication, and publishing flows are client-side demonstrations in Phase 1.

## Development

```bash
pnpm install
pnpm dev
```

## Verification

```bash
pnpm typecheck
pnpm test
pnpm build
```

## Phase 13 deployment

See [Cloudflare Workers setup and release checks](docs/phase-13-cloudflare.md) for the Next.js web deployment, CI variables and backend limitations.
