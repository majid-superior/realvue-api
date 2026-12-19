# realvue-api

Production-ready Node.js + TypeScript authentication backend for the `realvue` React frontend.

## Tech Stack

- **Runtime & Language:** Node.js (LTS) + TypeScript (strict mode)
- **Framework:** Express (`cors`, `helmet`, `cookie-parser`)
- **Validation:** Zod
- **Password Hashing:** `bcryptjs`
- **Auth Tokens:** `jsonwebtoken` (JWT)
- **Database & ORM:** Prisma with PostgreSQL (or SQLite for local dev)
- **Tooling:** `tsx`, `tsc`, ESLint, Prettier

## Project Structure

```text
realvue-api/
├── prisma/
│   └── schema.prisma
├── src/
│   ├── config/
│   │   └── env.ts
│   ├── lib/
│   │   └── prisma.ts
│   ├── middleware/
│   │   ├── errorHandler.ts
│   │   └── requireAuth.ts
│   ├── modules/
│   │   └── auth/
│   │       ├── auth.controller.ts
│   │       ├── auth.routes.ts
│   │       ├── auth.schema.ts
│   │       └── auth.service.ts
│   ├── utils/
│   │   └── errors.ts
│   ├── app.ts
│   └── index.ts
├── .env.example
├── eslint.config.mjs
├── package.json
└── tsconfig.json
```

## Setup

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Configure environment variables:**

   ```bash
   cp .env.example .env
   ```

   Update `.env` with your PostgreSQL `DATABASE_URL` and a strong random `JWT_SECRET`:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

   > **Optional SQLite local dev:** To use SQLite instead of PostgreSQL, change `provider = "postgresql"` to `provider = "sqlite"` in `prisma/schema.prisma` and set `DATABASE_URL="file:./dev.db"` in `.env`.

3. **Generate Prisma client and run migrations:**

   ```bash
   npm run prisma:generate
   npm run prisma:migrate -- --name init
   ```

   For production deployments, apply existing migrations with:

   ```bash
   npm run prisma:deploy
   ```

4. **Start the development server:**

   ```bash
   npm run dev
   ```

5. **Build and run in production:**

   ```bash
   npm run build
   npm start
   ```

## Connecting the `realvue` Frontend

Set the frontend API base URL environment variable to match this server's port:

```env
VITE_API_BASE_URL=http://localhost:4000/api
```

Ensure `CORS_ORIGIN` in `realvue-api/.env` matches the exact origin where the frontend runs (default: `http://localhost:5173`). CORS is configured with `credentials: true` to support HTTP-only auth cookies alongside `Authorization: Bearer <token>`.

## API Endpoints

### `GET /api/health`

Health check endpoint.

**Response (`200 OK`):**

```json
{ "status": "ok" }
```

### `POST /api/auth/register`

**Request Body:**

```json
{
  "name": "Jane Doe",
  "businessName": "Acme Corp",
  "email": "jane@example.com",
  "password": "password123"
}
```

**Success (`201 Created`):** Sets HTTP-only `token` cookie and returns:

```json
{
  "token": "<jwt-token>",
  "user": {
    "id": "<user-id>",
    "name": "Jane Doe",
    "businessName": "Acme Corp",
    "email": "jane@example.com"
  }
}
```

**Errors:** `400` validation error, `409` `"Email is already registered"`.

### `POST /api/auth/login`

**Request Body:**

```json
{
  "email": "jane@example.com",
  "password": "password123"
}
```

**Success (`200 OK`):** Sets HTTP-only `token` cookie and returns:

```json
{
  "token": "<jwt-token>",
  "user": {
    "id": "<user-id>",
    "name": "Jane Doe",
    "businessName": "Acme Corp",
    "email": "jane@example.com"
  }
}
```

**Errors:** `400` validation error, `401` `"Invalid email or password"`.

### Error Format

All error responses return JSON with a `message` string:

```json
{ "message": "Human-readable error description" }
```

## Available Scripts

| Script                    | Description                           |
| ------------------------- | ------------------------------------- |
| `npm run dev`             | Start dev server with `tsx watch`     |
| `npm run build`           | Compile TypeScript to `dist/`         |
| `npm start`               | Run compiled server (`dist/index.js`) |
| `npm run typecheck`       | Run `tsc --noEmit`                    |
| `npm run lint`            | Run ESLint                            |
| `npm run format:check`    | Check formatting with Prettier        |
| `npm run prisma:generate` | Generate Prisma Client                |
| `npm run prisma:migrate`  | Run database migrations in dev        |
| `npm run prisma:deploy`   | Apply migrations in production        |
| `npm run prisma:studio`   | Open Prisma Studio                    |
