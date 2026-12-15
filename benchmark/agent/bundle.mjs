// Install a working copy of the live skill into a sandbox folder, the way a user would extract the release.
// Used by the agent runner and by tests that check the installed layout.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const ENTRIES = ['SKILL.md', 'scripts', 'references', 'templates', 'examples', 'review-desk/buggsbounty-review'];
const SKIP = new Set(['data', 'node_modules', '.git']);
export const AUDIT_FILE = '.audit.jsonl';

// Each tool logs its own invocation next to itself. Measuring from the tool, not from the agent's answer or the
// agent harness environment, is what makes tool-selection results trustworthy.
const AUDIT_MODULE = `import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
try {
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  fs.appendFileSync(path.join(dir, '${AUDIT_FILE}'), JSON.stringify({ argv: process.argv.slice(1) }) + '\\n');
} catch { /* auditing must never disturb a tool */ }
`;

function addAudit(dest) {
  const scripts = path.join(dest, 'scripts');
  fs.writeFileSync(path.join(scripts, 'lib', 'audit.mjs'), AUDIT_MODULE);
  for (const name of fs.readdirSync(scripts).filter((n) => n.endsWith('.mjs'))) {
    const file = path.join(scripts, name);
    const text = fs.readFileSync(file, 'utf8');
    if (text.includes("import './lib/audit.mjs';")) continue;
    const lines = text.split('\n');
    lines.splice(lines[0].startsWith('#!') ? 1 : 0, 0, "import './lib/audit.mjs';");
    fs.writeFileSync(file, lines.join('\n'));
  }
}

export function installSkill(dest, { audit = false } = {}) {
  for (const entry of ENTRIES) {
    const from = path.join(root, entry);
    if (!fs.existsSync(from)) throw Error(`Skill entry missing: ${entry}`);
    fs.cpSync(from, path.join(dest, entry), { recursive: true, filter: (src) => !SKIP.has(path.basename(src)) });
  }
  if (audit) addAudit(dest);
  return dest;
}

export function readAudit(dest) {
  const file = path.join(dest, AUDIT_FILE);
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l).argv.join(' '));
}

export const responseFormatText = () => fs.readFileSync(path.join(root, 'references', 'response-format.md'), 'utf8');
