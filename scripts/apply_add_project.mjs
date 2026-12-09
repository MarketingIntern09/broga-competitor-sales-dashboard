// Applies an "Add project" GitHub issue (opened from the dashboard's "+ Add competitor project" form)
// to data/projects.json. Run by .github/workflows/add-project.yml with the issue body in ISSUE_BODY.
// Checks the TEDUH ID live; the comparison total is TEDUH's own unit count (whole-project tracking).
// Projects that need a split into batches/layouts (a "type") are not added here: ask for a custom setup.
// Prints a short result for the issue comment; exits 1 (changing nothing) if the request is invalid.
// Writes project=<name> to GITHUB_OUTPUT so the workflow can collect just that project.
import fs from 'node:fs/promises';

const FILE = 'data/projects.json';
const body = process.env.ISSUE_BODY ?? '';
const issue = process.env.ISSUE_NUMBER ?? '';
const fetchTeduh = process.env.TEDUH_FETCH ?? 'https://teduh.kpkt.gov.my/api/unit-projek-swasta/';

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
if (!development || !project || !id) fail('the form must contain "development:", "project:" and "teduh id:" lines.');
if (!/^[A-Za-z0-9][A-Za-z0-9 '&().-]{1,39}$/.test(development)) fail(`development name "${development}" must be 2–40 letters, numbers or spaces.`);
if (project.length > 80 || /[\u0000-\u001f<>`]/.test(project)) fail(`project name "${project}" must be at most 80 characters, without < > or \`.`);
if (!/^\d{1,7}-\d{1,4}$/.test(id)) fail(`TEDUH ID "${id}" must look like 20094-4 (numbers, a dash, numbers).`);

const list = JSON.parse(await fs.readFile(FILE, 'utf8'));
list.developments ??= [];
list.projects ??= [];
// Names already used anywhere (projects.json and the projects built into index.html) cannot be reused:
// history is matched by name, so a duplicate would mix two projects' numbers.
const html = await fs.readFile('index.html', 'utf8');
const start = html.indexOf('const DATA=') + 'const DATA='.length;
const builtIn = JSON.parse(html.slice(start, start + html.slice(start).search(/;\r?\nconst \$/))).projects ?? [];
const sameName = [...builtIn, ...list.projects.map(p => p.project)].find(n => n.toLowerCase() === project.toLowerCase());
if (sameName) fail(`a project named "${sameName}" already exists. Choose a different name.`);
const sameId = list.projects.find(p => p.id === id);
if (sameId) fail(`TEDUH ID ${id} is already tracked as "${sameId.project}" (${sameId.development}).`);
const sameDev = list.developments.find(d => d.toLowerCase() === development.toLowerCase());
if (sameDev && sameDev !== development) fail(`development "${development}" differs only in capitals from "${sameDev}". Use "${sameDev}".`);

let teduh;
try {
  const res = await fetch(fetchTeduh + id, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(25000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  teduh = await res.json();
} catch (err) {
  fail(`could not read TEDUH ID ${id} (${err.message}). Check the ID on the TEDUH website and try again.`);
}
const groups = teduh?.unitGroups ?? teduh?.data?.unitGroups;
const units = Array.isArray(groups) ? groups.reduce((n, g) => n + (Array.isArray(g?.units) ? g.units.length : 0), 0) : 0;
if (!units) fail(`TEDUH ID ${id} returned no unit records. Check the ID on the TEDUH website.`);
const teduhName = String(teduh?.namaPemajuan ?? teduh?.data?.namaPemajuan ?? '').trim();
const types = [...new Set(groups.map(g => String(g?.jenis ?? '').trim()).filter(Boolean))];

const isNewDevelopment = !sameDev;
if (isNewDevelopment) list.developments.push(development);
list.projects.push({ development, project, id, total: units, teduhName, added: new Date().toISOString().slice(0, 10), ...(issue ? { addedFrom: `issue #${issue}` } : {}) });
await fs.writeFile(FILE, JSON.stringify(list, null, 1) + '\n');
if (process.env.GITHUB_OUTPUT) await fs.appendFile(process.env.GITHUB_OUTPUT, `project=${project}\n`);

const devFile = development.replace(/\s+/g, '_');
console.log([
  `Applied: "${project}" added to ${isNewDevelopment ? 'the NEW development' : ''} ${development}.`.replace('  ', ' '),
  '',
  `- TEDUH ID ${id} = ${teduhName || '(no name returned)'}: ${units} units in ${groups.length} group(s)${types.length ? ` (${types.join(', ')})` : ''}. All ${units} units are compared.`,
  `- Next: today's TEDUH numbers are collected for it and ${devFile}_Weekly_Tracking.xlsx is rebuilt; the dashboard shows the project within a few minutes.`,
  isNewDevelopment ? `- New development: it appears in the dashboard's "Project development" list, and ${devFile}_Weekly_Tracking.xlsx appears in the Marketing library folder 03_Outputs/TEDUH Excel Files.` : '',
  groups.length > 1 ? '- This project has more than one unit group. If only some groups should be compared, ask for a custom split (the whole project is compared for now).' : '',
  '- Weekly movement starts once a week of daily records exists. Add land area, BUA and prices with "Edit property details" on the dashboard.',
].filter(Boolean).join('\n'));
