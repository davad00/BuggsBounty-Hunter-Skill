'use strict';
const ui = (() => {
  const $=id=>document.getElementById(id);
  const esc = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icons = {
    plus:'M12 5v14M5 12h14',close:'M6 6l12 12M18 6 6 18',back:'m14 6-6 6 6 6',
    open:'M3 17V5h6l3 3h8v3M3 19l3-8h16l-3 8z',save:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
    upload:'M12 16V3m-5 5 5-5 5 5M4 16v4h16v-4',search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
    check:'m5 12 4 4 10-10',shield:'M12 3 4 6v6q0 6 8 10 8-4 8-10V6ZM8.5 12l2.5 2.5 4.5-5',
    clock:'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9ZM12 7v5l3 2',edit:'m15 5 4 4M4 20l4-1L21 6l-3-3L5 16Z',
    sheet:'M5 3h9l5 5v13H5ZM14 3v5h5M9 12h6m-6 4h4',key:'M15 15a6 6 0 1 0-6-6l-6 6v5h5v-3h3l2-2Z M15 8h1',
    down:'m6 9 6 6 6-6',next:'m9 6 6 6-6 6',arrow:'M5 12h14m-6-6 6 6-6 6',
    alert:'M12 3 2 20h20ZM12 9v4m0 3v.5',info:'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9ZM12 11v6m0-10v.2',
    list:'M8 6h13M8 12h13M8 18h13M3 6h.2M3 12h.2M3 18h.2',more:'M5 12h.3m6.5 0h.3m6.5 0h.3',
    layers:'m12 3 10 5-10 5L2 8ZM2 12l10 5 10-5M2 16l10 5 10-5',
    lock:'M5 10h14v11H5Zm3 0V7a4 4 0 0 1 8 0v3m-4 4v3',return:'m8 5-5 5 5 5M3 10h12a5 5 0 1 1 0 10h-4'
  };
  const icon=(id,size=18)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[id]+'"/></svg>';
  const brand=(reviewer=false)=>'<div class="brand"><img src="desk/mark.svg" width="35" height="35" alt="">BuggsBounty<span>v2</span></div><nav><a '+(!reviewer?'aria-current="page" ':'')+'href="index.html">Review desk</a><a '+(reviewer?'aria-current="page" ':'')+'href="reviewer.html" '+(!reviewer?'target="_blank" rel="noopener"':'')+'>Reviewer</a></nav>';
  const btn=(id,txt,glyph,cl='',attr='')=>'<button type="button" id="'+id+'" class="'+cl+'" '+attr+'>'+ (glyph?icon(glyph):'') +esc(txt)+'</button>';
  const sym=(id,label,glyph)=>btn(id,'',glyph,'icon','aria-label="'+esc(label)+'" title="'+esc(label)+'"');
  const options=(opts,choice)=>opts.map(v=>'<option '+(v===choice?'selected ':'')+'value="'+esc(v)+'">'+esc(v)+'</option>').join('');
  const input=(id,title,val='',max=100,req=true)=>'<label>'+esc(title)+'<input id="'+id+'" value="'+esc(val)+'" maxlength="'+max+'" '+(req?'required':'')+'></label>';
  const area=(id,title,val='',max=2000,rows=3,req=true)=>'<label>'+esc(title)+'<textarea rows="'+rows+'" id="'+id+'" maxlength="'+max+'" '+(req?'required':'')+'>'+esc(val)+'</textarea></label>';
  const select=(id,title,opts,val)=>'<label>'+esc(title)+'<select id="'+id+'">'+options(opts,val)+'</select></label>';
  const pill=s=>'<span class="pill '+s.toLowerCase()+'">'+icon(({Ready:'clock',Blocked:'alert',Returned:'return',Approved:'check'})[s],14)+esc(s)+'</span>';
  const fingerprint=s=>'<code class="hash">'+esc(s.match(/.{1,8}/g).join(' '))+'</code>';
  const time=s=>new Date(s).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
  let timer;
  function toast(message,error=false) {
    const el=$('toast');clearTimeout(timer);
    el.textContent=message;el.hidden=false;el.className=error?'error':'';
    timer=setTimeout(()=>el.hidden=true,6000);
  }
  function error(e) {
    const msg=e?.message??String(e);
    if ($('modal').open && $('issue')) { $('issue').textContent=msg; $('issue').scrollIntoView({block:'nearest'}); }
    else toast(msg,true);
  }
  function wrap(fn) {
    return async e=>{
      try { await fn(e); } catch(err) { error(err); }
    };
  }
  function on(id,fn,event='click') {
    if($(id)) $(id).addEventListener(event,wrap(fn));
  }
  function modal(title,body,submit,handler) {
    const dlg=$('modal');
    dlg.innerHTML='<form id="form"><div class="line"><h2 id="dialog-title">'+esc(title)+'</h2>'+sym('close','Close dialog','close')+'</div>'+
      body+'<div id="issue" role="alert"></div>'+(submit?'<div class="end"><button type="submit" class="primary">'+esc(submit)+'</button></div>':'')+'</form>';
    on('close',()=>dlg.close());
    on('form',async e=>{
      e.preventDefault();
      if(!handler || e.currentTarget.dataset.busy) return;
      const f=e.currentTarget;f.dataset.busy='1';
      try {await handler();dlg.close();} finally {delete f.dataset.busy;}
    },'submit');
    if(!dlg.open) dlg.showModal();
  }
  async function read(file) {
    if(!file || file.size>BB.max) throw Error('Choose a JSON file up to 8 MiB.');
    return BB.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
  }
  function pick(fn) {
    const el=document.createElement('input');el.type='file';el.accept='.json,application/json';
    el.onchange=wrap(async()=>{ if(el.files[0]) await fn(await read(el.files[0])); });
    el.click();
  }
  function download(name,data) {
    const blob=name.endsWith('.txt')?new Blob([data],{type:'text/plain;charset=utf-8'}):new Blob([JSON.stringify(data)],{type:'application/json'});
    if (blob.size>BB.max) throw Error('File exceeds 8 MiB.');
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url; a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function quoteText(text,quote) {
    const idx=quote && text.indexOf(quote);
    if(!quote || idx<0) return esc(text)||'No observation supplied.';
    return esc(text.slice(0,idx))+'<mark>'+esc(quote)+'</mark>'+esc(text.slice(idx+quote.length));
  }
  function claim(r,c,i) {
    const e=r.exhibits.find(x=>x.id===c.exhibit);
    return '<article class="claim"><div class="line"><h3>Claim '+(i+1)+'</h3><span class="mono">'+esc(c.exhibit)+'</span></div><p>'+esc(c.text)+'</p>'+
      (e?'<div class="exhibit"><div>'+icon('sheet',16)+'<strong>'+esc(e.source)+'</strong><span>'+esc(e.environment)+'</span></div><pre>'+quoteText(e.text,c.quote)+'</pre></div>':'<p>Missing exhibit.</p>')+
      ((!e || !c.quote || !e.text.includes(c.quote))?'<p class="warning">The citation does not match this exhibit.</p>':'')+'</article>';
  }
  return {$,esc,icon,brand,btn,sym,options,input,area,select,pill,fingerprint,time,toast,error,wrap,on,modal,read,pick,download,claim};
})();
