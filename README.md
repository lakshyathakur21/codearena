# CodeArena

**Master Coding. Build Your Future.**

CodeArena is a full-stack online coding practice and competitive programming platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Monaco Editor**, **PostgreSQL**, **Prisma ORM**, and isolated code execution via **Judge0 CE** or a standalone **Docker sandbox microservice**.

> Architecture, scoring algorithms, and security model are documented in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Core Features

- **Dark-first Developer UI** with optional light mode, responsive layout, loading skeletons, toast notifications, and accessible navigation.
- **Database-backed Authentication & RBAC**: email/password registration & login (`bcryptjs`), opaque SHA-256 hashed DB sessions (`HttpOnly`, `SameSite=Lax`), forgot/reset password tokens, optional Google OAuth, and `STUDENT` / `ADMIN` roles enforced server-side.
- **Problem Library**: 16 categories, search, difficulty/topic/acceptance/status filters, sorting, and pagination.
- **VS Code-grade Monaco Workspace**: resizable split panes, C / C++ / Java / Python / JavaScript support, preserved per-language unsaved drafts (`localStorage`), font size/theme controls, copy/reset/fullscreen, keyboard shortcuts (`Ctrl+Enter` Run, `Ctrl+Shift+Enter` Submit).
- **Isolated Code Execution Engine**: Never executes untrusted code inside the Next.js server. Supports **Judge0 CE API** (synchronous `wait=true` fast path + automatic **async submission polling fallback**) or the standalone hardened **Docker execution service** (`services/executor/`).
- **Private Hidden Test Cases**: Sample cases execute on `Run`; full sample + hidden + edge + large test suites evaluate strictly server-side on `Submit` without exposing hidden inputs or expected outputs to the browser.
- **Submission History & Attempt Diffs**: Filter by language/verdict, inspect source code, and compare two attempts side by side.
- **Dynamic Dashboard, Streaks & Gamification**: Real PostgreSQL stats, Recharts weekly activity chart, topic performance, XP/leveling, and automatic achievement unlocking.
- **Timed Contests**: Upcoming/Active/Past tabs, live countdowns, server-enforced problem locking prior to `startTime`, and ICPC-style penalty standings.
- **Leaderboard**: Global, Weekly, and Monthly rankings with documented formula (duplicate accepted submissions never count twice).
- **Discussion Forum & Moderation**: Create posts, nested comment replies, likes, bookmarks, and content reporting queue.
- **Admin Panel**: Server-protected management for analytics, users, problems, sample/hidden test cases, contests (create & delete), and reported content.
- **Health Endpoint**: `GET /api/health` reports PostgreSQL connectivity and execution provider readiness without exposing secrets.

## Tech Stack

- **Frontend**: Next.js 15.5 (App Router, patched), React 19, TypeScript, Tailwind CSS v4, Radix UI, Lucide React, Framer Motion, Monaco Editor, Recharts, Sonner
- **Backend**: Next.js Route Handlers (REST API), Zod, `bcryptjs`
- **Database**: PostgreSQL + Prisma ORM (reviewed SQL migrations under `prisma/migrations/`)
- **Execution**: Judge0 CE API or `services/executor/` Docker microservice
- **Quality & Testing**: ESLint 9 (`eslint-config-next`), TypeScript strict mode, Vitest

## Local Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment**
   ```bash
   cp .env.example .env
   ```
   Set `DATABASE_URL` and either Judge0 credentials (`JUDGE0_API_URL`, `JUDGE0_API_KEY`, `JUDGE0_API_HOST`) or the Docker executor service (`EXECUTION_PROVIDER=service`, `EXECUTOR_SERVICE_URL`, `EXECUTOR_SERVICE_TOKEN`). Never commit `.env` or real secrets.

3. **Start PostgreSQL (and optional executor service)**
   ```bash
   docker compose up -d
   ```

4. **Validate schema, apply migrations, and seed demo data**
   ```bash
   npm run db:validate
   npm run db:generate
   npm run db:deploy
   npm run db:seed
   ```
   *(For disposable local prototypes you may alternatively use `npm run db:push`; always use `npm run db:deploy` in staging and production.)*

5. **Run the development server**
   ```bash
   npm run dev
   ```

### Seeded Accounts (Demo Only)
- **Admin**: `SEED_ADMIN_EMAIL` (default `admin@codearena.dev`) / `SEED_ADMIN_PASSWORD` (default `ChangeMeAdmin123!` — change immediately in production!)
- **Demo Student**: `demo_learner@codearena.dev` / `DemoUser123!` (marked `isDemo: true`)

## Judge0 Setup

### Option A: Hosted Judge0 CE via RapidAPI
```env
EXECUTION_PROVIDER="judge0"
JUDGE0_API_URL="https://judge0-ce.p.rapidapi.com"
JUDGE0_API_KEY="<your-rapidapi-key>"
JUDGE0_API_HOST="judge0-ce.p.rapidapi.com"
```

### Option B: Self-Hosted Judge0 CE
```env
EXECUTION_PROVIDER="judge0"
JUDGE0_API_URL="https://your-judge0-host.example.com"
JUDGE0_API_KEY="<optional-auth-token-sent-as-X-Auth-Token>"
JUDGE0_API_HOST=""
```

### Option C: Standalone Docker Executor Microservice (`services/executor/`)
```env
EXECUTION_PROVIDER="service"
EXECUTOR_SERVICE_URL="https://your-executor-host.example.com"
EXECUTOR_SERVICE_TOKEN="<strong-random-bearer-token>"
```
Containers run with `--network=none`, `--read-only`, `--tmpfs=/tmp:rw,noexec,nosuid,size=64m`, `--cap-drop=ALL`, `--security-opt=no-new-privileges`, CPU/memory/PID/ulimit caps, and forced removal on timeout.

Supported language mappings (Judge0 IDs): Python 3 (`71`), JavaScript Node (`63`), C++20 (`54`), Java 21 (`62`), C17 (`50`).

## Verification & Testing Commands

```bash
npm run db:validate
npm run typecheck
npm run lint
npm test
npm run build
```

## Production Deployment (Vercel + Managed PostgreSQL + Judge0)

1. **Database**: Provision managed PostgreSQL (Neon, Supabase, RDS, or Railway). Copy the connection string into `DATABASE_URL` (use a pooled URL for serverless runtime if supported) and run:
   ```bash
   npx prisma migrate deploy
   npm run db:seed   # Optional: seeds initial topics, problems, achievements, and demo account
   ```
2. **Vercel**: Import `lakshyathakur21/codearena` into Vercel (`vercel.json` is preconfigured with `npm ci` and `npm run build`). Set all required env vars from `.env.example` in Vercel Project Settings.
3. **Code Execution**: Configure hosted Judge0 CE API (Option A/B) or deploy `services/executor/` on a dedicated Docker host (never on the Next.js server).
4. **Verify**: Check `GET https://<your-domain>/api/health` returns HTTP `200` with `database: "connected"` and `execution.configured: true`.

### Deployment Checklist
- [ ] `DATABASE_URL` configured and `prisma migrate deploy` applied cleanly
- [ ] `SEED_ADMIN_PASSWORD` rotated to a strong unique secret (or admin password updated)
- [ ] `NEXT_PUBLIC_APP_URL` set to exact production HTTPS origin
- [ ] `JUDGE0_API_URL` / `JUDGE0_API_KEY` (or `EXECUTOR_SERVICE_*`) configured server-side
- [ ] `GET /api/health` returns `status: "ok"`
- [ ] Verify `/register`, `/login`, `/problems`, `/admin` (RBAC), and running sample code in all 5 languages
- [ ] Optional: configure `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` and authorized redirect URI `https://<your-domain>/api/auth/google/callback`

## Screenshots

*(Add screenshots after deploying your live instance: Landing Page, Problem Workspace with Monaco Editor, User Dashboard, Contests, Leaderboard, and Admin Console.)*

## Known Limitations

- **Password reset email delivery**: Password reset tokens are stored securely (hashed, 1-hour expiry, single-use) and logged in local dev only; an external email provider (e.g., Resend, SendGrid, SES) should be wired for production email delivery.
- **In-memory rate limiting**: `src/lib/rate-limit.ts` uses an in-memory sliding window per server instance; for multi-region serverless scaling, swap the backing store to Redis / Upstash.
- **Local runtime note**: In environments without PostgreSQL or Docker installed, run live DB migrations, seed, and Judge0 execution smoke tests after connecting your hosted PostgreSQL and Judge0 services.

## License

MIT — see [LICENSE](LICENSE).
