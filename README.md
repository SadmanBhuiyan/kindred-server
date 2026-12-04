# Kindred API

Express and MongoDB REST API for Kindred, the community service event platform.

**Live API:** https://kindred-community-api.vercel.app

## Features

- Public event listing with keyword search, cause filter, sorting, and a `limit` parameter.
- Event details with related events from the same cause.
- JWT protected routes for creating, updating, and deleting events.
- Join and leave endpoints that store each volunteer with the event.
- Organisers can only update or delete events they created.
- Dates must be in the future when creating or updating an event.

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
PORT=8000
```

3. Start the server:

```bash
npm run dev
```

## Deployment

The API runs on Vercel as a serverless function. `vercel.json` builds `index.js` with `@vercel/node`, and `index.js` exports the Express app instead of calling `app.listen` when it runs on Vercel.

Set these environment variables in the Vercel project:

```bash
MONGODB_URI=
BETTER_AUTH_URL=https://kindred-community.vercel.app
```

`BETTER_AUTH_URL` must be the deployed client URL because JWT keys are fetched from `<client>/api/auth/jwks`.
