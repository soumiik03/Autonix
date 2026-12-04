# Autonix

Autonix is a workspace for creating focused AI agents. Agents can use selected capabilities such as web search, Gmail, and Google Calendar.

## Project layout

- `frontend`: React and Vite application
- `backend`: Express API, MongoDB models, authentication, payments, and MCP tools

## Requirements

- Node.js
- MongoDB
- Firebase project for Google sign-in
- Google OAuth credentials for Gmail and Google Calendar
- Razorpay credentials for payments

## Environment variables

Create `frontend/.env` with:

```env
VITE_SERVER_URL=
VITE_FIREBASE_API_KEY=
```

Create `backend/.env` with:

```env
PORT=
FRONTEND_URL=
MONGODB_URI=
JWT_SECRET=
MCP_AUTH_SECRET=
ENCRYPTION_KEY=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
```

Keep credentials out of source control. The backend Firebase service account file must remain ignored by Git.

## Install and run

Install frontend dependencies:

```bash
cd frontend
npm install
```

Install backend dependencies:

```bash
cd backend
npm install
```

Start the backend:

```bash
cd backend
npm run dev
```

Start the frontend in another terminal:

```bash
cd frontend
npm run dev
```

## Checks

```bash
cd frontend
npm run build
npm run lint
```

The backend currently has no test script. Its JavaScript files can be syntax-checked with Node.js.
