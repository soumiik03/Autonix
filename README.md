<div align="center">

# Autonix

### Build AI agents. Give them tools. Stay in control.

An AI-agent workspace where you create focused agents with custom instructions and selected capabilities, chat with them, connect Google services, and approve every sensitive action before it happens.

<br />


</div>

---
## Why Autonix

General-purpose chat assistants rarely have the right tools or the right instructions for a specific job. You end up repeating context, pasting data in manually, and trusting a single assistant to do everything.

Autonix takes a different approach: **create purpose-built agents**, each with its own instructions and only the capabilities it needs, and use them all from one workspace.

- **Focused**: an agent does one job well because its instructions and tools are yours.
- **Connected**: agents can search the web, read and send Gmail, and manage Google Calendar.
- **Safe**: sending an email or creating a calendar event always waits for your approval.

---

## Features

| | Feature | Details |
| :-: | --- | --- |
| 🔐 | **Google sign-in** | Firebase Google authentication with HTTP-only JWT cookies and authenticated API access |
| 🤖 | **Custom agents** | Create agents with your own instructions and a selected set of capabilities |
| 💬 | **Flexible chat** | Talk to Autonix directly or pick a specific agent for the task |
| 🛠️ | **Real tools** | Web search (Tavily), Gmail, and Google Calendar via Model Context Protocol |
| ✅ | **Human-in-the-loop** | Approve or reject before any email is sent or calendar event is created |
| 🔗 | **Account control** | Connect and disconnect your Google account at any time |
| 💳 | **Credits and payments** | Credit-based usage with Razorpay checkout |

---

## How It Works

```mermaid
flowchart LR
    U[User] --> F[React + Vite frontend]
    F -->|REST + cookie auth| B[Express API]
    B --> G[LangGraph workflow]
    G --> L[Groq LLM]
    G --> M[MCP server]
    M --> T[Tavily web search]
    M --> GM[Gmail]
    M --> GC[Google Calendar]
    G -->|checkpoints| DB[(MongoDB)]
    B --> DB
    B --> R[Razorpay]
```

1. You sign in with Google and create an agent with instructions and capabilities.
2. A chat message goes to the Express API, which runs a **LangGraph** workflow backed by **Groq**.
3. When the agent needs a tool, it calls the **MCP server**, which wraps web search, Gmail, and Calendar.
4. For sensitive actions (sending email, creating events), the workflow pauses and asks you to **approve or reject**.
5. Usage is tracked as credits, which you can top up through Razorpay.

---
## Screenshots

<img width="1870" height="857" alt="image" src="https://github.com/user-attachments/assets/76d48062-f8c1-4bce-846b-bbccd918d33c" />
<img width="1881" height="850" alt="image" src="https://github.com/user-attachments/assets/081828fd-18bb-4a4d-9751-7355cf36b47e" />
<img width="1892" height="851" alt="image" src="https://github.com/user-attachments/assets/fd705677-1120-41c9-9ebb-88f212ef7eb6" />

---


## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React, Vite, Redux Toolkit, React Router |
| **Backend** | Node.js, Express |
| **Database** | MongoDB with Mongoose |
| **AI and agent workflow** | LangChain, LangGraph, Groq |
| **Tool integration** | Model Context Protocol (MCP), Tavily, Google APIs |
| **Authentication** | Firebase Google sign-in, HTTP-only JWT cookies |
| **Payments** | Razorpay |

---

## Project Structure

```text
backend/
  config/        Database, Firebase, Google OAuth, encryption, Razorpay
  controllers/   Authentication, agents, chat, integrations, payments
  middleware/    Authentication and authorization
  models/        MongoDB models
  mcp/           MCP server and tool definitions
  routes/        Express API routes
  utils/         LangGraph workflows and credit utilities
frontend/
  src/
    components/  Shared UI and navigation
    features/    API calls
    pages/       Application screens
  redux/         Redux store and slices
```

---

## Getting Started

### Prerequisites

- Node.js and npm
- MongoDB (local or hosted)
- A Firebase project with Google sign-in enabled
- Groq API key
- Tavily API key (web search)
- Google OAuth credentials with Gmail and Google Calendar API access
- Razorpay credentials (payments)

### 1. Install dependencies

```bash
cd backend
npm install

cd ../frontend
npm install
```

### 2. Configure the backend

Create `backend/.env`:

```env
PORT=8000
FRONTEND_URL=http://localhost:5173
MONGODB_URI=
JWT_SECRET=
MCP_AUTH_SECRET=
ENCRYPTION_KEY=
GROQ_API_KEY=
TAVILY_API_KEY=

# Firebase Admin: use FIREBASE_SERVICE_ACCOUNT JSON,
# or set all three FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL,
# and FIREBASE_PRIVATE_KEY.
FIREBASE_SERVICE_ACCOUNT=

GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:8000/api/integrations/google/callback

RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
```

> **Note:** `ENCRYPTION_KEY` must be exactly 64 hexadecimal characters.
> Firebase Admin credentials can also be supplied through a local `backend/serviceAccountKey.json`. That file contains secrets and must never be committed.

### 3. Configure the frontend

Create `frontend/.env`:

```env
VITE_SERVER_URL=http://localhost:8000
VITE_FIREBASE_API_KEY=
```

### 4. Configure Google Cloud and Firebase

- In Google Cloud Console, set the OAuth redirect URI to match `GOOGLE_REDIRECT_URI`.
- Enable the Gmail and Google Calendar APIs and add the required scopes for your project.
- Enable Google sign-in in your Firebase project.

### 5. Run locally

Backend:

```bash
cd backend
npm run dev
```

Frontend (in a second terminal):

```bash
cd frontend
npm run dev
```

The frontend runs on the Vite dev server (usually `http://localhost:5173`) and the backend on your configured `PORT`.

---

## API Reference

| Route | Purpose |
| --- | --- |
| `/api/auth` | Sign in, sign out, and retrieve the current user |
| `/api/agent` | Create, list, retrieve, and delete agents |
| `/api/chat` | Chat with Autonix or a selected agent |
| `/api/integrations` | Connect, disconnect, and inspect Google integrations |
| `/api/payment` | Create a Razorpay order and verify payment |

Most routes require the authenticated user's cookie. The Google OAuth callback is public because Google redirects to it.

---

---

## Quality Checks

```bash
cd frontend
npm run lint
npm run build
```

The backend currently has no test or lint script.

---

## Security

- Never commit `.env` files, service-account keys, OAuth secrets, or payment secrets.
- Use strong, private values for `JWT_SECRET`, `MCP_AUTH_SECRET`, and `ENCRYPTION_KEY`.
- Configure production OAuth redirect URIs, frontend origins, and Firebase settings for your deployed domains.
- Sensitive actions (sending email, creating calendar events) require explicit user approval.

---

## Roadmap

- [ ] Persistent profile memory across conversations
- [ ] Chat-history restoration and a conversation list
- [ ] Backend test suite and lint script

---

<div align="center">

Built by [Soumik](https://github.com/soumiik03) 

</div>
