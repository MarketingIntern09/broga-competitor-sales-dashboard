// Applies a "Remove project" GitHub issue (opened from the dashboard's "Remove project" button)
// to the data files. Run by .github/workflows/remove-project.yml with the issue body in ISSUE_BODY.
// Removes the project from data/projects.json, its daily records from data/teduh-history.json,
// its unit prices and price changes from data/teduh-unit-prices.json, and its shared property details
// and scope settings. A development left with no projects is removed from the list (Broga never is).
// Projects built into index.html (the original Broga list) are not removed here: they need a code change.
// Prints a short result for the issue comment; exits 1 (changing nothing) if the request is invalid.
import fs from 'node:fs/promises';

const body = process.env.ISSUE_BODY ?? '';
const readJson = async (file, fallback = null) => {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch (err) {
    if (err.code === 'ENOENT' && fallback) return fallback;
    throw err;
  }
};

function fail(message) {
  console.log(`Not applied: ${message}`);
  process.exit(1);
}
// Only lines inside the ``` block count, so the explanation text above it cannot be misread.
const block = body.match(/```([\s\S]*?)```/)?.[1] ?? '';
const field = name => block.match(new RegExp(`^\\s*${name}\\s*:\\s*(.+?)\\s*$`, 'mi'))?.[1] ?? null;

const development = field('development');
const project = field('project');
const id = field('teduh id');
if (!development || !project || !id) fail('the request must contain "development:", "project:" and "teduh id:" lines.');

const FILE = 'data/projects.json';
const list = await readJson(FILE);
list.developments ??= [];
list.projects ??= [];
const entry = list.projects.find(p => p.project === project);
if (!entry) fail(`no project named "${project}" is in the shared list (it may already be removed).`);
if (entry.id !== id) fail(`"${project}" has TEDUH ID ${entry.id}, not ${id}. Nothing was removed.`);
if ((entry.development || 'Broga') !== development) fail(`"${project}" belongs to ${entry.development || 'Broga'}, not ${development}. Nothing was removed.`);

// The original Broga projects are built into index.html with their early history; removing them from the
// data files alone would not take them off the page.
const html = await fs.readFile('index.html', 'utf8');
const start = html.indexOf('const DATA=') + 'const DATA='.length;
const builtIn = JSON.parse(html.slice(start, start + html.slice(start).search(/;\r?\nconst \$/))).projects ?? [];
if (builtIn.includes(project)) fail(`"${project}" is built into the dashboard page itself, so it cannot be removed from the form. Ask the repo owner (or Claude) to remove it from index.html.`);

list.projects = list.projects.filter(p => p !== entry);
const left = list.projects.filter(p => (p.development || 'Broga') === development).length;
const dropDevelopment = !left && development !== 'Broga' && list.developments.includes(development);
if (dropDevelopment) list.developments = list.developments.filter(d => d !== development);
await fs.writeFile(FILE, JSON.stringify(list, null, 1) + '\n');

// Saved daily TEDUH records.
const HISTORY = 'data/teduh-history.json';
const history = await readJson(HISTORY);
const before = (history.records ?? []).length;
history.records = (history.records ?? []).filter(r => r.project !== project);
const records = before - history.records.length;
await fs.writeFile(HISTORY, JSON.stringify(history, null, 2) + '\n');

// Per-unit prices and the price-change log.
const PRICES = 'data/teduh-unit-prices.json';
const prices = await readJson(PRICES, { projects: {}, changes: [] });
const hadPrices = Boolean(prices.projects?.[project]);
if (prices.projects) delete prices.projects[project];
if (Array.isArray(prices.changes)) prices.changes = prices.changes.filter(c => c.project !== project);
await fs.writeFile(PRICES, JSON.stringify(prices, null, 1) + '\n');

// Shared property details and confirmed release ranges, if any were saved for it.
const removedFrom = [];
for (const file of ['data/property-details.json', 'data/scope-config.json']) {
  const j = await readJson(file, { projects: {} });
  if (j.projects && Object.prototype.hasOwnProperty.call(j.projects, project)) {
    delete j.projects[project];
    await fs.writeFile(file, JSON.stringify(j, null, 2) + '\n');
    removedFrom.push(file.replace('data/', ''));
  }
}

if (process.env.GITHUB_OUTPUT) await fs.appendFile(process.env.GITHUB_OUTPUT, `project=${project}\n`);

const devFile = development.replace(/\s+/g, '_');
console.log([
  `Applied: "${project}" removed from ${development}.`,
  '',
  `- Removed from the shared project list (TEDUH ID ${id}); the daily collection no longer reads it.`,
  `- Saved daily records deleted: ${records}.${hadPrices ? ' Unit prices deleted.' : ''}${removedFrom.length ? ` Also removed from ${removedFrom.join(' and ')}.` : ''}`,
  dropDevelopment
    ? `- ${development} has no projects left, so it was removed from the Project development list. Its old ${devFile}_Weekly_Tracking.xlsx is not deleted from SharePoint (03_Outputs/TEDUH Excel Files): delete it there if it is no longer needed.`
    : `- Next: ${devFile}_Weekly_Tracking.xlsx is rebuilt without it. Reload the dashboard in a few minutes.`,
  '- To undo, revert this commit on GitHub, or add the project again (its history starts again from that day).',
].join('\n'));
