// Minimal YAML subset for finding.yaml, evidence/MANIFEST.yaml, submission/*.yaml and the session profile.
// Supported: block maps, block lists (scalars or maps), scalars (quoted, plain, true/false, null, numbers),
// flow lists of plain scalars ([a, b]) and empty {} / []. Full-line and trailing comments.
// Not supported: anchors, multi-line scalars, flow maps with content, tags. Node 18+ and Bun.
import fs from 'node:fs';

export class YamlError extends Error {}

function stripComment(line) {
  let inS = false;
  let inD = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === "'" && !inD) inS = !inS;
    else if (c === '"' && !inS && line[i - 1] !== '\\') inD = !inD;
    else if (c === '#' && !inS && !inD && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i);
  }
  return line;
}

function unquote(s) {
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) return JSON.parse(s);
  if (s.length >= 2 && s.startsWith("'") && s.endsWith("'")) return s.slice(1, -1).replace(/''/g, "'");
  return s;
}

function scalar(raw) {
  const s = raw.trim();
  if (s === '') return null;
  if (s[0] === '"' || s[0] === "'") return unquote(s);
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s === 'null' || s === '~') return null;
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  if (s === '[]') return [];
  if (s === '{}') return {};
  if (s.startsWith('[') && s.endsWith(']')) return s.slice(1, -1).split(',').map((x) => scalar(x));
  return s;
}

export function parse(text) {
  const lines = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const body = stripComment(raw).replace(/\s+$/, '');
    if (body.trim() === '') return;
    if (/^\t/.test(body)) throw new YamlError(`line ${i + 1}: tabs are not allowed for indentation`);
    lines.push({ indent: body.length - body.trimStart().length, text: body.trim(), n: i + 1 });
  });
  let pos = 0;
  const fail = (msg) => {
    const ln = lines[Math.min(pos, lines.length - 1)];
    throw new YamlError(`line ${ln ? ln.n : '?'}: ${msg}`);
  };
  const isItem = (t) => t === '-' || t.startsWith('- ');

  function block(indent) {
    if (pos >= lines.length) return null;
    return isItem(lines[pos].text) ? list(lines[pos].indent) : map(lines[pos].indent);
  }

  function map(indent) {
    const out = {};
    while (pos < lines.length && lines[pos].indent === indent && !isItem(lines[pos].text)) {
      const m = lines[pos].text.match(/^("(?:[^"\\]|\\.)*"|'[^']*'|[^:\s][^:]*?)\s*:(?:\s+(.*))?$/);
      if (!m) fail(`expected "key: value", got "${lines[pos].text}"`);
      const key = unquote(m[1].trim());
      if (key === '__proto__') fail('reserved key');
      if (Object.prototype.hasOwnProperty.call(out, key)) fail(`duplicate key "${key}"`);
      pos++;
      const rest = m[2];
      if (rest !== undefined && rest.trim() !== '') out[key] = scalar(rest);
      else if (pos < lines.length && lines[pos].indent > indent) out[key] = block(lines[pos].indent);
      else out[key] = null;
    }
    if (pos < lines.length && lines[pos].indent > indent) fail('unexpected indentation');
    return out;
  }

  function list(indent) {
    const out = [];
    while (pos < lines.length && lines[pos].indent === indent && isItem(lines[pos].text)) {
      const body = lines[pos].text === '-' ? '' : lines[pos].text.slice(2).trim();
      if (body === '') {
        pos++;
        out.push(pos < lines.length && lines[pos].indent > indent ? block(lines[pos].indent) : null);
      } else if (/^("[^"]*"|'[^']*'|[^"'\[{#][^:]*?)\s*:(\s|$)/.test(body)) {
        lines[pos] = { indent: indent + 2, text: body, n: lines[pos].n };
        out.push(map(indent + 2));
      } else {
        pos++;
        out.push(scalar(body));
      }
    }
    if (pos < lines.length && lines[pos].indent > indent) fail('unexpected indentation');
    return out;
  }

  const result = block(0);
  if (pos < lines.length) fail('unparsed trailing content');
  return result ?? {};
}

function quote(s) {
  const needs =
    s === '' ||
    /[\x00-\x1f]/.test(s) ||
    /^\s|\s$/.test(s) ||
    /[:#\[\]{},&*!|>'"%@`]/.test(s) ||
    /^-|^\?/.test(s) ||
    /^(true|false|null|~|yes|no)$/i.test(s) ||
    /^-?\d/.test(s);
  return needs ? JSON.stringify(s) : s;
}

function scalarOut(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'number') return String(v);
  return quote(String(v));
}

function isMap(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function emit(v, ind) {
  const pad = ' '.repeat(ind);
  if (Array.isArray(v)) {
    return v.flatMap((item) => {
      if (isMap(item) && Object.keys(item).length) {
        const sub = emit(item, ind + 2);
        return [`${pad}- ${sub[0].trimStart()}`, ...sub.slice(1)];
      }
      if (Array.isArray(item)) return [`${pad}- ${JSON.stringify(item)}`];
      if (isMap(item)) return [`${pad}- {}`];
      return [`${pad}- ${scalarOut(item)}`];
    });
  }
  return Object.keys(v).flatMap((k) => {
    const val = v[k];
    const key = quote(k);
    if (Array.isArray(val)) return val.length ? [`${pad}${key}:`, ...emit(val, ind + 2)] : [`${pad}${key}: []`];
    if (isMap(val)) return Object.keys(val).length ? [`${pad}${key}:`, ...emit(val, ind + 2)] : [`${pad}${key}: {}`];
    return [`${pad}${key}: ${scalarOut(val)}`];
  });
}

export function stringify(value) {
  const body = isMap(value) || Array.isArray(value) ? emit(value, 0) : [scalarOut(value)];
  return body.join('\n') + '\n';
}

export function read(file) {
  return parse(fs.readFileSync(file, 'utf8'));
}

export function write(file, value) {
  fs.writeFileSync(file, stringify(value));
}
