'use strict';
/* ROGY 4.9.4 · Mapa visual del piso 6 (pestaña Croquis).
   Solo muestra: dibuja sobre el plano real del piso 6 el recorrido de ROGY hacia cada destino
   (BASE → ascensor, ascensor → destino, regreso y vuelta si el visitante no acepta), con metros,
   segundos y los pasos en palabras. No guarda nada: las rutas que ejecuta el robot salen del
   mismo modelo (CroquisCore.piso6Plano / piso6Trips) y se cargan con «Ejemplo piso 6 (plano)».
   Las coordenadas son píxeles del plano original (1408 × 731).
   4.9.8: plano limpio del autor (sin etiquetas de metros), recorte y = 120–560 del plano. El encuadre se ajusta solo
   al recorrido elegido, así un destino lejano nunca queda cortado y no hace falta deslizar el mapa. */
(()=>{
const C=window.CroquisCore;if(!C||!C.P6)return;
const $=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg';
const VB={x:110,y:160,w:730,h:312},IMG={x:0,y:119.6,w:1408,h:440};let view=null,tween=0,labelBox=null;
const BASE_PATH=[[783,271],[724,271],[724,245]];           // línea roja del plano: BASE → ascensor (7 m)
const P6=C.P6,PLAN=C.piso6Plano(),PREF='rogy49_mapaDest';
/* 4.9.7 · el regreso no pasa por el ascensor: desde el pasillo bajo el ascensor va directo a BASE (igual que la ruta real p6_<destino>_base) */
const JUNCTION=[724,280],TO_BASE=[[724,280],[783,280],[783,271]];
let TRIPS=null;try{TRIPS=C.piso6Trips(PLAN.env,C.makeModel(PLAN.cal.groups,{mps:.27,calPow:45}),{missions:[]})}catch(e){}
const fmt=n=>String(Math.round(n*10)/10).replace('.',',');
const E_=(tag,a,parent)=>{const e=document.createElementNS(NS,tag);for(const k in a)e.setAttribute(k,a[k]);parent&&parent.appendChild(e);return e};
const pathD=pts=>pts.map((p,i)=>(i?'L':'M')+p[0]+' '+p[1]).join(' ');
const guidePts=pl=>[...P6.user,...pl.path];
const rev=pts=>pts.slice().reverse();
const backPts=pl=>[...rev(pl.path),...TO_BASE];   // destino → pasillo bajo el ascensor → BASE
let sel=null,phase='all',anim=0,mode='p6',envId='piso6plano',gsel=null;
try{sel=localStorage.getItem(PREF)}catch(e){}
if(!P6.places.some(p=>p.id===sel))sel='p7';

/* Pasos de una ruta en palabras sencillas */
function words(steps){
  const out=[];
  for(const s of steps){
    if(s.type==='turn'){const d=Math.round(s.degrees);if(Math.abs(d)<1)continue;
      out.push(Math.abs(d)===180?'Da media vuelta (180°)':`Gira ${Math.abs(d)}° a la ${d>0?'derecha':'izquierda'}`);}
    else if(s.type==='move')out.push(`Avanza ${fmt(s.seconds)} s (≈ ${fmt(s.seconds*P6.v)} m)`);
  }
  return out;
}
function info(id){const pl=P6.places.find(p=>p.id===id),i=P6.places.indexOf(pl);return{pl,meta:PLAN.info[i],route:PLAN.env.routes.find(r=>r.id==='p6_usuario_'+id)}}
function appMission(id){try{const b=typeof state!=='undefined'&&state&&state.book;if(!b)return null;return(b.missions||[]).find(m=>m.id==='m_p6_'+id)||null}catch(e){return null}}

function drawP6(){
  const svg=$('mapaSvg');if(!svg)return;svg.replaceChildren();
  E_('image',{href:'piso6-plano.webp',x:IMG.x,y:IMG.y,width:IMG.w,height:IMG.h,preserveAspectRatio:'none'},svg);
  E_('rect',{x:IMG.x,y:IMG.y,width:IMG.w,height:IMG.h,fill:'#f4eee2',opacity:.18},svg);   // suaviza el plano para que resalte la ruta
  const {pl}=info(sel);const g=guidePts(pl);
  const layer=(pts,cls,dash)=>{E_('path',{d:pathD(pts),class:'mp-halo'},svg);return E_('path',{d:pathD(pts),class:'mp-line '+cls,...(dash?{'stroke-dasharray':dash}:{})},svg)};
  const show=k=>phase==='all'||phase===k;
  if(show('back'))layer(backPts(pl),'back','6 6');
  if(show('cancel'))layer(rev(BASE_PATH),'cancel','3 7');
  if(show('pick'))layer(BASE_PATH,'pick');
  if(show('guide'))layer(g,'guide');
  // destinos (puntos chicos) y el elegido (marcador grande)
  for(const p of P6.places){if(p.id===sel)continue;const e=p.path[p.path.length-1];
    const c=E_('circle',{cx:e[0],cy:e[1],r:5,class:'mp-dot'},svg);c.addEventListener('click',()=>pick(p.id));}
  const end=pl.path[pl.path.length-1];
  E_('circle',{cx:end[0],cy:end[1],r:11,class:'mp-pin'},svg);E_('circle',{cx:end[0],cy:end[1],r:4,fill:'#fff'},svg);
  const label=pl.name.length>18?pl.name.slice(0,17)+'…':pl.name,lw=label.length*6.3+16,lx=end[0]-lw/2,ly=end[1]-32;
  labelBox=[[lx-6,ly-6],[lx+lw+6,ly+26]];E_('rect',{x:lx,y:ly,width:lw,height:20,rx:10,class:'mp-tag'},svg);
  const t=E_('text',{x:lx+lw/2,y:ly+14,class:'mp-tag-text','text-anchor':'middle'},svg);t.textContent=label;
  // BASE y ascensor
  E_('rect',{x:BASE_PATH[0][0]-9,y:BASE_PATH[0][1]-9,width:18,height:18,rx:5,class:'mp-base'},svg);
  const bt=E_('text',{x:BASE_PATH[0][0],y:BASE_PATH[0][1]+24,class:'mp-small','text-anchor':'middle'},svg);bt.textContent='BASE';
  E_('circle',{cx:724,cy:245,r:7,class:'mp-user'},svg);
  const ut=E_('text',{x:724,y:233,class:'mp-small','text-anchor':'middle'},svg);ut.textContent='Ascensor';
  E_('circle',{cx:BASE_PATH[0][0],cy:BASE_PATH[0][1],r:6,class:'mp-rogy',id:'mapaRogy'},svg);
  fit();
}
/* Encuadre: el rectángulo que contiene todo el recorrido visible (más un margen), con la forma del recuadro del mapa */
function fitP6(){
  const svg=$('mapaSvg');if(!svg)return;const {pl}=info(sel),g=guidePts(pl),show=k=>phase==='all'||phase===k;
  let pts=[...BASE_PATH,[724,232],pl.path[pl.path.length-1]];
  if(show('guide'))pts=pts.concat(g);if(show('back'))pts=pts.concat(backPts(pl));if(labelBox)pts=pts.concat(labelBox);
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),m=42;
  let x0=Math.min(...xs)-m,x1=Math.max(...xs)+m,y0=Math.min(...ys)-m-22,y1=Math.max(...ys)+m;
  const ar=(svg.clientWidth&&svg.clientHeight)?svg.clientWidth/svg.clientHeight:1.6;
  let w=Math.max(x1-x0,380),h=Math.max(y1-y0,220);if(w/h<ar)w=h*ar;else h=w/ar;
  const cx=(x0+x1)/2,cy=(y0+y1)/2;let x=cx-w/2,y=cy-h/2;
  x=Math.min(Math.max(x,IMG.x),IMG.x+IMG.w-w);y=Math.min(Math.max(y,IMG.y),IMG.y+IMG.h-h);if(w>IMG.w)x=IMG.x+(IMG.w-w)/2;if(h>IMG.h)y=IMG.y+(IMG.h-h)/2;
  setView([x,y,w,h]);
}
function setView(to){const svg=$('mapaSvg');const set=v=>svg.setAttribute('viewBox',v.map(n=>n.toFixed(1)).join(' '));
  if(tween)cancelAnimationFrame(tween);
  if(!view||matchMedia('(prefers-reduced-motion: reduce)').matches){view=to;set(to);return}
  const from=view.slice(),t0=performance.now(),ease=t=>1-Math.pow(1-t,3);
  const step=ts=>{const t=Math.min(1,(ts-t0)/380),k=ease(t);view=from.map((v,i)=>v+(to[i]-v)*k);set(view);if(t<1)tween=requestAnimationFrame(step);else tween=0};
  tween=requestAnimationFrame(step);
}
function cardP6(){
  const {pl,meta,route}=info(sel),m=appMission(sel);
  $('mapaName').textContent=pl.name;
  $('mapaMeters').replaceChildren(Object.assign(document.createElement('span'),{textContent:`${meta.meters}\u00a0m desde el ascensor${meta.estimated?' (estimado)':''}`}),document.createElement('br'),Object.assign(document.createElement('span'),{textContent:`≈\u00a0${fmt(meta.seconds)}\u00a0s de avance al\u00a0${P6.pow}\u00a0%`}));
  const trip=id=>TRIPS&&TRIPS.routes.find(r=>r.id===id),src=phase==='back'?trip('p6_'+sel+'_base'):phase==='cancel'?trip('p6_usuario_base'):phase==='pick'?PLAN.env.routes.find(r=>r.id==='p6_base_usuario'):route;
  $('mapaSub').textContent=phase==='back'?`Desde ${pl.name}, de regreso a BASE (sin volver al ascensor), ROGY:`:phase==='cancel'?'Si el visitante no acepta, desde el ascensor ROGY:':phase==='pick'?'Desde BASE hasta el ascensor, ROGY:':'Desde el ascensor, ROGY:';
  const ol=$('mapaSteps');ol.replaceChildren(...words((src||route).steps).map(w=>{const li=document.createElement('li');li.textContent=w;return li}));
  const st=$('mapaApp');
  st.textContent=m?(m.enabled?'✓ Misión lista en la app. Pruébala en Misiones → «¿Qué quieres probar?».':'○ Misión en la app como borrador: ya hay otra habilitada para este destino.'):'○ Aún no está en la app: toca «Cargar rutas del piso 6».';
  st.className='mapa-app '+(m&&m.enabled?'ok':'todo');
  $('mapaLoad').hidden=!!m;
  for(const b of $('mapaChips').children)b.setAttribute('aria-pressed',String(b.dataset.id===sel));
  for(const b of $('mapaPhases').children)b.setAttribute('aria-pressed',String(b.dataset.ph===phase));
}
function pick(id){if(mode==='gen'){gsel=id;try{localStorage.setItem(PREF+'_'+envId,id)}catch(e){}}else{sel=id;try{localStorage.setItem(PREF,id)}catch(e){}}stop();draw();card();center()}
function center(){fit()}
function stop(){if(anim){cancelAnimationFrame(anim);anim=0}$('mapaPlay')&&($('mapaPlay').textContent='▶ Ver recorrido')}
/* Animación: un punto recorre ida, guía y regreso (cada tramo a la misma velocidad visual) */
function play(){
  if(anim)return stop();
  let legs,endPt;if(mode==='gen'){const L=genLegs();legs=[L.pick,L.guide,L.back].filter(l=>l&&l.length>1);endPt=L.guide&&L.guide[L.guide.length-1]}else{const {pl}=info(sel),g=guidePts(pl);legs=[BASE_PATH,g,backPts(pl)];endPt=pl.path[pl.path.length-1]}
  const svg=$('mapaSvg'),dot=$('mapaRogy');if(!dot||!legs.length)return;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){if(endPt){dot.setAttribute('cx',endPt[0]);dot.setAttribute('cy',endPt[1])}return}
  const paths=legs.map(l=>E_('path',{d:pathD(l),fill:'none',stroke:'none'},svg)),lens=paths.map(p=>p.getTotalLength()),total=lens.reduce((a,b)=>a+b,0),ms=Math.max(5000,total*14);
  let t0=null;$('mapaPlay').textContent='■ Detener';
  const step=ts=>{if(t0==null)t0=ts;let d=((ts-t0)/ms)*total;if(d>=total){paths.forEach(p=>p.remove());stop();return}
    let i=0;while(i<lens.length-1&&d>lens[i]){d-=lens[i];i++}const pt=paths[i].getPointAtLength(Math.min(d,lens[i]));
    dot.setAttribute('cx',pt.x);dot.setAttribute('cy',pt.y);anim=requestAnimationFrame(step)};
  anim=requestAnimationFrame(step);
}
/* ---------- 4.9.10 · Cualquier otro ambiente (p. ej. «Casa»): plano pequeño dibujado con las rutas del propio ambiente ----------
   Las posiciones salen del croquis (CroquisCore.solve) en metros según la calibración del ambiente; cada tramo de una misión
   se dibuja recorriendo sus pasos desde su punto de origen (también los trayectos de regreso, que no se dibujan en el croquis). */
const K=100;   // 1 m = 100 unidades del dibujo
function G_(id){const S=window.RogyCroquis&&window.RogyCroquis._state&&window.RogyCroquis._state();if(!S)return null;const E=S.envs.find(e=>e.id===(id||envId));if(!E)return null;
  const cal=(E.calId&&S.cals.find(c=>c.id===E.calId))||S.cals.find(c=>c.id===S.defaultCal)||S.cals[0];const M=C.makeModel(cal?cal.groups:[],{mps:S.mps||.27,calPow:S.calPow||45});
  let G;try{G=C.solve(E,M)}catch(e){return null}const book=(typeof state!=='undefined'&&state&&state.book)||{routes:[],missions:[]};
  const missions=(book.missions||[]).filter(m=>m.env===E.id);return{S,E,M,G,book,missions}}
const P=(x,y)=>[x*K,-y*K];
function walkRoute(g,r){if(!r)return null;const pt=C.pointByName(g.E,r.source);const st=pt&&g.G.pos[pt.id];if(!st)return null;
  const w=C.walk({steps:r.steps||[]},{x:st.x,y:st.y,h:st.h==null?0:st.h},g.M);const pts=[P(st.x,st.y)];for(const q of w.parts)if(q.kind==='move')pts.push(P(q.x1,q.y1));
  const meters=(r.steps||[]).filter(x=>x.type==='move').reduce((a,x)=>a+g.M.meters(x),0),secs=(r.steps||[]).filter(x=>x.type==='move').reduce((a,x)=>a+x.seconds,0);return{pts,meters,secs,route:r}}
/* metros que le faltan a una ruta para llegar a su destino (según el croquis de su ambiente) */
function gapOf(envIdArg,routeId){const g=G_(envIdArg);if(!g)return null;const r=g.book.routes.find(x=>x.id===routeId);if(!r)return null;try{return C.routeGap(g.E,g.M,g.G,r)}catch(e){return null}}
function gapWarnings(g,routes){const out=[];for(const r of routes){let d=null;try{d=C.routeGap(g.E,g.M,g.G,r)}catch(e){}if(d!=null&&d>C.GAP_OK)out.push(`⚠ «${r.name||r.source+' → '+r.target}» no llega a ${r.target}: se queda a ≈ ${fmt(d)} m. Revísala en Rutas.`)}return out}
function genMission(g){return g.missions.find(m=>m.id===gsel)||g.missions[0]||null}
function genParts(g,m){if(!m)return{};const R=id=>g.book.routes.find(r=>r.id===id),seq=m.sequence||[],s=seq.findIndex(n=>n.type==='confirm_start'),f=seq.findIndex(n=>n.type==='confirm_finish');
  const rs=(a,b)=>seq.slice(a,b).filter(n=>n.type==='route').map(n=>R(n.route)).filter(Boolean);
  return{pick:rs(0,s<0?seq.length:s),guide:s<0?[]:rs(s+1,f<0?seq.length:f),back:f<0?[]:rs(f+1,seq.length),cancel:(m.cancelSequence||[]).filter(n=>n.type==='route').map(n=>R(n.route)).filter(Boolean)}}
function genName(g,m){if(!m)return'';const P_=genParts(g,m),last=P_.guide[P_.guide.length-1];return(m.destination||'').trim()||(last&&last.target)||m.name||'Destino'}
function genLegs(){const g=G_();if(!g)return{};const m=genMission(g),pp=genParts(g,m),join=list=>{let out=[];for(const r of list){const w=walkRoute(g,r);if(w)out=out.concat(out.length?w.pts.slice(1):w.pts)}return out};
  return{g,m,pick:join(pp.pick||[]),guide:join(pp.guide||[]),back:join(pp.back||[]),cancel:join(pp.cancel||[]),parts:pp}}
function drawGen(){const svg=$('mapaSvg');if(!svg)return;svg.replaceChildren();const L=genLegs(),g=L.g;
  if(!g){E_('text',{x:0,y:0,class:'mp-small','text-anchor':'middle'},svg).textContent='Abre el editor avanzado una vez para cargar este ambiente';setView([-300,-150,600,300]);return}
  const all=[];for(const p of g.E.points){const q=g.G.pos[p.id];if(q)all.push(P(q.x,q.y))}
  const ctx=[];for(const r of g.E.routes||[]){const br=g.book.routes.find(x=>x.id===r.id)||{source:C.pname(g.E,r.from),steps:r.steps};const w=walkRoute(g,Object.assign({},br,{source:C.pname(g.E,r.from)}));if(w){ctx.push(w.pts);all.push(...w.pts)}}
  for(const k of ['pick','guide','back','cancel'])if(L[k])all.push(...L[k]);
  const xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),mg=70,b={x0:Math.min(...xs,0)-mg,x1:Math.max(...xs,0)+mg,y0:Math.min(...ys,0)-mg-30,y1:Math.max(...ys,0)+mg};
  {const cx=(b.x0+b.x1)/2,cy=(b.y0+b.y1)/2,mw=380,mh=260;if(b.x1-b.x0<mw){b.x0=cx-mw/2;b.x1=cx+mw/2}if(b.y1-b.y0<mh){b.y0=cy-mh/2;b.y1=cy+mh/2}}   // ambiente pequeño: el plano no queda como una tira
  // «plano»: piso marfil con cuadrícula de 50 cm, borde de muro
  E_('rect',{x:b.x0,y:b.y0,width:b.x1-b.x0,height:b.y1-b.y0,rx:22,class:'mp-floor'},svg);
  for(let x=Math.ceil(b.x0/50)*50;x<b.x1;x+=50)E_('line',{x1:x,y1:b.y0,x2:x,y2:b.y1,class:'mp-grid'},svg);
  for(let y=Math.ceil(b.y0/50)*50;y<b.y1;y+=50)E_('line',{x1:b.x0,y1:y,x2:b.x1,y2:y,class:'mp-grid'},svg);
  E_('rect',{x:b.x0,y:b.y0,width:b.x1-b.x0,height:b.y1-b.y0,rx:22,class:'mp-wall'},svg);
  const sc=E_('g',{class:'mp-scale'},svg);E_('line',{x1:b.x0+20,y1:b.y1-16,x2:b.x0+120,y2:b.y1-16},sc);E_('text',{x:b.x0+70,y:b.y1-24,'text-anchor':'middle'},sc).textContent='1 m';
  for(const c of ctx)E_('path',{d:pathD(c),class:'mp-ctx'},svg);
  const layer=(pts,cls,dash)=>{if(!pts||pts.length<2)return;E_('path',{d:pathD(pts),class:'mp-halo'},svg);E_('path',{d:pathD(pts),class:'mp-line '+cls,...(dash?{'stroke-dasharray':dash}:{})},svg)};
  const show=k=>phase==='all'||phase===k;
  if(show('back'))layer(L.back,'back','6 6');if(show('cancel'))layer(L.cancel,'cancel','3 7');if(show('pick'))layer(L.pick,'pick');if(show('guide'))layer(L.guide,'guide');
  const dest=L.guide&&L.guide.length?L.guide[L.guide.length-1]:null,user=L.pick&&L.pick.length?L.pick[L.pick.length-1]:null;
  for(const p of g.E.points){const q=g.G.pos[p.id];if(!q)continue;const [x,y]=P(q.x,q.y);const isBase=p.id==='base',isDest=dest&&Math.hypot(dest[0]-x,dest[1]-y)<1,isUser=user&&Math.hypot(user[0]-x,user[1]-y)<1;
    if(isBase)E_('rect',{x:x-11,y:y-11,width:22,height:22,rx:6,class:'mp-base'},svg);else if(isDest){E_('circle',{cx:x,cy:y,r:13,class:'mp-pin'},svg);E_('circle',{cx:x,cy:y,r:5,fill:'#fff'},svg)}else if(isUser)E_('circle',{cx:x,cy:y,r:9,class:'mp-user'},svg);else E_('circle',{cx:x,cy:y,r:7,class:'mp-dot'},svg);
    const t=E_('text',{x,y:y+(isBase?30:-18),class:isDest?'mp-tag-text':'mp-small','text-anchor':'middle'},svg);t.textContent=p.name}
  const bp=g.G.pos.base?P(g.G.pos.base.x,g.G.pos.base.y):[0,0];E_('circle',{cx:bp[0],cy:bp[1],r:7,class:'mp-rogy',id:'mapaRogy'},svg);
  const w=b.x1-b.x0,h=b.y1-b.y0,ar=(svg.clientWidth&&svg.clientHeight)?svg.clientWidth/svg.clientHeight:1.6;let W=w,H=h;if(W/H<ar)W=H*ar;else H=W/ar;
  setView([(b.x0+b.x1)/2-W/2,(b.y0+b.y1)/2-H/2,W,H])}
function cardGen(){const L=genLegs(),g=L.g;const m=L.m,pp=L.parts||{};
  if(!g||!m){$('mapaName').textContent=g?'Sin misiones en este ambiente':'—';$('mapaMeters').textContent=g?'Crea una misión en Misiones o en el editor avanzado.':'';$('mapaSteps').replaceChildren();$('mapaApp').textContent='';$('mapaLoad').hidden=true;$('mapaSub').textContent='';return}
  const name=genName(g,m),sum=list=>list.reduce((a,r)=>{const w=walkRoute(g,r);return w?{m:a.m+w.meters,s:a.s+w.secs}:a},{m:0,s:0}),gd=sum(pp.guide||[]);
  $('mapaName').textContent=name;
  $('mapaMeters').replaceChildren(Object.assign(document.createElement('span'),{textContent:`≈ ${fmt(gd.m)} m desde el punto de llamada`}),document.createElement('br'),Object.assign(document.createElement('span'),{textContent:`≈ ${fmt(gd.s)} s de avance`}));
  const src=phase==='back'?pp.back:phase==='cancel'?pp.cancel:phase==='pick'?pp.pick:pp.guide;
  $('mapaSub').textContent=phase==='back'?`Desde ${name}, de regreso a BASE, ROGY:`:phase==='cancel'?'Si el visitante no acepta, ROGY:':phase==='pick'?'Desde BASE hasta el punto de llamada, ROGY:':'Desde el punto de llamada, ROGY:';
  const ws=[];for(const r of src||[]){for(const st of r.steps||[]){if(st.type==='turn'){const d=Math.round(st.degrees);if(Math.abs(d)>=1)ws.push(Math.abs(d)===180?'Da media vuelta (180°)':`Gira ${Math.abs(d)}° a la ${d>0?'derecha':'izquierda'}`)}else if(st.type==='move')ws.push(`Avanza ${fmt(st.seconds)} s (≈ ${fmt(g.M.meters(st))} m)`)}}
  $('mapaSteps').replaceChildren(...(ws.length?ws:['Esta parte de la misión aún no tiene ruta']).map(w=>{const li=document.createElement('li');li.textContent=w;return li}));
  const warn=gapWarnings(g,[...(pp.pick||[]),...(pp.guide||[]),...(pp.back||[]),...(pp.cancel||[])]);
  if(warn.length){$('mapaApp').textContent=warn.join(' ');$('mapaApp').className='mapa-app todo';$('mapaLoad').hidden=true;for(const b of $('mapaChips').children)b.setAttribute('aria-pressed',String(b.dataset.id===(m&&m.id)));for(const b of $('mapaPhases').children)b.setAttribute('aria-pressed',String(b.dataset.ph===phase));return}
  const ok=['pick','guide','back','cancel'].every(k=>(pp[k]||[]).length);$('mapaApp').textContent=ok?(m.enabled?'✓ Misión completa y habilitada. Pruébala en Misiones → «¿Qué quieres probar?».':'✓ Misión completa (en borrador). Habilítala en Misiones.'):'○ A la misión le falta alguna ruta: revísala en Misiones.';
  $('mapaApp').className='mapa-app '+(ok?'ok':'todo');$('mapaLoad').hidden=true;
  for(const b of $('mapaChips').children)b.setAttribute('aria-pressed',String(b.dataset.id===(m&&m.id)));
  for(const b of $('mapaPhases').children)b.setAttribute('aria-pressed',String(b.dataset.ph===phase))}
let chipKey='';
function chipsGen(){const g=G_(),chips=$('mapaChips');if(!chips)return;if(!g){chips.replaceChildren();chipKey='';return}const key=envId+JSON.stringify(g.missions.map(m=>[m.id,m.destination,m.enabled]));if(key===chipKey)return;chipKey=key;
  chips.replaceChildren(...g.missions.map(m=>{const b=document.createElement('button');b.type='button';b.className='mapa-chip';b.dataset.id=m.id;const n=document.createElement('b');n.textContent=genName(g,m);const sm=document.createElement('small');sm.textContent=m.enabled?'habilitada':'borrador';b.append(n,sm);b.onclick=()=>pick(m.id);return b}))}
function chipsP6(){const chips=$('mapaChips');chips.replaceChildren(...P6.places.map((p,i)=>{const b=document.createElement('button');b.type='button';b.className='mapa-chip';b.dataset.id=p.id;
    const n=document.createElement('b');n.textContent=p.name;const s=document.createElement('small');s.textContent=PLAN.info[i].meters+' m';b.append(n,s);b.onclick=()=>pick(p.id);return b}))}
function draw(){mode==='gen'?drawGen():drawP6()}
function card(){mode==='gen'?cardGen():cardP6()}
function fit(){mode==='gen'?drawGen():fitP6()}
/* Ambiente del mapa = el ambiente elegido (el mismo selector de Rutas, Misiones y el editor del croquis) */
function syncEnv(force){const info=window.RogyCroquis&&window.RogyCroquis.envInfo&&window.RogyCroquis.envInfo();const lab=document.querySelector('#mapaCard .mapa-env');if(info&&lab&&(lab.hidden||!lab.querySelector('option'))&&typeof fillEnvPickers==='function')fillEnvPickers();const id=info?info.id:'piso6plano';if(!force&&id===envId)return;
  envId=id;const hasPlano=!!(info&&info.list&&info.list.some(e=>e.id==='piso6plano'));mode=(id==='piso6plano'||(!hasPlano&&id==='piso6'))?'p6':'gen';   /* sin el ejemplo del plano cargado, el ambiente de ejemplo antiguo muestra la vista previa del piso 6 con «Cargar» */view=null;stop();phase='all';try{gsel=localStorage.getItem(PREF+'_'+id)}catch(e){gsel=null}
  const h=$('mapaHeading');if(h)h.textContent=mode==='p6'?'Así recorre ROGY el piso 6.':`Así recorre ROGY: ${info?info.name:''}.`;
  const lg=document.querySelector('#croquisPanel .mapa-legend .lg.pick');if(lg)lg.textContent=mode==='p6'?'BASE → ascensor':'BASE → punto de llamada';
  chipKey='';if(mode==='gen')chipsGen();else chipsP6();draw();card()}

function build(){
  const chips=$('mapaChips');if(!chips)return;
  chipsP6();
  for(const b of $('mapaPhases').children)b.onclick=()=>{phase=b.dataset.ph;stop();draw();card()};
  $('mapaPlay').onclick=play;
  $('mapaLoad').onclick=()=>{const btn=document.getElementById('cq_envPiso6');if(btn)btn.click()};
  syncEnv(true);setTimeout(center,300);
  /* editor avanzado plegado: al abrirlo se redibuja el croquis (estaba oculto) y se recuerda en este celular */
  const adv=$('cq_adv');if(adv){try{adv.open=localStorage.getItem('rogy49_cqAdv')==='1'}catch(e){}
    adv.addEventListener('toggle',()=>{try{localStorage.setItem('rogy49_cqAdv',adv.open?'1':'0')}catch(e){}if(adv.open&&window.RogyCroquis&&!$('croquisPanel').hidden)window.RogyCroquis.show()})}
}
window.RogyMapa={gapOf,refresh(){if($('mapaSvg')){syncEnv(true);center()}},center,_sel:()=>mode==='gen'?gsel:sel,_mode:()=>mode,pick};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
setInterval(()=>{if($('croquisPanel')&&!$('croquisPanel').hidden&&$('mapaApp')){syncEnv(false);if(mode==='gen')chipsGen();card()}},1000);   // el ambiente o la misión pueden cambiar   // el estado de la misión en la app puede cambiar
})();
