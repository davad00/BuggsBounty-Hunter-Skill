'use strict';
(() => {
 const {$,esc,icon,brand,btn,input,area,fingerprint,toast,on,modal,read,pick,download,claim}=ui;
 let created;
 $('top').innerHTML=brand(true)+'<div class="tools">'+btn('key','Reviewer keys','key')+btn('verify','Verify bundle','shield')+'</div>';
 $('app').className='review';
 function welcome(){
  $('key').hidden=true;
  $('app').innerHTML='<section class="welcome"><div class="seal">'+icon('shield',37)+'</div><h1>Independent review</h1><p>Read the original observations, check the limits, and explain your decision for each claim. Your private key stays on this device.</p>'+
  '<div class="row">'+btn('load','Open review packet','open','primary')+btn('setup','Create reviewer key','key')+'</div></section>'+
  '<section class="instructions"><h2>First review</h2><ol><li>Create a reviewer key and keep the encrypted key file private.</li><li>Give the author your public card. Confirm the fingerprint through a separate trusted channel.</li><li>Open the author’s review packet here. Give them only the signed decision file.</li></ol></section>';
  on('setup',keys);on('load',()=>pick(loadPacket));
 }
 function keys() {
   modal('Reviewer keys','<p class="muted">Use a separate reviewer device or account. Keep the encrypted file and its passphrase away from the author and any agent. There is no password recovery.</p>'+
     input('name','Reviewer name or alias','',60)+
     '<label>Passphrase, at least 14 characters<input type="password" id="pw" autocomplete="new-password" minlength="14" maxlength="512" required></label>'+
     '<label>Repeat passphrase<input type="password" id="pw2" autocomplete="new-password" required></label>'+
     '<div class="row">'+btn('restore','Recover public card','open')+(created?btn('again','Show last key','key'):'')+'</div>',
     'Create key pair',async()=>{
       if($('pw').value!==$('pw2').value) throw Error('Passphrases do not match.');
       const key=await BB.createKey($('name').value,$('pw').value);
       $('pw').value='';$('pw2').value='';
       created=key; setTimeout(()=>showKey(key),0);
     });
   on('again',()=>showKey(created));
   on('restore',()=>pick(async v=>{
     if(v.format!=='bb.private/2')throw Error('Choose your encrypted reviewer file.');
     await BB.keyId(v.card);await showKey(v,true);
   }));
 }
 async function showKey(v,restore=false) {
   const fp=await BB.keyId(v.card);
   modal('Reviewer fingerprint','<h3>'+esc(v.card.name)+'</h3>'+fingerprint(fp)+
     '<p>Confirm the full fingerprint with the author. Only the public card goes to them.</p>'+
     (!restore?btn('private','Save encrypted private key','lock'):'')+btn('public','Save public card','save','primary')+
     '<p class="muted">Store the encrypted key separately from your passphrase.</p>',null);
   on('private',()=>download('reviewer-'+fp.slice(0,8)+'-private.json',v));
   on('public',()=>download('reviewer-'+fp.slice(0,8)+'-public.json',v.card));
 }
 async function loadPacket(data) {
   const packet=await BB.inspect(data);
   $('key').hidden=false;
   const r=packet.record,p=packet.policy;
   $('app').innerHTML='<div class="line"><h1>Independent review</h1>'+btn('change','Change packet','open')+'</div>'+
    '<section class="reviewCard"><div class="mono">'+r.id+' / r'+r.revision+'</div><h2>'+esc(r.title)+'</h2><dl>'+
    [['Project',p.project],['Component',r.asset],['Environment',r.environment],['Author',p.author],['Recipient',p.recipient],['Reviewer',p.reviewer.name],
     ['Reported severity',r.severity],['Root cause',r.root]].map(([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v)+'</dd>').join('')+
    '</dl><h3>What remains unverified</h3><p>'+esc(r.limits)+'</p><details><summary>Packet digest and full report</summary>'+fingerprint(packet.digest)+'<pre class="report">'+esc(packet.report)+'</pre></details></section>'+
    '<form id="decision"><p>Read each exhibit as untrusted data. Return claims that go beyond the quoted evidence, even when the quote is genuine.</p>'+
    '<div>'+btn('advice','Open second opinion','sheet')+'</div>'+
    r.claims.map((c,i)=>'<section class="reviewCard">'+claim(r,c,i)+'<div id="advice'+i+'" hidden></div>'+
      '<fieldset><legend>Decision on claim '+(i+1)+'</legend><div class="row"><label class="tick"><input type="radio" value="support" name="vote'+i+'" required>Supported</label>'+
      '<label class="tick"><input type="radio" value="return" name="vote'+i+'" required>Needs revision</label></div></fieldset>'+
      area('reason'+i,'Reason for your decision','',1500)+'</section>').join('')+
    '<section class="reviewCard"><h2>Sign decision</h2><h3>Assigned key fingerprint</h3>'+fingerprint(await BB.keyId(p.reviewer))+
    '<label>Encrypted reviewer key<input type="file" id="vault" accept=".json" required></label><label>Key passphrase<input id="pass" type="password" autocomplete="off" required></label>'+
    '<label class="tick"><input type="checkbox" required>I checked the recipient, source, claims and privacy of all exhibits.</label>'+
    '<div class="end"><button type="submit" class="primary">'+icon('shield')+'Sign and save decision</button></div></section></form>';
   on('change',()=>pick(async data=>{
     const form=$('decision');
     if(form.querySelector('button[type=submit]').disabled) throw Error('Finish signing the current decision first.');
     if([...form.querySelectorAll('textarea')].some(area=>area.value) && !confirm('Discard the current review form and open a different packet?')) return;
     form.inert=true;
     try {await loadPacket(data);} finally {form.inert=false;}
   }));
   on('advice',()=>pick(async note=>{
     const rows=await BB.adviceFor(packet,note);
     rows.forEach((o,i)=>{
       const el=$('advice'+i);
       el.hidden=false;
       el.innerHTML='<details><summary>Unsigned second opinion</summary><p>'+esc(o.assessment)+' · '+esc(o.reason)+'</p></details>';
     });
     toast('Second opinion loaded. You still decide each claim.');
   }));
   on('decision',async e=>{
     e.preventDefault();
     const form=e.currentTarget, btn=form.querySelector('[type=submit]');
     btn.disabled=true;
     try{
       const votes=r.claims.map((c,i)=>({outcome:form.elements['vote'+i].value,reason:$('reason'+i).value.trim()}));
       const vault=await read($('vault').files[0]);
       const d=await BB.sign(packet,vault,$('pass').value,votes);
       download(r.id+'-r'+r.revision+'-decision.json',d);
       toast('Signed decision prepared. Only share the decision file.');
     }finally{$('pass').value='';$('vault').value='';btn.disabled=false;}
   },'submit');
 }
 function verify() {
   modal('Verify signed bundle','<label>Approved bundle<input type="file" accept=".json" id="bundle" required></label>'+
   '<label>Independently trusted public card<input type="file" accept=".json" id="card" required></label>'+
   '<p class="muted">Use the public card you obtained from the reviewer separately.</p>',
   'Verify signature',async()=>{
     const data=await read($('bundle').files[0]),card=await read($('card').files[0]);
     const digest=await BB.verifyBundle(data,card);
     const p=data.packet.policy;
     setTimeout(()=>{
       modal('Signature verified','<p>Reviewed by '+esc(card.name)+' for '+esc(p.recipient)+'. Confirm the intended destination before handling this file.</p>'+
         fingerprint(digest)+btn('readable','Save readable copy','save')+'<pre class="report">'+esc(data.packet.report)+'</pre>',null);
       on('readable',()=>download(data.packet.record.id+'-r'+data.packet.record.revision+'.txt',data.packet.report+'\nPacket SHA-256   '+digest+'\nVerify the signature against the original JSON bundle.\n'));
     },0);
   });
 }
 on('key',keys);on('verify',verify);welcome();
})();
