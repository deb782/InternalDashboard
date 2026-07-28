# Vacation Village — Stakeholder Dashboard

A real, deployable web app for tracking real estate project inventory, revenue, expenses (with a
two-stage approval workflow), and a site stock book across **multiple projects** — with real
logins for Admin, Accounts, Management and Site Manager roles.

Built with Next.js (App Router), PostgreSQL (via plain `pg`, no ORM), and NextAuth for
credential-based login. No external services required beyond a Postgres database. Styled with
Vacation Village's brand colours (Tree Shade, Lush Grass, Maple) and typefaces (Playfair Display
standing in for Ivy Presto, Libre Franklin standing in for Franklin Gothic URW — see "Branding"
below).

## What's included

- **Multiple projects** — add as many projects as you manage; every module (inventory, revenue,
  expenses, stock) can be filtered per-project or viewed across all of them. Admin can also
  **delete a project** (Inventory page), with an impact preview of everything that will be
  removed, and a safety block if any user is still assigned to it.
- **Project Inventory** — total / sold / available units, per-project and per-type breakdown.
- **Revenue** — accrued, received and receivable, with payment recording per unit.
- **Expenses & Approvals** — Site Manager raises an expense → Accounts approves (stage 1) →
  if the amount is above a configurable threshold, Management gives final approval → Approved.
  Rejections require a reason and are logged.
- **Stock Book** — per-project material ledger (opening / inward / outward / closing).
- **Logins** for four roles — Admin, Accounts, Management, Site Manager — each with different
  permissions (see "Roles & permissions" below). Admin creates every other account from inside
  the app; new users get a temporary password and are forced to set their own on first login.
- **Excel import** — Admin/Accounts can bulk-load Projects, Units and Stock Items from a
  spreadsheet (a template is downloadable from Admin → Import Data).

## Roles & permissions

| Action                              | Admin | Accounts | Management | Site Manager |
|--------------------------------------|:---:|:---:|:---:|:---:|
| View dashboard / inventory / revenue | ✓ | ✓ | ✓ | ✓ (own project only) |
| Add projects / units                 | ✓ | – | – | – |
| Delete a project (blocked if users assigned) | ✓ | – | – | – |
| Mark a unit sold / cancel a sale     | ✓ | – | – | – |
| Record incoming payments             | ✓ | ✓ | – | – |
| Raise an expense                     | ✓ | – | – | ✓ (own project only) |
| Approve expense — stage 1            | ✓ | ✓ | – | – |
| Approve expense — final (above threshold) | ✓ | – | ✓ | – |
| Add / update stock book              | ✓ | – | – | ✓ (own project only) |
| Manage users, import data, settings  | ✓ | – | – | – |

Site Managers are scoped to a single assigned project everywhere in the app.

## Quick start (local / development)

Requirements: Node.js 18+, a PostgreSQL database (local or hosted).

```bash
npm install
cp .env.example .env        # then edit .env with your real DATABASE_URL and a NEXTAUTH_SECRET
npm run db:migrate          # creates all tables (safe to re-run)
npm run db:seed             # creates the first Admin account from ADMIN_EMAIL / ADMIN_PASSWORD in .env
npm run dev                 # http://localhost:3000
```

Generate a secret for `NEXTAUTH_SECRET` with: `openssl rand -base64 32`

Log in with the admin email/password from `.env` — you'll be forced to set a new password
immediately. From there, go to **Admin → Users** to create Accounts, Management and Site
Manager accounts (each gets a temporary password shown once — share it with that person
directly). Then go to **Admin → Import Data** to bulk-load your real inventory/expense/stock
data from Excel, or add projects and units by hand from the Inventory page.

## Deploying for real use

You said you don't have hosting picked out yet — here's the path I'd recommend, plus a
self-hosted alternative if you'd rather run it on your own server.

### Option A — Railway (recommended: fastest, ~10 minutes, no server management)

1. Push this folder to a GitHub repository (or use Railway's CLI to deploy a local folder
   directly — `railway up` — without needing GitHub).
2. On [railway.app](https://railway.app), create a new project → **Deploy from GitHub repo**
   (or run `railway up` from this folder).
3. Add a **PostgreSQL** plugin/service to the same project — Railway provisions it and gives
   you a `DATABASE_URL` automatically.
4. In your app service's **Variables**, set:
   - `DATABASE_URL` → reference Railway's Postgres variable (Railway lets you link it directly)
   - `NEXTAUTH_SECRET` → output of `openssl rand -base64 32`
   - `NEXTAUTH_URL` → the public URL Railway gives your service (e.g. `https://your-app.up.railway.app`)
   - `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` → for the one-time seed step below
5. Open a shell on the deployed service (Railway → your service → **Shell**, or run these as a
   one-off deploy command) and run:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
6. Visit your app's URL and log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Change the password
   when prompted, then create the rest of your team's accounts from Admin → Users.

Railway will rebuild and redeploy automatically on every push once connected to GitHub.

### Option B — Self-hosted with Docker (your own server/VM)

This repo includes a `Dockerfile` and `docker-compose.yml` that run the app **and** a
PostgreSQL database together.

```bash
# On your server, with Docker + Docker Compose installed:
docker compose up -d --build
docker compose exec app node scripts/migrate.js
docker compose exec app node scripts/seed.js
```

Before running in production, edit `docker-compose.yml` and change:
- `POSTGRES_PASSWORD` (and the matching password inside `DATABASE_URL`)
- `NEXTAUTH_SECRET` (generate with `openssl rand -base64 32`)
- `NEXTAUTH_URL` to your real domain (e.g. `https://dashboard.yourcompany.com`)
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` for the initial account

Put a reverse proxy (Caddy, Nginx, or Traefik) in front of port 3000 for HTTPS — Let's Encrypt
via Caddy is the least effort if you're unsure where to start.

**Back up the `db_data` Docker volume regularly** — that's where all your data lives.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection string |
| `NEXTAUTH_SECRET` | yes | Signs session tokens — must be a long random string, keep it secret |
| `NEXTAUTH_URL` | yes | The public URL the app is served from |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | only for `npm run db:seed` | Creates/resets the first Admin account |

## Branding

Colours and type come straight from the Vacation Village brand guidelines:

- **Tree Shade** `#074C61` — sidebar, headings, primary buttons
- **Lush Grass** `#88B04B` — sold / approved / success states
- **Maple** `#DB504B` — rejected / danger states
- **Sunlight**-derived gold — pending / attention states
- Warm neutrals (Granite / Calm / Peace) for backgrounds and borders instead of cool grey

Ivy Presto and Franklin Gothic URW are commercial fonts we don't have license files for, so
`app/layout.js` loads their closest open equivalents from Google Fonts instead — **Playfair
Display** for headings and **Libre Franklin** (the open-source sibling of Franklin Gothic) for
body text — via a `<link>` tag rather than a build-time font fetch, so a blocked or offline
network at deploy time only loses the web font, never breaks the build. The radiating "V" mark
is recreated as an inline SVG in `components/Logo.js` (not the exact vector file — we didn't have
that — but a close match). Drop in the real logo file and swap `Logo.js` for an `<img>`/`<Image>`
tag whenever you have it.

## Notes on security & known trade-offs

- **Excel import** uses the `xlsx` (SheetJS) library, which has known parsing vulnerabilities
  (prototype pollution / ReDoS) with no upstream fix at time of writing. The import endpoint is
  restricted to Admin/Accounts only, and file size/row counts are capped — acceptable for an
  internal tool used by trusted staff, but don't expose this endpoint to the public internet or
  let untrusted files be uploaded.
- Passwords are hashed with bcrypt; temporary passwords are shown once to the Admin and must be
  shared with the new user directly (Slack/email/in person) — there's no outbound email sending
  built in, to keep the deployment dependency-free. Add a transactional email provider (e.g.
  Resend, Postmark) later if you'd like automatic invite emails.
- Sessions last 12 hours by default (`lib/auth.js`, `session.maxAge`).
- The management-approval threshold (default ₹5,00,000) is editable at Admin → Settings.

## Project structure

```
app/                    Next.js App Router pages + API routes
  (dashboard)/          Authenticated pages (sidebar shell) — dashboard, inventory, revenue,
                         expenses, stock, admin/*
  api/                  REST-style route handlers used by the client forms
  login/                Sign-in page
components/             Client-side React components (forms, charts, buttons)
lib/                    Shared server logic: db.js (pg pool), auth.js (NextAuth config),
                         data.js (queries), permissions.js (role rules), importExcel.js
sql/schema.sql          Full database schema (idempotent — safe to re-run)
scripts/migrate.js      Applies sql/schema.sql to DATABASE_URL
scripts/seed.js         Creates/resets the first Admin account
```

## Extending it

- All permission rules live in one file (`lib/permissions.js`) — change who can do what there.
- All SQL lives in `lib/data.js` (reads) and the `app/api/**/route.js` files (writes) — there's
  no ORM/migration framework to fight with if you want to add a column or table; just edit
  `sql/schema.sql` and re-run `npm run db:migrate`.
