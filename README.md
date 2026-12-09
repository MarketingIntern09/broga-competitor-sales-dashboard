# Broga Competitor Sales Tracker (TEDUH)

A daily tracker of competitor property sales, read from TEDUH (teduh.kpkt.gov.my, the government's public portal for private housing projects). GitHub collects the numbers every morning, saves them in this repo, and shows them on a web page. No laptop needs to be on.

- **Live page:** https://marketingintern09.github.io/broga-competitor-sales-dashboard/ (GitHub Pages, branch `main`, folder `/`)
- **Built for:** Newfields' Broga project. To reuse it for another project (for example Subang Bestari), follow "Copying this tracker to a new project" below.

**Note for Claude:** read this file first. Then ask the user which project the copy is for and which competitor projects to track. Do not guess project names, TEDUH IDs or unit groups.

## How it works

| Time (Malaysia) | GitHub job (`.github/workflows/`) | What it does |
|---|---|---|
| 08:30 daily | `weekly-teduh-collection.yml` ("Daily TEDUH collection") | Runs `scripts/collect_teduh.mjs`, which reads each project from TEDUH and adds today's numbers to `data/teduh-history.json` and `data/teduh-unit-prices.json`, then commits them |
| 09:00 daily, and right after each "Save for everyone" | `weekly-excel-export.yml` ("Daily and Weekly Competitor Excel Refresh") | Builds the Excel workbooks and commits only `Broga_Weekly_Tracking.xlsx` (the daily and analysis workbooks are gitignored), then uploads it to SharePoint. The upload is skipped (with a notice) when the SharePoint secrets are not set |
| When someone opens an issue titled `Confirm release: …` | `confirm-release.yml` | Records a developer's new batch of units in `data/scope-config.json` (repo owner or collaborators only) |
| When someone opens an issue titled `Update details: …` | `update-details.yml` | Records property details in `data/property-details.json` (creating it on first use), then starts the Excel refresh so SharePoint is updated within a few minutes (repo owner or collaborators only; not yet tested since the repo moved) |
| Manual only | `test-teduh.yml` | Checks that GitHub can reach TEDUH |

The page (`index.html`) reads the files in `data/` and has a "Refresh from TEDUH" button. It first asks TEDUH directly; browsers often block that, so it then falls back to the latest `data/teduh-history.json` in this repo.

**TEDUH request URL:** `https://teduh.kpkt.gov.my/api/unit-projek-swasta/<project ID>`, for example `20094-4` = Balau Homes 2A. No key or login is needed. The project list with IDs is the `ENDPOINTS` list at the top of `scripts/collect_teduh.mjs`. Some projects need a `type` because their units come in batches or layouts (Springvale, M Legasi, Sapphire, Birchpark, Majestic Flora); see the code next to each one.

## Files

| Path | What it is |
|---|---|
| `index.html`, `manifest.webmanifest`, `icons/` | The dashboard page |
| `scripts/collect_teduh.mjs` | Daily collector; holds the competitor list |
| `scripts/export_competitor_workbook.mjs`, `scripts/export_daily_weekly_reports.py` | Build the Excel workbooks |
| `scripts/upload_to_onedrive.mjs` | Uploads the weekly workbook to SharePoint (needs secrets) |
| `scripts/apply_release_confirmation.mjs`, `scripts/apply_details_update.mjs` | Run by the issue jobs |
| `scripts/import_history_from_excel.py` | One-off import of older history from Excel |
| `data/teduh-history.json`, `data/teduh-unit-prices.json` | Daily history. Never overwrite or delete past days |
| `data/scope-config.json` | Confirmed unit ranges and batch releases |
| `data/teduh-reference.json` | Reference details per project |
| `Broga_Weekly_Tracking.xlsx` | Weekly workbook for management (rebuilt daily) |

## Secrets (optional)

The SharePoint upload needs 5 GitHub Actions secrets: `MS_TENANT_ID`, `MS_CLIENT_ID`, `MS_CLIENT_SECRET`, `ONEDRIVE_DRIVE_ID`, `ONEDRIVE_FOLDER_PATH`. They are stored only in this repo's settings, never in the files. Everything else works without them.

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

1. **Copy the repo.** Signed in to the new owner's GitHub account, open https://github.com/new/import and paste `https://github.com/MarketingIntern09/broga-competitor-sales-dashboard`. This keeps the hidden `.github` folder; uploading a zip through the website can lose it.
2. **Get the files on the laptop.** In the Claude desktop app (Code tab), ask Claude to download (clone) the new repo into the approved SharePoint project folder.
3. **Replace the Broga parts.** Ask Claude to:
    - replace the `ENDPOINTS` list in `scripts/collect_teduh.mjs` with the new competitor projects (Claude finds each TEDUH ID in the browser; the user confirms)
    - clear the Broga history in `data/` (start fresh) and reset `data/scope-config.json`
    - rename "Broga" in `index.html`, the scripts, the workflows and the Excel file name
    - nothing to change for the save buttons and shared data: the page works out its own repo from its GitHub Pages address (`<owner>.github.io/<repo>`), and hides the Broga "open in SharePoint" button on copies. A copy pulled before 9 Dec 2026 still points to the Broga repo: replace its `index.html` with the current one first
    - for the new tracker's own SharePoint Excel, ask IT for its own key and add the 5 secrets to the new repo; then add its own "open in SharePoint" link
4. **Turn things on in GitHub.** Under **Actions**, enable workflows (GitHub may turn them off in a copy). Under **Settings → Pages**, set Source to branch `main`, folder `/`.
5. **Test.** In **Actions**, run "Daily TEDUH collection" by hand, then check that the page shows the new projects and the numbers match TEDUH.

The job times (`cron` lines) are in UTC: `30 0 * * *` = 08:30 Malaysia time.
