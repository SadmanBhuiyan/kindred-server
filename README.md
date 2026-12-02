# Kindred API

Express and MongoDB REST API for Kindred, the community service event platform.

**Live API:** https://kindred-a-8-server.onrender.com

## Features

- Public event listing with keyword search, cause filter, sorting, and a `limit` parameter.
- Event details with related events from the same cause.
- JWT protected routes for creating, updating, and deleting events.
- Join and leave endpoints that store each volunteer with the event.
- Organisers can only update or delete events they created.
- Input validation for every event field, including future-only dates.
- Seed script with six sample community events.

## Endpoints

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/` | Public | Health check |
| GET | `/api/events` | Public | List upcoming events, supports `search`, `type`, `sort`, `limit` |
| GET | `/api/events/:id` | Public | Single event with similar events |
| GET | `/api/events/mine` | Private | Events created by the logged-in user |
| GET | `/api/events/joined` | Private | Events joined by the logged-in user |
| POST | `/api/events` | Private | Create an event |
| PUT | `/api/events/:id` | Private | Update your own event |
| DELETE | `/api/events/:id` | Private | Delete your own event |
| POST | `/api/events/:id/join` | Private | Join an event |
| DELETE | `/api/events/:id/join` | Private | Leave an event |

Private routes expect an `Authorization: Bearer <token>` header. Tokens are issued by BetterAuth on the client at `/api/auth/token` and verified here against the JWKS endpoint.

## Getting started

1. Install dependencies:

```bash
npm install
```

2. Create `.env` from `.env.example`:

```bash
MONGODB_URI=
BETTER_AUTH_URL=http://localhost:3000
CLIENT_ORIGIN=http://localhost:3000
PORT=8000
```

3. Start the server:

```bash
npm run dev
```

4. Optional: seed sample events:

```bash
npm run seed
```

## Deployment

The API is deployed on Render with `npm start` as the start command. Add the same environment variables in the Render dashboard and set `CLIENT_ORIGIN` to the deployed Vercel URL.
