#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const B = require('./core.js');
function load(file) {
  if (!file || !fs.lstatSync(file).isFile() || fs.statSync(file).size > B.max) throw Error('Choose a regular JSON file up to 8 MiB.');
  return B.parse(new TextDecoder('utf-8',{fatal:true}).decode(fs.readFileSync(file)));
}
function save(path,obj) {
  if (!path || !path.endsWith('.json')) throw Error('Choose a new .json output path.');
  const text = JSON.stringify(obj);
  if (Buffer.byteLength(text)>B.max) throw Error('File exceeds 8 MiB.');
  fs.writeFileSync(path,text,{flag:'wx',mode:0o600});
  console.log('Created ' + path);
}
async function main([task,a,b,c,d]) {
  if (task === 'card') return console.log(await B.keyId(load(a)));
  if (task === 'verify') {
    const data=load(a);
    const digest=await B.verifyBundle(data,load(b));
    return console.log('Signature verified for',data.packet.record.id,'revision',data.packet.record.revision,'recipient',data.packet.policy.recipient,'SHA-256',digest);
  }
  if (task === 'inspect') {
    const packet=await B.inspect(load(a));
    console.log('Structure and digest match. Independent review still required.');
    console.log('Digest',packet.digest,'\nReviewer fingerprint',await B.keyId(packet.policy.reviewer));
    return;
  }
  if (['check','prepare','apply','export'].includes(task)) {
    const w=await B.validate(load(a));
    if(task==='check'){
      const results=B.latest(w).map(x=>({id:x.record.id,revision:x.record.revision,status:B.status(w,x),issues:B.assess(w.policy,x.record,B.latest(w))}));
      console.log(JSON.stringify(results,null,2));
      if(results.some(r=>r.issues.length || r.status==='Returned')) process.exitCode=1;
      return;
    }
    if(task==='apply') return save(d,await B.accept(w,b,load(c)));
    return save(c,task==='export'?await B.bundle(w,b):await B.prepare(w,b));
  }
  console.log(['node review.cjs <command>','check workspace.json','prepare workspace.json BB-0001 request.json',
    'inspect request.json','apply workspace.json BB-0001 decision.json updated.json',
    'export updated.json BB-0001 bundle.json','verify bundle.json trusted-public.json','card trusted-public.json'].join('\n'));
  if(task && !['help','--help'].includes(task)) process.exitCode=2;
}
main(process.argv.slice(2)).catch(e=>{ console.error(e.message); process.exitCode=2; });
