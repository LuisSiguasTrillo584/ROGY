/* ROGY 4.7 · Pantalla «Croquis». Traída de la demo Demo_Croquis/index.html y adaptada a la app:
   - la lógica (ubicación de puntos, planificador, recorte, calibración) vive en croquis-core.js;
   - los datos se guardan en el libro del celular (clave «croquis» de direct-routes.json) con la operación
     nativa saveCroquis; mientras tanto queda un borrador en localStorage (rogy47_croquisDraft);
   - «Guardar como ruta de la app» y «Crear misión de la app» envían pasos reales al motor (formato RouteBook).
   Usa del archivo app.js: action, book, revision, state, pending y clone. */
(()=>{
'use strict';
const C=window.CroquisCore,PANEL=document.getElementById('croquisPanel');
if(!C||!PANEL)return;
/* ================= utilidades ================= */
const NS='http://www.w3.org/2000/svg',DRAFT='rogy47_croquisDraft',IMPORT='rogy47_croquisImport';
const $=id=>document.getElementById('cq_'+id);
const uid=()=>Math.random().toString(36).slice(2,9);
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>(Math.round(n*10)/10).toLocaleString('es-PE');
const fmt2=n=>(Math.round(n*100)/100).toLocaleString('es-PE');
const {norm,n180,mv,tn,DIROFF}=C;
const CARD=['Norte','Noreste','Este','Sureste','Sur','Suroeste','Oeste','Noroeste'];
const REFKEY={0:'N',90:'E',180:'S',270:'O'};
const DIRTXT={F:'Avanzar',B:'Retroceder',L:'Lateral izquierda',R:'Lateral derecha'};
const DIRARROW={F:'↑',B:'↓',L:'←',R:'→'};
const css=v=>getComputedStyle(PANEL).getPropertyValue(v).trim();
const turnVar=deg=>{const a=Math.abs(deg);return a===45?'--a45':a===90?'--a90':a===135?'--a135':a===180?'--a180':'--aot'};
const cardOpts=(sel,withAuto)=>(withAuto?`<option value="">${withAuto}</option>`:'')+CARD.map((c,i)=>`<option value="${i*45}"${String(sel)===String(i*45)?' selected':''}>${c}</option>`).join('');
const live=()=>!!window.Rogy;
const appBook=()=>{try{return typeof book!=='undefined'?book:null}catch{return null}};
const appState=()=>{try{return typeof state!=='undefined'&&state?state:{}}catch{return{}}};

/* ================= datos ================= */
function newEnv(name,baseH,first,secs){
  const p={id:uid(),name:first,fixed:false,h:null};
  return{id:uid(),name,mapUp:'N',refs:{N:'',E:'',S:'',O:''},useRev:true,
    points:[{id:'base',name:'BASE',fixed:true,x:0,y:0,h:baseH},p],
    routes:[{id:'r_'+uid(),from:'base',to:p.id,steps:[mv('F',secs)]}],
    current:'base',currentH:null,missions:[],activeRoute:null};
}
/* Ejemplo inicial: el autor lo reemplaza creando su ambiente («+ Ambiente») o lo borra. */
function demo(){
  const piso={id:'piso6',name:'Piso 6 · UTEC (ejemplo)',mapUp:'N',refs:{N:'',E:'',S:'',O:''},useRev:true,
    points:[{id:'base',name:'BASE',fixed:true,x:0,y:0,h:180},{id:'usr',name:'USUARIO',fixed:false,h:null},{id:'a1',name:'A601',fixed:false,h:null},{id:'a2',name:'A602',fixed:false,h:null}],
    routes:[
      {id:'r1',from:'base',to:'usr',steps:[mv('F',20),tn(-90),mv('F',12),tn(90),mv('F',10)]},
      {id:'r2',from:'usr',to:'a1',steps:[mv('F',15),tn(90),mv('F',8)]},
      {id:'r3',from:'usr',to:'a2',steps:[tn(-90),mv('F',14),tn(90),mv('F',12)]}],
    current:'base',currentH:null,activeRoute:'r1',
    missions:[{id:'m1',name:'Guiar a A601',stops:['usr','a1','base']},{id:'m2',name:'Guiar a A602',stops:['usr','a2','base']}]};
  return{unit:'s',mps:0.27,calPow:45,cals:[{id:'calg',name:'General',groups:C.defaultCal()}],defaultCal:'calg',qPow:45,mode:'edit',ghost:true,envId:'piso6',envs:[piso]};
}
function normalize(s){
  if(!s||!Array.isArray(s.envs)||!s.envs.length)return null;
  s.envs.forEach(e=>{e.points.forEach(p=>{if(p.id!=='base'){p.fixed=false;delete p.x;delete p.y}});e.missions=e.missions||[];e.refs=e.refs||{N:'',E:'',S:'',O:''}});
  if(!Array.isArray(s.cals)||!s.cals.length){s.cals=[{id:'calg',name:'General',groups:Array.isArray(s.cal)?s.cal:C.defaultCal()}];s.defaultCal='calg';delete s.cal}
  if(!s.cals.some(c=>c.id===s.defaultCal))s.defaultCal=s.cals[0].id;if(!s.qPow)s.qPow=45;if(!s.mps)s.mps=.27;if(!s.calPow)s.calPow=45;delete s.theme;
  if(!s.envs.some(e=>e.id===s.envId))s.envId=s.envs[0].id;
  // 4.8: las rutas viven en el libro. Un croquis 4.7 las traía dentro: se guardan aparte para pasarlas al libro.
  if(!(s.v>=2)){s.envs.forEach(e=>{if(Array.isArray(e.routes)&&e.routes.length)e.legacy=e.routes;e.routes=[]});s.v=2}
  s.envs.forEach(e=>{if(!Array.isArray(e.routes))e.routes=[]});
  return s;
}
/* Libro más reciente que publicó el celular (state.book) o, si aún no hay, el de app.js. */
const latestBook=()=>{const st=appState();return st.book||appBook()};
const bookAt=()=>{const b=latestBook(),c=b&&b.croquis;return c&&c.data?Number(c.updatedAt)||0:0};
const fromBook=()=>{const b=latestBook(),c=b&&b.croquis;if(!c||!c.data)return null;const data=normalize(JSON.parse(JSON.stringify(c.data)));return data?{data,at:Number(c.updatedAt)||0}:null};
const fromDraft=()=>{try{const d=JSON.parse(localStorage.getItem(DRAFT));const data=d&&normalize(d.data);return data?{data,at:Number(d.updatedAt)||0,baseline:d.baseline||{}}:null}catch{return null}};
let S=null,_M=null,dirtyAt=0,syncedAt=0,syncTimer=null,syncMsg='',inflight=null,seenRev=-1,baseline={};
const dataForBook=()=>{const d=JSON.parse(JSON.stringify(S));d.envs.forEach(e=>{delete e.routes;delete e.legacy});return d};
/* Rutas de cada ambiente = rutas del libro con ese env (ver CroquisCore.hydrateEnv). Devuelve true si el croquis
   cambió por esto (puntos creados a partir de nombres nuevos o rutas 4.7 que hay que pasar al libro). */
function hydrateAll(){if(!S)return false;const b=latestBook()||{routes:[]};let changed=false;baseline={};   // sin celular (vista de diseño): libro vacío
  for(const E of S.envs){
    const has=(b.routes||[]).some(r=>r.env===E.id&&!r.trip);
    if(E.legacy){if(!has){const map={};E.routes=E.legacy.map(r=>{const id=C.safeId('c_'+E.id+'_'+r.id);map[r.id]=id;return{id,from:r.from,to:r.to,steps:(r.steps||[]).map(x=>Object.assign({},x))}});
        if(map[E.activeRoute])E.activeRoute=map[E.activeRoute];delete E.legacy;changed=true;continue}delete E.legacy;changed=true}
    const H=C.hydrateEnv(E,b.routes,()=>'p'+uid());E.routes=H.routes;if(H.added.length)changed=true;Object.assign(baseline,C.baselineOf([E]));
    if(E.activeRoute&&!E.routes.some(r=>r.id===E.activeRoute))E.activeRoute=E.routes[0]?.id||null;
  }
  _M=null;return changed}
/* Preferencias de pantalla (ambiente, pestaña, unidad, capas, potencia, ruta elegida): solo en este celular.
   Cambiarlas no guarda el libro, así cambiar de ambiente es inmediato y no ocupa la conexión con el celular. */
const UI='rogy47_croquisUI',UIKEYS=['envId','mode','unit','ghost','cart','qPow'];
function savePref(){try{const o={};UIKEYS.forEach(k=>o[k]=S[k]);o.active={};S.envs.forEach(e=>o.active[e.id]=e.activeRoute);localStorage.setItem(UI,JSON.stringify(o))}catch{}}
function applyPrefs(){try{const o=JSON.parse(localStorage.getItem(UI)||'null');if(!o)return;UIKEYS.forEach(k=>{if(o[k]!==undefined)S[k]=o[k]});
  if(!S.envs.some(e=>e.id===S.envId))S.envId=S.envs[0].id;S.envs.forEach(e=>{const a=o.active&&o.active[e.id];if(a&&e.routes.some(r=>r.id===a))e.activeRoute=a})}catch{}}
/* Toma lo más reciente entre el libro del celular y el borrador local. */
function loadData(){const b=fromBook(),d=fromDraft();let fresh=false;
  if(d&&(!b||d.at>b.at)){S=d.data;dirtyAt=d.at;baseline=d.baseline||{}}else if(b){S=b.data;dirtyAt=0;fresh=true}else{S=normalize(demo());dirtyAt=0;fresh=true}
  syncedAt=b?b.at:0;_M=null;applyPrefs();
  // desde el libro (no desde un borrador sin enviar): las rutas se toman del libro
  if(fresh&&latestBook()){if(hydrateAll()||!b)save()}else if(S.envs.some(e=>e.legacy)){hydrateAll();save()}
  seenRev=appState().bookRevision??-1;if(dirtyAt)scheduleSync()}
function save(){_M=null;const at=Date.now();dirtyAt=at;try{localStorage.setItem(DRAFT,JSON.stringify({updatedAt:at,data:S,baseline}))}catch{}savePref();scheduleSync();syncBadge();if(window.refreshPlacePickers)window.refreshPlacePickers()}
function scheduleSync(ms=1500){clearTimeout(syncTimer);syncTimer=setTimeout(sync,ms)}
/* Envía saveCroquis directo al celular, sin usar la cola de una sola operación de app.js (así nunca bloquea
   un botón de la app). Se da por guardado cuando el estado publicado trae ese mismo updatedAt. */
function sync(){
  if(!dirtyAt||!live())return syncBadge();
  const st=appState();
  if(st.engine?.active||st.trial?.active||st.mission?.occupied){syncMsg='Se guardará en el celular al terminar el recorrido';syncBadge();return scheduleSync(4000)}
  if(inflight&&Date.now()-inflight.t<6000)return scheduleSync(1000);
  const at=dirtyAt,diff=C.bookDiff(latestBook()||{routes:[],missions:[]},S.envs,baseline);inflight={at,t:Date.now(),ticket:'cq'+at,base:C.baselineOf(S.envs)};
  try{window.Rogy.act(JSON.stringify({op:'saveCroquis',croquis:{version:2,updatedAt:at,data:dataForBook()},routes:diff.upserts,deleteRoutes:diff.deleteRoutes,deleteMissions:diff.deleteMissions,ticket:inflight.ticket}))}catch(e){inflight=null;syncMsg='Pendiente: '+(e.message||'no se pudo enviar');scheduleSync(4000)}
  syncBadge();
}
function checkSync(){if(!inflight)return;const st=appState();
  if(bookAt()>=inflight.at){syncedAt=Math.max(syncedAt,inflight.at);if(!dirtyAt||dirtyAt<=inflight.at)baseline=inflight.base;if(dirtyAt&&dirtyAt<=inflight.at){dirtyAt=0;try{localStorage.removeItem(DRAFT)}catch{}}inflight=null;syncMsg='';if(dirtyAt)scheduleSync(800);syncBadge();return}
  if(st.ack===inflight.ticket&&st.ok===false){syncMsg='Pendiente: '+(st.notice||'el celular no lo aceptó');inflight=null;scheduleSync(5000);syncBadge();return}
  if(Date.now()-inflight.t>6000){inflight=null;syncMsg='Pendiente: el celular no respondió, se reintenta';scheduleSync(2000);syncBadge()}}
function syncBadge(){const n=$('sync');if(!n)return;
  n.textContent=!live()?'Vista de diseño: se guarda solo en esta pantalla':dirtyAt?(syncMsg||'Guardando en el celular…'):'✓ Guardado en el celular';
  n.classList.toggle('warn',!!dirtyAt&&!!syncMsg)}
/* Si se importó un respaldo, su croquis manda; si no traía croquis, se conserva el actual y se vuelve a guardar. */
function watchImport(){const st=appState(),tok=st.writeResult&&st.writeResult.importToken;if(!tok)return;
  let seen=null;try{seen=localStorage.getItem(IMPORT)}catch{}if(seen===tok)return;try{localStorage.setItem(IMPORT,tok)}catch{}
  const b=fromBook();if(b){S=b.data;dirtyAt=0;syncedAt=b.at;inflight=null;try{localStorage.removeItem(DRAFT)}catch{}applyPrefs();if(hydrateAll())save()}else{hydrateAll();save()}
  sel=-1;plan=null;view=null;stopAnim();render();toast('Croquis actualizado desde el respaldo')}
let sel=-1,view=null,anim=null,geo=null,plan=null,draftStops=[],pendingDst=null;
loadData();   // antes de armar los controles: varios leen S al crearse

const env=()=>S.envs.find(e=>e.id===S.envId)||S.envs[0];
const pt=C.pt,pname=C.pname;
const base=E=>pt(E,'base');
const activeRoute=E=>E.routes.find(r=>r.id===E.activeRoute)||E.routes[0];
/* ---- calibración por potencia ----
   Por cada potencia: medidas (segundos, metros). Con 2 o más tiempos distintos se ajusta m = a + v·s
   (v = metros por segundo ya en marcha; a = lo que se pierde al arrancar por la rampa, o se gana al frenar).
   Entre potencias calibradas se interpola; fuera de ellas se escala en proporción. Sin medidas: valor aproximado. */
const LIMIT=75;
const lvl=p=>p>LIMIT?'over':p>60?'mid':'';
// calibración activa: la propia del ambiente (calId) o, si no tiene, la predeterminada
const defCal=()=>S.cals.find(c=>c.id===S.defaultCal)||S.cals[0];
const cal=()=>{const E=env();return(E.calId&&S.cals.find(c=>c.id===E.calId))||defCal()};
const clampP=v=>Math.max(10,Math.min(100,Math.round(v/5)*5));
/* Modelo de la calibración activa (se recalcula al guardar) y atajos sobre el núcleo. */
const M=()=>_M||(_M=C.makeModel(cal().groups,{mps:S.mps,calPow:S.calPow}));
const fitGroup=C.fitGroup,defaultCal=C.defaultCal;
const model=p=>M().model(p),distFor=(s,p)=>M().dist(s,p),secsFor=(m,p)=>M().secs(m,p),meters=st=>M().meters(st);
const amount=st=>S.unit==='s'?`${fmt(st.seconds)} s`:`${fmt(meters(st))} m`;
const routeDur=C.routeDur;
const rot=E=>E.mapUp==='front'?base(E).h:0;
function cardinal(E,a){a=norm(a);const i=Math.round(a/45)%8,off=Math.round(n180(a-i*45));
  let t=CARD[i];if(Math.abs(off)>=3)t+=` ${off>0?'+':''}${off}°`;
  const ref=E.refs[REFKEY[i*45]];if(ref&&Math.abs(off)<3)t+=` (${esc(ref)})`;return t}

/* ================= geometría: ver croquis-core.js ================= */
const walk=(route,start)=>C.walk(route,start,M());
const solve=E=>C.solve(E,M());
const reverseRoute=C.reverseRoute;
const makePlan=(E,stops,title,start)=>C.makePlan(E,stops,title,start,M());

/* ================= dibujo ================= */
/* 4.9 · íconos de lugares (los mismos de la página del visitante) */
const PLACE_ICONS={aula:'M4 10h16M6 10v9M18 10v9M8 6h8v4H8zM9 19h6',lab:'M10 3h4M11 3v6l-5 9a2 2 0 0 0 2 3h8a2 2 0 0 0 2-3l-5-9V3M8 15h8',cafe:'M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h2a2 2 0 0 1 0 4h-2M8 3v3M12 3v3',lift:'M6 3h12v18H6zM10 9l2-2 2 2M10 15l2 2 2-2',base:'M4 11l8-7 8 7v9H4zM10 20v-5h4v5',wc:'M8 4a1.5 1.5 0 1 1 0 .1M16 4a1.5 1.5 0 1 1 0 .1M6 8h4v6H9v6H7v-6H6zM14 8h4l1 7h-2v5h-2v-5h-2z',user:'M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM5 21a7 7 0 0 1 14 0',pin:'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 7.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z'};
function placeKind(name){const n=String(name||'').toUpperCase();const code=n.match(/^([A-Z])(\d)(\d{2})$/);if(code)return code[1]==='A'?'aula':'lab';if(/CAFE/.test(n))return'cafe';if(/LAB/.test(n))return'lab';if(/AULA/.test(n))return'aula';if(/ASCENSOR/.test(n))return'lift';if(/USUARIO/.test(n))return'user';if(/BAÑO|BANO|SSHH/.test(n))return'wc';if(n==='BASE')return'base';return'pin';}
/* 4.9 · lugares de prueba del piso 6 (solo nombres: cada punto toma su posición cuando una ruta llega a él) */
const PISO6=['USUARIO','CAFETERÍA','A601','A602','A603','M601','M602'];
function E_(tag,attrs,parent){const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);parent&&parent.appendChild(e);return e}
function txt(parent,x,y,s,o={}){const t=E_('text',{x,y,'font-size':o.size||12,'font-weight':o.w||700,fill:o.fill||css('--ink'),'text-anchor':o.anchor||'start','paint-order':'stroke',stroke:css('--bg'),'stroke-width':4,...(o.attrs||{})},parent);t.textContent=s;return t}
function draw(){
  const svg=$('map');svg.innerHTML='';
  const E=env(),G=solve(E),R=rot(E),ra=R*Math.PI/180,c=Math.cos(ra),s=Math.sin(ra);
  const toD=(x,y)=>[x*c-y*s,y*c+x*s];                    // mundo → dibujo (gira si arriba es el frente)
  const mode=S.mode,AR=activeRoute(E);
  if(!view){
    const xs=[],ys=[],add=(x,y)=>{const d=toD(x,y);xs.push(d[0]);ys.push(d[1])};
    Object.values(G.pos).forEach(p=>add(p.x,p.y));
    Object.values(G.res).forEach(w=>w.parts.forEach(p=>{add(p.x0,p.y0);if(p.kind==='move')add(p.x1,p.y1)}));
    const a=Math.min(...xs),b=Math.max(...xs),d=Math.min(...ys),e=Math.max(...ys);
    view={cx:(a+b)/2,cy:(d+e)/2,w:Math.max(b-a,2),h:Math.max(e-d,2)};
  }
  const W=svg.clientWidth||800,H=svg.clientHeight||600,pad=W<520?44:76;
  // escala (px por metro): la de «Encuadrar» hasta que el usuario acerca, aleja o arrastra
  if(!view.k)view.k=Math.max(1.5,Math.min(600,(W-pad*2)/view.w,(H-pad*2)/view.h));
  const k=view.k;
  const SP=(x,y)=>{const d=toD(x,y);return[W/2+(d[0]-view.cx)*k,H/2-(d[1]-view.cy)*k]};
  geo={W,H,k,ra};

  // cuadrícula (metros)
  const gs=k>400?.1:k>160?.25:k>40?1:k>12?5:10,g=E_('g',{},svg);
  for(let x=Math.floor((view.cx-W/2/k)/gs)*gs;x<=view.cx+W/2/k;x+=gs){const X=W/2+(x-view.cx)*k;E_('line',{x1:X,y1:0,x2:X,y2:H,stroke:css(Math.round(x/gs)%5===0?'--grid2':'--grid')},g)}
  for(let y=Math.floor((view.cy-H/2/k)/gs)*gs;y<=view.cy+H/2/k;y+=gs){const Y=H/2-(y-view.cy)*k;E_('line',{x1:0,y1:Y,x2:W,y2:Y,stroke:css(Math.round(y/gs)%5===0?'--grid2':'--grid')},g)}
  E_('line',{x1:W-20-gs*k,y1:H-22,x2:W-20,y2:H-22,stroke:css('--mute'),'stroke-width':2},svg);
  txt(svg,W-20-gs*k/2,H-30,(gs<1?gs*100+' cm':gs+' m'),{size:11,w:400,fill:css('--mute'),anchor:'middle'});

  // plano cartesiano con origen en BASE: x hacia el Este, y hacia el Norte, en la unidad elegida
  const cart=S.cart!==false,vRef=model(S.qPow).v,u=S.unit==='s'?1/vRef:1;   // u: unidades por metro
  const cu=m=>{const v=Math.round(m*u*10)/10;return fmt(v===0?0:v)},coord=(x,y)=>`(${cu(x)}; ${cu(y)})`;
  if(cart){
    const ax=E_('g',{},svg),O=SP(0,0),reach=Math.hypot(W,H)/k;
    const nice=[.1,.2,.5,1,2,5,10,20,50,100],stepU=nice.find(s=>s/u*k>=56)||100,stepM=stepU/u;
    [[1,0,'x · Este'],[0,1,'y · Norte']].forEach(([ex,ey,lab])=>{
      const P1=SP(-ex*reach,-ey*reach),P2=SP(ex*reach,ey*reach);
      E_('line',{x1:P1[0],y1:P1[1],x2:P2[0],y2:P2[1],stroke:css('--mute'),'stroke-width':1.2,opacity:.55},ax);
      const nmax=Math.ceil(reach/stepM);
      for(let n=-nmax;n<=nmax;n++){if(!n)continue;const[X,Y]=SP(ex*n*stepM,ey*n*stepM);if(X<4||Y<4||X>W-4||Y>H-4)continue;
        E_('circle',{cx:X,cy:Y,r:2,fill:css('--mute')},ax);
        txt(ax,X+(ey?6:0),Y+(ey?4:14),fmt(n*stepU),{size:10,w:500,fill:css('--mute'),anchor:ey?'start':'middle',attrs:{opacity:.9}})}
    });
    txt(ax,O[0]+6,O[1]+16,'0',{size:10,fill:css('--mute')});
    txt(svg,W-20,H-46,S.unit==='s'?`Ejes en segundos de avance a ${S.qPow} % · origen en BASE`:'Ejes en metros · origen en BASE',{size:11,w:500,fill:css('--mute'),anchor:'end'});
  }

  // brújula y referencias en los bordes
  const cg=E_('g',{transform:'translate(40,40)'},svg);
  E_('circle',{r:24,fill:css('--panel'),stroke:css('--line'),'stroke-width':1.5},cg);
  const ng=E_('g',{transform:`rotate(${-R})`},cg);
  E_('path',{d:'M0,-19 L6,0 L-6,0 Z',fill:'#ff3b3b'},ng);E_('path',{d:'M0,19 L6,0 L-6,0 Z',fill:css('--mute')},ng);
  [['N',0,'Norte'],['E',90,'Este'],['S',180,'Sur'],['O',270,'Oeste']].forEach(([l,a,name])=>{
    const r=(a-R)*Math.PI/180,dx=Math.sin(r),dy=-Math.cos(r);
    const t=E_('text',{x:33*dx,y:33*dy+4,'text-anchor':'middle','font-size':11,'font-weight':800,fill:l==='N'?'#ff3b3b':css('--mute')},cg);t.textContent=l;
    const m=22,tt=Math.min(Math.abs(dx)>1e-6?(W/2-m)/Math.abs(dx):1e9,Math.abs(dy)>1e-6?(H/2-m)/Math.abs(dy):1e9);
    const ex=W/2+dx*tt,ey=Math.max(H/2+dy*tt,58),ref=E.refs[l];
    txt(svg,ex,ey+4,(dy<-.5?'↑ ':dy>.5?'↓ ':dx<0?'← ':'')+name+(ref?' · '+ref:'')+(dx>.5&&Math.abs(dy)<=.5?' →':''),{size:11,fill:css('--mute'),anchor:dx>.5?'end':dx<-.5?'start':'middle',attrs:{opacity:.85}});
  });

  // rutas
  const drawParts=(parts,style,opt={})=>{
    const grp=E_('g',{},svg),col=style==='ghost'?css('--ghost'):style==='plan'?css('--plan'):style==='alt'?css('--warn'):css('--route');
    const full=style==='active'||style==='plan'||style==='alt',op=style==='map'?.45:style==='alt'?.85:1;
    if(full)parts.filter(p=>p.kind==='move').forEach(p=>{const[a,b]=SP(p.x0,p.y0),[c2,d]=SP(p.x1,p.y1);E_('line',{x1:a,y1:b,x2:c2,y2:d,stroke:col,'stroke-width':12,'stroke-linecap':'round',opacity:.16},grp)});
    parts.forEach(p=>{
      if(p.kind!=='move')return;
      const[a,b]=SP(p.x0,p.y0),[c2,d]=SP(p.x1,p.y1),isSel=style==='active'&&p.i===sel||(opt.hot&&opt.hot===p);
      const ln=E_('line',{x1:a,y1:b,x2:c2,y2:d,stroke:isSel?css('--sel'):col,'stroke-width':full?(isSel?6:4):3,'stroke-linecap':'round',opacity:op,'stroke-dasharray':style==='alt'?'2 7':p.st.direction==='F'?'':'8 6',class:style==='active'?'seg':''},grp);
      const ang0=Math.atan2(d-b,c2-a),hz0=Math.abs(Math.sin(ang0))<.5;
      // en el plano cartesiano, cada tramo muestra cuánto dura (también en las otras rutas)
      if(cart&&(style==='ghost'||style==='map')&&Math.hypot(c2-a,d-b)>34)txt(grp,(a+c2)/2+(hz0?0:10),(b+d)/2+(hz0?-8:4),amount(p.st),{size:10,w:600,fill:css('--mute'),anchor:hz0?'middle':'start'});
      if(!full)return;
      if(style==='active')ln.addEventListener('click',()=>{sel=p.i;render()});
      const mx=(a+c2)/2,my=(b+d)/2,ang=Math.atan2(d-b,c2-a)*180/Math.PI;
      E_('path',{d:'M-6,-6 L4,0 L-6,6',fill:'none',stroke:isSel?css('--sel'):col,'stroke-width':2.5,'stroke-linecap':'round','stroke-linejoin':'round',transform:`translate(${mx},${my}) rotate(${ang})`},grp);
      const hz=Math.abs(Math.sin(ang*Math.PI/180))<.5;
      if(style==='active'||(cart&&style==='plan'))txt(grp,mx+(hz?0:14),my+(hz?-12:4),amount(p.st),{anchor:hz?'middle':'start',size:style==='plan'?11:12});
      // coordenadas de cada esquina de la ruta que editas
      if(cart&&style==='active')txt(grp,c2+8,d+16,coord(p.x1,p.y1),{size:10,w:500,fill:css('--mute')});
    });
    if(!full)return;
    const stack={};
    parts.forEach(p=>{
      if(p.kind!=='turn')return;
      const key=p.x0.toFixed(2)+','+p.y0.toFixed(2),n=stack[key]=(stack[key]??-1)+1;
      const cl=css(p.align?'--aot':turnVar(p.st.degrees)),[X0,Y0]=SP(p.x0,p.y0),cx=X0+n*30,cy=Y0,isSel=style==='active'&&p.i===sel||(opt.hot&&opt.hot===p);
      const tg=E_('g',{class:style==='active'?'seg':''},grp);
      E_('circle',{cx,cy,r:19,fill:cl,opacity:.18},tg);
      E_('circle',{cx,cy,r:13,fill:css('--bg'),stroke:isSel?css('--sel'):cl,'stroke-width':isSel?4:3,'stroke-dasharray':p.align?'4 3':''},tg);
      const r=8,a0=(p.h0-R-90)*Math.PI/180,a1=(p.h1-R-90)*Math.PI/180,deg=p.st.degrees;
      if(Math.abs(deg)<360)E_('path',{d:`M${cx+r*Math.cos(a0)},${cy+r*Math.sin(a0)} A${r},${r} 0 ${Math.abs(deg)>180?1:0} ${deg>0?1:0} ${cx+r*Math.cos(a1)},${cy+r*Math.sin(a1)}`,fill:'none',stroke:cl,'stroke-width':2.5,'stroke-linecap':'round'},tg);
      E_('circle',{cx:cx+r*Math.cos(a1),cy:cy+r*Math.sin(a1),r:2.6,fill:cl},tg);
      txt(tg,cx+20,cy-14,(deg>0?'↱ ':'↰ ')+Math.abs(deg)+'°',{size:11,fill:cl});
      if(style==='active')tg.addEventListener('click',()=>{sel=p.i;render()});
    });
  };
  if(mode==='edit'){
    if(S.ghost)E.routes.forEach(r=>{if(r!==AR&&G.res[r.id])drawParts(G.res[r.id].parts,'ghost')});
    const w=AR&&G.res[AR.id];
    if(w){drawParts(w.parts,'active');
      // Solo si la ruta llega a un punto que otra ruta ya ubicó: muestra cuánto le falta.
      if(w.gap>0.05){const[a,b]=SP(w.end.x,w.end.y),[c2,d]=SP(w.to.x,w.to.y);E_('line',{x1:a,y1:b,x2:c2,y2:d,stroke:css('--warn'),'stroke-width':2,'stroke-dasharray':'3 5'},svg)}
      // Ruta abierta: marcador del punto que falta marcar.
      if(w.open){const[X,Y]=SP(w.end.x,w.end.y);
        E_('rect',{x:X-11,y:Y-11,width:22,height:22,rx:3,fill:'none',stroke:css('--warn'),'stroke-width':2.5,'stroke-dasharray':'4 3'},svg);
        txt(svg,X,Y+4.5,'?',{size:13,fill:css('--warn'),anchor:'middle'});
        txt(svg,X+17,Y+4,'¿Llegó? Márcalo',{size:11,fill:css('--warn')})}}
  }else{
    E.routes.forEach(r=>{if(G.res[r.id])drawParts(G.res[r.id].parts,'map')});
    if(plan&&plan.cancel&&plan.cancel.parts&&!anim)drawParts(plan.cancel.parts,'alt');
    if(plan&&plan.parts)drawParts(plan.parts,'plan',{hot:anim&&anim.part});
  }

  // BASE: flecha de frente
  const B=G.pos.base;
  if(B){const[bx,by]=SP(B.x,B.y),a=B.h-R,fg=E_('g',{transform:`translate(${bx},${by}) rotate(${a})`},svg);
    E_('line',{x1:0,y1:-17,x2:0,y2:-40,stroke:css('--point'),'stroke-width':2.5,'stroke-linecap':'round'},fg);
    E_('path',{d:'M-6,-34 L0,-42 L6,-34',fill:'none',stroke:css('--point'),'stroke-width':2.5,'stroke-linecap':'round','stroke-linejoin':'round'},fg);
    txt(fg,0,-48,'FRENTE',{size:10,fill:css('--point'),anchor:'middle',attrs:{transform:`rotate(${-a} 0 -48)`}});}
  // puntos
  for(const P of E.points){
    const p=G.pos[P.id];if(!p)continue;const[X,Y]=SP(p.x,p.y);
    const hot=mode==='edit'?AR&&(P.id===AR.from||P.id===AR.to):(plan&&plan.stops&&plan.stops.includes(P.id))||P.id===E.current;
    const sz=P.id==='base'?26:hot?22:18;
    /* 4.9 · cada punto lleva un ícono según su nombre (aula, ambiente, cafetería, ascensor, baño, BASE) */
    const kind=P.id==='base'?'base':placeKind(P.name),r=P.id==='base'?15:hot?13:11.5,on=hot||P.id==='base';
    E_('circle',{cx:X,cy:Y,r,fill:on?css('--point'):css('--panel'),stroke:css('--point'),'stroke-width':2.5},svg);
    E_('path',{d:PLACE_ICONS[kind],fill:'none',stroke:on?css('--panel'):css('--point'),'stroke-width':2,'stroke-linecap':'round','stroke-linejoin':'round',transform:`translate(${X-r*.62},${Y-r*.62}) scale(${r*1.24/24})`},svg);
    txt(svg,X+sz/2+6,Y+4,P.name,{fill:css('--point')});
    if(cart&&P.id!=='base')txt(svg,X+sz/2+6,Y+17,coord(p.x,p.y),{size:10,w:500,fill:css('--point'),attrs:{opacity:.8}});
  }
  // ROGY: en simulación o en su ubicación actual (modo mapa)
  let rp=anim&&anim.pose;
  if(!rp&&mode==='map'&&G.pos[E.current])rp={...G.pos[E.current],h:E.currentH??G.pos[E.current].h};
  if(rp){const[X,Y]=SP(rp.x,rp.y);E_('path',{d:'M0,-14 L10,10 L0,5 L-10,10 Z',fill:css('--ink'),stroke:css(mode==='map'?'--plan':'--route'),'stroke-width':2,transform:`translate(${X},${Y}) rotate(${rp.h-R})`},svg)}
  status(E,G);
}

/* ================= navegar el croquis (como GeoGebra) =================
   Un dedo arrastra; dos dedos acercan o alejan alrededor de su punto medio; la rueda del mouse también.
   «Encuadrar» vuelve a ver todo centrado; «⛶ Ampliar» usa toda la pantalla. Un arrastre no selecciona tramos. */
const ptrs=new Map();let gest=null,dragged=false,raf=0;
const redraw=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw()})};
const svgEl=$('map');
const local=e=>{const r=svgEl.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
function zoomAt(f,sx,sy){if(!view||!view.k||!geo)return;const k=view.k,nk=Math.max(1.5,Math.min(600,k*f));
  const dx=(sx-geo.W/2)/k+view.cx,dy=view.cy-(sy-geo.H/2)/k;view.k=nk;view.cx=dx-(sx-geo.W/2)/nk;view.cy=dy+(sy-geo.H/2)/nk;redraw()}
const snap=()=>({view:Object.assign({},view),pts:[...ptrs.values()].map(p=>Object.assign({},p))});
/* En pantallas táctiles Android entrega cada dedo al elemento tocado (una línea o un texto). Como el croquis se
   redibuja al moverse, ese elemento desaparece y el «dedo levantado» nunca llegaba: quedaba un dedo fantasma y un solo
   dedo hacía zoom. Por eso: cada gesto nuevo (dedo primario) limpia la lista y el SVG captura el puntero. */
svgEl.addEventListener('pointerdown',e=>{if(e.button>0||!view)return;if(e.isPrimary||!ptrs.size){ptrs.clear();dragged=false}
  ptrs.set(e.pointerId,local(e));try{svgEl.setPointerCapture(e.pointerId)}catch{}gest=snap()});
svgEl.addEventListener('pointermove',e=>{if(!ptrs.has(e.pointerId)||!gest||!view||!view.k)return;ptrs.set(e.pointerId,local(e));const pts=[...ptrs.values()];
  if(pts.length===1&&gest.pts.length===1){const dx=pts[0].x-gest.pts[0].x,dy=pts[0].y-gest.pts[0].y;
    if(!dragged&&Math.hypot(dx,dy)<6)return;if(!dragged){dragged=true;try{svgEl.setPointerCapture(e.pointerId)}catch{}}
    view.cx=gest.view.cx-dx/view.k;view.cy=gest.view.cy+dy/view.k;redraw()}
  else if(pts.length>=2){if(gest.pts.length<2){gest=snap();return}dragged=true;
    const a=gest.pts,d0=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1,d1=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
    const m0={x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2},m1={x:(pts[0].x+pts[1].x)/2,y:(pts[0].y+pts[1].y)/2};
    const k0=gest.view.k,nk=Math.max(1.5,Math.min(600,k0*d1/d0));
    const dx=(m0.x-geo.W/2)/k0+gest.view.cx,dy=gest.view.cy-(m0.y-geo.H/2)/k0;   // punto bajo los dedos al empezar
    view.k=nk;view.cx=dx-(m1.x-geo.W/2)/nk;view.cy=dy+(m1.y-geo.H/2)/nk;redraw()}});
const endPtr=e=>{const wasTap=!dragged&&ptrs.size===1&&ptrs.has(e.pointerId)&&e.type==='pointerup';ptrs.delete(e.pointerId);gest=ptrs.size?snap():null;
  // con el puntero capturado el «click» llega al SVG: un toque sin arrastre se entrega al tramo o giro que está debajo
  if(wasTap){const t=document.elementFromPoint(e.clientX,e.clientY);if(t&&t!==svgEl&&svgEl.contains(t))t.dispatchEvent(new MouseEvent('click',{bubbles:true}))}};
svgEl.addEventListener('pointerup',endPtr);svgEl.addEventListener('pointercancel',endPtr);
svgEl.addEventListener('click',e=>{if(dragged){e.stopPropagation();e.preventDefault();dragged=false}},true);
svgEl.addEventListener('wheel',e=>{if(!view)return;e.preventDefault();const p=local(e);zoomAt(e.deltaY<0?1.15:1/1.15,p.x,p.y)},{passive:false});
$('zoomIn').onclick=()=>{if(geo)zoomAt(1.4,geo.W/2,geo.H/2)};
$('zoomOut').onclick=()=>{if(geo)zoomAt(1/1.4,geo.W/2,geo.H/2)};
function setFull(on){const m=PANEL.querySelector('.cq-map');if(!m)return;on=!!on;if(m.classList.contains('cq-full')===on)return;
  m.classList.toggle('cq-full',on);$('fullBtn').textContent=on?'✕ Salir':'⛶ Ampliar';document.body.classList.toggle('cq-noscroll',on);view=null;
  if(shown)requestAnimationFrame(()=>draw())}
$('fullBtn').onclick=()=>setFull(!PANEL.querySelector('.cq-map').classList.contains('cq-full'));
function status(E,G){
  let m='';const AR=activeRoute(E);
  if(anim&&anim.label)m=`<b>${esc(anim.label)}</b>`;
  else if(S.mode==='map'){const p=G.pos[E.current];m=p?`ROGY está en <b>${esc(pname(E,E.current))}</b> mirando al ${cardinal(E,E.currentH??p.h)}`:'Ubicación de ROGY desconocida'}
  else if(!AR)m='Crea una ruta para empezar';
  else{const w=G.res[AR.id];
    if(!w)m=`${esc(pname(E,AR.from))} aún no está en el croquis: primero crea una ruta que llegue ahí`;
    else if(w.open)m=AR.steps.length?`Sigue agregando pasos. Cuando ROGY llegue, <b>marca el punto</b>`:`Agrega los pasos desde <b>${esc(pname(E,AR.from))}</b>`;
    else if(w.gap!==undefined)m=w.gap>0.05?`Termina a <b>${fmt(w.gap)} m</b> de ${esc(pname(E,AR.to))} (lo ubicó otra ruta): ajusta tiempos o giros`:`Llega a <b>${esc(pname(E,AR.to))}</b> ✓`;
    else m=`${esc(pname(E,AR.from))} → <b>${esc(pname(E,AR.to))}</b> · ${esc(pname(E,AR.to))} se mueve con esta ruta`}
  $('status').innerHTML=m;
}

/* ================= panel ================= */
function render(skipCal){
  const E=env(),G=solve(E);
  PANEL.dataset.mode=S.mode;syncBadge();
  $('tabEdit').classList.toggle('on',S.mode==='edit');$('tabMap').classList.toggle('on',S.mode==='map');
  $('tabEdit').setAttribute('aria-selected',S.mode==='edit');$('tabMap').setAttribute('aria-selected',S.mode==='map');
  $('unitBtn').textContent='Unidad: '+(S.unit==='s'?'segundos':'metros');$('unitLbl').textContent=S.unit;
  $('ghostBtn').textContent='Ver otras rutas: '+(S.ghost?'sí':'no');
  $('cartBtn').textContent='Ejes: '+(S.cart!==false?'sí':'no');
  $('envSel').innerHTML=S.envs.map(e=>`<option value="${e.id}"${e===E?' selected':''}>${esc(e.name)}</option>`).join('');
  $('envDel').disabled=S.envs.length<2;
  $('mapUp').value=E.mapUp;for(const k of 'NESO')$('ref'+k).value=E.refs[k]||'';
  if(!skipCal)renderCal();else calSummary();
  const ptOpts=(selId,filter=()=>true)=>E.points.filter(filter).map(p=>`<option value="${p.id}"${p.id===selId?' selected':''}>${esc(p.name)}</option>`).join('');
  if(S.mode==='edit')renderEdit(E,G,ptOpts);else renderMap(E,G,ptOpts);
  draw();
}
function renderEdit(E,G,ptOpts){
  // puntos
  const box=$('points');box.innerHTML='';
  E.points.forEach(P=>{
    const p=G.pos[P.id],isB=P.id==='base';
    const by=p&&p.by&&E.routes.find(r=>r.id===p.by);
    const where=isB?'Ancla fija en el origen':p?`Marcado al final de ${esc(pname(E,by?.from))} → ${esc(P.name)} · ${fmt(Math.hypot(p.x,p.y))} m de BASE`:'Sin ubicar: crea una ruta que llegue aquí';
    const row=document.createElement('div');row.className='pl';
    row.innerHTML=`<span class="sq${isB?' fx':''}"></span>
      <input type="text" maxlength="20" value="${esc(P.name)}" ${isB?'readonly':''} aria-label="Nombre del punto">
      <select title="Hacia dónde mira ROGY al salir de este punto" aria-label="Rumbo de salida de ${esc(P.name)}">${isB?cardOpts(P.h):cardOpts(P.h??'','Sale como llegó')}</select>
      <span class="ops"><button title="Borrar punto" ${isB?'disabled':''}>✕</button></span>
      <small>${where}${p?` · ${isB?'ROGY sale':'sale'} mirando al ${cardinal(E,p.h)}`:''}</small>`;
    const inp=row.querySelector('input'),sl=row.querySelector('select'),del=row.querySelector('.ops button');
    inp.onchange=()=>{const v=inp.value.trim().slice(0,20);if(v&&!E.points.some(q=>q!==P&&q.name.toLowerCase()===v.toLowerCase()))P.name=v;else toast('Ese nombre está vacío o repetido');save();render()};
    sl.onchange=()=>{P.h=sl.value===''?null:Number(sl.value);view=null;stopAnim();save();render()};
    del.onclick=async()=>{const n=E.routes.filter(r=>r.from===P.id||r.to===P.id).length,ms=E.missions.filter(m=>m.stops.includes(P.id));
      let msg=`¿Borrar ${P.name}${n?` y sus ${n} ruta(s)`:''}?`;
      if(ms.length)msg+=`\nTambién se borra${ms.length>1?'n las misiones':' la misión'} ${ms.map(m=>'«'+m.name+'»').join(', ')}, porque pasa${ms.length>1?'n':''} por ${P.name}.`;
      if(!await ask(msg+'\nNo se puede deshacer.'))return;
      E.points=E.points.filter(q=>q!==P);E.routes=E.routes.filter(r=>r.from!==P.id&&r.to!==P.id);
      E.missions=E.missions.filter(m=>!ms.includes(m));draftStops=draftStops.filter(s=>s!==P.id);plan=null;stopAnim();
      if(E.current===P.id){E.current='base';E.currentH=null}toast(`${P.name} borrado`);
      view=null;save();render()};
    box.append(row);
  });
  // rutas
  const AR=activeRoute(E),rl=$('routes');rl.innerHTML='';
  if(!E.routes.length)rl.innerHTML='<p class="sum">Aún no hay rutas en este ambiente.</p>';
  E.routes.forEach(r=>{
    const b=document.createElement('button');b.className='rt'+(r===AR?' on':'');
    const w=G.res[r.id],warn=!w?' · sin origen':w.open?' · falta marcar llegada':w.gap>0.3?` · no llega (${fmt(w.gap)} m)`:'';
    b.innerHTML=`<span class="dot"></span><span>${esc(pname(E,r.from))} → ${r.to==null?'<i>punto nuevo</i>':esc(pname(E,r.to))}</span><small>${r.steps.length} pasos${warn}</small>`;
    b.onclick=()=>{E.activeRoute=r.id;sel=-1;stopAnim();savePref();render()};rl.append(b);
  });
  const placed=p=>!!G.pos[p.id];
  $('srcSel').innerHTML=ptOpts(AR?.from??'base',placed);
  // destinos: los puntos sin ubicar primero (son los que esperan su ruta), luego los ubicados
  const dOpts=(selId,filter)=>{const ps=E.points.filter(filter);return[...ps.filter(p=>!placed(p)),...ps.filter(placed)]
    .map(p=>`<option value="${p.id}"${p.id===selId?' selected':''}>${esc(p.name)}${placed(p)?'':' (sin ubicar)'}</option>`).join('')};
  const prevDst=$('dstSel').value;
  $('dstSel').innerHTML='<option value="">Punto nuevo (lo marcas al llegar)</option>'+dOpts(prevDst,()=>true);
  if(pendingDst){$('dstSel').value=pendingDst;pendingDst=null}
  $('delRoute').disabled=!AR;
  // marcar llegada: solo para rutas abiertas
  const open=!!(AR&&AR.to==null&&G.res[AR.id]);$('arrSec').hidden=!open;
  if(open){$('arrOld').innerHTML=dOpts('',p=>p.id!==AR.from&&!E.routes.some(r=>r.from===AR.from&&r.to===p.id));$('arrJoin').disabled=!$('arrOld').options.length;$('arrNew').disabled=!AR.steps.length}
  const nm=AR?`${pname(E,AR.from)} → ${pname(E,AR.to)}`:'(sin ruta)';$('rtName').textContent=nm;$('rtName2').textContent=nm;
  $('insHint').textContent=sel>=0?`Se agrega después del paso ${sel+1} (tócalo otra vez para quitar la selección).`:'Se agrega al final de la ruta.';
  // pasos
  const ol=$('steps');ol.innerHTML='';let tS=0,tM=0;
  const w=AR&&G.res[AR.id],abs={};
  if(w)w.parts.forEach(p=>{abs[p.i]=p.kind==='move'?p.h+DIROFF[p.st.direction]:p.h1});
  (AR?AR.steps:[]).forEach((st,i)=>{
    const li=document.createElement('li');li.className='st'+(i===sel?' sel':'');let name,sub,val;
    const dir=abs[i]!==undefined?cardinal(E,abs[i]):'?';
    const other={wait:'⏸ Esperar',say:'🗨 Decir',show:'☺ Letrero',audio:'♪ Audio',motor:'⚙ Prueba de rueda'}[st.type];
    if(other){li.style.setProperty('--c',css('--mute'));li.classList.add('nomove');
      li.innerHTML=`<span class="n">${i+1}</span><span class="lbl">${other}<small>${st.type==='say'?esc(String(st.text||'').slice(0,40)):fmt(Number(st.seconds)||0)+' s'} · no mueve a ROGY · se edita en Rutas</small></span><span></span><span class="ops"><button title="Subir">↑</button><button title="Bajar">↓</button><button title="Borrar">✕</button></span>`;
      const[up,dn,del]=li.querySelectorAll('.ops button');
      up.onclick=()=>{if(i>0){[AR.steps[i-1],AR.steps[i]]=[AR.steps[i],AR.steps[i-1]];save();render()}};
      dn.onclick=()=>{if(i<AR.steps.length-1){[AR.steps[i+1],AR.steps[i]]=[AR.steps[i],AR.steps[i+1]];save();render()}};
      del.onclick=()=>{AR.steps.splice(i,1);sel=-1;save();render()};ol.append(li);return}
    if(st.type==='move'){li.style.setProperty('--c',css('--route'));name=`${DIRARROW[st.direction]} ${DIRTXT[st.direction]}`;sub=`${amount(st)} · ${pwBtn(st.power)} · hacia ${dir}`;val=S.unit==='s'?st.seconds:Math.round(meters(st)*100)/100;tS+=st.seconds;tM+=meters(st)}
    else{li.style.setProperty('--c',css(turnVar(st.degrees)));name=st.degrees>0?'↱ Giro derecha':'↰ Giro izquierda';sub=`${Math.abs(st.degrees)}° · ${pwBtn(st.power)} · queda mirando al ${dir}`;val=st.degrees}
    li.innerHTML=`<span class="n">${i+1}</span><span class="lbl">${name}<small>${sub}</small></span><input type="number" step="${st.type==='move'?0.1:5}" value="${val}" aria-label="${st.type==='move'?(S.unit==='s'?'Segundos':'Metros'):'Grados (+ derecha, − izquierda)'}"><span class="ops"><button title="Subir">↑</button><button title="Bajar">↓</button><button title="Borrar">✕</button></span>`;
    li.querySelector('.lbl').onclick=e=>{if(e.target.closest('.pw'))return;sel=sel===i?-1:i;render()};
    li.querySelector('button.pw').onclick=async()=>{const a=await ask(`Potencia de este paso (10–100 %). Recomendado hasta ${LIMIT} %.`,{ok:'Guardar',danger:false,label:'Potencia %',value:String(st.power),type:'number'});
      const v=Number(a);if(a===null||!isFinite(v)||v<=0)return;
      // en avances se conserva el tiempo; los metros se recalculan con la calibración de la nueva potencia
      st.power=clampP(v);save();render();if(st.power>LIMIT)toast(`Ojo: ${st.power} % supera el ${LIMIT} %`)};
    const inp=li.querySelector('input');
    inp.onchange=()=>{const v=Number(inp.value);if(!isFinite(v)||v===0)return render();
      if(st.type==='move')st.seconds=Math.max(.1,Math.round((S.unit==='s'?v:secsFor(v,st.power))*10)/10);else st.degrees=Math.max(-360,Math.min(360,Math.round(v)));save();render()};
    const[up,dn,del]=li.querySelectorAll('.ops button');
    up.onclick=()=>{if(i>0){[AR.steps[i-1],AR.steps[i]]=[AR.steps[i],AR.steps[i-1]];sel=i-1;save();render()}};
    dn.onclick=()=>{if(i<AR.steps.length-1){[AR.steps[i+1],AR.steps[i]]=[AR.steps[i],AR.steps[i+1]];sel=i+1;save();render()}};
    del.onclick=()=>{AR.steps.splice(i,1);sel=-1;save();render()};
    ol.append(li);
  });
  $('sum').innerHTML=AR?`Total de tramos: <b>${S.unit==='s'?fmt(tS)+' s':fmt(tM)+' m'}</b>`:'';
}
function renderMap(E,G,ptOpts){
  const placed=p=>!!G.pos[p.id];
  const prevGo=$('goTo').value;
  $('curPt').innerHTML=ptOpts(E.current,placed);
  const ph=G.pos[E.current]?CARD[Math.round(norm(G.pos[E.current].h)/45)%8]:'?';
  $('curH').innerHTML=cardOpts(E.currentH??'',`Como el punto (${ph})`);
  $('goTo').innerHTML=ptOpts(prevGo,p=>placed(p)&&p.id!==E.current);
  $('useRev').checked=!!E.useRev;
  // misiones
  const ml=$('missions');ml.innerHTML='';
  if(!E.missions.length)ml.innerHTML='<p class="sum">Aún no hay misiones en este ambiente.</p>';
  E.missions.forEach(m=>{
    const d=document.createElement('div');d.className='mi';
    d.innerHTML=`<div class="top"><b>${esc(m.name)}</b><button class="btn pri">▶ Planear</button><span class="ops"><button title="Borrar misión">✕</button></span></div>
      <div class="chips"><span class="chip static">Desde donde esté</span>${m.stops.map(s=>`<span class="arrow">→</span><span class="chip static">${esc(pname(E,s))}</span>`).join('')}</div>`;
    d.querySelector('.btn').onclick=()=>{plan=makePlan(E,m.stops,m.name);
      // misión de guía (termina en BASE): también se planea qué hace si el visitante cancela en la primera parada
      const s0=m.stops[0];
      if(!plan.error&&m.stops.length>=2&&m.stops[m.stops.length-1]==='base'&&s0!=='base')plan.cancel=makePlan(E,['base'],`Si cancela en ${pname(E,s0)}`,{at:s0,h:plan.stopH[0]});
      stopAnim();renderPlan(E);draw()};
    d.querySelector('.ops button').onclick=async()=>{if(await ask(`¿Borrar la misión «${m.name}»?`)){E.missions=E.missions.filter(x=>x!==m);plan=null;stopAnim();save();render();toast('Misión borrada')}};
    ml.append(d);
  });
  $('misAdd').innerHTML=ptOpts('',placed);
  $('misStops').innerHTML=draftStops.length?draftStops.map((s,i)=>`${i?'<span class="arrow">→</span>':''}<span class="chip">${esc(pname(E,s))}<button data-i="${i}" aria-label="Quitar parada">✕</button></span>`).join(''):'<span class="sum" style="margin:0">Sin paradas todavía.</span>';
  $('misStops').querySelectorAll('button').forEach(b=>b.onclick=()=>{draftStops.splice(Number(b.dataset.i),1);render()});
  // misión de la app: llamada y aula entre los puntos ubicados (sin BASE)
  const nb=p=>placed(p)&&p.id!=='base',pu=$('amUser').value,pd=$('amDest').value;
  const usr=E.points.find(p=>nb(p)&&/^usuario/i.test(p.name.trim()));
  $('amUser').innerHTML=ptOpts(pu||usr?.id||'',nb);
  $('amDest').innerHTML=ptOpts(pd||'',p=>nb(p)&&p.id!==$('amUser').value);
  const dp=pt(E,$('amDest').value);if(dp&&!$('amCode').value)$('amCode').value=dp.name.trim();
  renderPlan(E);
}
function renderPlan(E){
  const box=$('planBox');
  if(!plan){box.innerHTML='<p class="sum">Elige un destino o planea una misión.</p>';return}
  if(plan.error){box.innerHTML=`<p class="err">${esc(plan.error)}</p>`;return}
  if(!plan.items.length){box.innerHTML='<p class="sum">ROGY ya está ahí.</p>';return}
  const items=P=>P.items.map(it=>it.kind==='align'?`<li class="al">Alinear en ${esc(pname(E,it.at))}: giro ${it.deg>0?'derecha':'izquierda'} ${Math.abs(it.deg)}°<small>~${fmt(Math.abs(it.deg)/90)} s</small></li>`
    :it.kind==='route'?`<li>Ruta ${esc(pname(E,it.e.from))} → ${esc(pname(E,it.e.to))}${it.e.route.rev?'<span class="tag">al revés · revisar</span>':''}<small>${fmt(it.e.cost)} s</small></li>`
    :it.kind==='pass'?`<li class="pass">Pasa por ${esc(pname(E,it.at))} sin detenerse${P.trims[it.at]>0.05?` · no entra: recorta ≈ ${fmt(P.trims[it.at])} m de ida y vuelta`:''}</li>`
    :`<li class="stop">Parada: ${esc(pname(E,it.at))}</li>`).join('');
  // tramos que dan rodeo por otros puntos: ofrecer grabar la ruta directa
  const hints=P=>P.legs.filter(l=>l.via.length&&!l.direct).map(l=>`<div class="hint">De ${esc(pname(E,l.from))} a ${esc(pname(E,l.to))} pasa por ${l.via.map(v=>esc(pname(E,v))).join(', ')}. Si hay un camino más corto, grábalo una vez y la app lo usará.
      <button class="btn" data-rec="${l.from}|${l.to}">Grabar ruta ${esc(pname(E,l.from))} → ${esc(pname(E,l.to))}</button></div>`).join('');
  const CX=plan.cancel;
  box.innerHTML=`<p class="sum" style="margin:0 0 6px"><b>${esc(plan.title)}</b> · ≈ ${fmt(plan.secs)} s de movimiento</p><ol class="plan">${items(plan)}</ol>${hints(plan)}
    <div class="row" style="margin-top:8px"><button class="btn" id="cq_planSim">▶ Simular</button><button class="btn pri" id="cq_planDone">Llegó: actualizar ubicación</button></div>
    <button class="btn" id="cq_planCopy" style="width:100%;margin-top:6px">Copiar trayecto completo (JSON de la app)</button>
    <button class="btn pri" id="cq_planApp" style="width:100%;margin-top:6px">⇪ Guardar trayecto como ruta de la app</button>
    ${CX?CX.error?`<p class="err">${esc(CX.title)}: ${esc(CX.error)}</p>`:`<div class="alt"><p class="sum" style="margin:10px 0 6px"><b>${esc(CX.title)}</b> (línea naranja punteada) · ≈ ${fmt(CX.secs)} s</p><ol class="plan">${items(CX)}</ol>${hints(CX)}
      <button class="btn" id="cq_cancelCopy" style="width:100%;margin-top:6px">Copiar retorno por cancelación (JSON)</button></div>`:''}`;
  $('planSim').onclick=()=>{if(anim)stopAnim();$('playBtn').click()};
  $('planDone').onclick=()=>{E.current=plan.end;E.currentH=Math.round(norm(plan.endH));toast(`ROGY quedó en ${pname(E,plan.end)}`);plan=null;stopAnim();save();render()};
  $('planCopy').onclick=()=>copyJSON(plan.title,pname(E,plan.start),pname(E,plan.end),plan.steps);
  if(CX&&!CX.error)$('cancelCopy').onclick=()=>copyJSON(CX.title,pname(E,CX.start),pname(E,CX.end),CX.steps);
  $('planApp').onclick=()=>toAppRoute(`cq_${E.id}_t_${plan.start}_${plan.end}`,pname(E,plan.start),pname(E,plan.end),plan.steps);
  box.querySelectorAll('[data-rec]').forEach(b=>b.onclick=()=>{const[f,t]=b.dataset.rec.split('|');
    let r=E.routes.find(x=>x.from===f&&x.to===t);if(!r){r={id:'r_'+uid(),from:f,to:t,steps:[]};E.routes.push(r)}
    E.activeRoute=r.id;S.mode='edit';sel=-1;plan=null;stopAnim();view=null;save();render();
    toast(`Graba los pasos de ${pname(E,f)} a ${pname(E,t)}: el croquis te dirá si llega`)});
}

/* ================= acciones ================= */
function addStep(st){const E=env(),AR=activeRoute(E);if(!AR)return toast('Primero crea una ruta');
  if(sel>=0){AR.steps.splice(sel+1,0,st);sel++}else AR.steps.push(st);save();render()}
PANEL.querySelectorAll('[data-mv]').forEach(b=>b.onclick=()=>{
  const v=Number($('qVal').value)||1,p=S.qPow;
  addStep(mv(b.dataset.mv,Math.max(.1,Math.round((S.unit==='s'?v:secsFor(v,p))*10)/10),p))});
PANEL.querySelectorAll('[data-tn]').forEach(b=>b.onclick=()=>addStep(tn(Number(b.dataset.tn),S.qPow)));
$('customTurn').onclick=async()=>{const a=await ask('Escribe el ángulo del giro.',{ok:'Agregar giro',danger:false,label:'Grados (+ derecha, − izquierda)',value:'30',type:'number'});
  const v=Number(a);if(a!==null&&v&&isFinite(v))addStep(tn(Math.max(-360,Math.min(360,Math.round(v))),S.qPow))};
$('unitBtn').onclick=()=>{S.unit=S.unit==='s'?'m':'s';savePref();render()};
$('ghostBtn').onclick=()=>{S.ghost=!S.ghost;savePref();render()};
$('cartBtn').onclick=()=>{S.cart=S.cart===false;savePref();render()};
/* ---- copiar ruta (directa o inversa) para editarla en vez de grabarla desde cero ---- */
const stepTxt=st=>st.type==='move'?`${DIRARROW[st.direction]} ${amount(st)}`:`${st.degrees>0?'↱':'↰'} ${Math.abs(st.degrees)}°`;
const copySteps=(r,type)=>(type==='inv'?reverseRoute(r).steps:r.steps).map(s=>JSON.parse(JSON.stringify(s)));
function cpRefresh(defaults){
  const E=env(),r=activeRoute(E),t=$('cpType').value,G=solve(E);
  if(defaults){
    if(t==='inv'){$('cpFrom').value=r.to??r.from;$('cpTo').value=r.to&&!E.routes.some(x=>x.from===r.to&&x.to===r.from)?r.from:''}
    else{$('cpFrom').value=r.from;$('cpTo').value=''}
  }
  $('cpPrev').innerHTML='<b>Pasos de la copia:</b> '+copySteps(r,t).map(s=>`<span style="white-space:nowrap">${esc(stepTxt(s))}</span>`).join(' · ');
}
$('copyRoute').onclick=()=>{const E=env(),r=activeRoute(E);if(!r)return toast('No hay ruta para copiar');if(!r.steps.length)return toast('Esa ruta no tiene pasos');
  const G=solve(E),opts=E.points.filter(p=>G.pos[p.id]).map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('');
  $('cpFrom').innerHTML=opts;$('cpTo').innerHTML='<option value="">Punto nuevo (lo marcas al llegar)</option>'+E.points.map(p=>`<option value="${p.id}">${esc(p.name)}${G.pos[p.id]?'':' (sin ubicar)'}</option>`).join('');
  $('cpSrc').textContent=`Original: ${pname(E,r.from)} → ${pname(E,r.to)} · ${r.steps.length} pasos`;
  $('cpType').value=r.to?'inv':'dir';cpRefresh(true);$('cpDlg').showModal()};
$('cpType').onchange=()=>cpRefresh(true);
$('cpDlg').addEventListener('close',()=>{
  if($('cpDlg').returnValue!=='ok')return;
  const E=env(),r=activeRoute(E),f=$('cpFrom').value,t=$('cpTo').value||null,type=$('cpType').value;
  if(!f)return toast('Elige desde dónde sale');if(f===t)return toast('Desde y Hasta deben ser distintos');
  if(t&&E.routes.some(x=>x.from===f&&x.to===t))return toast('Esa ruta ya existe: bórrala o elige otro destino');
  const nr={id:'r_'+uid(),from:f,to:t,steps:copySteps(r,type)};E.routes.push(nr);E.activeRoute=nr.id;sel=-1;view=null;save();render();
  toast(`Copia ${type==='inv'?'inversa':'directa'} creada: edita sus pasos`)});
$('tabEdit').onclick=()=>{S.mode='edit';stopAnim();savePref();render()};
$('tabMap').onclick=()=>{S.mode='map';sel=-1;stopAnim();savePref();render()};
$('fitBtn').onclick=()=>{view=null;draw()};
$('envSel').onchange=()=>{S.envId=$('envSel').value;sel=-1;plan=null;draftStops=[];view=null;stopAnim();_M=null;savePref();render();if(window.onCroquisEnv)window.onCroquisEnv()};
$('envRen').onclick=async()=>{const E=env(),v=await ask('Cambia el nombre del ambiente.',{ok:'Guardar',danger:false,label:'Nombre',value:E.name});if(v&&v.trim()){E.name=v.trim().slice(0,30);save();render()}};
$('envDel').onclick=async()=>{const E=env();if(S.envs.length<2)return;
  if(!await ask(`¿Borrar el ambiente «${E.name}» con sus ${E.points.length} puntos, ${E.routes.length} rutas y ${E.missions.length} misiones?\nNo se puede deshacer.`))return;
  S.envs=S.envs.filter(e=>e!==E);S.envId=S.envs[0].id;sel=-1;plan=null;draftStops=[];view=null;stopAnim();save();render();toast('Ambiente borrado')};
$('dHead').innerHTML=cardOpts(180);
$('envNew').onclick=()=>{$('dName').value='';$('dFirst').value='B';$('dSecs').value=5;$('envDlg').showModal();$('dName').focus()};
/* 4.9.2 · carga el ejemplo del plano del piso 6 (rutas desde el ascensor con los metros del plano y la calibración de la línea roja) */
$('envPiso6').onclick=async()=>{const have=S.envs.find(e=>e.id==='piso6plano');
  if(have){S.envId=have.id;S.mode='edit';sel=-1;plan=null;view=null;savePref();render();const bk=appBook();
    if(bk&&!bk.missions.some(m=>String(m.id).startsWith('m_p6_'))&&!dirtyAt&&!inflight)return piso6Complete();
    return toast('El ejemplo del piso 6 ya estaba cargado: lo abrí')}
  if(S.envs.length>=12)return toast('Ya tienes 12 ambientes. Borra uno para cargar el ejemplo');
  const R=C.piso6Plano();if(!S.cals.some(c=>c.id===R.cal.id))S.cals.push(R.cal);
  S.envs.push(R.env);S.envId=R.env.id;S.mode='edit';sel=-1;plan=null;view=null;save();render();
  toast('Cargando el piso 6: rutas de ida…');
  /* 4.9.3 · cuando las rutas del croquis ya están en el celular, se agregan regresos, vuelta si cancela y misiones */
  const t0=Date.now();while((dirtyAt||inflight)&&Date.now()-t0<15000)await new Promise(r=>setTimeout(r,200));
  if(dirtyAt||inflight)return toast('El celular no confirmó las rutas. Toca otra vez «Ejemplo piso 6» para completar las misiones');
  await piso6Complete(R.info.length)};
async function piso6Complete(n){const E=S.envs.find(e=>e.id==='piso6plano'),b=appBook();if(!E||!b)return toast(appReady()||'Sin biblioteca');
  let X;try{X=C.piso6Trips(E,M(),b)}catch(e){return toast(e.message)}
  const extra=X.routes.filter(r=>!b.routes.some(x=>x.id===r.id)).length;if(b.routes.length+extra>150)return toast(`La app admite 150 rutas y el piso 6 necesita ${extra} nuevas: borra algunas en Rutas.`);
  let next=C.mergeIntoBook(b,X.routes,null);for(const m of X.missions)next=C.mergeIntoBook(next,[],m);
  const off=X.missions.filter(m=>!m.enabled).map(m=>m.destination);
  await saveAppBook(next,`Piso 6 listo: ${X.missions.length} misiones con ida, guía, regreso y vuelta si no acepta${off.length?'. En borrador (ya tenías otra habilitada): '+off.join(', '):''}`)}
$('envDlg').addEventListener('close',()=>{
  if($('envDlg').returnValue!=='ok')return;
  const name=$('dName').value.trim().slice(0,30),first=$('dFirst').value.trim().slice(0,20)||'B',secs=Math.max(.5,Number($('dSecs').value)||5);
  if(!name)return;
  const E=newEnv(name,Number($('dHead').value),first,secs);E.activeRoute=E.routes[0].id;
  S.envs.push(E);S.envId=E.id;S.mode='edit';sel=-1;plan=null;view=null;save();render();toast(`Ambiente «${name}» creado`)});
$('mapUp').onchange=()=>{env().mapUp=$('mapUp').value;view=null;stopAnim();save();render()};
for(const k of 'NESO')$('ref'+k).onchange=()=>{env().refs[k]=$('ref'+k).value.trim().slice(0,24);save();render()};
$('addPt').onclick=()=>{const E=env(),v=$('newPt').value.trim().slice(0,20);
  if(!v)return toast('Escribe el nombre del punto');
  if(E.points.some(p=>p.name.toLowerCase()===v.toLowerCase()))return toast('Ese punto ya existe');
  const P={id:uid(),name:v,fixed:false,h:null};E.points.push(P);$('newPt').value='';pendingDst=P.id;save();render();
  toast(`${v} agregado. Elige «Desde» y crea la ruta que llega a él`)};
$('newPt').onkeydown=e=>{if(e.key==='Enter')$('addPt').click()};
$('addPiso6').onclick=()=>{const E=env(),have=new Set(E.points.map(p=>p.name.toLowerCase())),add=PISO6.filter(n=>!have.has(n.toLowerCase()));
  if(!add.length)return toast('Ya están todos los puntos del piso 6');
  for(const n of add)E.points.push({id:uid(),name:n,fixed:false,h:null});save();render();
  toast(`Agregados: ${add.join(', ')}. Ahora crea las rutas que llegan a cada uno`)};
$('addRoute').onclick=()=>{const E=env(),f=$('srcSel').value,t=$('dstSel').value||null;
  if(!f)return toast('Elige desde dónde sale');
  if(f===t)return toast('Desde y Hasta deben ser distintos');
  if(t&&E.routes.some(r=>r.from===f&&r.to===t))return toast('Esa ruta ya existe');
  const r={id:'r_'+uid(),from:f,to:t,steps:[]};E.routes.push(r);E.activeRoute=r.id;sel=-1;save();render();
  toast(t?'Ruta creada: agrega sus pasos':'Agrega los pasos y marca el punto cuando ROGY llegue')};
$('arrNew').onclick=()=>{const E=env(),r=activeRoute(E),v=$('arrName').value.trim().slice(0,20);
  if(!r||r.to!=null)return;if(!r.steps.length)return toast('Primero agrega los pasos de la ruta');
  if(!v)return toast('Escribe el nombre del punto');if(E.points.some(p=>p.name.toLowerCase()===v.toLowerCase()))return toast('Ese nombre ya existe: usa «Unir» o elige otro');
  const P={id:uid(),name:v,fixed:false,h:null};E.points.push(P);r.to=P.id;$('arrName').value='';sel=-1;view=null;save();render();toast(`${v} marcado donde terminó la ruta`)};
$('arrJoin').onclick=()=>{const E=env(),r=activeRoute(E),t=$('arrOld').value;if(!r||r.to!=null||!t)return;
  r.to=t;sel=-1;save();render();toast(`La ruta ahora llega a ${pname(E,t)}`)};
$('delRoute').onclick=async()=>{const E=env(),r=activeRoute(E);if(!r)return;
  const G=solve(E),lost=r.to&&G.pos[r.to]?.by===r.id&&!E.routes.some(x=>x!==r&&x.to===r.to)?`\n${pname(E,r.to)} quedará sin ubicar.`:'';
  if(!await ask(`¿Borrar la ruta ${pname(E,r.from)} → ${pname(E,r.to)} y sus ${r.steps.length} pasos?${lost}\nNo se puede deshacer.`))return;
  E.routes=E.routes.filter(x=>x!==r);E.activeRoute=E.routes[0]?.id;sel=-1;plan=null;stopAnim();view=null;save();render();toast('Ruta borrada')};
/* ================= envío a la app (rutas y misiones reales) ================= */
const appReady=()=>{if(!live())return'Abre esta pantalla desde la app ROGY en el celular.';const b=appBook();if(!b)return'Espera a que cargue la biblioteca del celular.';
  const st=appState();if(st.engine?.active||st.trial?.active||st.mission?.occupied)return'Espera a que termine el recorrido.';return''};
async function saveAppBook(next,okMsg){
  const why=appReady();if(why)return toast(why);
  try{if(typeof pending!=='undefined'&&pending)return toast('Espera a que termine la operación anterior.')}catch{}
  const pend=C.bookDiff(next,S.envs,baseline);next=C.applyBookDiff(next,pend);
  next.croquis={version:2,updatedAt:dirtyAt||syncedAt||Date.now(),data:dataForBook()};
  try{const s=await action('saveBook',{book:next});
    if(dirtyAt){syncedAt=dirtyAt;dirtyAt=0;try{localStorage.removeItem(DRAFT)}catch{}}baseline=C.baselineOf(S.envs);
    const w=(s.writeResult&&s.writeResult.warnings)||[];toast(okMsg+(w.length?' · '+w[0]:''));syncBadge();return s}
  catch(e){toast('No se guardó: '+(e.message||'error'))}}
async function toAppRoute(id,from,to,steps){
  let r;try{r=C.toAppRoute({id,name:`Trayecto · ${from} → ${to}`,source:from,target:to,steps});r.env=env().id;r.trip=true}catch(e){return toast(e.message)}
  const b=appBook();if(!b)return toast(appReady()||'Sin biblioteca');
  if(!b.routes.some(x=>x.id===r.id)&&b.routes.length>=150)return toast('La app ya tiene 150 rutas: borra alguna en Rutas.');
  await saveAppBook(C.mergeIntoBook(b,[r],null),`Ruta «${r.name}» guardada en la app (${r.steps.length} pasos)`);
}
$('toApp').onclick=()=>{try{showTab('routes');const r=activeRoute(env());if(r)chooseRoute(r.id)}catch(e){toast('Abre la pestaña Rutas')}};
$('amUser').onchange=()=>render();
$('amDest').onchange=()=>{const p=pt(env(),$('amDest').value);$('amCode').value=p?p.name.trim():'';$('amInfo').textContent=''};
$('amCreate').onclick=async()=>{const E=env();let X;
  try{X=C.missionFromCroquis(E,M(),{user:$('amUser').value,dest:$('amDest').value,code:$('amCode').value,enabled:$('amEnable').checked})}catch(e){$('amInfo').textContent=e.message;return toast(e.message)}
  const b=appBook();if(!b)return toast(appReady()||'Sin biblioteca');
  const extra=X.routes.filter(r=>!b.routes.some(x=>x.id===r.id)).length;if(b.routes.length+extra>150)return toast(`La app admite 150 rutas y esta misión necesita ${extra} nuevas: borra algunas en Rutas.`);
  const P=X.plans;$('amInfo').textContent=`Recoger ${fmt(P.pick.secs)} s · guiar ${fmt(P.guide.secs)} s · volver ${fmt(P.back.secs)} s · si cancela ${fmt(P.cancel.secs)} s`;
  const s=await saveAppBook(C.mergeIntoBook(b,X.routes,X.mission),`Misión ${X.mission.destination} creada con 4 rutas. Revísala en Misiones`);
  if(s&&X.mission.enabled&&s.book&&!(s.book.missions.find(m=>m.id===X.mission.id)||{}).enabled)$('amInfo').textContent+=' · Quedó como borrador: revísala en Misiones.'};
$('exportBtn').onclick=()=>{const E=env(),r=activeRoute(E);if(!r)return toast('No hay ruta');copyJSON(`${pname(E,r.from)} → ${pname(E,r.to)}`,pname(E,r.from),pname(E,r.to),r.steps)};
async function copyJSON(name,source,target,steps){
  const out=steps.map(st=>st.type==='move'
    ?{type:'move',seconds:st.seconds,power:st.power,direction:st.direction,holdHeading:st.direction==='F',headingGain:1,headingLimit:12,presentation:{}}
    :{type:'turn',degrees:st.degrees,power:st.power,turnMode:'angle',seconds90:1,seconds:1,presentation:{}});
  const t=JSON.stringify({name,source,target,steps:out},null,2);
  try{await navigator.clipboard.writeText(t);toast('Pasos copiados')}catch{toast('No se pudo copiar en este celular')}}
// mapa y misiones
$('curPt').onchange=()=>{const E=env();E.current=$('curPt').value;E.currentH=null;plan=null;save();render()};
$('curH').onchange=()=>{const E=env();E.currentH=$('curH').value===''?null:Number($('curH').value);plan=null;save();render()};
$('useRev').onchange=()=>{env().useRev=$('useRev').checked;plan=null;save();render()};
$('goBtn').onclick=()=>{const E=env(),t=$('goTo').value;if(!t)return toast('Elige un destino');plan=makePlan(E,[t],`Ir a ${pname(E,t)}`);stopAnim();render()};
$('misAddBtn').onclick=()=>{const v=$('misAdd').value;if(v){draftStops.push(v);render()}};
$('misSave').onclick=()=>{const E=env(),n=$('misName').value.trim().slice(0,30);
  if(!n)return toast('Ponle nombre a la misión');if(!draftStops.length)return toast('Agrega al menos una parada');
  E.missions.push({id:uid(),name:n,stops:draftStops.slice()});draftStops=[];$('misName').value='';save();render();toast('Misión guardada')};
// calibración
/* ---- control de potencia tipo volumen: 10–100 % en pasos de 5; sobre LIMIT se pone rojo neón ---- */
function vol(box,get,set){
  const PS=[];for(let p=10;p<=100;p+=5)PS.push(p);
  box.innerHTML=`<div class="vol"><button class="pm" type="button" aria-label="Bajar potencia">−</button>
    <div class="bars" role="slider" tabindex="0" aria-label="Potencia en %" aria-valuemin="10" aria-valuemax="100">${PS.map(p=>`<i${p===LIMIT?' class="lim"':''} style="--c:var(${p>LIMIT?'--hot':p>60?'--mid':'--ok'});height:${28+72*(p-10)/90}%"></i>`).join('')}</div>
    <button class="pm" type="button" aria-label="Subir potencia">+</button><output></output></div><p class="volwarn" hidden></p>`;
  const root=box.firstElementChild,bars=root.querySelector('.bars'),is=[...bars.children],out=root.querySelector('output'),warn=box.querySelector('.volwarn'),[dn,up]=root.querySelectorAll('.pm');
  const upd=()=>{const v=get();root.className='vol'+(lvl(v)?' '+lvl(v):'');
    is.forEach((el,k)=>{const p=PS[k];el.classList.toggle('on',p<=v);el.classList.toggle('hot',p>LIMIT)});
    out.textContent=v+' %';bars.setAttribute('aria-valuenow',v);bars.setAttribute('aria-valuetext',v+' %');
    warn.hidden=v<=LIMIT;warn.textContent=`⚠ Sobre ${LIMIT} %: más picos de corriente, el BMS puede cortar la energía. (El firmware 4.5.1 igual topa la potencia real en ~85 %.)`};
  const sv=v=>{v=clampP(v);if(v!==get())set(v);upd()};
  dn.onclick=()=>sv(get()-5);up.onclick=()=>sv(get()+5);
  const pick=e=>{const r=bars.getBoundingClientRect();sv(PS[Math.floor(Math.max(0,Math.min(.9999,(e.clientX-r.left)/r.width))*PS.length)])};
  bars.onpointerdown=e=>{bars.setPointerCapture(e.pointerId);pick(e);bars.onpointermove=pick};
  bars.onpointerup=bars.onpointercancel=()=>{bars.onpointermove=null};
  bars.onkeydown=e=>{const d={ArrowRight:5,ArrowUp:5,ArrowLeft:-5,ArrowDown:-5,PageUp:10,PageDown:-10}[e.key];if(d){e.preventDefault();sv(get()+d)}};
  upd();return upd;
}
const pwBtn=p=>`<button type="button" class="pw ${lvl(p)}" title="Cambiar potencia">${p} %</button>`;
let calNewP=50;
/* ---- calibración: lista plegable por potencia ---- */
function calHead(g){const f=fitGroup(g),n=f?f.n:0;
  return `<span class="car">▸</span><b class="pw ${lvl(g.p)}">${g.p} %</b><span>${f?`≈ ${fmt2(f.v)} m por segundo`:'sin medidas'}</span><small>${n} de ${g.rows.length}</small>`}
function calNote(g){const f=fitGroup(g);if(!f)return'Escribe los metros que recorrió en cada tiempo.';
  let t=`Ya en marcha avanza ≈ <b>${fmt2(f.v)} m</b> por cada segundo.`;
  if(Math.abs(f.a)>=0.01)t+=f.a<0?` Al arrancar pierde ≈ ${fmt2(-f.a)} m (rampa), y la app lo descuenta.`:` Al frenar sigue ≈ ${fmt2(f.a)} m (inercia), y la app lo suma.`;
  else if(f.n<2)t+=' Con dos tiempos distintos (p. ej. 1 s y 3 s) la app también descuenta el arranque.';
  return t}
function renderCalProfile(){
  const E=env(),D=defCal(),C=cal();
  $('calSel').innerHTML=`<option value="">La predeterminada (${esc(D.name)})</option>`+S.cals.map(c=>`<option value="${c.id}"${E.calId===c.id?' selected':''}>${c.id===S.defaultCal?'★ ':''}${esc(c.name)}</option>`).join('');
  if(!E.calId||!S.cals.some(c=>c.id===E.calId))$('calSel').value='';
  const users=S.envs.filter(e=>(e.calId&&S.cals.some(c=>c.id===e.calId)?e.calId:S.defaultCal)===C.id).map(e=>e.name);
  $('calInfo').innerHTML=`Estás editando <b>${esc(C.name)}</b>${C.id===S.defaultCal?' (★ predeterminada)':''}. La usan: ${users.map(esc).join(', ')||'ningún ambiente'}.`;
  $('calDef').disabled=C.id===S.defaultCal;$('calDel').disabled=S.cals.length<2;
}
function calCalc(){
  const s=Number($('ccS').value),p=clampP(Number($('ccP').value)||45);
  if(!(s>0)){$('ccOut').textContent='Escribe un tiempo.';return}
  const k=model(p),m=distFor(s,p),g=cal().groups.find(x=>x.p===p),f=g&&fitGroup(g);
  let how;
  if(k.est&&!cal().groups.some(x=>fitGroup(x)))how='valor aproximado (aún no hay medidas)';
  else if(f&&f.n>=2&&Math.abs(f.a)>=0.005)how=`recta de ${p} %: ${fmt2(f.a)} + ${fmt2(f.v)} × ${fmt(s)}`;
  else if(f)how=`proporción a ${p} %: ${fmt2(f.v)} × ${fmt(s)}`;
  else how=k.interp?`interpolado entre las potencias medidas más cercanas`:`escalado desde la potencia medida más cercana`;
  $('ccOut').innerHTML=`≈ <b>${fmt2(m)} m</b> · ${how}`;
}
$('ccS').oninput=calCalc;$('ccP').oninput=calCalc;
$('calSel').onchange=()=>{const E=env();E.calId=$('calSel').value||null;view=null;plan=null;save();render()};
$('calOwn').onclick=async()=>{const E=env(),C=cal();
  const n=await ask(`Se crea una calibración solo para «${E.name}», copiando las medidas de «${C.name}» como punto de partida. Luego la corriges con medidas de este piso.`,{ok:'Crear',danger:false,label:'Nombre de la calibración',value:`Piso de ${E.name}`.slice(0,30)});
  if(n===null)return;const name=(n.trim()||E.name).slice(0,30);
  const c={id:uid(),name,groups:JSON.parse(JSON.stringify(C.groups))};S.cals.push(c);E.calId=c.id;view=null;plan=null;save();render();toast(`«${name}» es ahora la calibración de ${E.name}`)};
$('calDef').onclick=()=>{const C=cal();S.defaultCal=C.id;
  // los ambientes que la tenían elegida a mano pasan a «la predeterminada» (es la misma)
  S.envs.forEach(e=>{if(e.calId===C.id)e.calId=null});view=null;plan=null;save();render();toast(`«${C.name}» es la predeterminada para los demás ambientes`)};
$('calRen').onclick=async()=>{const C=cal(),n=await ask('Cambia el nombre de la calibración.',{ok:'Guardar',danger:false,label:'Nombre',value:C.name});if(n&&n.trim()){C.name=n.trim().slice(0,30);save();render()}};
$('calDel').onclick=async()=>{const C=cal();if(S.cals.length<2)return;
  const n=C.groups.reduce((a,g)=>a+g.rows.filter(r=>r.m>0).length,0);
  if(!await ask(`¿Borrar la calibración «${C.name}» con sus ${n} medidas?${C.id===S.defaultCal?'\nEra la predeterminada: pasará a serlo otra.':''}\nLos ambientes que la usaban pasan a la predeterminada. No se puede deshacer.`))return;
  S.cals=S.cals.filter(c=>c!==C);if(S.defaultCal===C.id)S.defaultCal=S.cals[0].id;S.envs.forEach(e=>{if(e.calId===C.id)e.calId=null});
  view=null;plan=null;save();render();toast('Calibración borrada')};
function renderCal(){
  renderCalProfile();
  const box=$('calList');box.innerHTML='';
  cal().groups.slice().sort((a,b)=>a.p-b.p).forEach(g=>{
    const d=document.createElement('div');d.className='cg'+(g.open?' open':'')+(g.p>LIMIT?' over':'');
    d.innerHTML=`<button class="hd" type="button" aria-expanded="${!!g.open}">${calHead(g)}</button>`+(g.open?`<div class="bd">
      <div class="cr head"><span>Avanzó (s)</span><span>Recorrió (m)</span><span></span></div>
      ${g.rows.map((r,i)=>`<div class="cr"><input type="number" min="0.1" step="0.1" inputmode="decimal" value="${r.s??''}" data-i="${i}" data-k="s" aria-label="Segundos a ${g.p} %"><input type="number" min="0" step="0.01" inputmode="decimal" placeholder="metros" value="${r.m??''}" data-i="${i}" data-k="m" aria-label="Metros medidos en ${r.s} s a ${g.p} %"><span class="ops"><button type="button" data-del="${i}" title="Quitar medida">✕</button></span></div>`).join('')}
      <p class="sum" style="margin:0" data-note>${calNote(g)}</p>
      ${g.p>LIMIT?`<p class="volwarn" style="margin:0">⚠ Sobre ${LIMIT} %: mide con cuidado, puede haber cortes del BMS.</p>`:''}
      <div class="row"><button class="btn" type="button" data-add>+ Medida</button><button class="btn danger" type="button" data-rm>Borrar ${g.p} %</button></div></div>`:'');
    d.querySelector('.hd').onclick=()=>{g.open=!g.open;save();renderCal()};
    if(g.open){
      d.querySelectorAll('input').forEach(inp=>inp.onchange=()=>{const r=g.rows[inp.dataset.i],v=inp.value===''?null:Number(inp.value);
        r[inp.dataset.k]=v!==null&&isFinite(v)&&v>0?Math.round(v*100)/100:null;
        view=null;plan=null;save();d.querySelector('.hd').innerHTML=calHead(g);d.querySelector('[data-note]').innerHTML=calNote(g);render(true)});
      d.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{g.rows.splice(Number(b.dataset.del),1);view=null;save();renderCal();render(true)});
      d.querySelector('[data-add]').onclick=()=>{const last=g.rows.reduce((a,r)=>Math.max(a,r.s||0),0);g.rows.push({s:last?(last<3?last+1:last+2):1,m:null});save();renderCal()};
      d.querySelector('[data-rm]').onclick=async()=>{if(!await ask(`¿Borrar la calibración de ${g.p} % con sus ${g.rows.length} medidas?`))return;
        cal().groups=cal().groups.filter(x=>x!==g);view=null;plan=null;save();renderCal();render(true)};
    }
    box.append(d);
  });
  calSummary();
}
/* tabla de equivalencias: cuántos metros da cada tiempo a cada potencia */
function calSummary(){
  calCalc();
  const anyFit=cal().groups.some(g=>fitGroup(g)),TS=[1,2,3,5,10];
  const ps=[...new Set([...cal().groups.map(g=>g.p)])].sort((a,b)=>a-b);
  if(!anyFit){$('calTable').innerHTML=`<p class="sum" style="margin:0">Aún no hay medidas. Mientras tanto, el croquis usa un valor aproximado (${fmt2(S.mps)} m por segundo a ${S.calPow} %).</p>`;return}
  $('calTable').innerHTML=`<p class="sum" style="margin:0 0 4px">Equivalencias (metros) que usa el croquis</p><table class="ctab"><thead><tr><th>Potencia</th>${TS.map(t=>`<th>${t} s</th>`).join('')}</tr></thead><tbody>${
    ps.map(p=>{const m=model(p),f=fitGroup(cal().groups.find(g=>g.p===p));return`<tr><td><span class="pw ${lvl(p)}">${p} %</span>${f?'':`<span class="est">${m.interp?'interpolado':'estimado'}</span>`}</td>${TS.map(t=>`<td>${fmt2(distFor(t,p))}</td>`).join('')}</tr>`}).join('')}</tbody></table>`;
}
vol($('calNewVol'),()=>calNewP,v=>calNewP=v);
$('calAddPow').onclick=()=>{if(cal().groups.some(g=>g.p===calNewP))return toast(`${calNewP} % ya está en la lista`);
  cal().groups.forEach(g=>g.open=false);cal().groups.push({p:calNewP,open:true,rows:[1,2,3,5].map(s=>({s,m:null}))});save();renderCal();toast(`Potencia ${calNewP} % agregada`)};
vol($('qVol'),()=>S.qPow,v=>{S.qPow=v;savePref()});
/* Confirmación dentro de la página (confirm/prompt del navegador no siempre aparecen, p. ej. en WebView). */
function ask(msg,{ok='Borrar',danger=true,label=null,value='',type='text'}={}){
  return new Promise(res=>{const d=$('askDlg');$('askMsg').textContent=msg;
    $('askOk').textContent=ok;$('askOk').className='btn '+(danger?'danger':'pri');
    $('askInRow').hidden=label==null;if(label!=null){$('askLbl').firstChild.textContent=label;$('askIn').type=type;$('askIn').value=value}
    d.returnValue='';d.onclose=()=>{d.onclose=null;res(d.returnValue!=='ok'?null:label!=null?$('askIn').value:true)};
    d.showModal();(label!=null?$('askIn'):$('askOk')).focus()})}
function toast(m){const t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),2000)}

/* ================= simulación (4×) ================= */
function stopAnim(){if(anim){cancelAnimationFrame(anim.raf);clearTimeout(anim.end);anim=null}$('playBtn').textContent='▶ Simular'}
$('playBtn').onclick=()=>{
  if(anim){stopAnim();draw();return}
  const E=env();let parts,endTxt;
  if(S.mode==='map'){if(!plan||!plan.parts||!plan.parts.length)return toast('Primero calcula un trayecto');parts=plan.parts;endTxt='Llegó a '+pname(E,plan.end)}
  else{const AR=activeRoute(E),w=AR&&solve(E).res[AR.id];if(!w||!w.parts.length)return toast('La ruta no tiene pasos');parts=w.parts;endTxt='Llegó a '+pname(E,AR.to)}
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dur=p=>(p.kind==='move'?p.st.seconds:Math.abs(p.st.degrees)/90*.8)*1000/4;
  const total=parts.reduce((a,p)=>a+dur(p),0);let t0=null;
  anim={};$('playBtn').textContent='■ Detener';
  const tick=ts=>{
    if(!anim)return;if(t0===null)t0=ts;const t=reduce?total+1:ts-t0;let acc=0,done=true;
    for(const p of parts){const d=dur(p);
      if(t<=acc+d){const f=(t-acc)/d,pre=p.leg?p.leg+' · ':'';done=false;anim.part=p;
        if(p.kind==='move'){anim.pose={x:p.x0+(p.x1-p.x0)*f,y:p.y0+(p.y1-p.y0)*f,h:p.h};anim.label=`${pre}${DIRTXT[p.st.direction]} hacia ${cardinal(E,p.h+DIROFF[p.st.direction]).replace(/&[^;]+;/g,'')} · ${fmt(p.st.seconds*f)} / ${fmt(p.st.seconds)} s`}
        else{anim.pose={x:p.x0,y:p.y0,h:p.h0+(p.h1-p.h0)*f};anim.label=`${pre}${p.align?'Alinear':'Giro'} ${p.st.degrees>0?'derecha':'izquierda'} ${Math.round(Math.abs(p.st.degrees)*f)}°`}
        if(S.mode==='edit')sel=p.i;break}
      acc+=d}
    if(done){const l=parts[parts.length-1];anim.pose=l.kind==='move'?{x:l.x1,y:l.y1,h:l.h}:{x:l.x0,y:l.y0,h:l.h1};anim.label=endTxt;anim.part=null}
    draw();
    if(!done)anim.raf=requestAnimationFrame(tick);else anim.end=setTimeout(()=>{stopAnim();sel=-1;render()},1400);
  };
  anim.raf=requestAnimationFrame(tick);
};
/* ================= apartados plegables (toca el título) =================
   Los que se usan menos empiezan plegados. La preferencia se guarda en este celular. */
const FOLD='rogy48_cqFold',FOLD_DEF=['Puntos del ambiente','Orientación','Calibración','Colores','Misiones guardadas','Misión de la app'];
(()=>{let st={};try{st=JSON.parse(localStorage.getItem(FOLD)||'{}')}catch{}
  PANEL.querySelectorAll('.cq-side > section').forEach(sec=>{const h=sec.querySelector(':scope > h2');if(!h)return;
    const key=(h.firstChild&&h.firstChild.textContent||'').trim().replace(/\s+(a|de)$/,'');   // «Pasos de <ruta>» → «Pasos»
    const shut=key in st?st[key]:FOLD_DEF.includes(key);sec.classList.toggle('shut',shut);
    h.setAttribute('role','button');h.tabIndex=0;h.setAttribute('aria-expanded',String(!shut));
    const flip=()=>{const now=!sec.classList.contains('shut');sec.classList.toggle('shut',now);h.setAttribute('aria-expanded',String(!now));st[key]=now;try{localStorage.setItem(FOLD,JSON.stringify(st))}catch{}};
    h.addEventListener('click',flip);h.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();flip()}})})})();
/* ================= arranque e integración con app.js ================= */
let shown=false;
addEventListener('resize',()=>{if(shown)draw()});
if(!env().activeRoute)env().activeRoute=env().routes[0]?.id;
let lastBookAt=-1;
/* app.js no avisa los cambios de estado a otros módulos: se revisan cada 0,7 s (solo lectura). */
/* Revisión liviana (solo lee números): confirma el guardado y detecta un croquis más nuevo en el libro. */
setInterval(()=>{try{watchImport();checkSync();
  const at=bookAt();
  // otro guardado (o el primer estado del celular) trajo un croquis más nuevo y aquí no hay cambios pendientes
  if(at!==lastBookAt){lastBookAt=at;if(at&&!dirtyAt&&!inflight&&at>syncedAt){const b=fromBook();if(b){S=b.data;syncedAt=at;_M=null;applyPrefs();if(hydrateAll())save();sel=-1;plan=null;view=null;if(shown)render()}}}
  const rev=appState().bookRevision;
  if(rev!=null&&rev!==seenRev){seenRev=rev;if(!dirtyAt&&!inflight&&S){const before=JSON.stringify(S.envs.map(e=>e.routes));if(hydrateAll())save();
    if(JSON.stringify(S.envs.map(e=>e.routes))!==before){plan=null;if(sel>=0&&!activeRoute(env())?.steps[sel])sel=-1;if(shown)render()}}}
  syncBadge()}catch(e){}},700);
window.RogyCroquis={show(){shown=true;if(!dirtyAt&&!inflight&&bookAt()>syncedAt)loadData();view=null;render()},hide(){shown=false;stopAnim();setFull(false)},
  envInfo(){return S?{id:env().id,name:env().name,list:S.envs.map(e=>({id:e.id,name:e.name}))}:null},
  setEnv(id){if(!S||!S.envs.some(e=>e.id===id))return;S.envId=id;sel=-1;plan=null;draftStops=[];view=null;_M=null;stopAnim();savePref();render();if(window.onCroquisEnv)window.onCroquisEnv()},
  /* nombres de lugares para el editor de rutas: los del ambiente activo primero, luego los demás */
  places(){const out=[];const add=n=>{n=String(n||'').trim();if(n&&!out.some(x=>x.toUpperCase()===n.toUpperCase()))out.push(n)};add('BASE');if(S)env().points.forEach(p=>add(p.name));add('USUARIO');return out},
  /* solo para pruebas */_state:()=>S,_plan:()=>plan,_view:()=>view};
render();if(window.refreshPlacePickers)window.refreshPlacePickers();
})();