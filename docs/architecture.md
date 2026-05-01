# Nova OS Agent Architecture

## Layers

- `frontend`: voice UX, chat timeline, auth session management.
- `backend`: API, auth, planner->tool->response orchestration, tool execution, and memory relevance retrieval.
- `ai-engine`: planner and response prompt templates.
- `automation`: allowlisted automation runtimes (playwright-backed + safe simulated actions).
- `database`: MongoDB Atlas (via `MONGODB_URI`).

## Agent Execution Flow

1. User prompt hits `POST /api/generate`.
2. Backend builds planner prompt using chat history + relevance-ranked memory context.
3. Planner output is parsed into either:
   - `mode=response` (natural language), or
   - `mode=tool` (allowlisted tool + args).
4. Tool mode executes with safety checks (confirmation, timeout, retries), then returns a structured result envelope.
5. Assistant response is persisted to chat history and emitted through live action sockets.

## Auth and Permissions

- Local auth: email/password with JWT access + refresh tokens.
- Google auth: `POST /api/auth/google` verifies Google ID tokens server-side before issuing Nova JWTs.
- RBAC: role claim (`user`/`admin`) is embedded in tokens and enforced on admin endpoints via middleware.

## TypeScript Migration Track

- Backend currently runs JS in production.
- Incremental TS migration scaffold exists under `backend/src-ts/` with strict `tsconfig.json`.
- CI runs `npm run typecheck` to keep migrated TS modules healthy while broader migration proceeds.
