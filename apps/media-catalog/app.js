import {validate,select,clock,link} from './catalog.js';
const $=id=>document.getElementById(id);
const form=$('search'), setup=$('setup'), dialog=$('settings');
let catalog=null, connection=null, config=null, googleReady, token='', expires=0, busy=false;
const scope='https://www.googleapis.com/auth/drive.file';
const status=message=>$('status').textContent=message;
const node=(tag,text,cls)=>{
  const el=document.createElement(tag);
  if(text)el.textContent=text;
  if(cls)el.className=cls;
  return el;
};
function anchor(url,label,cls){
  const a=node('a',label,cls);
  a.href=url; a.target='_blank'; a.rel='noreferrer noopener';
  return a;
}
function card(x){
  const el=node('article');
  const media=anchor(link(x),'','preview');
  media.ariaLabel=(x.kind==='video'?'Play ':'Open ')+x.title;
  if(x.preview){
    const img=node('img');
    img.alt=x.frames===4?'Four sampled frames':'Archived still';
    img.loading='lazy';img.decoding='async';
    img.src='data:image/webp;base64,'+x.preview;
    media.append(img);
  }else media.append(node('span',x.kind==='record'?'Source record only':'Play in Drive · Preview pending'));
  media.append(node('span',x.kind==='video'?'▶ '+clock(x.seconds):x.kind==='still'?'Still':'Document','badge'));
  const copy=node('div','','copy'),info=node('div','','info');
  info.append(node('span',x.source),node('time',x.date),anchor(link(x,true),'Folder ↗'));
  copy.append(node('h2',x.title),node('p',x.description),info);
  el.append(media,copy);
  return el;
}
function render(){
  if(!catalog)return;
  const filter=Object.fromEntries(new FormData(form));
  const items=select(catalog.items,filter);
  $('toggle').textContent=['from','until','source','duration'].some(k=>filter[k])?'Filters •':'Filters';
  $('count').textContent=items.length+' of '+catalog.items.length+' entries';
  $('grid').replaceChildren(...items.map(card));
  $('empty').hidden=!!items.length;
}
function show(){
  $('library').hidden=!catalog;
  $('intro').hidden=!!catalog;
  $('refresh').hidden=!connection;
  const source=form.elements.source;
  source.replaceChildren(new Option('All sources',''));
  if(!catalog){$('grid').replaceChildren();return;}
  for(const name of new Set(catalog.items.map(x=>x.source)))source.add(new Option(name,name));
  form.reset();
}
function cached(action,value){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('mobile-apps.media-catalog.v1',1);
    req.onerror=()=>reject(req.error);
    req.onupgradeneeded=()=>req.result.createObjectStore('state');
    req.onsuccess=()=>{
      const db=req.result,tx=db.transaction('state',action==='get'?'readonly':'readwrite');
      const store=tx.objectStore('state');
      const operation=action==='put'?store.put(value,'snapshot'):store[action]('snapshot');
      tx.oncomplete=()=>{db.close();resolve(operation.result);};
      tx.onabort=()=>{db.close();reject(tx.error);};
    };
  });
}
async function save(){
  if($('remember').checked && catalog){
    try{await cached('put',{catalog,connection,config:connection?config:null});}
    catch{await cached('delete').catch(()=>{});$('remember').checked=false;status('Open for this session only. Could not save the offline copy.');}
  }
}
async function display(data,drive){
  catalog=validate(data);connection=drive;
  if(!drive){token='';expires=0;}
  dialog.close();show();window.scrollTo(0,0);
  status((drive?'Drive':'Local file')+' · Updated '+String(data.updated).slice(0,10));
  await save();
}
function error(e){
  const message=e.message||'Could not open the catalog.';
  if(dialog.open)$('error').textContent=message;
  else status(message);
}
async function task(fn){
  if(busy)return;
  busy=true;
  $('error').textContent='';
  for(const id of ['refresh','choose','open','forget','options','local','connect','remember'])$(id).disabled=true;
  try{await fn();}catch(e){error(e);}
  finally{
    busy=false;
    for(const id of ['refresh','choose','open','forget','options','local','connect','remember'])$(id).disabled=false;
  }
}
function script(src){
  return new Promise((resolve,reject)=>{
    const s=node('script');s.src=src;s.onload=resolve;
    s.onerror=()=>reject(Error('Google could not load. Check your connection or open a JSON file.'));
    document.head.append(s);
  });
}
function prepare(){
  if(googleReady)return googleReady;
  googleReady=Promise.all([script('https://accounts.google.com/gsi/client'),
    script('https://apis.google.com/js/api.js').then(()=>new Promise((resolve,reject)=>
      gapi.load('picker',{callback:resolve,onerror:()=>reject(Error('Picker unavailable.')),timeout:15000,ontimeout:()=>reject(Error('Picker timed out.'))})))])
    .catch(e=>{googleReady=null;throw e;});
  return googleReady;
}
function authorize(c){
  return new Promise((resolve,reject)=>{
    const fail=()=>reject(Error('Drive sign-in was cancelled or blocked. Retry in your browser.'));
    google.accounts.oauth2.initTokenClient({client_id:c.client,scope,include_granted_scopes:false,
      callback:r=>{
        if(!r.access_token || r.error)return fail();
        token=r.access_token;expires=Date.now()+1000*(Number(r.expires_in)-60);
        resolve();
      },error_callback:fail}).requestAccessToken({prompt:''});
  });
}
function picker(c){
  return new Promise((resolve,reject)=>{
    const p=google.picker;
    const view=new p.DocsView(p.ViewId.DOCS).setIncludeFolders(true).setSelectFolderEnabled(false).setMode(p.DocsViewMode.LIST);
    const box=new p.PickerBuilder().setAppId(c.project).setDeveloperKey(c.key).setOAuthToken(token)
      .setOrigin(location.origin).addView(view).setTitle('Choose Media Catalog.json')
      .setCallback(r=>{
        if(r.action===p.Action.PICKED){resolve(r.docs[0].id);box.dispose();}
        if(r.action===p.Action.CANCEL){reject(Error('No file selected.'));box.dispose();}
      }).build();
    box.setVisible(true);
  });
}
async function download(id){
  if(!/^[\w-]{8,200}$/.test(id))throw Error('Invalid file selection.');
  status('Reading catalog from Drive…');
  const get=async query=>{
    const r=await fetch('https://www.googleapis.com/drive/v3/files/'+id+'?'+query,
      {headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit'});
    if(!r.ok){
      if(r.status===401)expires=0;
      throw Error('Drive access failed ('+r.status+'). Choose the catalog again in Settings.');
    }
    return r;
  };
  const meta=await (await get('fields=name,size,version')).json();
  if(!/\.json$/i.test(meta.name)||!meta.size||Number(meta.size)>64000000)throw Error('Choose a catalog JSON file under 64 MB.');
  if(connection?.id===id && connection.version===meta.version && meta.version){
    status('Catalog is up to date.');
    await save();return;
  }
  await display(await (await get('alt=media')).json(),{id,version:meta.version});
}
function settings(){
  $('error').textContent='';
  dialog.showModal();
  if(navigator.onLine!==false)prepare().catch(error);
}
$('options').onclick=$('connect').onclick=settings;
$('close').onclick=()=>dialog.close();
$('local').onclick=$('open').onclick=()=>$('file').click();
$('file').onchange=()=>task(async()=>{
  const f=$('file').files[0];$('file').value='';
  if(!f)return;
  if(f.size>64000000)throw Error('File exceeds 64 MB.');
  await display(JSON.parse(await f.text()),null);
});
setup.onsubmit=e=>{
  e.preventDefault();
  task(async()=>{
    const c=Object.fromEntries(new FormData(setup));
    await prepare();await authorize(c);
    dialog.close();
    let id;
    try{id=await picker(c);}catch(e){expires=0;token='';throw e;}
    const old=config;
    config=c;
    try{await download(id);}catch(e){config=old;expires=0;token='';throw e;}
  });
};
$('refresh').onclick=()=>task(async()=>{
  if(navigator.onLine===false)throw Error('Offline. Connect to sync.');
  await prepare();
  if(Date.now()>=expires)await authorize(config);
  await download(connection.id);
});
$('remember').onchange=()=>task(async()=>{
  if($('remember').checked)await save();
  else {
    try{await cached('delete');}
    catch{ $('remember').checked=true;throw Error('Could not remove the saved copy. Clear site data in your browser.'); }
  }
});
$('forget').onclick=()=>task(async()=>{
  token='';expires=0;config=connection=catalog=null;setup.reset();form.reset();
  $('remember').checked=false;
  show();dialog.close();
  await cached('delete');status('Local data cleared. Revoke permissions in your Google Account if needed.');
});
$('toggle').onclick=()=>{
  $('filters').hidden=!$('filters').hidden;
  $('toggle').setAttribute('aria-expanded',String(!$('filters').hidden));
};
form.onsubmit=e=>e.preventDefault();
form.oninput=()=>{render();window.scrollTo(0,0);};
form.onreset=()=>queueMicrotask(render);
$('reset').onclick=()=>form.reset();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./service-worker.js').catch(()=>status('Offline mode is unavailable.'));
try{
  const state=await cached('get');
  if(state){
    catalog=validate(state.catalog);config=state.config;connection=state.connection;
    $('remember').checked=true;
    if(config)for(const [key,value] of Object.entries(config))setup.elements[key].value=value;
    status('Saved copy · '+String(catalog.updated).slice(0,10)+(connection?' · Sync to check for updates':''));
    if(connection&&navigator.onLine)prepare().catch(()=>{});
  }
}catch{status('Could not load the saved copy. Open the catalog again.');}
show();
