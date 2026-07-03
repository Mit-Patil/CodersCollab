# CodersCollab

**A Social Platform Built for Developers**

CodersCollab combines what's normally scattered across LinkedIn, GitHub, and Discord/Slack — code-aware posting, developer discovery, real-time messaging, group collaboration, and portfolio publishing — into a single platform, built with Spring Boot, React, PostgreSQL, and WebSocket.

![Login](docs/screenshots/01-login.jpg)

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Screenshots](#screenshots)
- [Getting Started](#getting-started)
- [Future Enhancements](#future-enhancements)

---

## Features

**Authentication** — Email/password + OAuth2 (Google, GitHub), live username checks, password reset via email OTP, ban detection with an appeal flow.

**Posts & Social Graph** — Text, syntax-highlighted Code, and multi-image posts with Public/Followers-Only/Private visibility, pinning, likes, nested comments, and a private-account follow-request system.

**Messaging** — Real-time 1-1 and group chat over WebSocket (STOMP/SockJS), with media sharing, post/portfolio sharing, edit, delete-for-me/everyone, bulk actions, and read receipts. Groups support up to 100 members with admin roles, invite codes, and join approval.

**Portfolio** — Developer portfolio builder with tech stack, GitHub/live URLs, and a client-side live demo sandbox (HTML/CSS/JS, isolated in an iframe).

**Admin Dashboard** — Platform analytics, user/post/comment/group moderation, report review, ban appeals, and platform-wide announcements.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | ReactJS 18, STOMP over SockJS |
| Backend | Spring Boot 3.x, Java 21, Spring Security, Spring Data JPA, Spring WebSocket |
| Database | PostgreSQL 14+ |
| Auth | JWT + OAuth2 (Google, GitHub) |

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
- Java 21, Node.js 18+, PostgreSQL 14+, Maven

### Backend
```bash
cd backend/coderscollab-backend
cp application.properties.example src/main/resources/application.properties
# edit application.properties with your DB, JWT, OAuth, and mail credentials
mvn spring-boot:run
```
Runs on `http://localhost:8080`.

### Frontend
```bash
cd frontend/coderscollab-frontend
npm install
npm start
```

## Future Enhancements

- Native mobile apps (Android/iOS)
- AI-based developer matching and recommendations
- Real-time online/offline presence
- Cloud storage (S3) for media in production
- API rate limiting

---

*Built by Mit Patil.*