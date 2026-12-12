import path from 'path'; import { fileURLToPath } from 'url';
const SK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
import fs from 'fs';
const D = SK + '/references/data';
fs.mkdirSync(D, { recursive: true });
const rows = JSON.parse(fs.readFileSync('full.json', 'utf8'));

const junkRe = /\{[^}]*:[^}]*;[^}]*\}|function\s*\(|window\.|<script|@context|--color-|\.hljs|gtm\.|dataLayer|\bvar \w+\s*=|\bconst \w+\s*=|prefetch|\\u003c|<\/?(div|span|a|p)\b/;
const kw = /payload|exploit|bypass|vulnerab|injection|XSS|IDOR|SSRF|CSRF|RCE|bounty|attacker|CVE-\d/i;
const nonascii = s => { let n = 0; for (const c of s) { const k = c.charCodeAt(0); if (k > 126 || (k < 32 && k !== 10 && k !== 9)) n++; } return n / Math.max(1, s.length); };

// ---- 0. quality stats over the full set
{
  const n = rows.length;
  const junkN = rows.filter(r => junkRe.test(r.a)).length;
  const binN = rows.filter(r => nonascii(r.a) > 0.1).length;
  const qs = new Set(rows.map(r => r.u)).size;
  console.log(JSON.stringify({ rows: n, junkPct: +(100 * junkN / n).toFixed(1), binaryPct: +(100 * binN / n).toFixed(1), uniqueQuestions: qs }));
}

// ---- 1. clean rows (writeup text = user tail + assistant continuation)
const seen = new Set(); const clean = [];
for (const r of rows) {
  const parts = r.u.split('\n\n');
  const body = (parts.length > 1 ? parts.slice(1).join('\n\n') + ' ' : '') + r.a;
  if (body.length < 300 || junkRe.test(body) || nonascii(body) > 0.03 || !kw.test(body)) continue;
  const key = body.slice(0, 120);
  if (seen.has(key)) continue; seen.add(key);
  clean.push({ id: r.split + ':' + r.i, prompt: parts[0], text: body });
}
fs.writeFileSync(D + '/dataset-clean.jsonl', clean.map(x => JSON.stringify(x)).join('\n'));
console.log('clean rows', clean.length, 'bytes', fs.statSync(D + '/dataset-clean.jsonl').size);

// ---- 2. link index from markdown links in any row
const linkRe = /\[([^\]\n]{8,200})\]\((https?:\/\/[^)\s]+)\)/g;
const links = new Map();
for (const r of rows) {
  for (const m of (r.u + ' ' + r.a).matchAll(linkRe)) {
    const t = m[1].trim().replace(/Ã¢â‚¬Â¦/g, '...').replace(/Ã¢â‚¬[^\s]?/g, '').replace(/\s+/g, ' '), u = m[2].replace(/[.,;]+$/, '');
    if (!links.has(u)) links.set(u, t);
  }
}
const cats = {
  'XSS': /\bxss\b|cross.site script|dom clobber|csp bypass/i,
  'IDOR / Access control': /\bidor\b|insecure direct|broken access|bola|privilege escalation|authorization bypass/i,
  'SSRF': /\bssrf\b|server.side request/i,
  'CSRF': /\bcsrf\b|cross.site request/i,
  'SQL / NoSQL injection': /sql ?i\b|sql injection|nosql/i,
  'RCE / command injection': /\brce\b|remote code|command injection|code execution|deserializ/i,
  'SSTI / XXE / injection other': /\bssti\b|template injection|\bxxe\b|xml external|ldap|crlf|host header/i,
  'Auth / OAuth / JWT / 2FA / ATO': /oauth|\bjwt\b|saml|2fa|mfa|account takeover|password reset|\bato\b|sso\b/i,
  'Request smuggling / cache': /smuggl|cache poison|cache decept|desync/i,
  'Race conditions / business logic': /race condition|business logic|logic flaw|rate.limit/i,
  'Subdomain takeover / recon': /subdomain|recon|enumerat|osint|dork|asset discovery|attack surface/i,
  'API / GraphQL': /graphql|\bapi\b|rest api|swagger|mass assignment/i,
  'Cloud / secrets / S3': /\baws\b|\bs3\b|cloud|gcp|azure|kubernetes|docker|secret|api key|leak|\.git\b/i,
  'File upload / path traversal / LFI': /file upload|path traversal|\blfi\b|\brfi\b|directory traversal|zip slip/i,
  'Mobile': /android|\bios\b|mobile|\bapk\b|frida|deeplink/i,
  'Prototype pollution / client-side': /prototype pollution|postmessage|client.side|open redirect|clickjack|cors/i,
  'Other writeups': /./,
};
const byCat = {}; for (const c of Object.keys(cats)) byCat[c] = [];
for (const [u, t] of links) {
  if (/(twitter|facebook|linkedin|youtube|github\.com\/[^/]+\/?$|t\.co|patreon|\.png|\.jpg|\.svg|\.css|\.js)(\b|$)/i.test(u) && !/medium|writeup/i.test(u)) continue;
  for (const [c, re] of Object.entries(cats)) { if (re.test(t)) { byCat[c].push([t, u]); break; } }
}
let md = '# Writeup & resource link index (extracted from bugbounty-hunter-v1)\n\nTitles and URLs scraped from the dataset\'s own markdown link lists. Deduplicated by URL and grouped by keyword. Treat as leads to read, not as verified claims. Many links will have rotted.\n\n';
let total = 0;
for (const [c, arr] of Object.entries(byCat)) {
  if (!arr.length) continue; total += arr.length;
  md += `## ${c} (${arr.length})\n\n` + arr.map(([t, u]) => `- [${t.replace(/\|/g, '/')}](${u})`).join('\n') + '\n\n';
}
fs.writeFileSync(D + '/writeup-links.md', md);
console.log('links', links.size, 'categorised', total, 'bytes', md.length);

// ---- 3. tools list: "- [name](github url) - description"
const toolRe = /\[([^\]\n]{2,60})\]\((https:\/\/github\.com\/[^/\s)]+\/[^/\s)]+)\/?\)\s*[-â€“:]\s*([^\n\[]{15,200}?)(?=\s+-\s+\[|\s*\n|$|\s+\*\s)/g;
const tools = new Map();
for (const r of rows) for (const m of (r.u + ' ' + r.a).matchAll(toolRe)) {
  const u = m[2]; if (!tools.has(u)) tools.set(u, [m[1].trim(), m[3].trim()]);
}
let tmd = '# GitHub tools seen in the dataset\n\nExtracted as `[name](repo) - description`. Descriptions are the dataset\'s, unverified. Check each repo\'s maintenance status and license before using.\n\n';
tmd += [...tools.entries()].sort((a, b) => a[1][0].toLowerCase().localeCompare(b[1][0].toLowerCase())).map(([u, [n, d]]) => `- **${n}** ${u} : ${d}`).join('\n');
fs.writeFileSync(D + '/tools-from-dataset.md', tmd);
console.log('tools', tools.size);

// ---- 4. topic frequency
const topics = new Map();
for (const r of rows) {
  const m = r.u.match(/(?:for|of|find|against|exploit|test for|with|detect|discovering|fix|prevent|work|stop|block|affect) ([A-Z][A-Za-z0-9/ -]{1,30}?)(?: exploitation| attacks| vulnerabilities| in bug| in reports| with other| typically|\?|\.|$)/);
  if (m) topics.set(m[1], (topics.get(m[1]) || 0) + 1);
}
console.log([...topics.entries()].sort((a, b) => b[1] - a[1]).slice(0, 60).map(x => x.join(':')).join(' | '));


