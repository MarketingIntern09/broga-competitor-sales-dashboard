# Competitor Sales Tracker (TEDUH) · Broga and Subang Bestari

A daily tracker of competitor property sales, read from TEDUH (teduh.kpkt.gov.my, the government's public portal for private housing projects). GitHub collects the numbers every morning, saves them in this repo, and shows them on a web page. No laptop needs to be on.

- **Live page:** https://marketingintern09.github.io/broga-competitor-sales-dashboard/ (GitHub Pages, branch `main`, folder `/`)
- **Built for:** Newfields' Broga and Subang Bestari developments, on one shared page. Pick the development in the **Project development** list under the title (`?dev=Subang%20Bestari` opens Subang Bestari directly; the page remembers the last choice in each browser). Each development has its own Excel workbook. New competitor projects, and new developments, are added from the page itself: see "Adding a competitor project" below.

**Note for Claude:** read this file first. To add a competitor, ask the user which development it is for and confirm the project name and TEDUH ID; do not guess project names, TEDUH IDs or unit groups.

## Adding a competitor project

### From the dashboard (the normal way)

1. Open the dashboard, pick the development, and press **+ Add competitor project** (on an empty development: **+ Add the first competitor project**).
2. Choose the **Project development**. For a brand-new development choose **+ New development…** and type its name.
3. Type the **TEDUH project ID** (the end of the project's TEDUH link, e.g. `20094-4`) and press **Check on TEDUH**. The page shows TEDUH's project name, unit count and groups, so a wrong ID is caught before saving.
4. Type the **project name** as it should appear on the dashboard and in Excel. Keep it the same forever: history is matched by this name.
5. Press **Save for everyone**. GitHub opens with the request filled in; press **Create**.

Within a few minutes the "Add competitor project" job (`.github/workflows/add-project.yml`, script `scripts/apply_add_project.mjs`):
- checks that the person is the repo owner or a collaborator, that the ID works on TEDUH, and that the name and ID are not already used;
- adds the project to `data/projects.json` (and the development, if new), with TEDUH's unit count as the total (the whole project is compared);
- collects today's TEDUH numbers for that project only (other projects keep today's record);
- starts the Excel refresh: the development's `<Development>_Weekly_Tracking.xlsx` is rebuilt and uploaded to SharePoint;
- comments on the request saying what was done (or why not) and closes it.

Reload the dashboard afterwards. Weekly movement starts once there is a week of daily records. Add land area, BUA and prices with **Edit property details** → **Save for everyone**.

**New development:** it appears in the Project development list and gets its own `<Name>_Weekly_Tracking.xlsx` (spaces become `_`), saved next to the others in the Marketing library folder `03_Outputs/TEDUH Excel Files`.

**Not possible from the form:** projects whose units must be split into batches or layouts (like Springvale or M Legasi), changing a project, renaming a development. Ask Claude for these (edit `data/projects.json`, see below).

### By hand (fallback)

All competitor projects are in **one file: `data/projects.json`**. The collector, the page and the Excel scripts all read it. On GitHub: open the file, click the pencil, add a line to `projects` (and the name to `developments` for a new development), "Commit changes":

```json
{ "development": "Subang Bestari", "project": "Project name as it should appear", "id": "12345-6", "total": 120 }
```

| Field | What to put |
|---|---|
| `development` | Exactly as written in `developments` at the top of the file |
| `project` | The name shown on the page and in Excel. Keep it the same forever: history is matched by this name |
| `id` | The TEDUH project ID, the end of `https://teduh.kpkt.gov.my/api/unit-projek-swasta/<id>`. Open that link to check it shows the right project |
| `total` | Number of units being compared (for a whole project, TEDUH's unit count) |
| `type`, `groups` | Only for projects whose units must be split into batches or layouts (see the Broga examples and `scripts/collect_teduh.mjs`). Leave them out for a normal project |

A project added by hand appears after the next daily collection (08:30). Until a development has projects, its page says "No projects yet" and no workbook is built for it.

## Removing a competitor project

Click the project's **ⓘ**, press **Remove project**, then **OK**. The "Remove competitor project" job (`.github/workflows/remove-project.yml`, script `scripts/apply_remove_project.mjs`) checks that the person is the repo owner or a collaborator, then:

- removes the project from `data/projects.json`, its daily records from `data/teduh-history.json`, its unit prices from `data/teduh-unit-prices.json`, and any saved details or release ranges;
- removes its development from the list if no projects are left (never Broga). That development's old `<Development>_Weekly_Tracking.xlsx` is **not** deleted from SharePoint: delete it there by hand;
- starts the Excel refresh, comments on the request and closes it.

The original Broga projects built into `index.html` have no Remove button: removing one needs a code change. To undo a removal, revert the job's commit on GitHub.

## GitHub key (send changes without opening GitHub)

Without a key, Add, Remove, Save for everyone and Confirm release open GitHub with the request filled in, and you press **Create**. With a key, the page sends the request itself and (for Remove) waits for the result.

Press **Connect GitHub key** in the toolbar and follow the steps: a classic GitHub token with the `public_repo` scope, from a repo owner or collaborator account. The page checks the account can push to this repo before saving it. The key is stored only in that browser's local storage, never in the repo: do not save it on a shared computer. Remove it from the same box, or delete the token on GitHub.

## Checklist after an update (where to check the Excel)

**All Excel files are in ONE SharePoint folder:** Marketing library (NF AI Workspace) › `03_Outputs` › `TEDUH Excel Files`, one file per development: `Broga_Weekly_Tracking.xlsx`, `Subang_Bestari_Weekly_Tracking.xlsx`, and so on (spaces become `_`). A new development appears there as a new file; no new folder is made. This is the file everyone opens. The dashboard's "Open weekly tracking workbook" button opens the Broga one.

After adding a project, saving details or changing code, check in this order. (A **Confirm release** does not start the Excel job: its change reaches the Excel at the next 09:00 run.)

1. **The request was applied.** For a dashboard save, the GitHub issue gets a comment starting "Applied" and is closed (usually within minutes, depending on how fast GitHub starts the job). A comment saying "Not applied" says why; nothing changed.
2. **The Excel job ran and uploaded.** GitHub › **Actions** › "Daily and Weekly Competitor Excel Refresh", newest run. A green tick is **not enough**: the upload step and the other-developments step may fail without turning the run red. Open the upload step's log and check it has `Uploaded <Development>_Weekly_Tracking.xlsx` and no `UPLOAD FAILED`, and look for yellow warning notes on the run page. A line `not built this run` for a development means it has no projects or no collected day yet.
3. **The file changed in SharePoint.** In `03_Outputs/TEDUH Excel Files` the file's "Modified" time is a few minutes ago. Check in the browser: the synced copy in File Explorer can lag behind for a while.
4. **The content is right.** Open the file: **Snapshot History** has today's row for the project, and the **month tab** (e.g. `Dec 2026`) shows it. The **Master View** has one column per Monday, so a project first collected mid-week appears there from the next Monday.
5. **The dashboard shows it.** Reload the page, choose the development in **Project development**, and find the project. After a code push GitHub Pages takes a short while to publish (check Actions › "pages build and deployment"); reload again if the old page shows.
6. **The numbers match TEDUH.** For 2–3 projects, open `https://teduh.kpkt.gov.my/api/unit-projek-swasta/<id>` and compare the sold count with the dashboard.

If step 2 is red or the upload line is missing, open the failed step's log and report the error to the repo owner. Do not re-run jobs over and over, and never print or change secrets.

## Working together (more than one person or Claude)

- **One shared code base:** this repo. Each person has a working copy (clone) on their laptop. Before every task run `git pull`; after a change the user has approved, commit and push to `main` (main is the live dashboard). Suggested (not a recorded rule): build bigger changes (layout, scripts, workflows) on a branch and agree them with the repo owner first.
- **Where to keep a clone:** in your own working folder in the SharePoint library (company policy: working files stay in the department library), e.g. your `02_Working` folder. Not in `03_Outputs`, which is for finished outputs. A clone holds no Excel: the workbooks are not kept in this repo, only in `03_Outputs/TEDUH Excel Files`.
- **Who looks after what:** Broga is looked after by the repo owner (MarketingIntern09), Subang Bestari by WilliamKhooNF (collaborator). Do not change another development's projects, data or Excel without that person's agreement.
- **Typing into the Excel is overwritten:** every Excel job run (daily 09:00, and after each Add project or Edit property details save) rebuilds the whole workbook, so cells typed by hand are lost. Make changes through the dashboard (**Edit property details**, **+ Add competitor project**, **Confirm release**).
- **What TEDUH has and what it does not:** per unit, the TEDUH feed this tracker reads gives the unit number, a sales status (`status` / `statusJualan`), Bumi quota (`kuota`, `kuotaBumi`), list price (`hargaJualan`) and the price in the signed SPA (`hargaSPJB`). Land area, built-up area, rebate and remarks are **not** on TEDUH: they come from site surveys, entered with **Edit property details**.
- **Collaborators only:** the dashboard's save buttons open a GitHub issue; the jobs act only on issues from the repo owner or a collaborator. Anyone else's request is skipped.
- **SharePoint key:** the upload uses GitHub secrets that only the repo owner manages. If the upload fails with an authentication error, tell the owner; do not try to fix secrets.
- **If the SharePoint folder is renamed or moved:** change `EXCEL_FOLDER` in `scripts/upload_to_onedrive.mjs` in the same go. The upload saves by folder path, so otherwise the job quietly creates the old folder again.

## How it works

| Time (Malaysia) | GitHub job (`.github/workflows/`) | What it does |
|---|---|---|
| 08:30 daily | `weekly-teduh-collection.yml` ("Daily TEDUH collection") | Runs `scripts/collect_teduh.mjs`, which reads each project in `data/projects.json` (both developments) from TEDUH and adds today's numbers to `data/teduh-history.json` and `data/teduh-unit-prices.json`, then commits them |
| 09:00 daily, and right after each "Save for everyone" | `weekly-excel-export.yml` ("Daily and Weekly Competitor Excel Refresh") | Builds the Excel workbooks per development from the files in `data/` and uploads the weekly ones, `Broga_Weekly_Tracking.xlsx` and one per other development that has projects (e.g. `Subang_Bestari_Weekly_Tracking.xlsx`), to SharePoint `03_Outputs/TEDUH Excel Files`. No workbook is committed to this repo (since 9 Dec 2026); each run also keeps all workbooks as a downloadable run artifact for 30 days. The upload is skipped (with a notice) when the SharePoint secrets are not set |
| When someone opens an issue titled `Confirm release: …` | `confirm-release.yml` | Records a developer's new batch of units in `data/scope-config.json` (repo owner or collaborators only) |
| When someone opens an issue titled `Add project: …` (the dashboard's "+ Add competitor project") | `add-project.yml` | Adds the project to `data/projects.json`, collects it from TEDUH and starts the Excel refresh (repo owner or collaborators only) |
| When someone opens an issue titled `Update details: …` | `update-details.yml` | Records property details in `data/property-details.json` (creating it on first use), then starts the Excel refresh so SharePoint is updated within a few minutes (repo owner or collaborators only; not yet tested since the repo moved) |
| Manual only | `test-teduh.yml` | Checks that GitHub can reach TEDUH |

The page (`index.html`) reads the files in `data/` and has a "Refresh from TEDUH" button. It first asks TEDUH directly; browsers often block that, so it then falls back to the latest `data/teduh-history.json` in this repo.

**TEDUH request URL:** `https://teduh.kpkt.gov.my/api/unit-projek-swasta/<project ID>`, for example `20094-4` = Balau Homes 2A. No key or login is needed. The project list with IDs is `data/projects.json` (see "Adding a competitor project"). Some projects need a `type` because their units come in batches or layouts (Springvale, M Legasi, Sapphire, Birchpark, Majestic Flora); the code for each type is in `scripts/collect_teduh.mjs`.

## Files

| Path | What it is |
|---|---|
| `index.html`, `manifest.webmanifest`, `icons/` | The dashboard page |
| `data/projects.json` | The competitor list for both developments (name, TEDUH ID, total, development) |
| `scripts/collect_teduh.mjs` | Daily collector; reads `data/projects.json` |
| `scripts/export_competitor_workbook.mjs`, `scripts/export_daily_weekly_reports.py` | Build the Excel workbooks for one development: `node scripts/export_competitor_workbook.mjs "Subang Bestari"` then `python scripts/export_daily_weekly_reports.py "Subang Bestari"` (no name = Broga) |
| `scripts/upload_to_onedrive.mjs` | Uploads the weekly workbooks to SharePoint (needs secrets): all developments to the Marketing library folder `03_Outputs/TEDUH Excel Files` (folder set in `EXCEL_FOLDER`) |
| `scripts/apply_release_confirmation.mjs`, `scripts/apply_details_update.mjs`, `scripts/apply_add_project.mjs` | Run by the issue jobs |
| `scripts/import_history_from_excel.py` | One-off import of older history from Excel |
| `data/teduh-history.json`, `data/teduh-unit-prices.json` | Daily history. Never overwrite or delete past days |
| `data/scope-config.json` | Confirmed unit ranges and batch releases |
| `data/teduh-reference.json` | Reference details per project |
| (not in the repo) `<Development>_Weekly_Tracking.xlsx` | Weekly workbook per development for management, rebuilt on every Excel job run and kept only in SharePoint `03_Outputs/TEDUH Excel Files` (other developments only once they have projects and history). Older versions: SharePoint version history, or the run artifacts in Actions (30 days) |

## Secrets (optional)

The SharePoint upload needs 4 GitHub Actions secrets: `MS_TENANT_ID`, `MS_CLIENT_ID`, `MS_CLIENT_SECRET`, `ONEDRIVE_DRIVE_ID` (the old `ONEDRIVE_FOLDER_PATH` is no longer used). They are stored only in this repo's settings, never in the files. Everything else works without them.

A copy of this repo does **not** get these secrets. That is intended: the key belongs to another Newfields app with access to the whole Marketing library. If a new tracker needs the upload, ask IT for its own key. Never paste keys into Claude or into a file.

## Rules

1. Never overwrite history: each day adds new rows; past days stay as they were.
2. Keep Booked and Signed units separate.
3. Developers release units in batches, so total units change. Record each release (the "Confirm release" issue) instead of editing totals by hand.
4. Agree definitions ("sold", week = Monday to Sunday, total units) before adding charts.
5. If a project name, ID or unit range is unclear, ask; do not guess.
6. No new prototype until the Current TEDUH Status wireframe and calculation rules are agreed. Static property details and analysis that depends on them wait until later.

Recommended check (not a recorded rule): after any change to the collector, compare 2–3 projects with the TEDUH website.

## Known issues

- The SharePoint upload can log "UPLOAD FAILED … size mismatch" even though the upload worked: SharePoint adds document properties, so the stored file is larger. Fixed on 9 Dec 2026 (commit 0fbdc0b): `scripts/upload_to_onedrive.mjs` now checks the file name, that the stored file is not smaller than the one sent, and that it was just modified. If the old message appears again, check the run log.

## Copying this tracker to a new project

Not needed for Subang Bestari or any other new development: add it from the dashboard (see "Adding a competitor project"). These steps are for a completely separate copy.

1. **Copy the repo.** Signed in to the new owner's GitHub account, open https://github.com/new/import and paste `https://github.com/MarketingIntern09/broga-competitor-sales-dashboard`. This keeps the hidden `.github` folder; uploading a zip through the website can lose it.
2. **Get the files on the laptop.** In the Claude desktop app (Code tab), ask Claude to download (clone) the new repo into your working folder in the approved SharePoint library (not `03_Outputs`).
3. **Replace the Broga parts.** Ask Claude to:
    - replace the project list in `data/projects.json` with the new competitor projects (Claude finds each TEDUH ID in the browser; the user confirms)
    - clear the Broga history in `data/` (start fresh) and reset `data/scope-config.json`
    - rename "Broga" in `index.html`, the scripts, the workflows and the Excel file name
    - nothing to change for the save buttons and shared data: the page works out its own repo from its GitHub Pages address (`<owner>.github.io/<repo>`), and hides the Broga "open in SharePoint" button on copies. A copy pulled before 9 Dec 2026 still points to the Broga repo: replace its `index.html` with the current one first
    - for the new tracker's own SharePoint Excel, ask IT for its own key and add the 4 secrets to the new repo; then add its own "open in SharePoint" link
4. **Turn things on in GitHub.** Under **Actions**, enable workflows (GitHub may turn them off in a copy). Under **Settings → Pages**, set Source to branch `main`, folder `/`.
5. **Test.** In **Actions**, run "Daily TEDUH collection" by hand, then check that the page shows the new projects and the numbers match TEDUH.

The job times (`cron` lines) are in UTC: `30 0 * * *` = 08:30 Malaysia time.
