/* BuggsBounty Review v2. Shared by the offline pages and Node. */
'use strict';
(function (root) {
  const subtle = globalThis.crypto?.subtle;
  const enc = new TextEncoder();
  const dec = new TextDecoder('utf-8', { fatal: true });
  const environments = ['local', 'staging', 'production'];
  const levels = ['Unrated', 'Low', 'Medium', 'High', 'Critical'];
  const followups = ['Note only','Delivery recorded','Acknowledged','Needs information','Accepted','Duplicate','Resolved','Closed'];
  const max = 8 * 1024 * 1024;
  const fail = m => { throw new Error(m); };
  const insist = (ok, msg) => { if (!ok) fail(msg); };
  const engine = () => insist(subtle, 'Open the extracted files in a modern browser with Web Crypto, or use Node 22+.');
  function shape(o, keys, where) {
    insist(o && Object.getPrototypeOf(o) === Object.prototype &&
      Object.keys(o).sort().join('|') === keys.split(' ').sort().join('|') &&
      keys.split(' ').every(k => Object.hasOwn(o,k)), 'Invalid fields in ' + where + '.');
  }
  function string(s, n, label, optional = false) {
    insist(typeof s === 'string' && s.length <= n && (optional || s.trim()) &&
      !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069\uD800-\uDFFF]/u.test(s),
      'Invalid ' + label + ' (maximum ' + n + ' characters).');
  }
  function line(s, n, label, optional = false) {
    string(s,n,label,optional);
    insist(!/[\r\n\t]/.test(s), 'Use one line for ' + label + '.');
  }
  function list(a,n,min,label) {
    insist(Array.isArray(a) && a.length >= min && a.length <= n, label + ' must contain ' + min + ' to ' + n + ' items.');
  }
  const fold = s => s.normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ');
  const unique = (a,l) => insist(new Set(a.map(fold)).size === a.length, 'Duplicate ' + l + '.');
  function sized(o) {
    insist(enc.encode(JSON.stringify(o)).length <= max, 'File exceeds 8 MiB. Split the workspace first.');
    return o;
  }
  function parse(s) {
    insist(typeof s === 'string' && enc.encode(s).length <= max,'File exceeds 8 MiB.');
    try { return JSON.parse(s.replace(/^\ufeff/,'')); } catch { fail('Expected a valid JSON file.'); }
  }
  function canon(o) {
    if (Array.isArray(o)) return '[' + o.map(canon).join(',') + ']';
    if (o && typeof o === 'object') return '{' + Object.keys(o).sort().map(k => JSON.stringify(k) + ':' + canon(o[k])).join(',') + '}';
    return JSON.stringify(o);
  }
  function b64(bytes) { return btoa(String.fromCharCode(...new Uint8Array(bytes))); }
  function un64(s, n) {
    insist(typeof s === 'string' && s.length <= 2048,'Invalid encoded data.');
    const a = Uint8Array.from(atob(s), c => c.charCodeAt(0));
    insist(b64(a) === s && (!n || a.length === n), 'Invalid key or signature.');
    return a;
  }
  async function hash(o) {
    engine();
    const result = new Uint8Array(await subtle.digest('SHA-256',enc.encode(canon(o))));
    return Array.from(result, n => n.toString(16).padStart(2,'0')).join('');
  }
  function date(s) {
    insist(typeof s === 'string' && Number.isFinite(Date.parse(s)) && new Date(s).toISOString() === s,'Invalid UTC timestamp.');
  }
  const keyAlg = {name:'ECDSA', namedCurve:'P-256'};
  const signAlg = {name:'ECDSA', hash:'SHA-256'};
  function cardFields(c) {
    shape(c,'format name key','reviewer card');
    insist(c.format === 'bb.public/2','Use a v2 public reviewer card.');
    line(c.name,60,'reviewer name');
    un64(c.key,91);
  }
  async function publicKey(c) {
    engine(); cardFields(c);
    return subtle.importKey('spki',un64(c.key),keyAlg,false,['verify']);
  }
  async function keyId(card) {
    await publicKey(card);
    return hash(card);
  }
  async function wrappingKey(password,salt) {
    insist(typeof password === 'string' && password.length >= 14 && password.length <= 512, 'Use a passphrase of 14 to 512 characters.');
    const seed = await subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
    return subtle.deriveKey({name:'PBKDF2',iterations:600000,hash:'SHA-256',salt},seed,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function createKey(name,password) {
    engine(); line(name,60,'reviewer name');
    const pair = await subtle.generateKey(keyAlg,true,['sign','verify']);
    const card = {format:'bb.public/2',name:name.trim(),key:b64(await subtle.exportKey('spki',pair.publicKey))};
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const wrap = await wrappingKey(password,salt);
    const box = await subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(canon(card))},wrap,await subtle.exportKey('pkcs8',pair.privateKey));
    return {format:'bb.private/2',card,salt:b64(salt),iv:b64(iv),box:b64(box)};
  }
  async function unlock(vault,password) {
    engine();
    shape(vault,'format card salt iv box','reviewer key');
    insist(vault.format === 'bb.private/2','Choose an encrypted reviewer key.');
    await publicKey(vault.card);
    const wrap = await wrappingKey(password,un64(vault.salt,16));
    try {
      const raw = await subtle.decrypt({name:'AES-GCM',iv:un64(vault.iv,12),additionalData:enc.encode(canon(vault.card))},wrap,un64(vault.box));
      return await subtle.importKey('pkcs8',raw,keyAlg,false,['sign']);
    } catch { fail('Could not unlock the key. Check the passphrase and file.'); }
  }
  function policy(p) {
    shape(p,'project assets environments author recipient reviewer','workspace policy');
    for (const k of ['project','author','recipient']) line(p[k],100,k);
    list(p.assets,40,1,'Components');
    p.assets.forEach(x => line(x,100,'component'));
    unique(p.assets,'component');
    list(p.environments,3,1,'Environments');
    p.environments.forEach(e => insist(environments.includes(e),'Unknown environment.'));
    unique(p.environments,'environment');
    if (p.reviewer !== null) {
      cardFields(p.reviewer);
      insist(fold(p.author) !== fold(p.reviewer.name),'Choose a reviewer different from the author.');
    }
  }
  function finding(r) {
    shape(r,'id revision title asset environment root severity limits claims exhibits','finding');
    insist(typeof r.id === 'string' && /^BB-[0-9]{4,6}$/.test(r.id),'Use a finding ID like BB-0001.');
    insist(Number.isInteger(r.revision) && r.revision >= 1 && r.revision <= 150,'Invalid revision.');
    line(r.title,150,'title'); line(r.asset,100,'component');
    line(r.root,100,'root cause',true); string(r.limits,2000,'limits',true);
    insist(environments.includes(r.environment) && levels.includes(r.severity),'Invalid environment or severity.');
    list(r.claims,12,0,'Claims'); list(r.exhibits,12,0,'Exhibits');
    for (const c of r.claims) {
      shape(c,'text exhibit quote','claim');
      string(c.text,2000,'claim',true); string(c.quote,1500,'quote',true); line(c.exhibit,5,'exhibit reference',true);
    }
    for (const e of r.exhibits) {
      shape(e,'id source environment text','exhibit');
      insist(typeof e.id === 'string' && /^E[1-9]\d?$/.test(e.id),'Use an exhibit ID like E1.');
      line(e.source,120,'source',true); string(e.text,65536,'exhibit text',true);
      insist(environments.includes(e.environment),'Invalid exhibit environment.');
    }
    unique(r.exhibits.map(e => e.id),'exhibit ID');
  }
  // Conservative local screen. It cannot recognize every kind of sensitive information.
  const privatePattern = /(?:\b(?:password|passwd|token|secret|api[_-]?key|authorization|cookie|set-cookie)["']?\s*[:=]\s*["']?[^\s"'{}]{3,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:ASIA|AKIA)[A-Z0-9]{16}\b|\bgh[pousr]_[\w-]{25,}|\beyJ[\w-]{6,}\.eyJ[\w-]{6,}\.[\w-]{6,}|\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b|\bBearer\s+\S{8,})/i;
  function sensitive(v) {
    if (typeof v === 'string') return privatePattern.test(v);
    return v && typeof v === 'object' ? Object.values(v).some(sensitive) : false;
  }
  function safe(v) { insist(!sensitive(v),'Remove possible credentials, session data or email addresses first.'); }
  function latest(w) {
    const map = new Map();
    for (const x of w.items) map.set(x.record.id,x);
    return [...map.values()];
  }
  function substantial(s) {
    const chars = (s.match(/[\p{L}\p{N}]/gu) || []);
    return chars.length >= 12 && new Set(chars).size >= 4 &&
      !/^(?:todo|placeholder|replace me|lorem ipsum|tbd|no (?:evidence|data)|n\/a)\b/i.test(s.trim());
  }
  function assess(p,r,entries = []) {
    policy(p); finding(r);
    const errors = [];
    const flag = (code,message) => errors.push({code,message});
    if (!p.assets.includes(r.asset) || !p.environments.includes(r.environment)) flag('scope','Choose a component and environment in the workspace scope.');
    if (!r.root.trim()) flag('cause','Add a root cause label.');
    if (!substantial(r.limits)) flag('limits','Describe what the evidence leaves unverified.');
    if (sensitive(p) || sensitive(r)) flag('privacy','Redact possible personal or secret data.');
    if (!r.claims.length || !r.exhibits.length) flag('empty','Add at least one claim and its exhibit.');
    const seen = new Set();
    for (const e of r.exhibits) {
      if (!e.source.trim() || !substantial(e.text)) flag('evidence',e.id + ' needs a source and a meaningful observation.');
      if (r.environment !== e.environment || !p.environments.includes(e.environment)) flag('environment',e.id + ' is from ' + e.environment + '. The finding says ' + r.environment + '.');
      if (!r.claims.some(c => c.exhibit === e.id)) flag('unused','Remove or cite ' + e.id + '.');
    }
    r.claims.forEach((c,i) => {
      const e = r.exhibits.find(x => x.id === c.exhibit);
      if (!substantial(c.text) || seen.has(fold(c.text))) flag('claim','Claim ' + (i+1) + ' needs a distinct, specific statement.');
      seen.add(fold(c.text));
      if (!e || !substantial(c.quote) || !e.text.includes(c.quote)) flag('citation','Claim ' + (i+1) + ' needs an exact, substantial quote from its exhibit.');
    });
    const dup = entries.find(x => x.record.id !== r.id && fold(x.record.root) === fold(r.root) && fold(r.root));
    if (dup) flag('duplicate','Same root cause as ' + dup.record.id + '. Resolve the duplicate before review.');
    if (!p.reviewer) flag('reviewer','Pin an independent reviewer card.');
    return errors;
  }
  function permit(p,r,entries) {
    const errors = assess(p,r,entries);
    insist(!errors.length,errors.map(x=>x.message).join(' '));
  }
  // Render text only. No markup, external links or dynamic paths are used.
  function report(p,r) {
    const lines = [r.id + '   ' + r.title, 'Revision ' + r.revision, '',
      'Project   ' + p.project, 'Prepared by   ' + p.author, 'For   ' + p.recipient,
      'Component   ' + r.asset, 'Environment   ' + r.environment, 'Reported severity   ' + r.severity, 'Root cause   ' + r.root,''];
    r.claims.forEach((c,i) => lines.push('Claim ' + (i+1) + '   [' + c.exhibit + ']',c.text,'Quoted passage',c.quote,''));
    lines.push('Unverified',r.limits,'','Exhibits');
    r.exhibits.forEach(e => lines.push('', e.id + '   ' + e.source + ' (' + e.environment + ')',e.text));
    return lines.join('\n') + '\n';
  }
  async function makePacket(p,r,entries = []) {
    p = structuredClone(p); r = structuredClone(r);
    permit(p,r,entries);
    await publicKey(p.reviewer);
    const body = {format:'bb.packet/2',policy:p,record:r,report:report(p,r)};
    return sized({...body,digest:await hash(body)});
  }
  async function inspect(packet) {
    shape(packet,'format policy record report digest','review packet');
    const want = await makePacket(packet.policy,packet.record);
    insist(packet.format === want.format && packet.digest === want.digest && packet.report === want.report,'Packet integrity check failed. Obtain a fresh original.');
    return want;
  }
  async function adviceFor(packet,note) {
    const fresh = await inspect(packet);
    shape(note,'format digest observations','second opinion');
    insist(note.format === 'bb.advice/2' && note.digest === fresh.digest,'Second opinion belongs to another packet.');
    const count = fresh.record.claims.length;
    list(note.observations,count,count,'Observations');
    note.observations.forEach((o,i) => {
      const c = fresh.record.claims[i];
      shape(o,'exhibit quote assessment reason','observation');
      insist(o.exhibit === c.exhibit && o.quote === c.quote,'Second opinion does not match claim ' + (i+1) + '.');
      insist(['supported','unsupported','unclear'].includes(o.assessment),'Unknown assessment.');
      string(o.reason,1500,'second opinion');
      insist(substantial(o.reason),'Insufficient reasoning.');
    });
    safe(note);
    return note.observations;
  }
  function votesFor(record,votes) {
    list(votes,record.claims.length,record.claims.length,'Decisions');
    for (const v of votes) {
      shape(v,'outcome reason','decision');
      string(v.reason,1500,'review reasoning');
      insist(['support','return'].includes(v.outcome) && substantial(v.reason),'Choose an outcome and explain each claim in your own words.');
      safe(v.reason);
    }
  }
  async function sign(packet,vault,password,votes) {
    const current = await inspect(packet);
    insist(canon(vault?.card) === canon(current.policy.reviewer),'This key does not match the assigned reviewer.');
    votes = structuredClone(votes);
    votesFor(current.record,votes);
    const data = {format:'bb.decision/2',digest:current.digest,at:new Date().toISOString(),votes};
    const key = await unlock(vault,password);
    const signature = b64(await subtle.sign(signAlg,key,enc.encode(canon(data))));
    const decision = {...data,signature};
    await verifyDecision(current,decision);
    return decision;
  }
  async function verifyDecision(packet,d) {
    const current = await inspect(packet);
    shape(d,'format digest at votes signature','signed decision');
    const {signature,...data} = structuredClone(d);
    insist(data.format === 'bb.decision/2' && data.digest === current.digest,'Decision belongs to another version or packet.');
    votesFor(current.record,data.votes); date(data.at);
    const key = await publicKey(current.policy.reviewer);
    insist(await subtle.verify(signAlg,key,un64(signature,64),enc.encode(canon(data))),'Review signature failed.');
    return data.votes.every(v => v.outcome === 'support') ? 'Approved' : 'Returned';
  }
  async function validate(w) {
    sized(w); shape(w,'format policy items','workspace');
    insist(w.format === 'bb.workspace/2','Choose a v2 workspace.');
    policy(w.policy); if (w.policy.reviewer) await publicKey(w.policy.reviewer);
    list(w.items,150,0,'Workspace revisions');
    const versions = new Map();
    for (const entry of w.items) {
      shape(entry,'record decision notes','revision');
      const r = entry.record;
      finding(r); const prev = versions.get(r.id);
      insist(r.revision === (prev?.revision ?? 0) + 1, 'Missing or duplicate revision for ' + r.id + '.');
      versions.set(r.id,r);
      list(entry.notes,100,0,'Notes');
      const result = entry.decision === null ? null : await verifyDecision(await makePacket(w.policy,r),entry.decision);
      for (const n of entry.notes) {
        if (n && Object.hasOwn(n,'state')) {
          shape(n,'at state text','status note');
          insist(followups.slice(1).includes(n.state),'Unknown follow-up state.');
          insist(result === 'Approved','Follow-up status requires an approved revision.');
        } else shape(n,'at text','note');
        date(n.at); string(n.text,1500,'note');
      }
    }
    safe(w);
    return w;
  }
  function status(w,x) {
    const errors = assess(w.policy,x.record,latest(w));
    if (errors.length) return 'Blocked';
    if (!x.decision) return 'Ready';
    return x.decision.votes.every(v => v.outcome === 'support') ? 'Approved' : 'Returned';
  }
  function selected(w,id) {
    const x = latest(w).find(y => y.record.id === id);
    insist(x,'Finding not found.'); return x;
  }
  async function prepare(w,id) {
    const copy = structuredClone(w);
    await validate(copy);
    const x = selected(copy,id);
    insist(!x.decision,'This revision already has a decision. Create a new revision.');
    return makePacket(copy.policy,x.record,latest(copy));
  }
  async function accept(w,id,decision) {
    const copy = structuredClone(w);
    const packet = await prepare(copy,id);
    const x = selected(copy,id);
    x.decision = structuredClone(decision);
    await verifyDecision(packet,x.decision);
    return validate(copy);
  }
  async function bundle(w,id) {
    const copy = structuredClone(w);
    await validate(copy);
    const x = selected(copy,id);
    insist(x.decision,'Signed independent review required.');
    const packet = await makePacket(copy.policy,x.record,latest(copy));
    insist(await verifyDecision(packet,x.decision) === 'Approved','Resolve the returned claims and obtain a new review.');
    return sized({format:'bb.bundle/2',packet,decision:x.decision});
  }
  async function verifyBundle(b,card) {
    insist(card,'Supply a trusted public card separately.');
    const copy = structuredClone(b);
    shape(copy,'format packet decision','approved bundle');
    insist(copy.format === 'bb.bundle/2','Choose a v2 bundle.');
    const packet = await inspect(copy.packet);
    insist(canon(card) === canon(packet.policy.reviewer),'Trusted reviewer mismatch.');
    insist(await verifyDecision(packet,copy.decision) === 'Approved','Reviewer returned this revision.');
    return packet.digest;
  }
  const api = {max,parse,canon,hash,levels,followups,environments,createKey,keyId,policy,finding,assess,latest,selected,
    validate,prepare,inspect,adviceFor,sign,verifyDecision,accept,bundle,verifyBundle,status,report,substantial,safe};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BB = Object.freeze(api);
})(globalThis);
