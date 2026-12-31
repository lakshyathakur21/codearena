# CodeArena

**Master Coding. Build Your Future.**

CodeArena is a full-stack online coding practice and competitive programming platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Monaco Editor**, **PostgreSQL**, **Prisma ORM**, and isolated code execution via **Judge0 CE** or a standalone **Docker sandbox microservice**.

> Architecture, scoring algorithms, and security model are documented in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Core Features

- **Dark-first Developer UI** with optional light mode, responsive layout, loading skeletons, toast notifications, and accessible navigation.
- **Database-backed Authentication & RBAC**: email/password registration & login (`bcryptjs`), opaque SHA-256 hashed DB sessions (`HttpOnly`, `SameSite=Lax`), forgot/reset password flow, optional Google OAuth, and `STUDENT` / `ADMIN` roles enforced server-side.
- **Problem Library**: 16 categories, search, difficulty/topic/acceptance/status filters, sorting, and pagination.
- **VS Code-grade Monaco Workspace**: resizable split panes, C / C++ / Java / Python / JavaScript support, preserved per-language unsaved drafts (`localStorage`), font size/theme controls, copy/reset/fullscreen, keyboard shortcuts (`Ctrl+Enter` Run, `Ctrl+Shift+Enter` Submit).
- **Isolated Code Execution Engine**: Never executes untrusted code inside the Next.js server. Supports Judge0 CE API or the standalone Docker execution service (`services/executor/`).
- **Private Hidden Test Cases**: Sample cases execute on `Run`; full sample + hidden + edge + large test suites evaluate strictly server-side on `Submit` without exposing hidden inputs or expected outputs to the browser.
- **Submission History & Attempt Diffs**: Filter by language/verdict, inspect source code, and compare two attempts side by side.
- **Dynamic Dashboard, Streaks & Gamification**: Real PostgreSQL stats, Recharts weekly activity chart, topic performance, XP/leveling, and automatic achievement unlocking.
- **Timed Contests**: Upcoming/Active/Past tabs, live countdowns, server-enforced problem locking prior to `startTime`, and ICPC-style penalty standings.
- **Leaderboard**: Global, Weekly, and Monthly rankings with documented formula (duplicate accepted submissions never count twice).
- **Discussion Forum & Moderation**: Create posts, nested comment replies, likes, bookmarks, and content reporting queue.
- **Admin Panel**: Server-protected management for platform analytics, users, problems, sample/hidden test cases, contests, and reported content.

## Tech Stack

- **Frontend**: Next.js App Router, React 19, TypeScript, Tailwind CSS v4, Radix UI, Lucide React, Framer Motion, Monaco Editor, Recharts, Sonner
- **Backend**: Next.js Route Handlers (REST API), Zod, `bcryptjs`
- **Database**: PostgreSQL + Prisma ORM
- **Execution**: Judge0 CE API or `services/executor/` Docker microservice
- **Testing**: Vitest

## Local Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment**
   ```bash
   cp .env.example .env
   ```
   Fill in `DATABASE_URL` and either Judge0 credentials (`JUDGE0_API_URL`, `JUDGE0_API_KEY`, `JUDGE0_API_HOST`) or the Docker executor service (`EXECUTION_PROVIDER=service`, `EXECUTOR_SERVICE_URL`, `EXECUTOR_SERVICE_TOKEN`).

3. **Start PostgreSQL (and optional executor service)**
   ```bash
   docker compose up -d
   ```

4. **Push schema, generate client, and seed demo data**
   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```

5. **Run the development server**
   ```bash
   npm run dev
   ```

### Seeded Accounts (Demo Only)
- **Admin**: `SEED_ADMIN_EMAIL` (default `admin@codearena.dev`) / `SEED_ADMIN_PASSWORD` (default `ChangeMeAdmin123!`)
- **Demo Student**: `demo_learner@codearena.dev` / `DemoUser123!` (marked `isDemo: true`)

## REST API Overview

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register account & create session |
| `POST` | `/api/auth/login` | Public | Authenticate & issue session cookie |
| `POST` | `/api/auth/logout` | Public | Destroy session & clear cookie |
| `POST` | `/api/auth/forgot-password` | Public | Issue single-use hashed reset token |
| `POST` | `/api/auth/reset-password` | Public | Reset password & revoke sessions |
| `GET` | `/api/problems` | Public | Search, filter, sort, paginate problems |
| `GET` | `/api/problems/:id` | Public | Problem details (sample tests only) |
| `POST` | `/api/submissions/run` | User | Run code on sample or custom stdin |
| `POST` | `/api/submissions/submit` | User | Grade against all hidden tests |
| `GET` | `/api/submissions` | User | Filtered submission history |
| `GET` | `/api/submissions/:id` | Owner/Admin | Submission details & source code |
| `GET` | `/api/dashboard/stats` | User | Dynamic KPIs, topics, recommendations |
| `GET` | `/api/dashboard/activity` | User | Daily activity time series |
| `GET` | `/api/leaderboard` | Public | Global / weekly / monthly rankings |
| `GET` | `/api/contests` | Public | Upcoming / active / past contests |
| `POST` | `/api/contests/:id/register` | User | Register for contest |
| `GET/POST` | `/api/discussions` | Public/User | Browse or create forum posts |
| `POST` | `/api/discussions/:id/comments` | User | Post comment or nested reply |
| `POST` | `/api/admin/problems` | Admin | Create problem |
| `POST` | `/api/admin/problems/:id/testcases` | Admin | Add sample/hidden test case |
| `PATCH` | `/api/admin/reports/:id` | Admin | Moderate reported content |

## Running Tests & Verification

```bash
npm run typecheck
npm test
npm run build
```

## Deployment

- **Application**: Deploy the Next.js app to Vercel with all required environment variables configured.
- **Database**: Use a managed PostgreSQL provider (Neon, Supabase, RDS, or Railway) and run `npx prisma migrate deploy`.
- **Execution Engine**: Use hosted Judge0 CE API or deploy `services/executor/` on a dedicated VM/container host with Docker access (never co-located with the web tier).

## License

MIT — see [LICENSE](LICENSE).
