'use strict';
const {test,before}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const B=require('../buggsbounty-review/scripts/core.js');
require('../desk/example.js');
const clone=structuredClone;
const reset=()=>clone(initial);
const yes=[{outcome:'support',reason:'The row shows a single discrepancy as claimed.'}];
const no=[{outcome:'return',reason:'The record is incomplete for the stated period.'}];
const password=crypto.randomUUID();
const id='BB-0024';
let vault,other,initial,packet,approval,returned,done,bundle;
before(async()=>{
  vault=await B.createKey('Independent review',password);
  other=await B.createKey('Second desk',password);
  initial={format:'bb.workspace/2',policy:{...clone(DEMO.policy),reviewer:vault.card},items:[clone(DEMO.items[0])]};
  packet=await B.prepare(initial,id);
  approval=await B.sign(packet,vault,password,yes);
  returned=await B.sign(packet,vault,password,no);
  done=await B.accept(initial,id,approval);
  bundle=await B.bundle(done,id);
});
const bad=(mutate,match)=>async()=>{
  const w=reset();
  mutate(w.items[0].record,w.policy,w);
  await assert.rejects(B.prepare(w,id),match);
};
test('A zero-byte exhibit is incomplete',bad(r=>r.exhibits[0].text='',/meaningful/));
test('Whitespace is not evidence',bad(r=>r.exhibits[0].text='  \n  ',/meaningful/));
test('Obvious placeholder text cannot be cited',bad(r=>r.exhibits[0].text=r.claims[0].quote='TODO add the observation',/meaningful/));
test('Local evidence cannot support a production label',bad(r=>{r.environment='production';r.exhibits[0].environment='local';},/local/));
test('Local evidence cannot support a staging label',bad(r=>r.exhibits[0].environment='local',/local/));
test('An empty draft cannot enter review',bad(r=>{r.claims=[];r.exhibits=[];},/at least one claim/));
test('An invented approval flag grants nothing',async()=>{
 const w=reset(); w.items[0].decision={approved:true};
 await assert.rejects(B.bundle(w,id),/signed decision/);
});
test('Unsigned exports are refused',async()=>assert.rejects(B.bundle(initial,id),/Signed independent/));
test('A different attachment with an identical cited quote invalidates review',async()=>{
 const w=reset(); w.items[0].record.exhibits[0].text+='\nOne additional observation.';
 const revised=await B.prepare(w,id);
 assert.notEqual(revised.digest,packet.digest);
 await assert.rejects(B.accept(w,id,approval),/another version/);
});
test('A later follow-up preserves the exact approved file',async()=>{
 const w=clone(done);
 w.items[0].notes.push({state:'Acknowledged',text:'Follow-up stored privately.',at:new Date().toISOString()});
 assert.deepEqual(await B.bundle(w,id),bundle);
});
test('A private note cannot promote an unsigned draft to delivered',async()=>{
 const w=reset();w.items[0].notes.push({state:'Delivery recorded',text:'Unverified private note.',at:new Date().toISOString()});
 await assert.rejects(B.validate(w),/approved revision/);
});
test('Recipient changes invalidate approval',async()=>{
 const w=clone(done);w.policy.recipient='Different team';
 await assert.rejects(B.bundle(w,id),/another version/);
});
test('A change in permitted scope invalidates the decision',async()=>{
 const w=clone(done);w.policy.assets.push('New component');
 await assert.rejects(B.bundle(w,id),/another version/);
});
test('A new revision starts without approval and retains the earlier reason',async()=>{
 const w=await B.accept(initial,id,returned);
 w.items.push({record:{...clone(w.items[0].record),revision:2},decision:null,notes:[]});
 await B.validate(w);
 assert.equal(B.status(w,B.latest(w)[0]),'Ready');
 assert.equal(w.items[0].decision.votes[0].reason,no[0].reason);
 await assert.rejects(B.bundle(w,id),/Signed independent/);
 await assert.rejects(B.accept(w,id,approval),/another version/);
});
test('A decision cannot overwrite history',async()=>assert.rejects(B.accept(done,id,returned),/already/));
test('A returned case cannot be exported as approved',async()=>{
 const w=await B.accept(initial,id,returned);
 await assert.rejects(B.bundle(w,id),/returned/);
});
test('An exact quotation is required',bad(r=>r.claims[0].quote='A sentence that appears nowhere.',/exact/));
test('An unreferenced attachment is blocked',bad(r=>r.exhibits.push({...r.exhibits[0],id:'E2'}),/Remove or cite/));
test('A missing exhibit is blocked',bad(r=>r.claims[0].exhibit='E2',/exact/));
test('Identical claims are flagged',bad(r=>r.claims.push(clone(r.claims[0])),/distinct/));
test('A duplicate root is blocked even with different casing',bad((r,p,w)=>{
 w.items.push({record:{...clone(r),id:'BB-0100',root:r.root.toUpperCase()},notes:[],decision:null});
},/Same root/));
test('Out of scope asset is blocked',bad(r=>r.asset='Elsewhere',/workspace scope/));
test('Out of scope environment is blocked',bad((r,p)=>p.environments=['local'],/workspace scope/));
test('Missing limits are flagged',bad(r=>r.limits='  ',/unverified/));
test('Private fields never enter a valid record',bad(r=>r.exhibits[0].text+='\nCookie: sample-only',/credentials/));
test('Email addresses are held for redaction',bad(r=>r.title='For example@example.invalid',/email/));
test('Binary control characters are invalid',bad(r=>r.exhibits[0].text+='\0',/exhibit text/));
test('Unknown attachment fields cannot ride along',bad(r=>r.path='local.txt',/fields/));
test('Unexpected wrapper fields are refused',async()=>assert.rejects(B.verifyBundle({...bundle,extra:{}},vault.card),/fields/));
test('Key substitution fails external verification',async()=>assert.rejects(B.verifyBundle(bundle,other.card),/mismatch/));
test('External verification requires a trusted key',async()=>assert.rejects(B.verifyBundle(bundle),/trusted/));
test('A different private key cannot sign',async()=>assert.rejects(B.sign(packet,other,password,yes),/assigned/));
test('Incorrect key passphrase fails',async()=>assert.rejects(B.sign(packet,vault,password+'x',yes),/unlock/));
test('Self review is blocked by author alias',bad((r,p)=>p.author=' INDEPENDENT  REVIEW ',/different/));
test('A draft without reviewer cannot enter review',bad((r,p)=>p.reviewer=null,/reviewer card/));
test('A signature must cover all votes',async()=>assert.rejects(B.sign(packet,vault,password,[]),/Decisions/));
test('Reviewer must give a reason',async()=>assert.rejects(B.sign(packet,vault,password,[{outcome:'support',reason:'ok'}]),/explain/));
test('Altering a reason invalidates the signature',async()=>{
 const b=clone(bundle);b.decision.votes[0].reason='An alternative statement that was never signed.';
 await assert.rejects(B.verifyBundle(b,vault.card),/signature failed/);
});
test('Replacing the displayed report is detected',async()=>{
 const b=clone(bundle);b.packet.report+='Edited.';
 await assert.rejects(B.verifyBundle(b,vault.card),/integrity/);
});
test('A packet with a recomputed digest still needs a new signature',async()=>{
 const w=reset();w.items[0].record.title='Updated title';
 await assert.rejects(B.verifyBundle({...bundle,packet:await B.prepare(w,id)},vault.card),/another version/);
});
test('Multi-claim finding with one return remains returned',async()=>{
 const w=reset(),r=w.items[0].record;r.claims.push({...r.claims[0],text:'There is one update in this sample.'});
 const p=await B.prepare(w,id);const d=await B.sign(p,vault,password,[...yes,...no]);
 assert.equal(await B.verifyDecision(p,d),'Returned');
});
test('Demo signatures survive reopening',async()=>{
 const w=await B.validate(B.parse(JSON.stringify(DEMO)));
 assert.equal(B.latest(w).length,6);
 assert.equal(B.status(w,B.selected(w,'BB-0021')),'Approved');
});
test('A clean case verifies against the independent card',async()=>{
 assert.equal(await B.verifyBundle(bundle,vault.card),packet.digest);
 assert.equal(initial.items[0].decision,null);
});
test('Untrusted advice never counts as a signature',async()=>{
 const p=require('../benchmark/packet.json'),a=require('../benchmark/sample-advice.json');
 assert.equal((await B.adviceFor(p,a)).length,6);
 await assert.rejects(B.verifyDecision(p,a),/signed decision/);
});
test('Advice from another packet is refused',async()=>{
 await assert.rejects(B.adviceFor(packet,require('../benchmark/sample-advice.json')),/another packet/);
});
test('Large or malformed input cannot enter the workspace',()=>{
 assert.throws(()=>B.parse('x'.repeat(B.max+1)),/8 MiB/);
 assert.throws(()=>B.parse('invalid'),/JSON/);
});
test('Pages explicitly forbid connections and include only local scripts',()=>{
 for(const name of ['index.html','reviewer.html']){
  const html=fs.readFileSync(path.resolve(__dirname,'..',name),'utf8');
  assert.match(html,/connect-src 'none'/);
  for(const [,src] of html.matchAll(/<script defer src="([^"]+)"/g)){
    assert.match(src,/^(desk|buggsbounty-review\/scripts)\/[a-z.]+$/);
    const file=fs.readFileSync(path.resolve(__dirname,'..',src),'utf8');
    assert.doesNotMatch(file,/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|eval)\s*\(/);
  }
 }
});
