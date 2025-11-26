# Clongle

A daily conlang guessing game inspired by Wordle and lingule.xyz. Players see a sample of a constructed language in its native script, romanisation, and IPA transcription, then have six attempts to guess the project, creator, family, and language name.

## Features
- Secure signup/login with hashed passwords and JWT-based sessions.
- Admin role for adding new conlang entries via API.
- Daily entry selection with past entries stored in a dedicated history database.
- Input validation and sensible defaults to make local testing easy.

## Getting started
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy the environment template and adjust secrets:
   ```bash
   cp .env.example .env
   # edit .env to set JWT_SECRET and admin credentials
   ```
3. Start the server:
   ```bash
   npm start
   ```
4. Open http://localhost:3000 to play.

## API notes
- `POST /api/auth/signup` and `POST /api/auth/login` return a JWT token that must be sent in the `Authorization: Bearer` header for protected routes.
- `POST /api/guess` requires authentication and returns booleans for each field.
- Admin-only endpoints: `POST /api/admin/entries`, `GET /api/admin/entries`, and `GET /api/history`.

## Data storage
- Primary data (users and entries) is stored in `data/app.db` (SQLite).
- Daily history is stored separately in `data/history.db`.

## Deployment
The app uses a lightweight Express server and static frontend assets, making it compatible with platforms like Render, Railway, Heroku, or Vercel serverless functions (via Node runtime).

### Deploying to Vercel
1. Install the Vercel CLI and log in:
   ```bash
   npm i -g vercel
   vercel login
   ```
2. Ensure your environment variables are set in the Vercel dashboard (or via `vercel env`):
   - `JWT_SECRET`: random secret string.
   - `ADMIN_USERNAME` / `ADMIN_PASSWORD`: credentials for the seeded admin.
   - `PORT`: optional, defaults to 3000 locally.
3. Deploy:
   ```bash
   vercel --prod
   ```
   Vercel serves the static frontend from `public/` and mounts the Express API as a serverless function at `/api` using `api/index.js`.

> **Persistence note:** Vercel serverless functions have an ephemeral filesystem. The bundled SQLite files will reset between deployments and can be cleared during idle periods. For production use, point the database layer to a hosted SQLite alternative (e.g., Turso/libSQL) or swap the `sqlite3` usage for a hosted database service.
