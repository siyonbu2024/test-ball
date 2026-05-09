# GEMINI.md - Project Context

## Project Overview
This project is a comprehensive **E-Sports Tournament Platform** organized as a TypeScript monorepo using npm workspaces. It includes a backend API, a real-time game server, an admin dashboard, and a player-facing game client.

### Core Technologies
- **Backend:** NestJS, MongoDB (Mongoose), Redis.
- **Frontend:** Next.js 14/16, TailwindCSS, ShadCN UI.
- **Architecture:** Monorepo with shared libraries.
- **Real-time:** WebSockets (Socket.io) via NestJS Gateways.

## Architecture & Services

| Service | Directory | Tech Stack | Default Port | Description |
| :--- | :--- | :--- | :--- | :--- |
| **Backend API** | `apps/backend` | NestJS | `3000` | Main REST API, Authentication, Wallet, Payments. |
| **Admin Panel** | `apps/admin-panel` | Next.js 14 | `3001` | Dashboard for tournament and user management. |
| **Game Client** | `apps/game-client` | Next.js 16 | `3002` | Player-facing interface for the game. |
| **Game Server** | `apps/game-server` | NestJS | `3003` | Real-time game logic and WebSockets. |
| **Shared DB** | `libs/database` | Mongoose | N/A | Shared schemas and database connection logic. |

### Routing (Nginx Reverse Proxy)
In development (`deploy/dev`) and production (`deploy/prod`), an Nginx reverse proxy routes traffic:
- `/api` → Backend (Port 3000)
- `/game-server` → Game Server WebSocket (Port 3003)
- `/admin/admin-panel` → Admin Panel (Port 3001)
- `/penalty-shootout` → Game Client (Port 3002)

### Next.js Base Path Configuration
Both frontend apps use `NEXT_BASE_PATH`. Images and internal links MUST account for this:
- **Admin Panel**: `/admin/admin-panel`
- **Game Client**: `/penalty-shootout`

## 🚀 Building and Running

### Prerequisites
- **Node.js**: 18+
- **MongoDB**: A **Replica Set** is required for ACID transaction support (local or Atlas).
- **Redis**: Required for the Game Server's real-time features.

### Quick Start Commands (from Root)
- **Install Dependencies**: `npm install`
- **Build All**: `npm run build`
- **Run All (Dev)**: `dev.bat` (Starts Backend and Game Server)
- **Individual Services**:
  - **Backend**: `npm run start:backend`
  - **Game Server**: `npm run start:game-server`
  - **Admin Panel**: `npm run start:admin`
  - **Game Client**: `npm run dev -w apps/game-client`

### Environment Configuration
Each application requires its own `.env` file based on the provided `.env.example` in their respective directories.
- `apps/backend/.env`
- `apps/game-server/.env`
- `apps/admin-panel/.env.local`
- `apps/game-client/.env.local`

## 📁 Key File Locations
- **Database Schemas**: `libs/database/src/schemas/`
- **Backend Logic**: `apps/backend/src/` (auth, wallet, tournament, user modules)
- **Real-time Logic**: `apps/game-server/src/gateway/`
- **Admin UI**: `apps/admin-panel/src/app/` (Next.js App Router)
- **Game UI**: `apps/game-client/src/app/`

## 🛠 Development Conventions
- **Transaction Safety**: All financial operations (wallets, payments) use MongoDB sessions for ACID compliance.
- **Port Mapping**:
  - `3000`: API
  - `3001`: Admin
  - `3002`: Client
  - `3003`: WebSockets / Game logic
- **Monorepo**: Add shared code to `libs/` and link them in the `apps/` using npm workspaces.
- **CORS**: Configured in `main.ts` of each backend service to allow requests from the local frontend ports.

## 🧪 Testing
- **System Tests**: Root directory contains several `*_test.js` scripts (e.g., `system_test.js`, `comprehensive_system_test.js`) for end-to-end validation.
- **Utilities**: Scripts like `join_bots.js`, `simulate_match.js`, and `test_game_sync.js` are available in the root for stress testing, game synchronization checks, and bot simulation.
- **Unit/Integration**: Run `npm run test --workspaces` to execute tests across the entire monorepo.

---
*Note: This file is used as context for Gemini interactions. Updates should reflect architectural changes.*
