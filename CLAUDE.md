# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

E-Sports Tournament Management Platform built as a NestJS monorepo with npm workspaces. Includes a main API backend, a real-time WebSocket game server, and two Next.js frontends (admin panel + player game client).

## Commands

### Root-level (monorepo)
```bash
npm run build:backend       # Build backend NestJS app
npm run build:game-server   # Build game-server NestJS app
npm run start:backend       # Start backend in watch mode
npm run start:game-server   # Start game-server in watch mode
npm run start:admin         # Start admin-panel dev server (port 3001)
npm run lint                # Lint all workspaces
npm run test                # Test all workspaces
```

### Per-app development
```bash
# Backend (NestJS)
cd apps/backend && npm run start:dev
cd apps/backend && npm run seed         # Seed database
cd apps/backend && npm run test         # Jest tests

# Game Server (NestJS)
cd apps/game-server && npm run start:dev

# Admin Panel (Next.js, port 3001)
cd apps/admin-panel && npm run dev

# Game Client (Next.js, port 3002)
cd apps/game-client && npm run dev
```

### Docker (recommended for full-stack dev)
```bash
# Development environment
cd deploy/dev && docker compose up

# Production environment
cd deploy/prod && docker compose up -d
```

## Architecture

### Monorepo Structure
- `apps/backend` — Main NestJS REST API (auth, wallet, tournaments, payments, news)
- `apps/game-server` — NestJS WebSocket server for real-time penalty shootout game
- `apps/admin-panel` — Next.js 14 admin dashboard (React 18, ShadCN/Radix UI, Recharts)
- `apps/game-client` — Next.js 16 player-facing game UI (React 19, Framer Motion, Socket.IO client)
- `libs/database` — Shared Mongoose schemas imported by both NestJS apps

### Key Architectural Decisions

**MongoDB Replica Set is required** — the backend uses ACID transactions (MongoDB sessions) for all financial operations (wallet deposits, withdrawals, transfers). A standalone MongoDB instance will not work.

**Decimal128 for money** — all monetary values are stored as MongoDB `Decimal128` to avoid floating-point precision issues.

**Two separate NestJS apps** share the `libs/database` schemas via the NestJS monorepo configuration in `nest-cli.json`.

**Nginx reverse proxy** routes all traffic in both dev and prod environments:
- `/api` → backend (port 3000)
- `/game-server` → game-server WebSocket (port 3003)
- `/admin/admin-panel` → admin panel (port 3001)
- `/penalty-shootout` → game client (port 3002)

**Next.js base path configuration** — both frontend apps are served under sub-paths (`NEXT_BASE_PATH`). Images and internal links must use this base path.

### Backend Module Layout (`apps/backend/src/`)
- `auth/` — JWT access + refresh token authentication (Passport.js)
- `user/` — User management
- `wallet/` — ACID transaction wallet (deposit, withdraw, transfer)
- `payment/` — Payment request workflow
- `tournament/` — Tournament creation and management
- `matchmaking/` — Tournament bracket/matchmaking logic
- `admin/` — Admin statistics and operations
- `news/` — Announcements
- `redis/` — Redis module (caching, sessions)

### Game Server Module Layout (`apps/game-server/src/`)
- `gateway/` — Socket.IO gateway
- `penalty-game/` — Penalty shootout game logic
- `matchmaking/` — Game room matchmaking
- `room/` — Room state management

## Environment Variables

### Backend (`apps/backend/.env`)
```
MONGODB_URI=mongodb://localhost:27017/esports-platform
JWT_SECRET=...
JWT_EXPIRES_IN=1h
JWT_REFRESH_SECRET=...
JWT_REFRESH_EXPIRES_IN=7d
PORT=3000
NODE_ENV=development
```

### Admin Panel (`apps/admin-panel/.env`)
```
NEXT_PUBLIC_API_URL=http://localhost:3000
NEXT_BASE_PATH=/admin/admin-panel
NEXT_PUBLIC_BASE_PATH=/admin/admin-panel
```

### Game Client (`apps/game-client/.env`)
```
NEXT_PUBLIC_API_URL=http://localhost:3000
NEXT_BASE_PATH=/penalty-shootout
NEXT_PUBLIC_BASE_PATH=/penalty-shootout
NEXT_PUBLIC_GAME_SERVER_URL=http://localhost:3003
NEXT_PUBLIC_GAME_SERVER_PATH=/socket.io
```

## CI/CD

GitLab CI (`.gitlab-ci.yml`) builds Docker images for all four services and deploys via SSH using Docker Compose. Images are pushed to GitLab Container Registry under `registry.gitlab.com/jetnarongkompang/thailand-sport-game`. The `main` branch deploys to production (`:latest`); the `dev` branch deploys to the dev environment (`:dev`).

Required CI/CD variables: `SSH_PRIVATE_KEY`, `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_PATH`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_GAME_SERVER_URL`, plus database credentials and JWT secrets.
