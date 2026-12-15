import { FAMILIES, RESEARCHED_AT, SOURCES } from './vector-taxonomy/index.mjs';

export const CATALOG_VERSION = '1.0.0';
export const EXPECTED_FAMILIES = 25;
export const EXPECTED_PER_FAMILY = 50;
export const EXPECTED_VECTORS = 1250;

const COMMON_EVIDENCE = 'Scope/policy reference; environment and version; raw request/response or source trace; owned-account control; reached marker and state diff; unknowns.';
const SCOPE_GATE = 'Written authorization covers this asset and technique; testing stays within rate, data and safety limits.';
const sources = new Map(SOURCES.map((source) => [source.id, source]));
const fill = (text, surface) => text.replaceAll('{surface}', surface);

export function buildCatalog() {
  const vectors = [];
  const families = [];
  for (const family of FAMILIES) {
    const start = vectors.length;
    family.patterns.forEach((pattern, patternIndex) => {
      family.contexts.forEach((context, contextIndex) => {
        const local = patternIndex * family.contexts.length + contextIndex + 1;
        vectors.push({
          number: vectors.length + 1,
          id: `AV-${family.code}-${String(local).padStart(3, '0')}`,
          family: family.id,
          family_title: family.title,
          title: `${pattern.title} · ${context.label}`,
          status: 'hypothesis',
          mechanism: fill(pattern.mechanism, context.surface),
          surface: context.surface,
          preconditions: [SCOPE_GATE, context.requires, pattern.requires],
          safe_check: fill(pattern.check, context.surface),
          signal: pattern.signal,
          control: pattern.control,
          kill_if: pattern.kill,
          evidence: COMMON_EVIDENCE,
          cwe: pattern.cwe,
          source_ids: [...family.sources],
          tags: [family.id, context.id, pattern.id, pattern.cwe.toLowerCase()],
        });
      });
    });
    families.push({
      id: family.id,
      code: family.code,
      title: family.title,
      summary: family.summary,
      source_ids: [...family.sources],
      count: vectors.length - start,
    });
  }
  return {
    schema: 1,
    catalog_version: CATALOG_VERSION,
    researched_at: RESEARCHED_AT,
    title: 'Authorized attack-vector hypothesis catalog',
    warning: 'Hypotheses are not findings. Validate scope, reachability, mechanism, control and impact on the named target before reporting.',
    count: vectors.length,
    families,
    sources: SOURCES,
    vectors,
  };
}

export function validateCatalog(catalog = buildCatalog()) {
  const errors = [];
  if (catalog.count !== EXPECTED_VECTORS) errors.push(`Expected ${EXPECTED_VECTORS} vectors, found ${catalog.count}.`);
  if (catalog.families.length !== EXPECTED_FAMILIES) errors.push(`Expected ${EXPECTED_FAMILIES} families.`);
  if (new Set(catalog.vectors.map((v) => v.id)).size !== catalog.vectors.length) errors.push('Duplicate vector IDs.');
  if (new Set(catalog.vectors.map((v) => v.title)).size !== catalog.vectors.length) errors.push('Duplicate vector titles.');
  if (new Set(catalog.vectors.map((v) => v.number)).size !== catalog.vectors.length) errors.push('Duplicate vector numbers.');
  const required = ['id', 'family', 'title', 'status', 'mechanism', 'surface', 'safe_check', 'signal', 'control', 'kill_if', 'evidence', 'cwe'];
  for (const family of catalog.families) {
    if (family.count !== EXPECTED_PER_FAMILY) errors.push(`${family.id}: expected ${EXPECTED_PER_FAMILY}, found ${family.count}.`);
  }
  for (const vector of catalog.vectors) {
    for (const field of required) {
      if (typeof vector[field] !== 'string' || !vector[field].trim()) errors.push(`${vector.id}: missing ${field}.`);
    }
    if (vector.status !== 'hypothesis') errors.push(`${vector.id}: invalid status.`);
    if (!/^CWE-\d+$/.test(vector.cwe)) errors.push(`${vector.id}: invalid CWE.`);
    if (vector.preconditions.length < 3 || vector.preconditions.some((p) => !p)) errors.push(`${vector.id}: incomplete preconditions.`);
    if (!vector.source_ids.length) errors.push(`${vector.id}: no sources.`);
    for (const id of vector.source_ids) if (!sources.has(id)) errors.push(`${vector.id}: unknown source ${id}.`);
    if (/\{surface\}/.test(JSON.stringify(vector))) errors.push(`${vector.id}: unexpanded surface template.`);
    if (/AKIA[0-9A-Z]{16}|BEGIN (?:RSA|OPENSSH|EC) PRIVATE KEY/.test(JSON.stringify(vector))) errors.push(`${vector.id}: possible embedded secret.`);
  }
  return errors;
}

export function searchVectors(query, { family, limit = 25 } = {}, catalog = buildCatalog()) {
  const terms = String(query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const scored = [];
  for (const vector of catalog.vectors) {
    if (family && vector.family !== family) continue;
    const title = `${vector.title} ${vector.family_title}`.toLowerCase();
    const body = `${vector.mechanism} ${vector.surface} ${vector.safe_check} ${vector.signal} ${vector.tags.join(' ')}`.toLowerCase();
    let score = 0;
    for (const term of terms) {
      if (title.includes(term)) score += 5;
      if (body.includes(term)) score += 1;
      if (vector.id.toLowerCase() === term) score += 20;
    }
    if (terms.length > 1 && terms.every((term) => title.includes(term) || body.includes(term))) score += 10;
    if (terms.length > 1 && `${title} ${body}`.includes(terms.join(' '))) score += 10;
    if (score) scored.push({ score, vector });
  }
  return scored.sort((a, b) => b.score - a.score || a.vector.number - b.vector.number)
    .slice(0, Math.max(1, Math.min(200, limit))).map(({ score, vector }) => ({ score, ...vector }));
}

const FEATURE_MAP = {
  'object-ids': ['bola', 'api-rest', 'graphql-realtime'],
  'multi-tenant': ['bola', 'function-tenant', 'graphql-realtime', 'cloud-iam', 'async-events'],
  login: ['auth-session', 'oauth-oidc', 'saml-federation'],
  sso: ['oauth-oidc', 'saml-federation'],
  oauth: ['oauth-oidc'],
  passkeys: ['auth-session'],
  graphql: ['graphql-realtime', 'bola', 'api-rest'],
  websockets: ['graphql-realtime', 'browser-boundary'],
  'file-upload': ['file-parser', 'ssrf-outbound', 'xss-client'],
  'url-fetch': ['ssrf-outbound', 'webhooks-integrations', 'file-parser'],
  payments: ['business-logic', 'race-replay'],
  checkout: ['business-logic', 'race-replay'],
  webhooks: ['webhooks-integrations', 'async-events', 'ssrf-outbound'],
  mobile: ['mobile', 'auth-session', 'api-rest'],
  android: ['mobile'],
  ios: ['mobile'],
  ci: ['ci-supply', 'code-command'],
  'github-actions': ['ci-supply'],
  dependencies: ['ci-supply'],
  llm: ['llm-rag', 'mcp-agent'],
  rag: ['llm-rag'],
  mcp: ['mcp-agent', 'llm-rag'],
  agents: ['mcp-agent', 'llm-rag'],
  cloud: ['cloud-iam', 'secrets-crypto', 'async-events'],
  kubernetes: ['cloud-iam', 'ci-supply'],
  cache: ['http-cache', 'browser-boundary'],
  'api-versions': ['api-rest', 'function-tenant'],
  oauth2: ['oauth-oidc'],
  saml: ['saml-federation'],
  uploads: ['file-parser'],
  queues: ['async-events', 'race-replay'],
  serverless: ['async-events', 'cloud-iam'],
  'source-available': ['novel-research', 'code-command', 'ci-supply'],
  research: ['novel-research'],
};

export function planVectors({ scope, environment, features, roles = [], limit = 25 }, catalog = buildCatalog()) {
  if (!scope?.trim()) throw Error('A scope or policy reference is required.');
  if (!['local', 'synthetic', 'staging', 'production'].includes(environment)) throw Error('Choose environment: local, synthetic, staging or production.');
  const requested = [...new Set(String(features ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))];
  if (!requested.length) throw Error('Name at least one feature, for example object-ids,graphql,url-fetch.');
  const familyIds = [...new Set(requested.flatMap((feature) => FEATURE_MAP[feature] ?? []))];
  let candidates = catalog.vectors.filter((v) => familyIds.includes(v.family));
  if (!candidates.length) {
    candidates = requested.flatMap((feature) => searchVectors(feature, { limit: 100 }, catalog));
  }
  const seen = new Set();
  candidates = candidates.filter((v) => {
    if (seen.has(v.id)) return false;
    seen.add(v.id);
    return true;
  });
  return {
    state: 'hypothesis',
    scope,
    environment,
    roles,
    features: requested,
    note: 'Coverage order only; this is not a severity ranking or evidence of vulnerability.',
    count: Math.min(limit, candidates.length),
    available: candidates.length,
    vectors: candidates.slice(0, Math.max(1, Math.min(200, limit))).map((v) => ({
      id: v.id,
      title: v.title,
      family: v.family,
      preconditions: v.preconditions,
      safe_check: v.safe_check,
      signal: v.signal,
      control: v.control,
      kill_if: v.kill_if,
      source_ids: v.source_ids,
    })),
  };
}

const sourceLink = (id) => `[${id}](attack-vector-sources.md#${id.toLowerCase()})`;

export function renderCatalogMarkdown(catalog = buildCatalog()) {
  const lines = [
    '# Attack-vector hypothesis catalog',
    '',
    `Generated from the curated taxonomy by \`node scripts/build-vector-catalog.mjs\`. Catalog v${catalog.catalog_version}; researched ${catalog.researched_at}.`,
    '',
    `**${catalog.count.toLocaleString('en-US')} hypotheses across ${catalog.families.length} families.** A coverage matrix of 250 mechanisms and five context surfaces per family. These are not findings, payloads or permission to test. A vector becomes a lead only after scope and reachability; it becomes a finding only after a controlled, evidence-backed reproduction. See [discovery mechanism](attack-vector-discovery.md) and [source register](attack-vector-sources.md).`,
    '',
    'Each item has a safe check, positive signal, control and kill condition. All checks require written authorization, owned accounts/data and the minimum non-destructive proof. The catalog does not automate requests.',
    '',
    '## Family index',
    '',
    '| Family | Items | Coverage |',
    '|---|---:|---|',
    ...catalog.families.map((f) => `| [${f.title}](#${f.id}) | ${f.count} | ${f.summary} |`),
    '',
  ];
  for (const family of catalog.families) {
    lines.push(`## ${family.title}`, '', `<a id="${family.id}"></a>`, '', family.summary, '', `Sources: ${family.source_ids.map(sourceLink).join(', ')}.`, '');
    for (const vector of catalog.vectors.filter((v) => v.family === family.id)) {
      lines.push(
        `### ${String(vector.number).padStart(4, '0')} · ${vector.id} · ${vector.title}`,
        '',
        `- **Hypothesis:** ${vector.mechanism}`,
        `- **Preconditions:** ${vector.preconditions.join(' ')}`,
        `- **Safe check:** ${vector.safe_check}`,
        `- **Signal:** ${vector.signal}`,
        `- **Control:** ${vector.control}`,
        `- **Kill if:** ${vector.kill_if}`,
        `- **Evidence:** ${vector.evidence}`,
        `- **References:** ${vector.cwe} · ${vector.source_ids.map(sourceLink).join(' · ')}`,
        '',
      );
    }
  }
  return `${lines.join('\n').trimEnd()}\n`;
}

export function renderSourcesMarkdown() {
  const lines = [
    '# Attack-vector research sources',
    '',
    `Research register for [attack-vector discovery](attack-vector-discovery.md) and the [1,250-item catalog](attack-vectors.md). Accessed ${RESEARCHED_AT}. Entries are paraphrased research notes with links for attribution; follow the originals for complete methods and licensing. Content was rephrased for compliance with licensing restrictions.`,
    '',
    '## How the sources were used',
    '',
    '- Stable standards supply coverage and vocabulary, not proof that any target is vulnerable.',
    '- Current research supplies mechanisms for variant generation, differential testing and anomaly-driven discovery.',
    '- A source is not an endorsement to run a technique. Program scope, safety and evidence gates apply to every catalog item.',
    '- Exact version-specific ASVS identifiers should be copied from the official ASVS 5.0.0 data when needed; this catalog deliberately does not invent requirement IDs.',
    '',
    '## Source register',
    '',
  ];
  for (const source of SOURCES) {
    lines.push(
      `<a id="${source.id.toLowerCase()}"></a>`,
      '',
      `### ${source.id} · ${source.title}`,
      '',
      `- **Publisher:** ${source.publisher}`,
      `- **URL:** ${source.url}`,
      ...(source.published ? [`- **Published:** ${source.published}`] : []),
      ...(source.updated ? [`- **Updated:** ${source.updated}`] : []),
      `- **Used for:** ${source.note}`,
      '',
    );
  }
  return `${lines.join('\n').trimEnd()}\n`;
}
