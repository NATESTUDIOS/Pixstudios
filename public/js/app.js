export const uid=()=>crypto.randomUUID();
export const $=s=>document.querySelector(s);
export function h(tag,props={},...kids){const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e}
export const btn=(t,onclick,className='')=>h('button',{textContent:t,onclick,className,type:'button'});
export const field=(label,value,type,on)=>h('label',{},label,h('input',{type,value,onchange:e=>on(type==='number'?+e.target.value:e.target.value)}));

export const theme={get:()=>localStorage.theme||'dark',set(t){localStorage.theme=t;document.documentElement.dataset.theme=t}};
theme.set(theme.get());
addEventListener('storage',()=>theme.set(theme.get()));
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');

const dbp=new Promise((ok,no)=>{const r=indexedDB.open('pixstudio',1);
 r.onupgradeneeded=()=>['docs','projects'].forEach(s=>r.result.createObjectStore(s,{keyPath:'id'}));
 r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function tx(store,mode,fn){const db=await dbp;return new Promise((ok,no)=>{const t=db.transaction(store,mode),r=fn(t.objectStore(store));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)})}
export const db={all:s=>tx(s,'readonly',o=>o.getAll()),get:(s,id)=>tx(s,'readonly',o=>o.get(id)),put:(s,v)=>tx(s,'readwrite',o=>o.put(v)),del:(s,id)=>tx(s,'readwrite',o=>o.delete(id))};

export const newPage=n=>({id:uid(),name:'Page '+n,bg:'#ffffff',els:[]});
export function newDoc(type,projectId=null){const g=type==='graphic';return{v:1,id:uid(),type,projectId,name:g?'Untitled graphic':'Untitled prototype',status:'Draft',w:g?1080:390,h:g?1080:844,created:Date.now(),updated:Date.now(),pages:[newPage(1)]}}
export function newEl(type,extra={}){return{id:uid(),type,x:40,y:40,w:220,h:type==='text'||type==='button'||type==='input'?60:160,fill:type==='text'?'transparent':type==='input'?'#eef0f5':'#6d5ef8',color:type==='button'?'#ffffff':'#111111',size:24,text:{text:'Your text',button:'Button',input:'Type here'}[type]||'',src:'',go:'',...extra}}
export async function openDoc(type){const id=new URLSearchParams(location.search).get('id');let d=id&&await db.get('docs',id);if(!d){d=newDoc(type);await db.put('docs',d);history.replaceState(0,'','?id='+d.id)}return d}

/* Never trust imported data */
export function clean(d){
 if(!d||!['graphic','prototype'].includes(d.type)||!Array.isArray(d.pages)||!d.pages.length)throw Error('Not a Pixstudio design');
 const s=v=>String(v??'').slice(0,5000),n=(v,f)=>Number.isFinite(+v)?Math.min(8000,Math.max(-8000,+v)):f,c=v=>/^(#[0-9a-f]{3,8}|transparent)$/i.test(v)?v:'#888888';
 return{...newDoc(d.type),id:s(d.id)||uid(),name:s(d.name),w:n(d.w,1080),h:n(d.h,1080),pages:d.pages.map(p=>({id:s(p.id),name:s(p.name),bg:c(p.bg),els:(p.els||[]).filter(e=>['text','rect','ellipse','image','button','input'].includes(e.type)).map(e=>({id:s(e.id),type:e.type,x:n(e.x,0),y:n(e.y,0),w:n(e.w,100),h:n(e.h,100),size:n(e.size,24),fill:c(e.fill),color:c(e.color),text:s(e.text),go:s(e.go),src:/^data:image\//.test(e.src)?e.src:''}))}))}}

/* One renderer for both studios and preview */
export function render(stage,doc,page,{live,go}={}){
 const box=stage.parentElement,k=Math.min(1,(box.clientWidth-24)/doc.w,(box.clientHeight-24)/doc.h)||1;
 Object.assign(stage.style,{width:doc.w+'px',height:doc.h+'px',background:page.bg,zoom:k,position:'relative',overflow:'hidden',flex:'none'});
 stage.replaceChildren(...page.els.map(e=>{
  const n=e.type==='image'?h('img',{src:e.src,draggable:false,alt:''}):e.type==='input'&&live?h('input',{placeholder:e.text}):h('div',{textContent:e.text});
  Object.assign(n.style,{position:'absolute',boxSizing:'border-box',left:e.x+'px',top:e.y+'px',width:e.w+'px',height:e.h+'px',background:e.fill,color:e.color,font:e.size+'px/1.25 system-ui',whiteSpace:'pre-wrap',overflow:'hidden',border:'0',padding:e.type==='input'||e.type==='button'?'12px':'0',textAlign:e.type==='button'?'center':'left',borderRadius:e.type==='ellipse'?'50%':e.type==='button'||e.type==='input'?'10px':'0'});
  n.dataset.id=e.id;if(live&&e.go){n.style.cursor='pointer';n.onclick=()=>go(e.go)}return n}));
 return k}

export function drag(stage,getPage,scale,onSelect,onDone){
 stage.onpointerdown=ev=>{const n=ev.target.closest('[data-id]'),e=n&&getPage().els.find(x=>x.id===n.dataset.id);onSelect(e?.id);if(!e)return;
  const sx=ev.clientX,sy=ev.clientY,ox=e.x,oy=e.y,node=stage.querySelector(`[data-id="${CSS.escape(e.id)}"]`);let moved;
  onpointermove=m=>{moved=true;e.x=Math.round(ox+(m.clientX-sx)/scale());e.y=Math.round(oy+(m.clientY-sy)/scale());node.style.left=e.x+'px';node.style.top=e.y+'px'};
  onpointerup=onpointercancel=()=>{onpointermove=onpointerup=onpointercancel=null;if(moved)onDone()}}}

/* Autosave with undo and redo */
export function session(doc,redraw,status){
 const past=[JSON.stringify(doc)];let i=0;
 const save=async()=>{doc.updated=Date.now();try{await db.put('docs',doc);status.textContent='Saved'}catch{status.textContent='Not saved: storage full?'}};
 const jump=to=>{if(to<0||to>=past.length)return;i=to;Object.assign(doc,JSON.parse(past[i]));save();redraw()};
 return{commit(){past.splice(i+1,Infinity,JSON.stringify(doc));if(past.length>60)past.shift();i=past.length-1;save();redraw()},undo:()=>jump(i-1),redo:()=>jump(i+1)}}

const pipe=async(bytes,T)=>new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new T('gzip'))).arrayBuffer());
export async function shareLink(doc){const z=await pipe(JSON.stringify(doc),CompressionStream);let s='';z.forEach(b=>s+=String.fromCharCode(b));return new URL('preview.html#d='+btoa(s),location.href).href}
export async function readLink(code){const z=Uint8Array.from(atob(code),c=>c.charCodeAt(0));return clean(JSON.parse(new TextDecoder().decode(await pipe(z,DecompressionStream))))}
export function download(name,href){h('a',{download:name,href}).click()}
 