# Team Capacity Planner — Design

*Working name. Date: 2026-11-30. Status: draft for approval.*

## 1. Intent and why

A tech lead currently plans day-to-day allocation and bandwidth for a team of ~11 in an Excel workbook (`DeveloperCapacityLeaveTracker.xlsx`): a people list, one row per person × work item with start/end dates and allocation %, a leave register, a holiday list, a monthly dashboard and a day-by-day availability calendar. Every row is an Azure DevOps work item, copied in by hand. A new file is made each month.

The workbook works, but it hides the things a lead most needs to see, and it can't grow beyond one person:

- **Daily overload is invisible.** Monthly sums hide days at 150–200% (one person had overlapping tasks on 6 and 12–13 Nov at 150% and 200%, but the dashboard showed 57.5%).
- **Work is counted on leave days** (assignment spans include approved leave).
- **Status is ignored** in totals (Completed / Cancelled / blank all count).
- **Real effort lives in free-text notes** ("given 8 days", "saying 6 days") and backlog items without dates are invisible.
- **Duplicate data entry**: everything already exists in Azure DevOps.
- **No history**: a new copy per month; no cross-month view.

The product replaces the workbook with a web app that answers, at a glance:

1. **Who can take this?** — free capacity by person and skill, looking ahead.
2. **Is anyone overloaded?** — day-by-day, not monthly averages.
3. **What do I tell my manager?** — team capacity/utilisation for any period.
4. **Is everyone on track?** — items overdue or at risk, based on dates, state, leave and load.

…and lets the lead **plan in it** (assign, reschedule) with changes flowing back to Azure DevOps.

## 2. Users and rollout stages

| Stage | Who | What must exist |
|---|---|---|
| 1a | The lead (single user, one team; team members don't log in) | Calculation engine, manual entry, Excel import, all four views, **read-only Azure DevOps sync** (lead's personal access token, polled every 5 minutes; decided by the lead), CSV import as fallback. Runs fully in mock mode without any live service. Synced items' dates, state and assignee are read-only in the app |
| 1b | Same | Write-back of dates and assignee, conflict handling, optional webhooks |
| 2 | Other tech leads in the same company | Multiple teams, sign-in for several users, roles |
| 3 | Other companies (SaaS) | Self sign-up, Jira, CSV import, billing |

The data model is multi-organisation and multi-team **from stage 1**; only the UI and sign-up are single-user in stage 1.

**Any domain, not only software.** Nothing in the model is dev-specific: "developer" → *person*, "user story" → *work item*, skills are a per-team list, working week and holidays are per team.

## 3. Goals, non-goals, anti-goals

**Goals**
- Replace the lead's Excel completely for stage 1, with the same or less effort per day.
- Correct day-level load maths (fixes every calculation bug listed in §1).
- Ticket is the source of truth for imported items; no double entry.
- Planning actions in the app write back to Azure DevOps.

**Non-goals (for now)**
- Hours as a planning unit (days now; hours later — see §5.1).
- Time tracking / timesheets / actual hours worked.
- Replacing Azure DevOps or Jira as a task tracker (no boards, comments, sprints).
- Leave approval workflow (leave is recorded with a status; approval happens elsewhere).
- Payroll, billing of clients, HR records.

**Anti-goals (would make it a failure even if it works)**
- The lead has to type the same thing in the app and in Azure DevOps.
- A sync silently overwrites what the lead planned, or the app silently changes tickets.
- Numbers that disagree between views (e.g., team total ≠ sum of people — a bug in the current sheet).
- Dev-specific wording or assumptions baked into the core, blocking other domains.

## 4. Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| **A. One full-stack web app** — Next.js + TypeScript, Postgres, background sync worker in the same codebase | One codebase in React (the lead's strength); fastest to a usable stage 1; worker may later be split out at SaaS scale | **Chosen** by the lead |
| B. Separate React frontend + Spring Boot/Node backend + queue | Cleanest for a big integration SaaS; ~2× setup and operating effort before any value | Not chosen |
| C. Azure DevOps extension / Jira app | Easy distribution, but locks the product to one tracker; conflicts with manual entry and any-domain goal | Dropped |

## 5. Core concepts

### 5.1 Units
- Planning unit is the **day**. Half-days are supported everywhere (allocation 50%, half-day leave).
- Store effort/capacity as decimal **day units** (e.g., `0.5`). Each team has an `hoursPerDay` setting (default 8) stored now and unused in the UI until hours are introduced, so hours later is a display/settings change, not a migration.

### 5.2 Entities

- **Organisation** — tenant. Every row below belongs to exactly one organisation.
- **Team** — belongs to an organisation. Settings: working week (which weekdays are working days; default Mon–Fri, must support e.g. Sun–Thu), holiday calendar, `hoursPerDay`, skills list.
- **Holiday calendar** — named list of dated holidays (date, name, optional half-day). A team uses one calendar; calendars can be shared across teams.
- **Person** — name, email (optional in stage 1), role/title, skills (from the team's list), active flag, capacity % (default 100%, for part-time), external identities (Azure DevOps / Jira user, used for assignee mapping). Belongs to one team in stage 1 (model allows many later).
- **Work item** — title, type (free text from source: User Story, Bug, Task…), source (`manual` | `azure_devops` | `jira` | `csv`), external id + URL, raw state + state category, start date, end date, optional estimate (days), skill tags (optional), notes, project/area. Items without dates are allowed — they form the **backlog** (replaces the dateless rows and the untitled "next up" notes column in the sheet).
- **Allocation** — person × work item × load mode (*effort-based* when effort is known, else *flat %*; see §6) and an optional pinned allocation % (0–100+, half-day steps typical). Defaults to the work item's dates; may override start/end for that person (e.g., one person does the DB part on 17–19 Nov). One work item can have several allocations (the sheet already splits one story across two people).
- **Leave** — person, from, to, half-day flag on first/last day, type (configurable list; default Annual, Sick, Casual, Unpaid, Comp Off, Other), status (Pending, Approved, Rejected), note.
- **Integration connection** — per organisation: provider, credentials reference, which projects/area paths/queries to sync, field mapping, last sync time, error log.

### 5.3 State categories
Imported items show the tracker's **exact state name** (e.g., New / Active / Resolved / Closed or custom). Each state maps to one category used in all maths:

| Category | Counts toward load? | Example ADO states |
|---|---|---|
| Not started | Yes | New, Proposed |
| In progress | Yes | Active, Committed |
| Done | No | Resolved, Closed, Done |
| Removed | No | Removed |

Mapping comes from the tracker where available (Azure DevOps and Jira both expose state categories) and is editable per organisation. Manual items use a default state list in the same four categories.

## 6. Calculations (single source for every view)

For a team, person, day *d*:

- **Working day**: *d* is in the team's working week and not a full holiday. Half holiday = 0.5.
- **Available (person, d)** = working-day value × person capacity % − approved leave on *d* (full = 1, half = 0.5), floored at 0.
- **Load (person, d)** = sum of the daily load of each of the person's allocations whose date range covers *d* and whose work item is *Not started* or *In progress*. Load is only counted on days where the person is available > 0 (no work counted on leave, weekends or holidays).
- **Daily load of one allocation — effort-based (decided by the lead):**
  - If the item has effort data (Azure DevOps Remaining Work, or an estimate set in the app), daily load = remaining effort ÷ the person's available days from max(today, start) to end. Example: 8 days of work on a 12-available-day window → ≈0.67 per day, not 1.0.
  - If remaining effort is more than the available days left, the daily load goes above 1.0, so the person shows as overloaded and the item as at risk.
  - With no effort data, daily load = the flat allocation % (default 100%), as in the Excel today.
  - The lead can override either way per item (pin a %, or set an estimate).
  - Effort in hours is converted using the team's `hoursPerDay`.
  - Past days are not recomputed; they come from snapshots (below).
- **Overloaded day**: load > available. **Free capacity (person, d)** = max(0, available − load).
- **Period figures** (any date range, not just a month): sums of the daily values above. Team figures = sum of person figures, so team totals always equal the sum of rows.
- **Utilisation** = load ÷ available for the period.
- **Pending leave** is not subtracted, but shown as *tentative* on calendars and as a warning on affected items.
- **Duplicate/overlapping leave** for the same person and day counts once.
- **History.** Figures for a past period must not change when a ticket is edited later (otherwise "what was utilisation in November" keeps moving). Each night the app stores a **daily snapshot** per person: available, load, leave, overloaded flag, and the items counted. Past periods in Reports and trends read snapshots; today and the future are computed live. This replaces "a new Excel copy per month".

**On-track status per work item** (rules can be tuned later; estimate is optional):
- **Overdue** — end date < today and category not Done/Removed.
- **At risk** — any of: end date within N working days (default 2) and still Not started; an allocated person has approved/pending leave inside the item's window; an allocated person is overloaded on any day inside the window; an estimate exists and the allocated free days remaining before the end date < estimate remaining.
- **On track** — otherwise.
- **No dates** — shown in backlog, not scored.

## 7. Screens

1. **Home** — four panels matching the four questions: overloaded people (next 2 weeks), items overdue/at risk, who's free (next 2 weeks, filterable by skill), team utilisation for the current month with a period picker.
2. **Timeline** — people × days grid (default: current + next 3 weeks; scroll any range). Cells show load colour (free / partly / full / over), leave, holidays, weekends — each visually distinct. Click a cell → that person's items that day. **Drag** an allocation bar to move dates; **drop** a backlog item onto a person to assign. These actions write back (§8).
3. **Work items** — table with filters (person, state, source, on-track status, dateless backlog); inline edit of dates, allocations, estimate, notes; link out to the ticket.
4. **People** — list and profile: skills, capacity %, leave, current/next work, utilisation trend.
5. **Leave & holidays** — leave register (with half-days) and holiday calendars.
6. **Reports** — period summary per team and person (capacity, leave, load, utilisation, overdue items), exportable to Excel/CSV/PDF for sharing with a manager.
7. **Settings** — team working week, skills, state mapping, leave types, integrations.

## 8. Integrations

### 8.1 Azure DevOps (stage 1, two-way)
- **Scope** chosen in settings: organisation URL, project(s), area path and/or a saved query.
- **Which items (stage 1): Tasks only.** Only Azure DevOps work items of type *Task* are planned with and count toward load. Each task's parent (User Story / Bug) is read for context only (title, id, link shown on the task) and never counted, so work is not double-counted. Which work item types to sync becomes a per-connection setting later ("later we'll see").
- **Read**: work item id, URL, title, type, state, assigned to, start and end dates, area/iteration, parent link, and — when filled — Original Estimate, Remaining Work and Completed Work (`Microsoft.VSTS.Scheduling.*`; these have no fixed unit, so the connection setting says hours or days).
- **Date fields are configurable, not hard-coded.** For Tasks the standard schedule fields are Start Date (`Microsoft.VSTS.Scheduling.StartDate`) and Finish Date (`Microsoft.VSTS.Scheduling.FinishDate`); Target Date is normally a Feature/Epic field and Due Date is process-specific. Not every process shows Start/Finish Date on the Task form, and organisations customise. Default mapping: Start Date + Finish Date; the connection setup lets the lead pick other fields. **Fallback** when a task has no dates: use its Iteration's start/end dates, marked "dates from sprint". Setup step 1 is to inspect one real task from the lead's project and confirm which fields hold the dates.
- **Assignees outside the team** (tasks assigned to someone not in the app's people list) are listed in a "not in your team" bucket, not counted, with a one-click "add person".
- **Identity mapping**: Settings maps each person to their Azure DevOps identity (matched automatically by email/display name, editable).
- **Freshness (decided by the lead: approach 1)**: from stage **1a** the app **polls** (read-only in 1a; write-back added in 1b). Every 5 minutes, plus a manual "Sync now", a WIQL query fetches Tasks in the configured area path with `System.ChangedDate` after the last sync, then `workitemsbatch` loads their fields (≤200 ids per call). No webhooks, no public URL, no admin setup. The sync code is written so Azure DevOps service hooks (`workitem.updated`) can be added later as a faster trigger; the sweep stays as the safety net.
- **Write back** (from app actions): **start date, end date (the mapped fields) and assigned to only.** State is read-only in the app for synced items and is changed in Azure DevOps (decided by the lead). Remaining Work is also read-only (updated in Azure DevOps after standup). Writes go through the API immediately; on failure the change is kept locally, marked "not synced", and shown to the lead with a retry.
- **Ownership of fields**: ticket owns title, type, state, dates, assignee, Original/Remaining/Completed Work. App owns load mode and pinned allocation %, per-person date overrides, app-only estimate (used only when the ticket has no effort data), skills tags, notes.
- **Conflicts**: if the ticket changed since the app last read it, the ticket wins and the app shows what changed; the lead's pending edit is offered for re-apply. Never silent.
- **Assignee mapping**: a Task has one "Assigned To". On import it creates a 100% allocation for the mapped person (the lead can change the %). Reassigning in the app updates the task's Assigned To. Unassigned tasks land in the backlog. Adding a second person to a synced task is not allowed in stage 1 (split work is a second task in Azure DevOps); manual items may have several people.
- **Auth (decided by the lead: approach 1)**: stage 1a uses the lead's own **personal access token** (the lead enters its expiry date, since a PAT can't read its own), organisation-scoped (never global; Microsoft is retiring global PATs), with only the **Work Items (Read & write)** scope, the shortest expiry the lead accepts (e.g., 90 days), stored encrypted server-side and never sent to the browser or logged. The app warns 14 days before expiry and stops syncing cleanly if the token is revoked or expires. Write-backs use a JSON Patch `test` on `/rev` so a stale write is rejected rather than overwriting. Stage 2+ switches to Microsoft Entra ID OAuth (the legacy Azure DevOps OAuth accepts no new apps); the sync code is unchanged, only token acquisition changes.
- **Organisation policies**: the app does not change any Azure DevOps setting or policy; it acts only as the lead, with the lead's permissions, through the documented REST API. It must work within whatever the organisation enforces: PAT creation restricted to an allow-list, maximum PAT lifespan, no full-scoped or global PATs, automatic revocation of leaked PATs, and Conditional Access / IP restrictions (the app must call Azure DevOps from a network the organisation allows, e.g., the lead's machine or company infrastructure). **Must be cleared with company IT before live sync** (health-insurance data); until then stage 1a runs on CSV export.

### 8.2 Excel import (stage 1)
One-time import of the existing workbook: Resources → people, Leaves → leave, Holidays → holidays. The Assignments rows are User Stories/Bugs, which stage-1 sync does not plan with (Tasks only), so importing them is **optional**: if chosen, they come in as manual items (id/URL kept from the cell hyperlink) for teams or periods not yet synced; the preview warns that they may overlap synced tasks. Show a preview with problems flagged (rows without dates go to backlog; names not in Resources; people missing role/active flag; duplicate leave).

### 8.3 Later
- **Jira** (stage 3): same model; Jira status categories map to §5.3; Start/Due date fields configurable.
- **CSV import** (stage 3): generic mapping screen for teams on any tool.
- Other trackers via the same connector interface.

## 9. Accounts, tenancy, security
- Sign-in is **Clerk** (decided by the lead), with Clerk Organizations mapped one-to-one to the app's organisations; email and Microsoft sign-in. Stage 1: one user (the lead), one organisation, one team; team members do **not** log in; Clerk sign-up is restricted to invited emails. Stage 2 adds members and roles through Clerk Organizations. Clerk holds user identities (names, emails) outside the company: include it in the IT check.
- Every table carries `organisation_id`; all queries are scoped by it from day one.
- Roles introduced in stage 2: Owner, Lead (edits their teams), Viewer.
- Integration credentials encrypted at rest; audit log of every write-back to an external tracker.
- Leave type and reason can be personal (e.g., sick). Once others can see the app (stage 2+), Viewers see only "on leave", not the type or reason. Matters for SaaS under privacy law (e.g., India's DPDP Act).

## 10. Technology (approach A)
- Next.js (App Router) + TypeScript, server-side API in the same app.
- UI: **shadcn/ui** components on **Tailwind CSS** (decided by the lead), themed with the canvas colours; light/dark/system via `next-themes`.
- Postgres. ORM choice left to the builder.
- Background jobs for sync (webhook intake, reconcile sweep, write-back retries) inside the same codebase.
- Hosting is **left open** pending the IT check: a managed platform (e.g., Vercel + managed Postgres) for personal/SaaS use, or company infrastructure if IT requires data to stay in-house.

## 11. Decided by the lead
- Product for the lead first, then other leads, then SaaS.
- Input: manual entry **and** import (Azure DevOps first; Jira and others later).
- Any domain, not only software teams.
- Days now, hours later.
- The app must answer all four questions (§1), including on-track.
- On-track information comes from the ticket (updated after standup); the app reflects it.
- Tasks have start and end dates; state mirrors Azure DevOps exactly.
- Two-way sync: planning in the app writes back to Azure DevOps.
- Approach A (one full-stack web app).
- Auth: Clerk. UI: shadcn/ui with Tailwind.
- **Mock mode** (decided by the lead): one env var, `NEXT_PUBLIC_APP_MODE=mock`, runs the app with no live data (in-memory seeded data, mock user, MSW for API scenarios), for testing and demos; never allowed in production.
- **Linting and tests are mandatory before any push** (decided by the lead): pre-push hook plus CI and branch protection.
- **Design and code stay in sync** (decided by the lead): one source of truth per layer. Tokens (`design/tokens.json`) sync both ways through a Design System artifact; components flow code → canvas; screens flow canvas → implementation PRs, with "As built" screenshots published back to the canvas. Runs on demand and as a daily scheduled task.
- Code follows `docs/engineering-standards.md` (server, database, integrations, logging, performance, releases) and the team's React coding standards: `docs/react-coding-standards.md` (react-query for all client data access, react-hook-form, feature folders, kebab-case files, ≤ 300-line components).
- Stage 1 plans with Azure DevOps **Tasks only**; other levels decided later.
- Azure DevOps connection, stage 1b: personal access token + polling (approach 1); Entra ID sign-in from stage 2.
- Team members do not log in during stage 1.
- Write-back is limited to dates and assignee; state (and Remaining Work) is changed in Azure DevOps.
- Load is effort-based when effort is known (Remaining Work or an estimate), flat % otherwise (§6).

## 12. Proposals made in this document (lead to confirm)
- Parent stories shown as context on tasks, never counted (§8.1).
- Date-field mapping with sprint-date fallback; non-team assignees in their own bucket (§8.1).
- Daily snapshots for history (§6); stage 1 split into 1a (no Azure DevOps dependency) and 1b (§2).
- One person per synced task in stage 1; Excel assignment rows import as optional manual items (§8.1, §8.2).
- Decimal day units with stored `hoursPerDay` (§5.1).
- State categories and their effect on load (§5.3).
- Load only counted on available days; pending leave as tentative (§6).
- On-track rules and the 2-day threshold (§6).
- Field ownership and "ticket wins, never silent" conflict rule (§8.1).
- Assignee mapping rule (§8.1).
- Excel import as part of stage 1 (§8.2).

## 13. Left to the builder
- ORM, charting library, job runner.
- Exact colours and layout within the screens in §7.
- Reconcile interval, retry/backoff policy.
- Test strategy (calculation engine in §6 must have thorough unit tests, including every bug case in §1).

## 14. Considered and declined
- **Standup mode** (updating state/dates/remaining work in the app during standup, written back to Azure DevOps). Declined for now: state stays in Azure DevOps; the app writes back only dates and assignee.

## 15. Prior art to look at
Resource-scheduling tools such as Float, Runn and Resource Guru cover people × days scheduling and leave. Worth a look for the timeline interaction and to sharpen the differentiation: tight two-way tracker sync (Azure DevOps + Jira), day-level overload against real tickets, and per-team working weeks/holidays.

## 16. Decide later (raised 2026-11-30, parked by the lead)
1. **Product ownership:** check the employment contract's IP and outside-business clauses before building a product to sell; this decides whose product it is and whether real company data can be used.
2. **IT and data approval:** personal access token use, where the app and database may be hosted, whether work item titles are confidential, Clerk storing names and emails outside the company.
3. **Deployment:** hosting, production database and backups, nightly snapshot schedule, preview deployments (mock mode), environment setup. Not yet a task in the stage 1a plan.
4. **First-run setup for a new team:** guided start (team, working week, holidays, import or add people, optional Azure DevOps) and empty states on every screen.
5. **Installable app:** PWA (manifest, icons, full-screen) vs native app.
6. **Full data export:** everything as one workbook, not just one report period.
7. **Notifications:** morning summary by email or Microsoft Teams.
8. **Next plans:** stage 1b build plan (live Azure DevOps sync, token setup, conflicts); design for stage 2 (members, roles) and stage 3 (Jira, sign-up, billing).
9. **SaaS business:** name and domain, terms, privacy policy, India's DPDP Act, customer data-processing terms, pricing.
10. **Success measures:** e.g. weekly planning time vs Excel, overloads caught before they happen.
