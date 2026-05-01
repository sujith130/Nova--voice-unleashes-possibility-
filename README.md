# Nova OS Agent

Voice-first AI productivity assistant with persistent memory, safe tool calling, and recruiter-ready project structure.

## Implemented upgrade baseline

- TypeScript frontend with voice orb, wake-word detection, continuous listening mode, and refresh-token aware API calls.
- Backend refactor for MongoDB persistence with Mongoose `User`, `Chat`, `Memory`, and `Task` models.
- Planner/tool/memory agent layer with allowlisted tool routing.
- Multi-step planner flow with response/tool fallback ladder and structured tool result envelopes.
- Expanded automation tools: open website, send email (safe simulation), file search, PDF summarize, and reminders.
- Optional stretch baseline added: Google OAuth login endpoint, RBAC-protected admin route, SMTP-backed email sending, and real Playwright execution path.
- Query-aware memory retrieval with relevance scoring.
- Security hardening: JWT access + refresh tokens, Helmet, CORS, rate limiting, validation middleware, centralized logger, and error handlers.
- CI and deployment scaffolding with GitHub Actions and Docker files.

## Quickstart

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

```bash
cd frontend
npm install
cp .env.example .env
npm start
```

## Key endpoints

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/google`
- `POST /api/generate`
- `GET /api/memory?query=...`
- `POST /api/automation/execute`
- `GET /api/user/profile`
- `GET /api/admin/users` (admin role only)
- `GET /health`

## Deployment

- Frontend: Vercel config at `frontend/vercel.json`
- Backend: Render blueprint at `render.yaml`
- Full guide: `docs/deployment.md`
