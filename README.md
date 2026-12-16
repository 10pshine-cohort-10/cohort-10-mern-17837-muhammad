# NoteCraft — Full-Stack Notes Management Application

**Cohort 10 MERN Assignment — Muhammad Faizan**

A full-stack personal notes management web application built with **React**, **TypeScript**, **Node.js**, **Express**, **PostgreSQL**, and **Prisma ORM**. Users can register and log in securely via HTTP-only JWT cookies, create and manage rich-text notes on a responsive dashboard, search notes, and manage their profile with strict per-user data isolation.

## Key Features

- **Authentication & Privacy**: Account registration, login, logout, and persistent session restoration using `bcrypt`-hashed passwords and JWT tokens stored in `HttpOnly` cookies. Ownership checks prevent unauthorized access or modification across accounts.
- **Rich-Text Note Management**: Full CRUD workflow powered by a TipTap rich-text editor (bold, italic, underline, headings, ordered/unordered lists, paragraphs, undo/redo) with server-side (`sanitize-html`) and client-side (`dompurify`) XSS sanitization.
- **Search & Responsive UI**: Instant note filtering by title and content, confirmation dialogs before deletion, loading states, empty states, and toast notifications across desktop, tablet, and mobile viewports.
- **Observability & Reliability**: Structured Pino request/error logging with automatic sensitive-field redaction, centralized Express error handling, and automatic retry handling for transient database connection wake-ups.

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, React Router v6, Axios, TipTap, DOMPurify, PropTypes, Lucide React
- **Backend**: Node.js, TypeScript, Express 4, Prisma ORM 6, PostgreSQL, bcrypt, `jsonwebtoken`, Zod, `sanitize-html`, Pino
- **Testing & Code Quality**: Mocha, Chai, Supertest, Sinon, `c8` (backend); Jest, React Testing Library (frontend); SonarQube

## Prerequisites

- **Node.js** `>= 20.0.0` and **npm**
- **PostgreSQL** database (local instance or cloud provider such as Neon)
- **SonarScanner** _(optional, for running SonarQube analysis)_

## Getting Started

### 1. Install Dependencies

```powershell
cd backend; npm install
cd ..\frontend; npm install
```

### 2. Configure Environment Variables

Create `backend/.env` from [`backend/.env.example`](backend/.env.example):

```powershell
Copy-Item backend\.env.example backend\.env
```

```env
DATABASE_URL=postgresql://USERNAME:PASSWORD@HOST:5432/notes_app?schema=public
JWT_SECRET=replace_with_a_strong_random_secret_at_least_32_chars
JWT_EXPIRES_IN=7d    # Per-user login session lifetime (optional; defaults to 7d)
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
```

Optionally create `frontend/.env` from [`frontend/.env.example`](frontend/.env.example) if the API runs on a custom host:

```env
VITE_API_URL=http://localhost:5000/api
```

### 3. Set Up the Database

Generate the Prisma client and apply migrations:

```powershell
cd backend
npx prisma generate
npx prisma migrate deploy
```

### 4. Run Locally

Start the backend (`http://localhost:5000/api`) and frontend (`http://localhost:5173`) in separate terminals:

```powershell
# Terminal 1 — Backend
cd backend
npm run dev        # Production: npm run build; npm start

# Terminal 2 — Frontend
cd frontend
npm run dev        # Production build: npm run build
```

## Testing & Code Quality

### Backend (Mocha + Chai + Supertest + Sinon)

```powershell
cd backend
npm run typecheck
npm test
npm run test:coverage   # Outputs backend/coverage/lcov.info
```

### Frontend (Jest + React Testing Library)

```powershell
cd frontend
npm run typecheck
npm test
npm run test:coverage   # Outputs frontend/coverage/lcov.info
```

### SonarQube Analysis

SonarQube configuration is defined in [`sonar-project.properties`](sonar-project.properties). Generate LCOV coverage reports in both packages and run the scanner from the repository root:

```powershell
cd backend; npm run test:coverage
cd ..\frontend; npm run test:coverage
cd ..
sonar-scanner -Dsonar.host.url=http://localhost:9000 -Dsonar.token=<SONAR_TOKEN>
```

## REST API Reference

| Endpoint                  | Access    | Request Body / Query        | Success Response                                                 |
| ------------------------- | --------- | --------------------------- | ---------------------------------------------------------------- |
| `GET /api/health`         | Public    | —                           | `200` `{ success: true, status: "ok", timestamp }`               |
| `POST /api/auth/register` | Public    | `{ name, email, password }` | `201` `{ success: true, message, data: { user } }` + auth cookie |
| `POST /api/auth/login`    | Public    | `{ email, password }`       | `200` `{ success: true, message, data: { user } }` + auth cookie |
| `POST /api/auth/logout`   | Public    | —                           | `200` `{ success: true, message }` (clears cookie)               |
| `GET /api/auth/me`        | Protected | —                           | `200` `{ success: true, data: { user } }`                        |
| `GET /api/notes`          | Protected | Optional `?search=`         | `200` `{ success: true, data: { notes } }`                       |
| `GET /api/notes/:id`      | Protected | Param `id` (UUID)           | `200` `{ success: true, data: { note } }`                        |
| `POST /api/notes`         | Protected | `{ title, content }`        | `201` `{ success: true, message, data: { note } }`               |
| `PUT /api/notes/:id`      | Protected | `{ title?, content? }`      | `200` `{ success: true, message, data: { note } }`               |
| `DELETE /api/notes/:id`   | Protected | Param `id` (UUID)           | `200` `{ success: true, message }`                               |
