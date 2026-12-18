// Uploads each development's weekly competitor workbook to a SharePoint library folder via Microsoft Graph.
// Needs these GitHub Actions secrets: MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET, ONEDRIVE_DRIVE_ID (the Marketing library).
// ONEDRIVE_FOLDER_PATH is no longer used (Broga moved out of Intern/ on 9 Dec 2026).
import fs from 'node:fs';

// Every development's workbook goes to ONE shared folder, 03_Outputs/TEDUH Excel Files in the Marketing
// library, as <Development>_Weekly_Tracking.xlsx (user's choice, 9 Dec 2026: the user renamed the folder and
// asked that new developments appear there as new files). Broga must exist; other developments are
// uploaded once their workbook exists (built only when they have projects and collected history).
// The upload is by path: if the folder is renamed in SharePoint, change EXCEL_FOLDER here too,
// otherwise the job silently creates the old folder again.
const required = ['MS_TENANT_ID', 'MS_CLIENT_ID', 'MS_CLIENT_SECRET', 'ONEDRIVE_DRIVE_ID'];
const missing = required.filter(k => !process.env[k]);
if (missing.length) throw new Error(`Missing GitHub Actions secrets: ${missing.join(', ')}`);
const LISTED = JSON.parse(fs.readFileSync('data/projects.json', 'utf8'));
const EXCEL_FOLDER = '03_Outputs/TEDUH Excel Files';
const TARGETS = [
  { file: 'Broga_Weekly_Tracking.xlsx', folder: EXCEL_FOLDER, required: true },
  ...(LISTED.developments ?? []).filter(d => d !== 'Broga').map(d =>
    ({ file: `${d.replace(/\s+/g, '_')}_Weekly_Tracking.xlsx`, folder: EXCEL_FOLDER, required: false })),
];
// Check before uploading anything: the Broga workbook exists and is not empty.
for (const t of TARGETS) {
  const ok = fs.existsSync(t.file) && fs.statSync(t.file).size > 0;
  if (!ok && t.required) throw new Error(`Workbook missing or empty: ${t.file}`);
  if (!ok) console.log(`::notice::${t.file} not built this run (no projects or no history yet); not uploaded.`);
  t.skip = !ok;
}
const FILES = TARGETS.filter(t => !t.skip);

const form = new URLSearchParams({
  client_id: process.env.MS_CLIENT_ID,
  client_secret: process.env.MS_CLIENT_SECRET,
  scope: 'https://graph.microsoft.com/.default',
  grant_type: 'client_credentials',
});
const tokenRes = await fetch(`https://login.microsoftonline.com/${process.env.MS_TENANT_ID}/oauth2/v2.0/token`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: form,
});
const tokenText = await tokenRes.text();
if (!tokenRes.ok) throw new Error(`Microsoft Graph token request failed (${tokenRes.status}): ${tokenText.slice(0, 500)}`);
const token = JSON.parse(tokenText).access_token;

const failures = [];
const uploadStart = Date.now();
for (const { file: f, folder: folderPath } of FILES) {
  const folder = folderPath.split('/').filter(Boolean).map(encodeURIComponent).join('/');
  const body = fs.readFileSync(f);
  const url = `https://graph.microsoft.com/v1.0/drives/${encodeURIComponent(process.env.ONEDRIVE_DRIVE_ID)}/root:/${folder}/${encodeURIComponent(f)}:/content`;
  try {
    const res = await fetch(url, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
      body,
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`);
    const result = JSON.parse(text);
    // Reconciliation. SharePoint adds document properties to .xlsx files, so the stored file is
    // a little LARGER than what we sent (e.g. sent 78,511, library 87,610). An exact size match
    // always failed. Check instead: same file name, not smaller than sent, changed just now.
    if (result.name !== f) throw new Error(`name mismatch (sent ${f}, library reports ${result.name})`);
    if (!(result.size >= body.length)) throw new Error(`library file smaller than sent (sent ${body.length}, library reports ${result.size})`);
    const modified = Date.parse(result.lastModifiedDateTime);
    if (!(modified >= uploadStart - 5 * 60 * 1000)) throw new Error(`library file not updated (last modified ${result.lastModifiedDateTime})`);
    console.log(`Uploaded ${f} (${body.length} bytes) -> ${result.webUrl ?? 'no web URL returned'}`);
  } catch (err) {
    failures.push(`${f}: ${err.message}`);
    console.error(`UPLOAD FAILED ${f}: ${err.message}`);
  }
  await new Promise(r => setTimeout(r, 1000));
}
// Remove workbooks of developments that are no longer in data/projects.json (e.g. their last project was
// removed). Graph moves them to the SharePoint recycle bin, so they can be restored. Only
// <Name>_Weekly_Tracking.xlsx files in EXCEL_FOLDER are considered; Broga is never removed.
const listedNames = new Set((LISTED.developments ?? []).map(d => d.replace(/\s+/g, '_')));
if (!listedNames.has('Broga')) throw new Error('Broga is missing from data/projects.json developments; not removing any workbook.');
const drive = encodeURIComponent(process.env.ONEDRIVE_DRIVE_ID);
const folderEnc = EXCEL_FOLDER.split('/').map(encodeURIComponent).join('/');
const listRes = await fetch(`https://graph.microsoft.com/v1.0/drives/${drive}/root:/${folderEnc}:/children?$select=id,name&$top=999`, {
  headers: { Authorization: `Bearer ${token}` },
});
const listText = await listRes.text();
if (!listRes.ok) {
  failures.push(`listing ${EXCEL_FOLDER} failed (HTTP ${listRes.status}): ${listText.slice(0, 300)}`);
} else {
  const listed = JSON.parse(listText);
  if (listed['@odata.nextLink']) throw new Error(`${EXCEL_FOLDER} has more files than one page; not removing any workbook.`);
  for (const item of listed.value ?? []) {
    const m = /^(.+)_Weekly_Tracking\.xlsx$/.exec(item.name);
    if (!m || listedNames.has(m[1])) continue;
    try {
      const delRes = await fetch(`https://graph.microsoft.com/v1.0/drives/${drive}/items/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!delRes.ok && delRes.status !== 204) throw new Error(`HTTP ${delRes.status}: ${(await delRes.text()).slice(0, 300)}`);
      console.log(`Removed ${item.name} (its development is no longer listed); moved to the SharePoint recycle bin.`);
    } catch (err) {
      failures.push(`remove ${item.name}: ${err.message}`);
      console.error(`REMOVE FAILED ${item.name}: ${err.message}`);
    }
  }
}
if (failures.length) throw new Error(`${failures.length} workbook step(s) failed:\n${failures.join('\n')}`);
console.log(`Weekly workbook(s) uploaded: ${FILES.map(t => t.file).join(', ')}.`);
