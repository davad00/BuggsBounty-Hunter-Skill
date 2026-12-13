'use strict';
(() => {
 const {$,esc,icon,brand,btn,sym,input,area,select,pill,fingerprint,time,toast,error,wrap,on,modal,read,pick,download,claim}=ui;
 let w,focus='',demo=true,dirty=false,query='',filter='All',narrowList=false,tab='Evidence',finger='';
 const current=()=>BB.latest(w);
 const issues=x=>BB.assess(w.policy,x.record,current());
 const status=x=>BB.status(w,x);
 const val=id=>$(id).value;
 const version=x=>x.record.id+'-r'+x.record.revision;
 const empty=txt=>'<p class="empty">'+esc(txt)+'</p>';
 const history=id=>w.items.filter(x=>x.record.id===id).reverse();
 function head() {
   $('top').innerHTML=brand()+'<div class="tools">'+(dirty?'<span class="warning">Unsaved</span>':'')+
     btn('open','Open','open','ghost')+btn('save','Save','save')+btn('new','New workspace','plus','primary')+'</div>';
   on('open',()=>pick(async data=>{
     const next=await BB.validate(data);
     if(dirty && !confirm('Discard unsaved changes and open the selected workspace?')) return;
     await start(next,false);
   }));
   on('save',async()=>{
     await BB.validate(w);
     download('BuggsBounty-'+(demo?'sample-':'')+'workspace.json',w);
     dirty=false;head();toast('Workspace download requested. Keep it in a private folder.');
   });
   on('new',newSpace);
 }
 function newSpace() {
   modal('New workspace',input('project','Project name')+input('author','Author name or alias')+
    input('recipient','Recipient or team name')+input('assets','Components, separated by commas','',1000)+
    '<fieldset><legend>Permitted evidence environments</legend><div class="row">'+BB.environments.map(e=>'<label class="tick"><input type="checkbox" name="env" value="'+e+'" '+(e==='local'?'checked':'')+'>'+e+'</label>').join('')+'</div></fieldset>'+
    '<label>Reviewer public card, optional<input type="file" accept=".json" id="public"></label><p class="muted">A reviewer can make a card in the Reviewer tab. Confirm their fingerprint separately before preparing a packet.</p>',
    'Create workspace',async()=>{
     const f=$('public').files[0];
     const p={project:val('project').trim(),author:val('author').trim(),recipient:val('recipient').trim(),assets:val('assets').split(',').map(a=>a.trim()),
       environments:[...document.querySelectorAll('input[name=env]:checked')].map(e=>e.value),reviewer:f?await read(f):null};
     const next=await BB.validate({format:'bb.workspace/2',policy:p,items:[]});
     if(p.reviewer && !confirm('Confirm the reviewer fingerprint with '+p.reviewer.name+' before pinning it.\n\n'+await BB.keyId(p.reviewer))) throw Error('Reviewer card was not pinned.');
     if(dirty && !confirm('Discard unsaved changes and create this workspace?')) throw Error('Save your workspace first.');
     await start(next,false,true);
    });
 }
 async function start(obj,isDemo,edited=false) {
   const valid=await BB.validate(obj);
   finger=valid.policy.reviewer?await BB.keyId(valid.policy.reviewer):'';
   w=valid;demo=isDemo||w.policy.reviewer?.key===globalThis.DEMO.policy.reviewer.key;dirty=edited;filter='All';query='';tab='Evidence';narrowList=false;focus=current()[0]?.record.id||'';
   render();
 }
 async function commit(next,id=focus) {
   const valid=await BB.validate(next);
   finger=valid.policy.reviewer?await BB.keyId(valid.policy.reviewer):'';
   w=valid;dirty=true;focus=id;query='';filter='All';narrowList=false;render();
 }
 function pin() {
   pick(async card=>{
     const fp=await BB.keyId(card);
     const next=structuredClone(w);
     if(next.policy.reviewer) throw Error('Reviewer already pinned.');
     next.policy.reviewer=card; await BB.validate(next);
     if(confirm('Confirm this fingerprint separately with '+card.name+'. The reviewer will be fixed for this workspace.\n\n'+fp)) await commit(next);
   });
 }
 function policy() {
   const p=w.policy;
   modal('Workspace details','<dl>'+[['Project',p.project],['Author',p.author],['Recipient',p.recipient],['Components',p.assets.join(', ')],['Environments',p.environments.join(', ')],['Reviewer',p.reviewer?.name||'Unassigned']].map(([key,v])=>'<dt>'+key+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>'+
    (finger?'<h3>Reviewer fingerprint</h3>'+fingerprint(finger):btn('assign','Pin reviewer card','key'))+
    '<p class="muted">The scope applies to all revisions. Use a new workspace for a different recipient, scope or reviewer.</p>'+
    (demo?'<p class="warning">These examples use a sample public key. Create a new workspace for your own reports.</p>':''),null);
   on('assign',()=>{$('modal').close();pin();});
 }
 function render() {
   head();
   $('app').innerHTML='<div class="project"><div class="row">'+icon('layers',22)+'<h1>'+esc(w.policy.project)+'</h1>'+
     (demo?'<span class="sample">Sample data</span>':'')+sym('scope','Workspace details','info')+
     '</div><div class="row right"><span class="local">'+icon('lock',15)+' Local only</span>'+
     (!finger?btn('pin','Pin reviewer','key'):'')+btn('add','New finding','plus','light')+'</div></div>'+
     '<div class="desk '+(narrowList?'browsing':'')+'"><aside class="queue"><div class="line"><h2>Findings <span class="count">'+current().length+'</span></h2>'+
     '<select id="status" aria-label="Filter by status">'+ui.options(['All','Ready','Blocked','Returned','Approved'],filter)+'</select></div>'+
     '<label class="search">'+icon('search',17)+'<input id="query" type="search" aria-label="Find a report" placeholder="Search findings" value="'+esc(query)+'"></label><div id="cases"></div></aside>'+
     '<section class="detail" id="detail" aria-label="Selected finding"></section></div>';
   on('scope',policy);on('add',()=>edit(null));on('pin',pin);
   on('query',()=>{query=val('query');chooseResult();},'input');
   on('status',()=>{filter=val('status');chooseResult();},'change');
   list();detail();
 }
 const matches=()=>current().filter(x=>(filter==='All'||status(x)===filter)&&[x.record.title,x.record.asset,x.record.root,x.record.id].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 function chooseResult() {
   if(!matches().some(x=>x.record.id===focus)){ focus=matches()[0]?.record.id||'';tab='Evidence'; }
   list();detail();
 }
 function list() {
   $('cases').innerHTML=matches().map(x=>{
    const r=x.record;
    return '<button class="item" data-id="'+r.id+'" aria-pressed="'+(focus===r.id)+'"><span class="line"><span class="mono">'+r.id+'</span>'+pill(status(x))+'</span><strong>'+esc(r.title)+'</strong><span class="item-meta">'+esc(r.asset)+' <i></i> '+esc(r.environment)+'</span></button>';
   }).join('')||empty(w.items.length?'No findings match this search.':'Use New finding to add your first record.');
   document.querySelectorAll('[data-id]').forEach(el=>el.onclick=()=>{
     focus=el.dataset.id;narrowList=false;tab='Evidence';render();
   });
 }
 function trail(r) {
   return '<div class="trail">'+history(r.id).map(x=>'<article><h3>Revision '+x.record.revision+'</h3><p>'+esc(x.record.title)+'</p>'+
     (x.decision?'<div class="sub">'+esc(w.policy.reviewer.name)+' · '+time(x.decision.at)+'</div>'+x.decision.votes.map((v,i)=>'<p class="reason"><strong>Claim '+(i+1)+' · '+(v.outcome==='support'?'Supported':'Returned')+'</strong><br>'+esc(v.reason)+'</p>').join('')+fingerprint(x.decision.digest):'<p class="muted">No decision recorded.</p>')+
     x.notes.map(n=>'<p class="note"><span class="sub">'+time(n.at)+'</span><br>'+(n.state?'<strong>'+esc(n.state)+'</strong><br>':'')+esc(n.text)+'</p>').join('')+
     (r.revision!==x.record.revision?'<details><summary>Earlier report</summary><pre>'+esc(BB.report(w.policy,x.record))+'</pre></details>':'')+
     '</article>').join('')+'</div>'+btn('note','Add follow-up note','plus');
 }
 function inspector(x) {
   const r=x.record,s=status(x),problems=issues(x);
   const checks=[
    ['Workspace scope',['scope']],['Cited evidence',['empty','evidence','unused','claim','citation']],
    ['Environment match',['environment']],['Limits and duplicates',['limits','cause','duplicate']],['Privacy screen',['privacy']],['Reviewer assigned',['reviewer']]];
   const rows=checks.map(([title,codes])=>{
     const msgs=problems.filter(v=>codes.includes(v.code));
     return '<li class="'+(msgs.length?'fail':'ok')+'">'+icon(msgs.length?'alert':'check',16)+'<div>'+title+msgs.map(m=>'<small>'+esc(m.message)+'</small>').join('')+'</div></li>';
   });
   const passed=checks.filter(([,codes])=>!problems.some(e=>codes.includes(e.code))).length;
   const hint={Ready:'Have a separate reviewer check every claim.',Blocked:'Resolve the flagged items before requesting review.',Returned:'Read the decision in History, then revise the finding.',Approved:'The signature covers this report and all exhibits.'}[s];
   return '<aside class="inspector"><section><div class="line"><h3>Preflight</h3><span class="mono">'+passed+' / '+checks.length+'</span></div>'+
    '<div class="meter" aria-hidden="true">'+checks.map(([,codes])=>'<i class="'+(problems.some(v=>codes.includes(v.code))?'bad':'')+'"></i>').join('')+'</div>'+
    '<ul>'+rows.join('')+'</ul></section><section><h3>Independent review</h3><p>'+esc(w.policy.reviewer?.name||'Unassigned')+'</p><p class="muted">'+hint+'</p>'+
    (s==='Ready'?btn('request','Save review packet','save','primary')+btn('accept','Import decision','upload'):
      s==='Approved'?btn('export','Export signed bundle','shield','primary'):s==='Returned'&&tab!=='History'?btn('reason','Read decision','clock'):'')+
    '</section><section class="compact"><dl><dt>Root cause</dt><dd>'+esc(r.root||'Unspecified')+'</dd><dt>Recipient</dt><dd>'+esc(w.policy.recipient)+'</dd>'+
    '<dt>Confidence</dt><dd>'+({Ready:'Awaiting review',Blocked:'Insufficient',Returned:'Disputed',Approved:'Reviewer supported'})[s]+'</dd>'+
    (x.notes.some(n=>n.state)?'<dt>Recorded follow-up</dt><dd>'+esc(x.notes.filter(n=>n.state).at(-1).state)+'</dd>':'')+'</dl></section></aside>';
 }
 function detail() {
   const back=btn('browse','All findings','back','mobile');
   if(!focus) {
     $('detail').innerHTML=back+empty(w.items.length?'Choose a matching finding.':'Add a finding to start reviewing evidence.');
     on('browse',()=>{narrowList=true;render();});return;
   }
   const x=BB.selected(w,focus),r=x.record;
   const tabs=['Evidence','Report','History'];
   $('detail').innerHTML=back+'<div class="paper"><div class="line"><div class="row"><span class="mono">'+r.id+' / r'+r.revision+'</span>'+pill(status(x))+'</div>'+
     btn('edit',x.decision?'Revise':'Edit','edit','small')+'</div><h2 class="title">'+esc(r.title)+'</h2>'+
     '<div class="meta"><span>'+esc(r.asset)+'</span><span>'+esc(r.environment)+'</span><span>'+esc(r.severity)+' severity</span></div>'+
     '<div class="tabs">'+tabs.map(k=>'<button data-tab="'+k+'" aria-pressed="'+(tab===k)+'">'+k+'</button>').join('')+'</div>'+
     (tab==='Evidence'?(r.claims.map((c,i)=>claim(r,c,i)).join('')||empty('Add a claim and supporting text.'))+'<div class="limits">'+icon('info',17)+'<div><h3>What remains unverified</h3><p>'+esc(r.limits||'Describe the limits of this evidence.')+'</p></div></div>':
       tab==='History'?trail(r):'<h3>Report preview</h3><pre class="report">'+esc(BB.report(w.policy,r))+'</pre>')+'</div>'+inspector(x);
   on('browse',()=>{narrowList=true;render();});on('edit',()=>edit(x));
   document.querySelectorAll('[data-tab]').forEach(el=>el.onclick=()=>{tab=el.dataset.tab;detail();});
   on('reason',()=>{tab='History';detail();});
   on('request',async()=>{
     const packet=await BB.prepare(w,r.id);
     download(version(x)+'-review.json',packet);
     toast(demo?'Sample packet only. Create a workspace to use your own reviewer.':'Give the reviewer the packet only. Keep your workspace private.');
   });
   on('accept',()=>pick(async decision=>{
     const next=await BB.accept(w,r.id,decision);
     tab='History';await commit(next,r.id);toast('Signature verified. Save the updated workspace.');
   }));
   on('export',async()=>{
     const data=await BB.bundle(w,r.id);
     await BB.verifyBundle(data,w.policy.reviewer);
     download(version(x)+'-approved.json',data);toast('Verified bundle prepared locally. Nothing was sent.');
   });
   on('note',()=>modal('Follow-up note',(status(x)==='Approved'?select('tracking','Record an external status, if known',BB.followups,BB.followups[0])+'<p class="muted">Only record events that have already happened. This updates your private log.</p>':'')+area('noteText','Private note','',1500,5),'Add note',async()=>{
     const next=structuredClone(w);
     const n={at:new Date().toISOString(),text:val('noteText')};
     if($('tracking') && val('tracking')!==BB.followups[0]) n.state=val('tracking');
     BB.selected(next,r.id).notes.push(n);
     await commit(next,r.id);
   }));
 }
 function edit(old) {
   const p=w.policy,firstEnv=p.environments[0];
   const id=old?.record.id||'BB-'+String(Math.max(0,...current().map(x=>Number(x.record.id.slice(3))))+1).padStart(4,'0');
   const r=old?.record??{title:'',asset:p.assets[0],root:'',severity:'Unrated',environment:firstEnv,limits:'',claims:[],exhibits:[]};
   let index=0;
   function pair(c={},e={}) {
     const i=++index;
     return '<fieldset class="pair" data-n="'+i+'"><legend>Claim and exhibit</legend>'+
       area('statement'+i,'Claim',c.text,2000,2,false)+input('source'+i,'Source label',e.source,120,false)+
       select('origin'+i,'Evidence environment',BB.environments,e.environment||r.environment)+
       area('raw'+i,'Redacted source text',e.text,65536,4,false)+
       area('quote'+i,'Exact supporting quote',c.quote,1500,2,false)+
       '<button type="button" class="delete">Remove pair</button></fieldset>';
   }
   const referenced=r.claims.map(c=>pair(c,r.exhibits.find(e=>e.id===c.exhibit)));
   const extra=r.exhibits.filter(e=>!r.claims.some(c=>c.exhibit===e.id)).map(e=>pair({},e));
   modal(old?(old.decision?'New revision of ':'Edit ')+id:'New finding',
     input('title','Finding title',r.title,150)+'<div class="grid2">'+select('component','Component',p.assets,r.asset)+
     select('env','Claim environment',p.environments,r.environment)+select('level','Reported severity',BB.levels,r.severity)+input('root','Root cause label',r.root,100,false)+'</div>'+
     '<p class="muted">Use redacted text only. Keep the source environment accurate. Each citation needs at least 12 letters or digits.</p>'+
     '<div id="pairs">'+([...referenced,...extra].join('')||pair())+'</div>'+btn('another','Add claim and exhibit','plus')+
     area('limits','What remains unverified',r.limits,2000,3,false),
     old?.decision?'Save new revision':'Save finding',async()=>{
       const record={id,revision:old?r.revision+Number(Boolean(old.decision)):1,title:val('title').trim(),asset:val('component'),environment:val('env'),
         root:val('root').trim(),severity:val('level'),limits:val('limits').trim(),claims:[],exhibits:[]};
       document.querySelectorAll('.pair').forEach((block,k)=>{
         const i=block.dataset.n,ref='E'+(k+1);
         record.claims.push({text:val('statement'+i).trim(),quote:val('quote'+i).trim(),exhibit:ref});
         record.exhibits.push({id:ref,source:val('source'+i).trim(),environment:val('origin'+i),text:val('raw'+i)});
       });
       const next=structuredClone(w);
       if(old&&!old.decision) BB.selected(next,id).record=record;
       else next.items.push({record,decision:null,notes:[]});
       tab='Evidence';await commit(next,id);
     });
   on('another',()=>{
     if(document.querySelectorAll('.pair').length>=12) throw Error('Use at most 12 claims.');
     $('pairs').insertAdjacentHTML('beforeend',pair());$('statement'+index).focus();
   });
   on('pairs',e=>{if(e.target.matches('button.delete'))e.target.closest('fieldset').remove();});
 }
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
 start(structuredClone(globalThis.DEMO),true).catch(e=>{
   $('app').textContent='Could not start the desk. '+e.message;error(e);
 });
})();
