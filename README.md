# portfolio-panel

Admin dashboard for **tomrossner.dev**. Manage Projects, the About-page tech stack and the resume without
rebuilding or re-uploading the portfolio.

| Folder    | What                                                                                   |
|-----------|----------------------------------------------------------------------------------------|
| `api/`    | Content API: Express + TypeScript, JSON-file storage, password login (JWT cookie)      |
| `admin/`  | Dashboard: Vite + React + TypeScript + Tailwind; resume rendered in-page with pdf.js   |
| `deploy/` | PM2 + nginx configs and the **step-by-step VPS guide** → [`deploy/README.md`](deploy/README.md) |

The portfolio itself (`TomRossner/portfolio-v2`, branch `dynamic-content`) now loads its data from
`/api/public/projects`, `/api/public/technologies` and `/api/resume`.

## Run locally

```bash
# 1. API (port 5006)
cd api
cp .env.example .env            # then fill ADMIN_PASSWORD_HASH (npm run hash-password -- "pw") and JWT_SECRET
npm install
npm run seed -- ../../portfolio-v2   # one-time import of the old hardcoded content (needs portfolio-v2 main branch)
npm run dev

# 2. Dashboard (http://localhost:5173, proxies /api to 5006)
cd admin && npm install && npm run dev

# 3. Portfolio (http://localhost:3000, reads from 5006 via .env.development)
cd ../portfolio-v2 && npm start
```

## Tests

```bash
cd api && npm test     # auth, rate limiting, CRUD, cascade delete, upload validation, atomic store
```
