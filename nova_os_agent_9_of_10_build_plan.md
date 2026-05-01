# Nova OS Agent — 9/10 Project Upgrade Plan

## Goal
Transform the existing Nova voice assistant into a production-grade AI agent project suitable for recruiters, demos, and rapid development in tools like Cursor and Antigravity.

---

## Current Completion Snapshot

Legend: `[x] Done` | `[-] Partial` | `[ ] Pending`

- [x] **Phase 1 — Foundation Refactor**
  - [x] Frontend converted to TypeScript/TSX
  - [x] Backend TypeScript migration (source moved to `backend/src-ts`, compiled for runtime)
  - [x] MongoDB + Mongoose persistence (`User`, `Chat`, `Memory`, `Task`)
  - [x] `.env` config system
  - [x] Centralized logger + error middleware

- [x] **Phase 2 — Core AI Upgrade**
  - [x] Planner/tool/memory/response agent flow
  - [x] Prompt templates + conversation history
  - [x] Memory retrieval and context scoring
  - [x] Tool routing schema + fallback handling

- [-] **Phase 3 — Voice Experience**
  - [x] Wake word support ("Hey Nova")
  - [x] Continuous listening mode
  - [x] Speech interruption handling
  - [x] Multilingual settings + TTS voice selection
  - [x] Silence timeout logic + orb animation
  - [-] "Premium feel" polish still ongoing

- [x] **Phase 4 — Automation Tools**
  - [x] Allowlisted tool execution
  - [x] Sensitive action confirmation checks
  - [x] Timeout + retry system
  - [x] Playwright runner with safe fallback behavior

- [-] **Phase 5 — UI / UX Premium Upgrade**
  - [x] Sidebar/center/right panel layout
  - [x] Dark styling, transitions, responsive structure
  - [x] Loading/typing/speaking indicators
  - [-] Additional visual polish can continue

- [x] **Phase 6 — Security Hardening**
  - [x] JWT access + refresh tokens
  - [x] Password hashing (bcrypt)
  - [x] Helmet + CORS + rate limiting
  - [x] Input validation + prompt safety filters
  - [x] Env-based secret management
  - [x] Optional stretch: Google OAuth + RBAC

- [-] **Phase 7 — Testing + CI/CD**
  - [x] Unit/integration/component test coverage baseline
  - [x] GitHub Actions CI for lint/test/build/typecheck
  - [x] Explicit deploy job in CI workflow

- [-] **Phase 8 — Deployment**
  - [x] Frontend deployment config (Vercel)
  - [x] Backend deployment config (Render/Railway path)
  - [x] MongoDB Atlas usage documented
  - [ ] Domain setup (`novaosagent.app`) optional/pending

---

## Product Vision
**Nova OS Agent** = A voice-powered AI productivity assistant that can understand requests, remember context, automate tasks, and interact with desktop/web tools.

### Core Value Proposition
- Voice-first interaction
- Persistent memory
- Autonomous task execution
- Productivity workflows
- Student / professional assistant modes

---

## Final Tech Stack

## Frontend
- React
- TypeScript
- Tailwind CSS
- Framer Motion
- Web Speech API
- Socket.IO client

## Backend
- Node.js
- Express.js
- Socket.IO
- JWT Auth
- REST APIs

## Database
- MongoDB Atlas

## AI Layer
- OpenAI or Gemini API
- Tool calling layer
- Planner / Memory / Response agents

## Automation
- Playwright (browser automation)
- Node OS utilities

## DevOps
- Docker
- Vercel (frontend)
- Render / Railway (backend)
- GitHub Actions CI/CD

---

## Recommended Folder Structure
```txt
nova/
├── frontend/
├── backend/
├── ai-engine/
├── automation/
├── database/
├── docs/
├── tests/
├── docker/
└── scripts/
```

---

# Development Phases

## Phase 1 — Foundation Refactor 

### Objectives
- Clean codebase
- Add TypeScript
- Add real database
- Standardize APIs

### Tasks
- Convert frontend JS to TSX
- Convert backend JS to TypeScript (optional but preferred)
- Replace in-memory users array with MongoDB
- Add Mongoose models:
  - User
n  - Chat
  - Memory
  - Task
- Add `.env` config system
- Add centralized logger
- Add error middleware

### Deliverables
- Stable auth system
- Persistent users/chats
- Clean architecture

---

## Phase 2 — Core AI Upgrade 

### Objectives
Build real AI agent behavior.

### Agents
1. Planner Agent
   - Understands intent
   - Breaks tasks into steps

2. Tool Agent
   - Executes tools safely

3. Memory Agent
   - Stores preferences/history

4. Response Agent
   - Natural output + voice reply

### Tasks
- Add prompt templates
- Add conversation history
- Add vector/simple memory retrieval
- Add tool routing JSON schema
- Add fallback handling

### Deliverables
- Multi-step reasoning assistant
- Better conversations

---

## Phase 3 — Voice Experience 

### Features
- Wake word: "Hey Nova"
- Continuous listening mode
- Speech interruption handling
- Multilingual voice support
- TTS voice selection

### Tasks
- Web Speech API improvements
- Mic permission UX
- Voice animation orb UI
- Silence timeout logic

### Deliverables
- Premium assistant feel

---

## Phase 4 — Automation Tools 

### Tool Set
- Open websites
- Search files
- Send emails
- Create reminders
- Summarize PDFs
- Browser automation with Playwright
- Clipboard utilities

### Safety Rules
- Require confirmation for sensitive actions
- Tool allowlist only
- Timeout / retry system

### Deliverables
- Real agent actions

---

## Phase 5 — UI / UX Premium Upgrade

## Layout
```txt
Left Sidebar:
- Chats
- Tasks
- Memory
- Settings

Center:
- Animated Nova Orb
- Chat timeline
- Voice controls

Right Panel:
- Calendar
- Live actions
- Notes
```

### Visual Improvements
- Dark mode
- Smooth transitions
- Responsive layout
- Loading states
- Typing / speaking indicators

---

## Phase 6 — Security Hardening

### Required
- JWT refresh tokens
- Password hashing (bcrypt)
- Helmet
- CORS policy
- Rate limiting
- Input validation (Zod/Joi)
- Prompt injection filters
- Secret management via env vars

### Optional
- Google OAuth login
- Role-based permissions

---

## Phase 7 — Testing + CI/CD

### Tests
- Unit tests for APIs
- Integration tests
- Frontend component tests
- Voice flow smoke tests

### CI/CD
- GitHub Actions:
  - lint
  - test
  - build
  - deploy

---

## Phase 8 — Deployment

### Frontend
- Vercel

### Backend
- Render / Railway

### Database
- MongoDB Atlas

### Domain
- novaosagent.app (optional)

---

# Cursor / Antigravity Prompt Workflow

## Example Prompt 1
Build MongoDB models for User, Chat, Memory, Task using Mongoose.

## Example Prompt 2
Create a React TypeScript voice orb component with animated listening states.

## Example Prompt 3
Build Express middleware for JWT auth + refresh tokens.

## Example Prompt 4
Implement Playwright tool runner with allowlisted actions.

---

# Final Outcome
Nova becomes more than a chatbot: a real AI productivity operating assistant.

