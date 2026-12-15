# Deploying the portfolio admin panel

Once this is set up, your projects, About-page tech stack and resume are edited at
**https://admin.tomrossner.dev** and show up on **https://www.tomrossner.dev** immediately, with no rebuild or re-upload.

```
Browser ──► nginx ──┬─ www.tomrossner.dev      static portfolio build (as today)
                    │     /api/public, /api/resume, /uploads ─► content API (127.0.0.1:5006)
                    └─ admin.tomrossner.dev    static dashboard build (admin/dist)
                          /api, /uploads ─────────────────────► content API (127.0.0.1:5006)

content API (PM2) ──► /var/www/portfolio-data/content.json, backups/, uploads/
```

The paths below assume the repo lives in `/var/www/portfolio-panel` and the data in
`/var/www/portfolio-data`. Adjust them if you prefer other locations.

---

## 1. DNS (Hostinger hPanel)

Domains → tomrossner.dev → DNS / Nameservers → add a record:

| Type | Name    | Points to         | TTL  |
|------|---------|-------------------|------|
| A    | `admin` | *your VPS IPv4*   | 3600 |

(Use the same IP your existing `@` / `www` A record points to.)

## 2. Copy the code to the VPS

Upload the `portfolio-panel` folder (without `node_modules`, `dist` and `api/data`), e.g. from your PC:

```bash
scp -r api admin deploy root@YOUR_VPS_IP:/var/www/portfolio-panel/
```

…or push this folder to a private GitHub repo and `git clone` it on the VPS.

## 3. Build

```bash
node -v        # needs Node 20.6+ (for --env-file); Node 22 recommended
cd /var/www/portfolio-panel/api   && npm ci && npm run build
cd /var/www/portfolio-panel/admin && npm ci && npm run build
```

## 4. Configure the API

```bash
cd /var/www/portfolio-panel/api
cp .env.example .env
npm run hash-password:prod -- "pick-a-long-password-here"   # prints ADMIN_PASSWORD_HASH='...'
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"   # for JWT_SECRET
nano .env
```

`.env` should end up like:

```
PORT=5006
DATA_DIR=/var/www/portfolio-data
ADMIN_PASSWORD_HASH='$2b$12$...'      # keep the single quotes
JWT_SECRET=...96 hex chars...
NODE_ENV=production
```

`chmod 600 .env` afterwards.

## 5. Move your current content in

The seed already ran on your PC and produced `api/data/` (content.json, logos, resume).
Copy it to the VPS:

```bash
# from your PC, inside portfolio-panel/
scp -r api/data/* root@YOUR_VPS_IP:/var/www/portfolio-data/
```

(Alternatively, run `npm run seed:prod -- /path/to/portfolio-v2` on the VPS against a checkout
of portfolio-v2's **main** branch. The `dynamic-content` branch no longer contains the hardcoded data.)

## 6. Start the API with PM2

```bash
cd /var/www/portfolio-panel
pm2 start deploy/ecosystem.config.cjs
pm2 save
curl http://127.0.0.1:5006/api/health        # {"ok":true}
curl http://127.0.0.1:5006/api/public/projects
```

## 7. nginx + HTTPS

```bash
# admin subdomain
cp deploy/nginx/admin.tomrossner.dev.conf /etc/nginx/sites-available/admin.tomrossner.dev
ln -s /etc/nginx/sites-available/admin.tomrossner.dev /etc/nginx/sites-enabled/

# public site: paste the two blocks from deploy/nginx/tomrossner.dev.snippet.conf
# into your existing tomrossner.dev server block (the HTTPS one)
nano /etc/nginx/sites-available/<your-portfolio-config>

nginx -t && systemctl reload nginx
certbot --nginx -d admin.tomrossner.dev
```

## 8. Deploy the updated portfolio (last manual upload!)

In the `portfolio-v2` repo, branch `dynamic-content`:

```bash
npm run build
```

Upload `build/` to the VPS exactly like you do today. From now on, Projects / About / Resume
come from the API.

## 9. Check

- https://admin.tomrossner.dev: log in, make a small edit
- https://www.tomrossner.dev/projects and /about: the edit is visible after a refresh
- "Download Resume" downloads the current PDF

---

## Day-to-day

| Task | Where |
|------|-------|
| Add / edit / delete / reorder projects, incl. their page: overview, highlights, feature lists, cover image, demo video | Dashboard → Projects |
| Add / edit / delete / reorder technologies, hide one from About | Dashboard → Technologies |
| Replace the resume (preview before publishing) | Dashboard → Resume |

**Backups:** every change snapshots the previous `content.json` into `/var/www/portfolio-data/backups/`
(last 10 kept). The previous resume is kept as `uploads/resume.prev.pdf`. To restore:
`cp backups/content-<date>.json content.json && pm2 restart portfolio-content-api`.

**Change password:** `npm run hash-password:prod -- "new-password"`, update `.env`, `pm2 restart portfolio-content-api`.

**Project media:** covers and demo videos uploaded in the dashboard are stored in `uploads/media/` in the data folder
and served at `/uploads/media/…`. A file is deleted when no project uses it any more (uploads from a cancelled form
after a day). Paths like `/projects/strimz/cover.jpg` point at files shipped with the portfolio site itself.

**Updating to the project-page fields (Dec 2026):** the first start of the new API adds the new fields to your
existing projects, prefilled with what the portfolio used to hardcode (matched by name). Also raise the upload limit
for videos in `/etc/nginx/sites-available/admin.tomrossner.dev` to `client_max_body_size 55m;` and reload nginx.
Deploy the API and the dashboard together: an older dashboard would save projects without these fields.

**Updating the panel code later:** copy the new code, then `npm ci && npm run build` in `api/` and/or `admin/`,
then `pm2 restart portfolio-content-api`. Your data folder is never touched.
