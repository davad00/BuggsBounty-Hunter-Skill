'use strict';
const B = require('../buggsbounty-review/scripts/core.js');
const single = (num,title,asset,root,level,environment,text,quote,limits,source) => ({
  record:{id:'BB-'+String(num).padStart(4,'0'),revision:1,title,asset,root,severity:level,environment,limits,
    claims:[{text,exhibit:'E1',quote}],
    exhibits:[{id:'E1',source,environment,text:'Record ' + num + '   /   Quality review\n' + quote + '\nEnd of observation.'}]},
  decision:null,notes:[]
});
async function demo() {
  const password = crypto.randomUUID();
  const key = await B.createKey('Sample reviewer',password);
  const w={format:'bb.workspace/2',policy:{
    project:'Northstar',assets:['Audit log','Accounts','Billing','Exports'],environments:['local','staging','production'],
    author:'Sample author',recipient:'Northstar assurance team',reviewer:key.card
  },items:[]};
  const one=single(24,'Audit log omits role changes','Audit log','Missing role history','Medium','staging',
    'The audit export has no role change entry for the recorded update.',
    'Role updates recorded = 1. Matching audit entries = 0.',
    'The observation covers one staging export. The production log and older exports remain unverified.','Staging reconciliation, row 18');
  const two=single(23,'Account closure still shows as pending','Accounts','Delayed closure state','Low','production',
    'The closure receipt still displays a pending state.','Closure receipt status remains pending after confirmation.',
    'The underlying account state was not independently checked.','Local status receipt');
  two.record.exhibits[0].environment='local';
  const three=single(22,'Billing export repeats the last row','Billing','Duplicate last row','Low','local',
    'Every billing export repeats its final row.','Sample invoice export contains two copies of the final row.',
    'Only a single sample file was reviewed.','Example statement, row 34');
  const four=single(21,'Redaction missing from export preview','Exports','Unmasked labels','Medium','local',
    'The local preview shows an unmasked sample label.','Sample label displayed in full in the export preview.',
    'The downloadable copy and other environments remain unverified.','Preview review log, entry 4');
  const five=single(20,'Receipt date uses the previous day','Billing','Receipt date offset','Low','staging',
    'The receipt shows a different date from the ledger.','Recorded date differs by one day from the ledger date.',
    'The timezone of the original record could not be established.','Staging review log, entry 5');
  const six=single(19,'File history has an empty actor field','Audit log','Empty actor field','Unrated','local',
    'The history record omits the actor.','No actor is listed for the sample document.',
    'The original record was not included.','Document history');
  six.record.exhibits[0].text='';
  w.items.push(one,two,three,four,five,six);
  async function decide(x,outcome,reason) {
    const packet=await B.prepare(w,x.record.id);
    x.decision=await B.sign(packet,key,password,[{outcome,reason}]);
  }
  await decide(three,'return','One example supports a single duplicate. It cannot establish what every export contains.');
  await decide(four,'support','The cited preview record shows the sample label in full and the claim is limited to the preview.');
  await decide(five,'return','Identify the specific ledger comparison before stating the receipt date differs.');
  const v2=structuredClone(five);
  v2.decision=null; v2.record.revision++;
  v2.record.exhibits[0].source='Receipt comparison with ledger entry 42';
  w.items.push(v2);
  four.notes.push({at:new Date().toISOString(),text:'Copy retained for the next internal review.'});
  return B.validate(w);
}
module.exports={demo,single};
