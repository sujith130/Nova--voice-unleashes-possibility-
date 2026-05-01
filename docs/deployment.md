# Deployment Guide

## Frontend (Vercel)

1. Import `frontend` as a Vercel project.
2. Set environment variables:
   - `REACT_APP_BACKEND_URL`
   - `REACT_APP_WAKE_WORD`
3. Build command: `npm run build`
4. Output directory: `build`
5. Keep `frontend/vercel.json` for SPA routing.

## Backend (Render)

1. Deploy root repo with `render.yaml`.
2. Ensure environment variables are configured:
   - `MONGODB_URI`
   - `JWT_SECRET`
   - `GEMINI_API_KEY`
   - `FRONTEND_URL` (your Vercel domain)
   - `GOOGLE_CLIENT_ID` (for Google OAuth login)
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (for real email sending)
   - `PLAYWRIGHT_REAL=true` (enable non-simulated browser automation path)
3. Verify `GET /health` returns `ok: true`.

## Docker local smoke run

```bash
docker compose -f docker/docker-compose.yml up --build
```
