# Todo API

Backend REST API for a todo app with authentication, user profile and admin user management.
Built with Node.js, Express, MongoDB (Mongoose), JWT and bcrypt.

**Live URL:** `https://YOUR-APP.vercel.app`
**Swagger docs:** `https://YOUR-APP.vercel.app/api-docs`

## Features

- Signup with email verification code, resend code, login, forgot / reset password
- JWT access token (15 min) + refresh token (7 days) with rotation, logout
- Todo CRUD (title, description, status). Users only see their own todos. List supports pagination, status filter, search and sorting
- User profile: get, update, change password
- Admin: list users, activate / deactivate users
- Joi request validation, central error handler, rate limiting, Helmet, CORS
- Swagger docs, Docker, Jest tests

## Project Structure

```
api/
  index.js      Vercel serverless function entry point
src/
  config/        env variables and database connection
  controllers/   request handlers (auth, todo, user, admin)
  docs/          swagger (OpenAPI) spec
  middlewares/   auth, validation, sanitize, rate limit, error handler
  models/        User, Todo, RefreshToken
  routes/        API routes
  scripts/       admin seeder
  services/      token, otp and email logic
  utils/         small helpers
  validations/   Joi schemas
  app.js         express app
  server.js      entry point
scripts/
  check-apis.js  hits every API against your real database
tests/           unit and integration tests
postman/         Postman collection + environments
vercel.json      routes Vercel requests to the API function
```

## Setup

```bash
npm install
cp .env.example .env    # on Windows PowerShell: Copy-Item .env.example .env
npm run dev
```

Server runs on `http://localhost:5000`. Swagger docs: `http://localhost:5000/api-docs`.

An admin account is created on startup from `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

### Environment variables

| Name | Description |
|---|---|
| `PORT` | Server port (used by the local / Docker server; Vercel manages its own port) |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Access token secret and lifetime |
| `JWT_REFRESH_SECRET`, `JWT_REFRESH_EXPIRES_IN` | Refresh token secret and lifetime |
| `OTP_SECRET` | Used to hash verification / reset codes |
| `OTP_EXPIRES_MINUTES` | Code lifetime (default 10) |
| `SHOW_OTP_IN_RESPONSE` | `true` returns the code in the API response too, useful for Postman testing |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Email settings (Gmail needs an App Password; spaces in the password are removed) |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Admin account created on startup |
| `CORS_ORIGIN` | Allowed frontend origin(s), comma-separated; defaults to `*` |

## API Endpoints

Base URL: `/api/v1`. Routes marked 🔒 need `Authorization: Bearer <accessToken>`.

| Method | Endpoint | Body / Query |
|---|---|---|
| POST | `/auth/signup` | name, email, password |
| POST | `/auth/verify-account` | email, code |
| POST | `/auth/resend-verification` | email |
| POST | `/auth/login` | email, password |
| POST | `/auth/forgot-password` | email |
| POST | `/auth/reset-password` | email, code, newPassword, confirmPassword |
| POST | `/auth/refresh-token` | refreshToken |
| POST | `/auth/logout` | refreshToken |
| POST 🔒 | `/todos` | title, description?, status? |
| GET 🔒 | `/todos` | ?page, limit, status, search, sortBy, order |
| GET 🔒 | `/todos/:id` | |
| PATCH 🔒 | `/todos/:id` | title?, description?, status? |
| DELETE 🔒 | `/todos/:id` | |
| GET 🔒 | `/users/profile` | |
| PATCH 🔒 | `/users/profile` | name |
| PATCH 🔒 | `/users/change-password` | currentPassword, newPassword, confirmPassword |
| GET 🔒 admin | `/admin/users` | ?page, limit, search, role, isActive, isVerified |
| PATCH 🔒 admin | `/admin/users/:id/activate` | |
| PATCH 🔒 admin | `/admin/users/:id/deactivate` | |

Todo `status`: `pending` (default), `in-progress`, `completed`.
Password: at least 8 characters with an uppercase letter, a lowercase letter and a number.

Example responses:

```json
{ "success": true, "message": "Todo created", "data": { "todo": { "...": "..." } } }
{ "success": false, "message": "Validation failed", "errors": [{ "field": "email", "message": "email must be a valid email" }] }
```

## Postman

Import `postman/Todo-API.postman_collection.json` and one of the environment files, then pick the environment.
Run **Auth → Signup → Verify Account → Login** first. Tokens, codes, `userId` and `todoId` are saved automatically, so the other requests work after that.
For admin requests run **Admin → Admin Login** first.

## Testing

```bash
npm test              # unit tests
npm run check         # calls every API against your real MongoDB and Gmail
npm run test:integration   # full flow on in-memory MongoDB
```

`npm run check` uses a separate `todo_api_check` database and deletes it when done.

## Docker

```bash
docker compose up --build
```

## Deploy on Vercel

1. Push the project to GitHub. `.env` is ignored by Git; never commit secrets.
2. In Vercel, import the repository. The included `api/index.js` and `vercel.json` route requests to the Express API using Vercel Functions.
3. In **Project Settings → Environment Variables**, add `MONGO_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, and `OTP_SECRET`. Add `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `MAIL_FROM` to enable email. Add `ADMIN_EMAIL` and `ADMIN_PASSWORD` (and optionally `ADMIN_NAME`) to create/promote the admin on startup. Do not set `PORT`.
4. Use a MongoDB Atlas URI and allow Vercel to connect in Atlas Network Access. For production, prefer restricting access to the required network ranges where possible.
5. Deploy, then open `https://<your-project>.vercel.app/api/v1/health`. It should return `"database": "connected"`.
6. Check Vercel **Logs** for `[mail] SMTP server connected`. If it reports missing settings or a connection failure, correct the SMTP environment variables and redeploy. SMTP verification failure is logged but does not prevent the API from starting; email requests will report `emailSent: false`.

Vercel runs this API as a serverless function, so it does not use `npm start` or a persistent `app.listen()` process. Database initialization and admin seeding run when a function instance starts.

## Deploy on Railway

1. Push the code to GitHub (`.env` is in `.gitignore`, so your secrets are not pushed).
2. In MongoDB Atlas → Network Access, allow `0.0.0.0/0` so Railway can connect.
3. Railway → New Project → Deploy from GitHub repo.
4. Open the service → Variables → Raw Editor, and paste everything from your `.env` except `PORT`. Set `NODE_ENV=production`.
5. Settings → Networking → Generate Domain.
6. Open `https://<your-domain>/api/v1/health`. It should show `"database": "connected"`.
