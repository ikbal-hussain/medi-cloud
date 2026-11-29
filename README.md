# 🏥 Medi Cloud

> Open-source, multi-tenant hospital management platform: React app and Express API in one repo.

**🌐 Live Application:** [https://medi-cloud-app.netlify.app/](https://medi-cloud-app.netlify.app/)

---

## ✨ Features

- 🔐 **Cookie sessions** - Login in an HttpOnly cookie that page scripts can't read; sessions renew while in use, end after inactivity, and can be ended from the server
- 👥 **Role-Based Dashboard** - Different views for Admin, Doctor, and Receptionist
- 🏥 **Patient Management** - Add, view, and manage patients (OPD/IPD)
- 💊 **Prescription Management** - Create and manage digital prescriptions
- 👨‍⚕️ **Staff Management** - Add and manage hospital staff (Admin only)
- 📊 **Dashboard Analytics** - Real-time statistics and patient distribution
- 🎨 **Modern UI** - Beautiful, responsive design with Tailwind CSS

---

## 🚀 Quick Start

This is a monorepo: the React app is in `apps/web`, the API in `apps/api` (npm workspaces).

### Prerequisites

- Node.js 22.9 or newer (see `.nvmrc`)
- Docker (for PostgreSQL), or your own PostgreSQL 15+ and its URL in `apps/api/.env`

### Run it

```bash
git clone https://github.com/ikbal-hussain/medi-cloud.git
cd medi-cloud
npm install
npm run db:up                           # PostgreSQL in Docker
cp apps/api/.env.example apps/api/.env
npm run db:migrate                      # create the tables
npm run seed:demo                       # optional: demo hospitals and users (replaces all hospitals; keeps super admins)
npm run dev                             # API on http://localhost:3000, app on http://localhost:5173
```

### Or run everything in Docker

```bash
docker compose up --build                       # app on http://localhost:8080 (WEB_PORT to change)
docker compose run --rm migrate npm run seed    # optional demo data, after `up` (which migrates); keeps super admins
```

The API image is small (about 60 MB to download): plain Alpine with Node, production dependencies and the built API, running as a non-root user, with no npm or build tools. Migrations run first in a one-off `migrate` container, built from the same Dockerfile's `tools` stage. It also runs other one-off jobs, e.g. `docker compose run --rm -e SUPER_ADMIN_EMAIL=… -e SUPER_ADMIN_PASSWORD=… migrate npm run create-super-admin`.

Demo logins after `seed:demo`: `admin@city.com` / `admin123`, `doc@city.com` / `doc123`, `nurse@city.com` / `nurse123`.

---

## 🛠️ Tech Stack

- **Web:** React 18, TypeScript, Vite, Tailwind CSS, Lucide icons
- **API:** TypeScript, Express 5, PostgreSQL, Prisma 7, zod, cookie sessions, pino logs
- **Shared:** one package of zod schemas, types and error codes used by both
- **Tooling:** npm workspaces, ESLint, Vitest + Supertest (against real PostgreSQL), Playwright end-to-end tests, Docker, GitHub Actions CI, Dependabot

---

## 📁 Project Structure

```
medi-cloud/
├── apps/
│   ├── web/        React app (Vite): src/components, src/utils/api.ts, src/types
│   └── api/        REST API: prisma/ (schema, migrations, seed), src/modules (see apps/api/README.md)
├── packages/
│   └── shared/     zod schemas, response types, error codes, roles
├── docker-compose.yml          PostgreSQL for development, or the whole platform with `--build`
├── .github/workflows/ci.yml    lint, typecheck, migration check, tests, build on every PR
├── netlify.toml    web app deploy (Netlify builds apps/web)
└── package.json    workspace root and shared scripts
```

---

## 🔌 API Integration

The app calls the API at `/api` on its own origin, so the login cookie stays same-site (browsers block cookies a page gets from another site, and an HttpOnly cookie is what keeps the login out of reach of page scripts):

- **Development:** Vite forwards `/api` to `API_PROXY_TARGET` (default `http://localhost:3000`, where `npm run dev` starts the API)
- **Docker:** nginx in the web container forwards `/api` to the API container
- **Production:** Netlify forwards `/api/*` to `https://medi-cloud-backend.vercel.app/api` (this repo's `apps/api` on Vercel, with Neon PostgreSQL); see `netlify.toml`. It signs each forwarded request with `NETLIFY_PROXY_SECRET` (set on both Netlify and Vercel), so the API can trust the visitor's IP address for rate limits

**📖 Interactive API docs:** [medi-cloud-backend.vercel.app/api/docs](https://medi-cloud-backend.vercel.app/api/docs) (locally: http://localhost:3000/api/docs), generated from the API's own schemas. More in [apps/api/README.md](apps/api/README.md).

---

## 📝 Available Scripts (run from the repo root)

| Script                                 | Description                                                                                                                                                                                 |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                          | Start the API and the app together                                                                                                                                                          |
| `npm run db:up`                        | Start PostgreSQL in Docker                                                                                                                                                                  |
| `npm run db:migrate`                   | Apply database migrations                                                                                                                                                                   |
| `npm run seed:demo`                    | Replace all hospitals, staff and patients in the local database with demo data (super admins are kept)                                                                                      |
| `npm test`                             | Unit and API tests (needs PostgreSQL running)                                                                                                                                               |
| `npm run test:e2e`                     | End-to-end tests in a real browser (Playwright); starts its own API and app. First run: `npx playwright install chromium` in `apps/web` (or `PW_CHANNEL=chrome` to use an installed Chrome) |
| `npm run lint` / `typecheck` / `build` | Checks and production builds for every workspace                                                                                                                                            |
| `npm run format`                       | Format every file with Prettier. CI fails on unformatted files; the pre-commit hook (installed by `npm install`) formats and lints staged files for you                                     |

---

## 🎭 User Roles

- **HOSPITAL_ADMIN** - Manages staff and patients; reads and deletes prescriptions, but doesn't write them
- **DOCTOR** - Writes prescriptions (and changes or deletes their own) and manages patients
- **RECEPTIONIST** - Can manage patients; can't see prescriptions (diagnoses and medicines) or staff

Proper role-based access control (a permission catalogue, custom roles and an audit log) is on the roadmap.

---

## 🗺️ Roadmap

Medi Cloud is open source (MIT) and growing into a self-hostable platform: TypeScript end to end on PostgreSQL, custom roles and permissions, email notifications, configurable AI assistants (Groq, Gemini, OpenRouter), appointments, billing, lab reports and a patient portal.

---

## 📄 License

Medi Cloud is released under the [MIT License](LICENSE), copyright Ikbal Hussain. You may use, change and share the code, commercially too, as long as copies keep the copyright and license notice. It comes with no warranty.

---

## 👤 Author

**Ikbal Hussain**

- GitHub: [@ikbal-hussain](https://github.com/ikbal-hussain)

---

**⭐ If you find this project helpful, please consider giving it a star!**
