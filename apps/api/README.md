# 🏥 Medi Cloud API

REST API for Medi Cloud: multi-tenant (one tenant per hospital), cookie sessions, role-based access.
TypeScript, Express 5, PostgreSQL with Prisma 7, zod validation.

Live at `https://medi-cloud-backend.vercel.app/api` (see [Deploying](#deploying-vercel--neon)).

**📖 Interactive API docs: [medi-cloud-backend.vercel.app/api/docs](https://medi-cloud-backend.vercel.app/api/docs)** (locally: http://localhost:3000/api/docs). Every endpoint, its roles, request and response shapes, with a "try it" button. They are generated from the same zod schemas the API validates with, and the tests fail if a route is undocumented, or if any operation's success response doesn't match its documented status and shape. The raw OpenAPI 3.1 document is at `/api/openapi.json`, ready for Postman, Insomnia or client generators.

## Run it locally

From the repo root (see the root README for the whole app):

```bash
npm install
npm run db:up                           # PostgreSQL 17 in Docker on localhost:5432
cp apps/api/.env.example apps/api/.env  # then adjust if needed
npm run db:migrate                      # create the tables
npm run seed:demo                       # optional: demo hospitals and users (replaces all hospitals; keeps super admins)
npm run dev -w @medi-cloud/api          # http://localhost:3000
```

## Configuration

All settings are environment variables, validated at startup (`src/config/env.ts`); the API refuses to start with a clear message if one is wrong. See [.env.example](.env.example).

| Variable               | Default                              | Notes                                                                                                                                                                                                                                              |
| ---------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`         | (required)                           | PostgreSQL connection string. `sslmode=require` (what hosted providers give) is upgraded to `verify-full`, so the certificate and host name are always checked                                                                                     |
| `SESSION_IDLE_TIMEOUT` | `12h`                                | A login ends after this long without a request: whole seconds (`3600`) or a duration (`30m`, `12h`, `7d`)                                                                                                                                          |
| `SESSION_MAX_AGE`      | `7d`                                 | A login ends this long after it started, however active. Must be at least `SESSION_IDLE_TIMEOUT`                                                                                                                                                   |
| `PORT`                 | `3000`                               |                                                                                                                                                                                                                                                    |
| `CORS_ORIGINS`         | `https://medi-cloud-app.netlify.app` | Sites allowed to call the API, and to make changes (the origin check). Comma-separated; `*` matches part of one host label, e.g. `https://deploy-preview-*--medi-cloud-app.netlify.app`. Any `http://localhost` port is allowed when not deployed. |
| `AUTH_RATE_LIMIT`      | `20`                                 | Login/register attempts per IP per 15 minutes; `0` turns it off                                                                                                                                                                                    |
| `TRUST_PROXY`          | `1` on Vercel, else `0`              | Proxies in front of the API whose `X-Forwarded-For` gives the client IP. Set to `1` behind nginx or a load balancer; leave `0` when the API is exposed directly, or clients could fake their IP to dodge the rate limit                            |
| `LOG_LEVEL`            | `info`                               | JSON logs (pino); one line per request, no headers or bodies                                                                                                                                                                                       |
| `API_DOCS`             | `true`                               | Serve the interactive API docs at `/api/docs` and the OpenAPI document at `/api/openapi.json`                                                                                                                                                      |
| `NETLIFY_PROXY_SECRET` | (none)                               | The secret Netlify signs proxied requests with (`signed` in `netlify.toml`; 32+ characters, the same value on both sides). With it, the API trusts `X-Nf-Client-Connection-Ip` on signed requests, so each visitor gets their own rate limit       |

## Scripts (`npm run <script> -w @medi-cloud/api`)

| Script               | What it does                                                                                                                                  |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `dev`                | Watch mode with `tsx`                                                                                                                         |
| `build` / `start`    | Bundle to `dist/` with tsup, then run it                                                                                                      |
| `test`               | Vitest + Supertest against a real PostgreSQL test database (`TEST_DATABASE_URL`, default `medi_cloud_test` on the Docker one)                 |
| `typecheck`          | `tsc --noEmit`                                                                                                                                |
| `db:migrate`         | Apply migrations; after editing `prisma/schema.prisma`, also creates the new migration                                                        |
| `db:deploy`          | Apply migrations only (production)                                                                                                            |
| `db:check`           | Fails if `schema.prisma` has changes no migration covers (runs in CI)                                                                         |
| `db:studio`          | Browse the database                                                                                                                           |
| `seed`               | Replaces all hospitals, staff and patients with demo data (super admins are kept). Refuses a non-local database unless `ALLOW_DEMO_RESET=yes` |
| `create-super-admin` | Platform super admin from `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` (12+ characters; no default)                                           |

## Deploying (Vercel + Neon)

The live API is the Vercel project `medi-cloud-backend`, built from this folder (Root Directory `apps/api`). Every push to `main` deploys it.

- **Region:** Singapore (`sin1` in [vercel.json](vercel.json)), next to its Neon PostgreSQL. Each request makes several database queries, so the API and the database share a region.
- **Settings:** `CORS_ORIGINS` and `NETLIFY_PROXY_SECRET` are set on the project. The Neon integration adds `DATABASE_URL` (pooled, used by the API) and `DATABASE_URL_UNPOOLED` (a direct connection).
- **Keep `NETLIFY_PROXY_SECRET` on Netlify's Production context only** (where Netlify allows it, also the Runtime scope only). Deploy-preview builds run unreviewed PR code (Dependabot's included), which could read the secret and forge visitor addresses. Previews still proxy `/api` without it, just unsigned (their visitors share one rate limit).
- **The web app reaches it through Netlify.** `netlify.toml` forwards `/api/*` on the app's own site to this API, so the session cookie is same-site. Vercel replaces `X-Forwarded-For` with Netlify's address, so Netlify signs each forwarded request (`X-Nf-Sign`, with `NETLIFY_PROXY_SECRET`, set on both Netlify and Vercel) and the API takes the visitor's address from `X-Nf-Client-Connection-Ip` only when that signature checks out.
- **Keep the database variables on Production only.** Preview deployments run unreviewed PR code (Dependabot's included) and must never reach the live database. Previews therefore have no database: they prove the build, nothing more.
- **Migrations run on each production deploy**, after a successful build ([scripts/vercel-build.sh](scripts/vercel-build.sh)). They use `DATABASE_URL_UNPOOLED`, because the pooled connection can't hold the lock migrations take, and the build fails if it's missing. Preview deployments skip them, and the build log says so.
- **Keep every migration backward-compatible.** Migrations run before Vercel switches traffic to the new deployment, and Vercel doesn't wait for CI, so the old code briefly runs on the new schema. Add a column first and drop the old one in a later release, never in the same one. If a migration fails, later deploys stop with `P3009` until it is fixed and marked with `prisma migrate resolve`.
- **Demo data:** `ALLOW_DEMO_RESET=yes DATABASE_URL=… npm run seed -w @medi-cloud/api` replaces every hospital, staff member and patient with the demo set, in one transaction. Super admins are kept, and writes made during the reset wait for it to finish.
- **First super admin:** `DATABASE_URL=… SUPER_ADMIN_EMAIL=… SUPER_ADMIN_PASSWORD=… npm run create-super-admin -w @medi-cloud/api`. Keep it private: it can see, change and delete every hospital's staff, patients and prescriptions.

Any other host works the same way: `npm run build && npm start` with `DATABASE_URL` set, after `npm run db:deploy`. Serve the web app and the API from one site (the API under `/api`), or the browser won't keep the session cookie. Behind a proxy or load balancer that handles HTTPS, set `TRUST_PROXY=1`: otherwise the API thinks requests are plain HTTP and sets the cookie without `Secure` and the `__Host-` prefix.

## Roles

| Role             | Can                                                                                                                               |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `SUPER_ADMIN`    | Everything, in every hospital (`?tenantId=` to filter; creating staff, patients or prescriptions requires `tenantId` in the body) |
| `HOSPITAL_ADMIN` | Manage staff and patients; read and delete prescriptions, in their hospital                                                       |
| `DOCTOR`         | Add and edit patients; write prescriptions, and change or delete their own                                                        |
| `RECEPTIONIST`   | Manage patients (including delete); read prescriptions                                                                            |

Every hospital's data is invisible to other hospitals: another hospital's record answers 404, as if it didn't exist.

## Endpoints

All under `/api`.

**Logging in** sets a session cookie (`__Host-medi_session` over HTTPS, `medi_session` over plain HTTP). It is HttpOnly, so page scripts can't read it, and SameSite=Strict, so the browser never sends it with a request another site starts. There is no token to store: the browser sends the cookie with every request. Only a hash of it is stored, in the `sessions` table. A session ends after `SESSION_IDLE_TIMEOUT` without requests, `SESSION_MAX_AGE` after login, at logout, or when the account's password changes (except the session that changed it). From curl, keep the cookie with `-c jar -b jar`.

**Changes from other sites are refused:** a `POST`, `PUT` or `DELETE` whose `Origin` header names a site other than the API itself or one in `CORS_ORIGINS` gets 403. Requests without `Origin` (curl, servers) are allowed: they carry no browser cookies to abuse.

Every response has `Cache-Control: no-store`.

| Method               | Path                                  | Who                                                                                   |
| -------------------- | ------------------------------------- | ------------------------------------------------------------------------------------- |
| `GET`                | `/health`                             | anyone: server up (no database)                                                       |
| `GET`                | `/health/db`                          | anyone: database reachable (503 if not)                                               |
| `GET`                | `/docs`, `/openapi.json`              | anyone: interactive API docs and the OpenAPI 3.1 document (off with `API_DOCS=false`) |
| `POST`               | `/auth/register`                      | anyone: new hospital + its first admin, logged in → `{ user, tenant }` + cookie       |
| `POST`               | `/auth/login`                         | anyone → `{ user, tenant }` + cookie                                                  |
| `POST`               | `/auth/logout`                        | anyone: ends this browser's session (204, also when there is none)                    |
| `GET`                | `/auth/session`                       | anyone → `{ user, tenant }`, or `null` when nobody is logged in (never 401)           |
| `GET`                | `/auth/me`                            | any user → `{ user, tenant }`                                                         |
| `GET` `POST`         | `/users`                              | admins                                                                                |
| `GET` `PUT` `DELETE` | `/users/:id`                          | admins (a staff member with prescriptions can't be deleted)                           |
| `GET`                | `/tenants`, `/tenants/:id`            | super admin                                                                           |
| `GET` `POST`         | `/patients`                           | any user                                                                              |
| `GET` `PUT`          | `/patients/:id`                       | any user                                                                              |
| `DELETE`             | `/patients/:id`                       | admins, receptionists (not a patient with prescriptions: discharge instead)           |
| `GET`                | `/prescriptions?patientId=&doctorId=` | any user; each includes `patientName` and `doctorName`                                |
| `POST`               | `/prescriptions`                      | doctors (and super admin, on behalf of a doctor)                                      |
| `GET`                | `/prescriptions/:id`                  | any user                                                                              |
| `PUT`                | `/prescriptions/:id`                  | the doctor who wrote it (and super admin)                                             |
| `DELETE`             | `/prescriptions/:id`                  | the doctor who wrote it, admins                                                       |

Request bodies are defined once in [`packages/shared/src/schemas.ts`](../../packages/shared/src/schemas.ts) and used by both the API and the web app.

## Requests and errors

Request bodies are JSON (form-encoded bodies are accepted too). Every error is JSON: `{ "error": "<message for people>", "code": "<stable code>", "details"?: [{ "path", "message" }] }`.

| Status | `code`                                             | When                                                       |
| ------ | -------------------------------------------------- | ---------------------------------------------------------- |
| 400    | `VALIDATION_ERROR`                                 | A field is missing or invalid (`details` lists each)       |
| 400    | `INVALID_JSON`                                     | The body isn't valid JSON                                  |
| 401    | `NO_SESSION`, `INVALID_SESSION`, `SESSION_EXPIRED` | Not logged in, or the session ended: log in again          |
| 401    | `INVALID_CREDENTIALS`                              | Wrong email or password (same answer for both)             |
| 403    | `FORBIDDEN`                                        | The role can't do this, or a change came from another site |
| 404    | `NOT_FOUND`                                        | No such record in your hospital                            |
| 409    | `EMAIL_TAKEN`, `CONFLICT`                          | Email in use; record still referenced                      |
| 429    | `RATE_LIMITED`                                     | Too many sign-in attempts                                  |
| 503    | `SERVICE_UNAVAILABLE`                              | Database unreachable: retry; the session is still valid    |
| 500    | `INTERNAL`                                         | A bug; details are only in the server log                  |

## Layout

```
apps/api/
├── prisma/            schema.prisma, migrations/, seed.ts
├── src/
│   ├── app.ts         Express app: security headers, CORS, logging, rate limit, routes
│   ├── server.ts      Long-running server (local, Docker)
│   ├── vercel.ts      Vercel entry (api/index.js re-exports the built app)
│   ├── config/env.ts  Validated settings
│   ├── lib/           Prisma client, errors, sessions, client IP, passwords, tenancy rules, response mapping
│   ├── middleware/    authenticate + requireRole, error handler
│   └── modules/       auth, users, tenants, patients, prescriptions, health, docs (one router each)
├── scripts/           create-super-admin, local-database guard
└── test/              API tests (one PostgreSQL database, wiped per test)
```
