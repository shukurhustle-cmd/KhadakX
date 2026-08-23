# AGENTS.md

pnpm + Turborepo (v1 syntax) monorepo for KhadakX: WhatsApp-first restaurant/marketplace OS bridging MyArea (B2C marketplace) to AdForge (marketing engine).

## Setup

- pnpm 8 required (`packageManager` pinned to 8.15.9); use `corepack enable`. CI runs Node 18; Render web service uses Node 20. `pnpm-lock.yaml` is committed — CI and Render builds use `--frozen-lockfile`.

## Commands

```bash
pnpm build          # turbo run build
pnpm lint           # next lint only exists in web/customer-web/admin-dashboard
pnpm test           # turbo run test (depends on build)
```

Filtering gotchas (CI and render.yaml confirm these):
- Filters match **package names**, not directory names. Names: `khakadx-api`, `khakadx-web`, `@khakadx/customer-web`, `@khakadx/admin-dashboard`, `@khakadx/adforge-web`, `khakadx-reliability`, `@khakadx/livemenu`.
- Scope may be omitted for scoped names (`--filter admin-dashboard` works).
- `--filter api` matches **nothing** (the API package is `khakadx-api`) and exits 0 silently — `.github/workflows/runtime-e2e.yml` does this; don't copy it.

Run a single test:
```bash
pnpm --filter khakadx-api test -- src/path/to/file.spec.ts   # script already uses --runInBand
pnpm --filter khakadx-reliability test                        # its own jest config
```

## Database

- Root `db:*` scripts (`pnpm --filter db ...`) target a **nonexistent** `db` workspace package — they are no-ops. `apps/packages/db/` is an empty skeleton (`schema.prisma.txt`), and `apps/readme.md`'s `packages/db` install steps are stale.
- Real Prisma setup lives in **apps/api**: schema at `apps/api/prisma/schema.prisma`, commands `pnpm --filter khakadx-api generate | migrate | seed`.
- Local Postgres: `apps/docker-compose.yaml` (postgres:15, user/pass `admin`/`secret`, db `khakadx`).

## Apps

- `apps/api` — NestJS + Prisma, entry `src/main.ts`, port 4000 (`PORT` env), exposes `/health` and `/ready`. Production startup **fails without `JWT_SECRET`**; CORS via `CORS_ORIGINS`.
- `apps/web` — Next 14, port 3000. `apps/customer-web` — Next 14 customer app. `apps/admin-dashboard` — Next 14, port 3001.
- `apps/adforge` — Next 15 / React 19. See trap below.
- `packages/shared`, `packages/livemenu` — shared types/validators/menu UI.
- `apps/reliability` — framework-agnostic reliability domain (Failure DNA fingerprints, severity TAT rules). Intentionally no persistence, network, or production mutations.

## Traps

- **Do not hand-edit `apps/adforge`.** It is wiped and re-imported from the external `sslastmile-ui/adforge` repo by `.github/workflows/import-adforge.yml` on every push to main (bot commits carry `[adforge-import]`). Changes there will be silently overwritten.
- **Deployment is Render-only** (`render.yaml`, `DEPLOYMENT.md`). `deploy.yaml` deliberately does NOT deploy to Vercel despite the Next.js apps.
- Env templates are committed as `.txt` because gitignore blocks `.env`: copy `apps/api/.env.example` or the various `*.env.txt` files when creating a local `.env`.
- `apps/customer-web/app/package.json` is a stray near-duplicate of `apps/customer-web/package.json`; the real package root is `apps/customer-web/`.

## Testing

- Jest everywhere, always `--runInBand`. The AdForge "live E2E" spec (`apps/api/src/integrations/adforge/adforge.live-e2e.spec.ts`) is self-contained — spins up a local HTTP webhook receiver with HMAC signature checks and mocks Prisma; no external services or env needed. CI runs exactly this one file.

## Agent operating contract (mandatory)

`docs/reliability/AGENT-OPERATING-CONTRACT.md` and `docs/reliability/RELEASE-CONTROL-PLANE.md` define binding rules for agent work in this repo:
- Never mark unverified work GREEN; missing/unobservable evidence is never GREEN.
- Evidence must be tied to the exact release SHA; historical or other-branch evidence cannot close current work.
- Do not repeat identical failed attempts without new evidence — escalate instead (L0 specialist → L1 orchestrator → L2 CTO per the contract).
- No bypassing release gates, exposing secrets, destructive DB operations against production, or deploying unverified SHAs.

Deployment order and required prod env vars are in `DEPLOYMENT.md`; hardening guarantees in `PRODUCTION_HARDENING.md`.
