# Going live

The checklist for putting Capacity Planner on Vercel with Clerk and a managed Postgres. Everything in the repo is
ready (`vercel.json`, `.env.example`, the migration workflow); what's left needs the lead's accounts and keys.

## Approx. 30 minutes once you have the keys

Before you start, you need: IT's go-ahead (design doc §16.2: hosting location, Clerk holding names and emails, the
personal access token), a Vercel account, a Clerk account, and a domain for the Clerk production instance.

1. Clerk: production instance with Organizations on, sign-up Open (or Restricted for private prod), Email + Microsoft (or reuse Clerk dev keys on `*.vercel.app` until a custom domain is ready). Copy the keys. (10 min, plus DNS)
2. Neon & Vercel: create a free Neon Postgres project in Singapore (`ap-southeast-1`, Postgres 18) and import the GitHub repo in Vercel (Hobby or Pro). (5 min)
3. Vercel: set the env vars for Production and Preview (table below). (5 min)
4. GitHub: add `DATABASE_URL_MIGRATE` to the `production` environment, run the **Migrate** workflow. (3 min)
5. Deploy `main`, sign in, create your organisation on `/onboarding`. (3 min)
6. Smoke tests (below), then branch protection if it isn't on yet. (5 min)
7. Later, after IT approval: Azure DevOps token in Settings.

The rest of this page is the detail for each step.

---

## 1. Clerk

Two instances, never sharing keys: **Development** (your machine, `pnpm e2e:live`) and **Production** (the live
site). Preview deployments run in mock mode and need no Clerk at all.

For **each** instance, in the Clerk dashboard:

- **Organizations:** Configure → Organizations → enable. Leave "allow personal accounts" off: the app needs an
  active organisation (no organisation sends you to `/onboarding`).
- **Sign-up:** Configure → Restrictions → sign-up mode **Open** (in-app `/sign-up`). **Restricted** (invite-only) remains an option if a private production deployment needs invited emails only.
- **Sign-in methods:** Email address (with password or email code) and **Microsoft**.
  - Development uses Clerk's shared Microsoft credentials; nothing to set up.
  - Production needs your own Microsoft Entra app registration (client ID and secret) entered in Clerk → SSO
    connections → Microsoft. Creating it in the company tenant may need IT.
- **Paths:** sign-in URL `/sign-in` (`NEXT_PUBLIC_CLERK_SIGN_IN_URL`), sign-up URL `/sign-up` (`NEXT_PUBLIC_CLERK_SIGN_UP_URL`). After sign-in or sign-up, the app itself redirects to `/onboarding` when needed.
- **Keys:** API keys → copy `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (`pk_test_…` / `pk_live_…`) and
  `CLERK_SECRET_KEY` (`sk_test_…` / `sk_live_…`).

**Production instance only:** Clerk requires a domain you own (not `*.vercel.app`). Add the DNS records Clerk
lists (Domains page) and wait for them to verify. Point the same domain at Vercel (step 3).

**Test user for `pnpm e2e:live`** (development instance only): Users → create a user with email + password
(or invite them first if sign-up is Restricted), add them to a test organisation, and put the credentials in your
`.env.local` as `CLERK_TEST_USER_EMAIL` / `CLERK_TEST_USER_PASSWORD`. Never set these on Vercel.

## 2. Postgres

Recommended: **Neon** (free tier in your existing Neon account or via the Vercel Marketplace). `ap-south-1` (Mumbai) is currently unavailable in Neon's AWS region picker, so use **AWS Asia Pacific 1 (Singapore, `ap-southeast-1`)** to sit next to the Vercel functions (`vercel.json` pins them to `sin1`, Singapore).

- The integration adds `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct) to the project. The app uses
  `DATABASE_URL` (pooled). Migrations use the **unpooled** one.
- Connect it to **Production only**. Preview deployments run in mock mode and must never see production data.
  If the integration offers a database branch per preview, turn it off.
- **Backups:** the standard is daily backups kept 30 days, with a restore tested every quarter
  (`docs/engineering-standards.md` §9). Check the restore window of the Neon plan you pick; the free plan's is
  shorter than 30 days.

Any Postgres 15+ works if IT wants another host: set `DATABASE_URL` to its connection string.

## 3. Vercel project

1. Add New → Project → import the GitHub repository. Framework: Next.js (detected). Leave the build command as
   `pnpm build` and the install command as the default (`pnpm install`).
2. Region: `vercel.json` sets `sin1` (Singapore) to stay co-located with Neon `ap-southeast-1`. Change it there if the database is elsewhere; keep the two together.
3. Domains: add your domain (the same one Clerk production uses) and set the DNS records Vercel shows.
4. Environment variables (Settings → Environment Variables). Generate the secrets on your machine:

   ```sh
   openssl rand -hex 32      # CRON_SECRET
   openssl rand -base64 32   # TOKEN_ENCRYPTION_KEY
   ```

   Keep a copy of both in your password manager. Changing `TOKEN_ENCRYPTION_KEY` makes stored Azure DevOps tokens
   unreadable (you re-enter the token).

| Variable | Production | Preview | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_APP_MODE` | `live` | `mock` | Previews are mock-only demos (engineering standards §7). |
| `APP_ENV` | `production` | (unset) | Stops mock mode from ever starting in production. |
| `DATABASE_URL` | from Neon (pooled) | (unset) | |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `pk_live_…` | (unset) | |
| `CLERK_SECRET_KEY` | `sk_live_…` | (unset) | Mark as Sensitive. |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | `/sign-in` | (unset) | Optional; this is the default. |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | `/sign-up` | (unset) | Optional; this is the default. |
| `CRON_SECRET` | generated | (unset) | Vercel Cron sends it as `Authorization: Bearer …`. Sensitive. |
| `TOKEN_ENCRYPTION_KEY` | generated | (unset) | Sensitive. |
| `APP_TIMEZONE` | `Asia/Kolkata` | `Asia/Kolkata` | Optional; this is the default. |
| `APP_TODAY` | never | optional (`2026-11-10`) | Pins "today" so the mock November data looks right. |
| `NEXT_PUBLIC_MOCK_SCENARIO` | never | optional | `default`, `empty`, `error` or `slow`. |
| `CLERK_TEST_USER_*` | never | never | Local `.env.local` only. |

`.env.example` explains each variable; `src/env.ts` validates them and the app refuses to start when a required
one is missing. `NEXT_PUBLIC_*` values are baked in at build time: change one, then redeploy.

## 4. Migrations

**Decision: migrations run as a separate GitHub Actions job, not in the Vercel build.** Running them in the build
would run them on every build (previews and redeploys too), in parallel when two builds overlap, and could leave a
migration applied while the build that needed it failed. The separate job runs once, one at a time, and never
from a preview.

- `.github/workflows/migrate.yml` runs `pnpm db:migrate` (drizzle-kit: applies the not-yet-applied files in
  `drizzle/` in order and records them; re-running it does nothing). It runs on every push to `main` that changes
  `drizzle/`, and by hand from Actions → Migrate → Run workflow.
- Setup: GitHub → Settings → Environments → New environment `production` → secret `DATABASE_URL_MIGRATE` = the
  Neon **unpooled** URL. Until that secret exists the job skips itself.
- **First time:** run the workflow by hand before the first production deploy. (Or from your machine:
  `DATABASE_URL='<unpooled url>' pnpm db:migrate`.)
- **Order:** migrations are forward-only and written so the old app keeps working on the new schema (a destructive
  change goes in two releases: stop using, then remove; engineering standards §2). The job (well under a minute)
  normally finishes before Vercel's production build (a few minutes). For a migration that the new code needs
  before it can serve, run the workflow by hand and wait for it to pass before merging.
- Never edit a merged migration; a fix is a new one (`pnpm db:generate`).

## 5. First organisation

1. Open the production URL and sign in with your invited account.
2. You land on `/onboarding` ("Create your team"): create the organisation. The app creates its own row on the
   first request after that.
3. Gap to know about: there is no first-run team setup yet (design doc §16.4, parked), so a new organisation has no
   team, people or holidays. Until that screen exists the live app is empty; decide with the build plan how the
   first team gets in (setup screen, Excel import, or a one-off seed linked to your Clerk organisation id).

Don't run `pnpm db:seed` against production: it writes the demo organisation, which isn't linked to your Clerk
organisation.

## 6. Crons

`vercel.json` schedules the daily snapshot route on Vercel, while `.github/workflows/cron-fallback.yml` polls Azure DevOps every 5 minutes for Vercel Hobby compatibility. Vercel calls its cron with GET and `Authorization: Bearer $CRON_SECRET`, which is what the routes check.

| Route | Schedule (UTC) | Local time | Runner | What |
|---|---|---|---|---|
| `/api/cron/snapshot` | `0 19 * * *` | 00:30 Asia/Kolkata | Vercel Cron (`vercel.json`) | Stores yesterday's figures per person (history). |
| `/api/cron/azure-devops-sync` | `*/5 * * * *` | every 5 min | GitHub Actions (`cron-fallback.yml`) | Read-only Azure DevOps poll. Does nothing until a team connects. |

- **Plan:** Vercel Hobby runs crons at most once a day and fires them anywhere within the scheduled hour; the snapshot is set at 00:30 IST so even that stays after midnight. The 5-minute sync runs via `.github/workflows/cron-fallback.yml` (set repository secret `CRON_SECRET` and repository variable `APP_URL` to the production URL with no trailing slash). If upgrading to Vercel Pro later, move `*/5 * * * *` back into `vercel.json` and comment out `schedule:` in `cron-fallback.yml`. GitHub's schedules can run a few minutes late, which is fine for a sync that only fetches changed items.
- Check runs under Vercel project → Settings → Cron Jobs (each job has a **Run** button) and in the function logs.

## 7. Azure DevOps personal access token

Only after IT approves live sync (design doc §8.1, §16.2). Until then the app runs on CSV/Excel import.

- Create it in Azure DevOps → User settings → Personal access tokens:
  - **Organisation:** your organisation only (never "All accessible organizations").
  - **Scope:** Custom defined → **Work Items: Read** for stage 1a (read-only sync). Stage 1b (write-back) needs
    **Read & write**; create a new token then.
  - **Expiry:** the shortest you accept, at most 90 days. Note the date: the app asks for it (a token can't
    report its own expiry) and warns 14 days ahead.
- Enter it in the app's Settings (Azure DevOps connection) with the organisation URL, project and area path. It is
  stored encrypted with `TOKEN_ENCRYPTION_KEY`, never sent to the browser and never logged.
- Your organisation's policies apply as they are: PAT allow-lists, maximum lifespan, IP / Conditional Access. If
  Conditional Access blocks calls from Vercel's IPs, the sync will fail with an auth error; raise it with IT.

## 8. Branch protection

Set it on `main` before anyone else touches the repo: see `docs/contributing.md`, "GitHub settings". Require the
**CI** check, one approval, no force pushes. Add the `production` environment's required reviewers if you want the
Migrate job to wait for approval.

## 9. Smoke tests after every production deploy

```sh
APP=https://your-domain
curl -s -o /dev/null -w '%{http_code}\n' "$APP/api/cron/snapshot"                     # 401 (no secret)
curl -s -H "Authorization: Bearer $CRON_SECRET" "$APP/api/cron/snapshot"               # 200 with counts
curl -s -H "Authorization: Bearer $CRON_SECRET" "$APP/api/cron/azure-devops-sync"      # 200 with counts
```

Then in a browser:

- [ ] Signed out, `/` redirects to `/sign-in`; email and Microsoft sign-in both work.
- [ ] Overview, Timeline, People and Work items load with no error and no "Mock data" pill.
- [ ] Vercel → Logs: no errors; each log line carries a request id; no secrets in logs.
- [ ] Vercel → Cron Jobs lists both jobs; after 00:30 IST the snapshot run returned 200.
- [ ] (after the token is set) Settings shows the last sync time moving every 5 minutes.

Before a release, also run `pnpm e2e:live` on your machine against the Clerk development instance.

## 10. Rollback

- **App:** Vercel → Deployments → pick the last good production deployment → **Instant Rollback** (or Promote).
  Takes seconds, no rebuild. Then revert the bad commit on `main` with a PR.
- **Database:** migrations don't roll back. Because they are forward-only and backward-compatible, the previous app
  version runs on the current schema. If a migration damaged data, restore with Neon's point-in-time restore to a
  new branch, check it, then switch `DATABASE_URL`; write a fix-forward migration for the schema.
- Anything that showed wrong numbers or lost data gets an incident note in `docs/incidents/`
  (engineering standards §9).
