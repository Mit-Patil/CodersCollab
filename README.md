# CodersCollab

**A Social Platform Built for Developers**

CodersCollab combines what's normally scattered across LinkedIn, GitHub, and Discord/Slack — code-aware posting, developer discovery, real-time messaging, group collaboration, and portfolio publishing — into a single platform, built with Spring Boot, React, PostgreSQL, and WebSocket.

**Live demo:** [coderscollab-ui.onrender.com](https://coderscollab-ui.onrender.com) · API: [coderscollab.onrender.com](https://coderscollab.onrender.com)

> The demo runs on free hosting, so the first request after a quiet period can take about a minute while the server wakes up. Sign in with GitHub or Google, or register with your email.

![Login](docs/screenshots/01-login.jpg)

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Screenshots](#screenshots)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Deployment](#deployment)
- [Known Limitations](#known-limitations)
- [Future Enhancements](#future-enhancements)

---

## Features

**Authentication** — Email/password + OAuth2 (Google, GitHub), live username checks, password reset via email OTP, ban detection with an appeal flow, and automatic sign-in while the saved token is still valid.

**Posts & Social Graph** — Text, syntax-highlighted Code, and multi-image posts with Public/Followers-Only/Private visibility, pinning, likes, nested comments, and a private-account follow-request system.

**Messaging** — Real-time 1-1 and group chat over WebSocket (STOMP/SockJS), with media sharing and an upload progress bar, post/portfolio sharing, edit, delete-for-me/everyone, bulk actions, unread counts, and read receipts. Groups support up to 100 members with admin roles, invite codes, and join approval.

**Portfolio** — Developer portfolio builder with tech stack, GitHub/live URLs, and a client-side live demo sandbox (HTML/CSS/JS, React, Vue, p5.js, Three.js, Python, TypeScript — isolated in an iframe).

**Admin Dashboard** — Platform analytics, user/post/comment/group moderation, report review, ban appeals, and platform-wide announcements.

**Responsive** — Works on desktop and phones: bottom navigation bar, full-screen chat panels, and a Code/Output tab layout in the portfolio editor.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, React Router 7, Axios, Recharts, STOMP over SockJS |
| Backend | Spring Boot 3.4, Java 21, Spring Security, Spring Data JPA, Spring WebSocket, OAuth2 client |
| Database | PostgreSQL (Neon in production) |
| Auth | JWT + OAuth2 (Google, GitHub) |
| Media storage | Cloudinary (local `uploads/` folder when no keys are set) |
| Email | Brevo HTTPS API in production, SMTP fallback for local development |
| Hosting | Render (static site + Docker web service) |

## Architecture

```mermaid
flowchart LR
    U[Browser] -->|HTTPS| FE[React app<br/>Render static site]
    U -->|REST + WebSocket| API[Spring Boot API<br/>Render Docker service]
    FE -.->|calls| API
    API --> DB[(PostgreSQL<br/>Neon)]
    API -->|uploads| CL[Cloudinary]
    API -->|email API| BR[Brevo]
    U -->|OAuth redirect| GH[GitHub / Google]
    GH -->|callback| API
```

- The frontend knows the API address from one file (`src/config.js`); everything else uses it.
- Real-time messages are published by the server over STOMP topics; clients subscribe per conversation and per group.
- All uploads go through one `FileStorageService`, so switching storage providers touches a single class.
- All outgoing email goes through one `EmailService.deliver()` method.

## Screenshots

### Home Feed
![Home Feed](docs/screenshots/02-home-feed.jpg)

### Explore Developers
![Explore](docs/screenshots/03-explore.jpg)

### Notifications
![Notifications](docs/screenshots/04-notifications.jpg)

### Developer Profile
![Profile](docs/screenshots/05-profile.jpg)

### Real-time Messaging
![Messaging](docs/screenshots/06-messaging.jpg)

### Group Chat & Management
![Group Chat](docs/screenshots/07-group-chat.jpg)

### Portfolio Builder
![Portfolio](docs/screenshots/08-portfolio.jpg)

### Live Demo Sandbox
![Live Demo](docs/screenshots/09-portfolio-demo.jpg)

### Admin Dashboard
![Admin Dashboard](docs/screenshots/10-admin-dashboard.jpg)

## Getting Started

### Prerequisites
- Java 21, Node.js 18+, Maven, and PostgreSQL 14+ (or Docker to run PostgreSQL)

### 1. Database
```bash
docker run -d --name coderscollab-db \
  -e POSTGRES_PASSWORD=localdev -e POSTGRES_DB=coderscollab_db \
  -p 127.0.0.1:5434:5432 postgres:16
```
Tables are created automatically on first start.

### 2. Backend
```bash
cd backend/coderscollab-backend
cp .env.example .env
# set DB_PASSWORD (localdev if you used the command above) and a long random JWT_SECRET
mvn spring-boot:run
```
Runs on `http://localhost:8080`. Only `DB_PASSWORD` and `JWT_SECRET` are required; GitHub/Google login, Cloudinary, and email are optional (see [Configuration](#configuration)).

Generate a JWT secret:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
```

### 3. Frontend
```bash
cd frontend/coderscollab-frontend
npm install
npm start
```
Runs on `http://localhost:3000` and talks to `http://localhost:8080` by default.

## Configuration

The backend reads everything from environment variables (a git-ignored `.env` file locally). No secrets are stored in the repository.

| Variable | Purpose | Required |
|---|---|---|
| `DB_URL` | JDBC address, e.g. `jdbc:postgresql://host/db?sslmode=require` | In production |
| `DB_USERNAME`, `DB_PASSWORD` | Database login | Yes |
| `JWT_SECRET` | Signs login tokens | Yes |
| `FRONTEND_URL` | Allowed browser origin (CORS, WebSocket, OAuth redirect) | In production |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Media storage; local folder if unset | No |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | GitHub login | No |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google login | No |
| `BREVO_API_KEY`, `MAIL_FROM` | Email over HTTPS (verified sender address) | No |
| `MAIL_USERNAME`, `MAIL_PASSWORD` | Local SMTP fallback (Gmail app password) | No |

OAuth callback addresses: `{backend}/login/oauth2/code/github` and `{backend}/login/oauth2/code/google`.

The frontend has one build-time variable, `REACT_APP_API_URL` — the backend address used in production builds.

## Deployment

| Part | Service |
|---|---|
| Frontend | Render static site — build `npm ci && npm run build`, publish `build`, rewrite `/*` to `/index.html` |
| Backend | Render web service from `backend/coderscollab-backend/Dockerfile` |
| Database | Neon PostgreSQL |
| Media | Cloudinary (PDF/ZIP delivery enabled in its security settings) |
| Email | Brevo (verified sender; IP blocking off because Render's addresses change) |

Free Render hosting blocks SMTP ports, which is why production email uses Brevo's HTTPS API.

## Known Limitations

- Free hosting: the API sleeps after inactivity, so the first request can take about a minute.
- After OAuth login the token briefly appears in the address bar before the app stores it.
- Email is sent from a shared sender without a custom domain, so it may land in spam.
- Files in Cloudinary are not deleted when the post or message that used them is deleted.
- No API rate limiting yet.

## Future Enhancements

- Native mobile apps (Android/iOS)
- AI-based developer matching and recommendations
- Real-time online/offline presence
- Move the OAuth token from the address into a secure cookie
- Delete orphaned Cloudinary files; custom email domain
- API rate limiting

---

*Built by Mit Patil.*