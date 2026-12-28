# AGENTS.md

This file provides guidance to Codex (Codex.ai/code) when working with code in this repository.

## Project Overview

Veritio is an open-source UX research platform supporting Card Sorts, Tree Tests, Surveys, Prototype Tests, First-Click Tests, First Impression Tests, Live Website Tests, and AI Interviews. It uses a split frontend/backend architecture within a Turborepo + Bun monorepo.

## Development Commands

```bash
# Install dependencies (always use bun, not npm)
bun install

# Start all dev servers (iii engine http:4000, next:4001, yjs:4002,
# landing:4003, stream RBAC ws:4004; + a Composio trigger listener when configured)
# First run pins the iii engine locally via scripts/install-iii.sh.
cd apps/veritio && ./scripts/dev.sh

# Individual servers
bun run dev:backend      # iii backend app only (assumes engine already running)
bun run dev:next         # Next.js frontend only
bun run dev:yjs          # Yjs collaboration server only

# Build, lint, type-check (from repo root)
bun run build:full       # Build all packages
bun run lint             # ESLint across all packages
bun run type-check       # TypeScript check all packages
bun run format           # Prettier format all files

# Testing
cd apps/veritio
bun test path/to/file.test.ts          # Single test file
bun run test:vitest                    # All vitest tests
bun run test:vitest -t "pattern"       # Tests matching pattern
bun run test:e2e                       # All e2e suites (custom Bun runner, e2e/index.ts)
bun run test:e2e auth                  # Single suite (auth|builder|player|dashboard|survey-*)
bun run test:e2e:headed                # E2e with visible browser

# Storybook
bun run storybook        # Component dev at :6006

# Bundle analysis
bun run build:analyze    # Next.js bundle analyzer
```

## Architecture

### Services (5 development entrypoints)

| Service | Port | Role |
|---------|------|------|
| iii engine (http) | 4000 | Backend API, event queue, cron; the compiled backend app connects to the engine's trusted worker bridge on :49134 |
| Next.js | 4001 | App Router frontend, SSR, Better Auth |
| Yjs WebSocket | 4002 | CRDT-based real-time collaboration |
| Landing Next.js | 4003 | Local source for the marketing multi-zone rewrites |
| iii stream RBAC listener | 4004 | Browser stream clients connect here (iii-browser-sdk); the internal iii-stream worker runs on :4014 |

Next.js proxies `/api/*` requests to the iii engine at :4000 via rewrites (except `/api/auth/*` which is handled by Better Auth in Next.js). See `next.config.ts` rewrites. The backend runs on **iii-sdk + iii engine 0.22.x** (the `motia` framework it was built on was wound down in April 2026; `src/lib/iii/` is the adapter that registers steps with the engine). The engine binary is pinned via `scripts/install-iii.sh`.

### Monorepo Structure

- `apps/veritio/` — Main application (Next.js frontend + iii-engine backend in same app)
- `apps/landing/` — Standalone marketing/landing Next.js app (port 4003; `turbo --filter=landing`)
- `workers/` — Cloudflare Worker (Wrangler) reverse proxy for Live Website Tests; deployed separately
- `packages/@veritio/ui` — shadcn/ui component library
- `packages/@veritio/auth` — Better Auth integration
- `packages/@veritio/core` — Common utilities
- `packages/@veritio/study-types` — Shared TypeScript type definitions
- `packages/@veritio/study-flow` — Survey builder & player components
- `packages/@veritio/card-sort` — Card sort builder/player/analysis
- `packages/@veritio/prototype-test` — Prototype test components
- `packages/@veritio/analysis-shared` — Analysis algorithms & visualization
- `packages/@veritio/interview-engine` — AI interviewer: guide format, rules, prompts and reply checks. Plain TypeScript with no UI or database, shared by text and voice interviews
- `packages/@veritio/dashboard-common` — Dashboard shared components
- `packages/@veritio/swr-config` — SWR hooks & fetcher configuration
- `packages/@veritio/yjs` — Yjs collaboration utilities

### Backend: Steps

API endpoints are defined as "steps" in `apps/veritio/src/steps/`. Files end with `.step.ts`. Three step types:

- `src/steps/api/` — HTTP endpoints (REST API handlers)
- `src/steps/events/` — Async event handlers (durable queue subscribers)
- `src/steps/cron/` — Scheduled tasks (7-field cron; use `SUN` not `0` for Sunday — the engine rejects dow=0)

Each step exports a `config` (with triggers, name, enqueues) and a `handler` function. Business logic lives in `src/services/`, not in step handlers. `StepConfig` and the handler `req`/`ctx` shapes come from the local shim `src/lib/motia/types.ts` (no longer the `motia` package). At startup `scripts/generate-step-index.ts` globs the step files into `src/backend/step-index.generated.ts`, and `src/lib/iii/` registers each step's functions/triggers with the engine — so **a new step must be picked up by the index generator** (automatic in `dev.sh`'s watch; runs in the build). Handler bodies are framework-agnostic against the shim.

### Frontend: Next.js App Router

Route groups in `src/app/`:
- `(dashboard)/` — Authenticated dashboard (projects, studies, builder, results)
- `(participant)/` — Participant-facing study player (`/s/[studyCode]`)
- `(auth)/` — Sign-in, sign-up, invite flows
- `(admin)/` — Superadmin panel (guarded by `SUPERADMIN_USER_ID`)
- `(public)/` — Public routes (shared results, widget preview)
- `render/pdf/` — Server-rendered pages for PDF export via Puppeteer
- `mcp/` — MCP server endpoints (`/mcp`, `/mcp/readonly`). Mounted at the top level, **not**
  under `/api/`, because the rewrite below proxies `/api/*` to the iii backend. Implementation
  lives in `src/mcp/`; see `docs/MCP.md`.
- `docs/api/` — the public API reference, rendered by Scalar from `/api/v1/openapi.json`.
- `api/v1/[[...segments]]/` — the public REST API. One catch-all route over the registry in
  `src/api/v1/`; excluded from the `/api/*` backend proxy in `next.config.ts`. See `docs/API.md`.

### Public API and MCP: one authorization core

The REST API (`src/api/`) and the MCP server (`src/mcp/`) are two transports over the same
authorization core in `src/mcp/authz/`. A scope, a role requirement and a plan gate mean exactly the
same thing on either, and there is no second implementation of "may this credential do this" to keep
in sync.

Both are declaration-driven and both hold the same invariants:

- `defineRoute` (`src/api/v1/define-route.ts`) and `defineTool` (`src/mcp/authz/define-tool.ts`) are
  the only ways an endpoint or tool exists. Each declaration carries its scopes, resource
  requirement, entitlement and schemas.
- `src/api/v1/registry.ts` and `src/mcp/registry.ts` are the single sources of truth. **Adding to the
  registry array is the whole registration step.**
- The OpenAPI 3.1 document is generated from the route registry (`src/api/v1/openapi.ts`), never
  hand-written. If the spec is wrong, the API is wrong.
- `registry.test.ts` in both trees enumerates every entry and proves none ships unguarded. The
  backend runs on a service-role Supabase client with RLS bypassed, so **all** authorization is
  application-level — a failure in those tests is a potential IDOR, not a style nit.

Three markers waive the declarative resource gate; each is mechanically checked, not taken on trust:
`derived` (an artifact built from data the caller can already read), `owned` (a record belonging to
the calling user — the handler must filter by `ctx.userId`), and `resolved` (the organization is
resolved from membership — the handler must call `resolveOrganizationId`).

Because the API runs in Next.js it has no `enqueue`. Work that needs the engine is either extracted
into a service both runtimes can call (`services/study-duplication/duplicate-content.ts`) or adopted
by a cron sweeper (`steps/cron/dispatch-pending-export-jobs.step.ts`). Never return a job id for work
nothing will pick up.

### Live Website Tests: Cloudflare Proxy Worker

Live Website Tests run through `workers/proxy-worker.ts` (deployed via `wrangler deploy`, configured in `workers/wrangler.toml`). The worker proxies the target site at `/p/{studyId}/{snippetId}/{b64Origin}/{path}`, injects the companion tracking script, rewrites links, and forwards companion `/api/*` calls to the backend (`VERITIO_API_BASE`) to avoid CORS. The app must set `NEXT_PUBLIC_PROXY_WORKER_URL` to the deployed worker URL. **If `VERITIO_API_BASE` is misconfigured, live tests silently fail** — participants start but record 0 events/responses.

### State Management

Choose based on this decision tree (see `docs/STATE_MANAGEMENT_GUIDE.md`):

1. **SWR CRUD Factory** — Server data with simple CRUD. Use `createCRUDHook` + `createScopedArrayCRUDConfig` from `@/lib/swr/crud-factory`. This is the preferred pattern.
2. **Raw SWR + Cache Orchestrator** — Complex server queries, pagination, filtering.
3. **Zustand** — Complex client-side state. Always use `skipHydration: true` with `persist()`.
4. **Context API** — Component-tree scoped state.
5. **useState** — Local component state.

### Path Aliases

`@/*` maps to `apps/veritio/src/*`. Workspace packages use `@veritio/*` imports with deep paths configured in `tsconfig.json`.

## Key Conventions

- **Package manager**: Bun 1.3+ (never npm/yarn)
- **Tailwind CSS v4**: CSS-based config, not `tailwind.config.js`
- **Zod v3**: Use `.issues` not `.errors` for validation errors
- **Commits**: Conventional format (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`)
- **TypeScript**: Strict mode, use `import type` for type-only imports
- **Environment**: Copy `.env.example` to `apps/veritio/.env.local`
- **Agent guidance sync**: `CLAUDE.md` (Claude Code) mirrors this file — keep both in sync when editing either

## Database

PostgreSQL via Supabase with Row-Level Security (RLS) for multi-tenant isolation. Migrations in `supabase/migrations/`. Use `apps/veritio/scripts/apply-migration-safely.ts` for safe migration application.

## Documentation

Detailed guides in `docs/`:
- `ARCHITECTURE.md` — Comprehensive architecture reference
- `STATE_MANAGEMENT_GUIDE.md` — State pattern decision tree
- `COMPONENTS.md` — Component inventory
- `TESTING_GUIDE.md` — Testing conventions
- `DATABASE.md` — Schema & relationships
- `BASE_RESULTS_SERVICE_GUIDE.md` — Analysis service patterns
- `SECURITY_BEST_PRACTICES.md` — Security conventions
- `V3-PATHWAY-DETECTION.md` — Tree-test pathway detection logic
- `MCP.md` — MCP server: endpoints, auth, tool surface, authorization model
- `API.md` — Public REST API: conventions, authorization, adding an endpoint
- `AI_INTERVIEWS.md`: how AI interviews work, setup, access, endpoints
