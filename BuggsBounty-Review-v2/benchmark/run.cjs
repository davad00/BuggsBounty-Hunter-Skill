'use strict';
const fs = require('node:fs');
const path = require('node:path');
const B = require('../buggsbounty-review/scripts/core.js');
function read(p) {
  if (!fs.lstatSync(p).isFile() || fs.statSync(p).size > B.max) throw Error('Use a regular file up to 8 MiB.');
  return B.parse(fs.readFileSync(p,'utf8'));
}
const local = name => path.join(__dirname,name+'.json');
const value = x => Number.isSafeInteger(Number(x)) && Number(x)>=0 && x!==''?Number(x):null;
async function run() {
  const [file,elapsed,input,output]=process.argv.slice(2);
  const start=performance.now();
  const packet=await B.inspect(read(local('packet')));
  const expected=read(local('expected'));
  if(expected.length!==packet.record.claims.length) throw Error('Label count does not match.');
  const validationMs=performance.now()-start;
  const t=performance.now();
  const rows=await B.adviceFor(packet,read(file||local('sample-advice')));
  const checkMs=performance.now()-t;
  const counters={correct:0,falseAccepts:0,falseReturns:0,unclear:0};
  rows.forEach((a,i)=>{
    if(a.assessment===expected[i]) counters.correct++;
    if(a.assessment==='unclear') counters.unclear++;
    if(a.assessment==='supported' && expected[i]==='unsupported') counters.falseAccepts++;
    if(a.assessment==='unsupported' && expected[i]==='supported') counters.falseReturns++;
  });
  const rejected=expected.filter(x=>x==='unsupported').length;
  if ([elapsed,input,output].some(x=>x!==undefined && value(x)===null)) throw Error('Usage and elapsed values must be nonnegative integers.');
  console.log(JSON.stringify({
    source:file?'Supplied advice':'Saved blind example. No new model run.',
    claims:rows.length,...counters,accuracy:counters.correct/expected.length,
    falsePositiveRate:rejected?counters.falseAccepts/rejected:null,
    local:{validationMs:+validationMs.toFixed(2),scoringMs:+checkMs.toFixed(2),modelTokens:0},
    review:{elapsedMs:value(elapsed),inputTokens:value(input),outputTokens:value(output)}
  },null,2));
  if(counters.correct!==expected.length) process.exitCode=1;
}
run().catch(e=>{console.error(e.message);process.exitCode=2});
