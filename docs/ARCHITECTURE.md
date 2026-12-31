# CodeArena System Architecture

## 1. High-Level Architecture

```mermaid
flowchart TB
    Browser["Client Browser (Next.js App Router + Monaco Editor)"]
    NextApp["Next.js Server (RSC + REST API Routes + Middleware)"]
    DB[("PostgreSQL (via Prisma ORM)")]
    ExecAdapter["Execution Service Adapter"]
    Judge0["Judge0 CE API (Isolated Sandbox)"]
    DockerExec["Standalone Docker Executor Service (:4001)"]

    Browser <-->|"HTTPS / HttpOnly Session Cookie"| NextApp
    NextApp <-->|"Prisma Client (Prepared Queries)"| DB
    NextApp -->|"REST + Auth Token"| ExecAdapter
    ExecAdapter -->|"EXECUTION_PROVIDER=judge0"| Judge0
    ExecAdapter -->|"EXECUTION_PROVIDER=service"| DockerExec
```

### Core Separation of Concerns
- **Presentation Layer (`src/app`, `src/components`)**: Next.js App Router pages, Server Components for SSR/SEO and fast initial data loading, Client Components for Monaco Editor, interactive charts (Recharts), and Framer Motion transitions.
- **API / Route Handlers (`src/app/api/**`)**: RESTful JSON endpoints validated with Zod, protected by CSRF origin checks, sliding-window rate limiting, and DB-backed session authentication/RBAC.
- **Domain Services (`src/services/**`)**: Pure business logic decoupled from HTTP/Next.js internals (execution adapters, scoring & leaderboard calculation, streak & achievement evaluator, dashboard analytics aggregator, contest status/access control).
- **Persistence Layer (`prisma/schema.prisma`, `src/lib/prisma.ts`)**: Normalized PostgreSQL schema with explicit foreign keys, unique constraints, and targeted composite indexes.
- **Untrusted Code Execution (`services/executor/` or Judge0)**: User code is **never** compiled or executed inside the Next.js server process. Execution is delegated exclusively to Judge0 CE or the separate Docker-isolated microservice (`--network=none`, `--read-only`, CPU/memory/PIDs caps, ephemeral temp dirs, strict wall-clock timeouts).

## 2. Authentication & Security Model

1. **Password Storage**: `bcryptjs` (cost factor 12). Plaintext passwords are never logged or returned.
2. **Sessions**: Opaque 256-bit random tokens stored as SHA-256 hashes in the PostgreSQL `Session` table. Cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` in production.
3. **Password Reset**: Time-limited (1 hour), single-use, SHA-256 hashed tokens in `PasswordResetToken`. Submitting forgot-password always returns a generic response to prevent user enumeration.
4. **Google OAuth (Optional)**: Standard OAuth 2.0 Authorization Code flow with state verification via `/api/auth/google` and `/api/auth/google/callback` when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are configured.
5. **RBAC**: Every `/api/admin/*` route and `/admin` page verifies `user.role === "ADMIN"` server-side against the active DB session.
6. **Hidden Test Case Protection**: Non-sample test cases (`HIDDEN`, `EDGE`, `LARGE`) are queried only inside the server-side submission evaluator. Their `input` and `expectedOutput` are **never** serialized to client responses.
7. **Contest Time Enforcement**: Contest problems return `403 Forbidden` before `contest.startTime` (except for admins). Submissions after `contest.endTime` are flagged as non-contest practice or rejected for contest scoring.

## 3. Scoring & Ranking Algorithms

### Global / Period Leaderboard Score
Every distinct problem solved contributes points based on difficulty (duplicate accepted submissions **never** add extra score or solved counts):
- `EASY`: **10 pts**
- `MEDIUM`: **25 pts**
- `HARD`: **50 pts**

Composite ranking score:
```
rankScore = problemPoints + Math.max(0, contestRating - 1200) * 0.5
```
Tie-breakers:
1. Higher `totalSolved`
2. Higher `contestRating`
3. Earlier `createdAt` (registration timestamp)

### Contest Ranking (ICPC-style with Points)
- Each solved contest problem awards its configured `points` once (first `ACCEPTED` submission during `[startTime, endTime]`).
- Penalty minutes = `(minutes elapsed from contest start to first AC) + (20 * wrong submissions prior to AC on that problem)`.
- Sorted by:
  1. Higher `score`
  2. Lower `penaltyMinutes`
  3. Earlier `finishTime`

### Experience Points (XP) & Levels
- First `ACCEPTED` submission on a problem: Easy +50 XP, Medium +100 XP, Hard +200 XP.
- Achievement unlocks grant their configured `xpReward`.
- Level progression: `level = Math.floor(Math.sqrt(xp / 100)) + 1`.

## 4. Development Roadmap

| Stage | Deliverables | Verification |
|---|---|---|
| **Stage 1** | Architecture doc, repo scaffold, PostgreSQL Prisma schema, standalone Docker executor service | Schema structure & config review |
| **Stage 2** | Design system (dark default + light theme), Tailwind v4 tokens, Shadcn UI primitives, AppShell layout | TypeScript strict check |
| **Stage 3** | Auth system (register/login/logout/forgot/reset/OAuth), session helpers, RBAC, CSRF, rate limiting | Unit tests for hashing, tokens, rate limiter |
| **Stage 4** | Judge0 + isolated executor adapters, submission evaluator, hidden test isolation, Problems & Submissions APIs | Unit tests for verdict mapping & test filtering |
| **Stage 5** | Landing page, Problem Library, Problem Details with resizable Monaco Editor workspace | Component & type verification |
| **Stage 6** | Dashboard (Recharts), Contests (countdown, server-enforced lock), Leaderboard, Discussion Forum | Scoring & ranking unit tests |
| **Stage 7** | Public profiles (activity heatmap), Gamification (achievements/streaks/XP), Admin Panel CRUD | RBAC & achievement unit tests |
| **Stage 8** | Seed script (12 problems, sample/hidden tests, topics, achievements, demo users clearly marked), README, full `tsc` + `vitest` + `next build` | All automated checks pass |
