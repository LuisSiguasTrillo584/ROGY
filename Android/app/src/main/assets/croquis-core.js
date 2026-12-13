/* ROGY 4.7 · Núcleo del croquis (sin pantalla, sin almacenamiento): geometría, planificador y calibración.
   Se usa en la app (window.CroquisCore) y en las pruebas de Node (module.exports).
   Convenciones: mundo con x hacia el Este e y hacia el Norte; rumbo 0 = Norte y positivo = giro a la derecha
   (igual que DirectEngine: grados positivos = derecha). Un paso es {type:'move',direction,seconds,power}
   o {type:'turn',degrees,power}. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CroquisCore=api;})(this,function(){
'use strict';
const LIMIT=75;                                  // sobre este % la interfaz avisa (picos de corriente)
const MAX_STEPS=80;                              // igual que RouteBook: máximo de indicaciones por ruta
const DIROFF={F:0,R:90,B:180,L:-90};
const norm=a=>((a%360)+360)%360;
const n180=a=>{a=norm(a);return a>180?a-360:a};
const mv=(d,s,p=45)=>({type:'move',direction:d,seconds:s,power:p});
const tn=(deg,p=35)=>({type:'turn',degrees:deg,power:p});
const clampP=v=>Math.max(10,Math.min(100,Math.round(v/5)*5));
/* Duración aproximada: avances por su tiempo, giros 90° ≈ 1 s; esperas, letreros, audio y prueba de rueda por su tiempo; «decir» 0. */
const stepDur=s=>s.type==='turn'?Math.abs(Number(s.degrees)||0)/90:s.type==='say'?0:Number(s.seconds)||0;
const routeDur=r=>r.steps.reduce((a,s)=>a+stepDur(s),0);
const isMotion=s=>s&&(s.type==='move'||s.type==='turn');
const defaultCal=()=>[30,45,60,75].map(p=>({p,open:p===45,rows:[1,2,3,5].map(s=>({s,m:null}))}));

/* ---------- calibración ----------
   Por potencia: medidas (s, m). Con 2 o más tiempos distintos se ajusta por mínimos cuadrados m = a + v·s
   (v = metros por segundo ya en marcha; a = lo que se pierde al arrancar, negativo, o se gana al frenar).
   Entre potencias medidas se interpola en línea recta; fuera, se escala en proporción a la más cercana. */
function fitGroup(g){
  const rs=(g&&g.rows||[]).filter(r=>r&&r.s>0&&r.m>0);if(!rs.length)return null;
  const n=rs.length,sx=rs.reduce((a,r)=>a+r.s,0),sy=rs.reduce((a,r)=>a+r.m,0),sxx=rs.reduce((a,r)=>a+r.s*r.s,0),sxy=rs.reduce((a,r)=>a+r.s*r.m,0),den=n*sxx-sx*sx;
  const simple={v:rs.reduce((a,r)=>a+r.m/r.s,0)/n,a:0,n};
  if(n<2||Math.abs(den)<1e-9)return simple;
  const v=(n*sxy-sx*sy)/den,a=(sy-v*sx)/n;return v>0?{v,a,n}:simple;
}
function makeModel(groups,fallback){
  const fb=fallback||{mps:0.27,calPow:45};
  const fs=(groups||[]).map(g=>({p:g.p,f:fitGroup(g)})).filter(x=>x.f).sort((x,y)=>x.p-y.p);
  function model(p){
    if(!fs.length)return{v:fb.mps*p/fb.calPow,a:0,est:true};
    const sc=(x,k,est)=>({v:x.f.v*k,a:x.f.a*k,est});
    if(p<=fs[0].p)return sc(fs[0],p/fs[0].p,p!==fs[0].p);
    const L=fs[fs.length-1];if(p>=L.p)return sc(L,p/L.p,p!==L.p);
    const i=fs.findIndex(x=>x.p>=p),hi=fs[i],lo=fs[i-1];if(hi.p===p)return sc(hi,1,false);
    const t=(p-lo.p)/(hi.p-lo.p);return{v:lo.f.v+(hi.f.v-lo.f.v)*t,a:lo.f.a+(hi.f.a-lo.f.a)*t,est:false,interp:true};
  }
  const dist=(s,p)=>{const m=model(p);return Math.max(0,m.a+m.v*s)};
  const secs=(m,p)=>{const k=model(p);return Math.max(.1,(m-k.a)/k.v)};
  return{model,dist,secs,meters:st=>dist(st.seconds,st.power),measured:fs.length>0};
}

/* ---------- geometría ---------- */
const pt=(E,id)=>E.points.find(p=>p.id===id);
const pname=(E,id)=>id==null?'punto nuevo':(pt(E,id)?pt(E,id).name:'?');
function walk(route,start,M){
  let x=start.x,y=start.y,h=start.h;const parts=[];
  route.steps.forEach((st,i)=>{
    // solo avanzar y girar mueven a ROGY; decir, esperar, letrero, audio y prueba de rueda no cambian su posición
    if(st.type==='move'){const m=M.meters(st),r=(h+DIROFF[st.direction||'F'])*Math.PI/180,dx=Math.sin(r)*m,dy=Math.cos(r)*m;
      parts.push({i,kind:'move',x0:x,y0:y,x1:x+dx,y1:y+dy,h,st});x+=dx;y+=dy}
    else if(st.type==='turn'){parts.push({i,kind:'turn',x0:x,y0:y,h0:h,h1:h+st.degrees,st});h+=st.degrees}
  });
  return{parts,end:{x,y,h}};
}
/* BASE es el ancla en (0,0). Cada punto queda donde termina la primera ruta que llega a él; su rumbo de salida
   es el elegido o, si no, el de llegada. Una ruta sin destino (to = null) es «abierta». */
function solve(E,M){
  const pos={},res={},B=pt(E,'base');
  pos.base={x:0,y:0,h:B&&B.h!=null?B.h:0,how:'ancla'};
  let ch=true;
  while(ch){ch=false;
    for(const r of E.routes){
      if(res[r.id])continue;const s=pos[r.from];if(!s)continue;
      const w=walk(r,{x:s.x,y:s.y,h:s.h},M);res[r.id]=w;ch=true;
      if(r.to==null){w.open=true;continue}
      const t=pos[r.to];
      if(!t){const P=pt(E,r.to);pos[r.to]={x:w.end.x,y:w.end.y,h:P&&P.h!=null?P.h:w.end.h,how:'ruta',by:r.id};w.defines=true}
      else{w.gap=Math.hypot(t.x-w.end.x,t.y-w.end.y);w.to=t}
    }}
  return{pos,res};
}
/* Al revés: giro de 180° y los mismos pasos en orden inverso con los giros invertidos. Avanzar sigue siendo
   avanzar y los laterales no cambian, porque ROGY quedó mirando al otro lado. */
function reverseRoute(r){
  return{id:'rev_'+r.id,from:r.to,to:r.from,rev:true,steps:[tn(180),...r.steps.slice().reverse().map(s=>s.type==='turn'?tn(-s.degrees,s.power):Object.assign({},s))]};
}
function edges(E,G,M){
  const out=[],have=new Set(E.routes.map(r=>r.from+'>'+r.to));
  for(const r of E.routes){
    const w=G.res[r.id];if(!w||r.to==null||!G.pos[r.to])continue;
    out.push({route:r,from:r.from,to:r.to,startH:G.pos[r.from].h,endH:w.end.h,cost:routeDur(r)});
    if(E.useRev!==false&&!have.has(r.to+'>'+r.from)){
      const rv=reverseRoute(r),ww=walk(rv,{x:G.pos[r.to].x,y:G.pos[r.to].y,h:w.end.h},M);
      out.push({route:rv,from:r.to,to:r.from,startH:w.end.h,endH:ww.end.h,cost:routeDur(rv)});
    }
  }
  return out;
}
/* Dijkstra: costo = segundos de avance + giros (90° ≈ 1 s) + 1 por cada ruta encadenada. */
function shortest(ed,a,b){
  if(a===b)return[];const dist={[a]:0},prev={},open=new Set([a]),done=new Set();
  while(open.size){let u=null;for(const q of open)if(u===null||dist[q]<dist[u])u=q;open.delete(u);if(u===b)break;done.add(u);
    for(const e of ed)if(e.from===u&&!done.has(e.to)){const d=dist[u]+e.cost+1;if(dist[e.to]===undefined||d<dist[e.to]){dist[e.to]=d;prev[e.to]=e;open.add(e.to)}}}
  if(dist[b]===undefined)return null;const p=[];let c=b;while(c!==a){const e=prev[c];p.unshift(e);c=e.from}return p;
}
/* Simplifica la lista plana del trayecto:
   1) junta giros seguidos (90° izq. + 180° = 90° der.), sin cruzar una parada;
   2) en un punto de paso (no parada) recorta la ida y vuelta: avanzar a → 180° → avanzar b
      = avanzar (a−b) y girar, o girar y avanzar (b−a). ROGY no entra al punto para salir por el mismo pasillo. */
function simplifyPlan(list,trims,M){
  const real=i=>list[i]&&list[i].st;
  const nextReal=i=>{for(let j=i+1;j<list.length;j++){if(real(j))return j;if(list[j].mark!=='pass')return-1}return-1};
  let ch=true,guard=0;
  while(ch&&guard++<500){ch=false;
    for(let i=0;i<list.length&&!ch;i++){
      if(!real(i)||list[i].st.type!=='turn')continue;const j=nextReal(i);
      if(j<0||list[j].st.type!=='turn')continue;
      const sum=Math.round(n180(list[i].st.degrees+list[j].st.degrees));
      if(Math.abs(sum)<3){list.splice(j,1);list.splice(i,1)}
      else{list[i]=Object.assign({},list[i],{st:tn(sum,Math.max(list[i].st.power,list[j].st.power)),align:list[i].align&&list[j].align});list.splice(j,1)}
      ch=true}
    for(let a=0;a<list.length&&!ch;a++){
      if(!real(a)||list[a].st.type!=='move')continue;
      const t=nextReal(a),b=t>=0?nextReal(t):-1;
      if(t<0||b<0)continue;const A=list[a].st,T=list[t].st,B=list[b].st;
      if(T.type!=='turn'||Math.abs(Math.abs(T.degrees)-180)>3||B.type!=='move'||A.direction!==B.direction)continue;
      const k=list.findIndex((o,i)=>i>a&&i<b&&o.mark==='pass');if(k<0)continue;
      const m1=M.meters(A),m2=M.meters(B),at=list[k].at,longA=m1-m2>0.05,longB=m2-m1>0.05;
      // b siempre va después de a: se borra primero b
      if(longA){list[a]=Object.assign({},list[a],{st:Object.assign({},A,{seconds:Math.round(M.secs(m1-m2,A.power)*10)/10})});list.splice(b,1)}
      else if(longB){list[b]=Object.assign({},list[b],{st:Object.assign({},B,{seconds:Math.round(M.secs(m2-m1,B.power)*10)/10})});list.splice(a,1)}
      else{list.splice(b,1);list.splice(a,1)}
      trims[at]=(trims[at]||0)+Math.min(m1,m2);ch=true}
  }
}
/* Trayecto desde start {at,h} (o desde donde está ROGY) pasando por las paradas en orden.
   Entre rutas agrega giros de alineación; en BASE deja a ROGY mirando como se estaciona. */
function makePlan(E,stops,title,start,M){
  const G=solve(E,M),ed=edges(E,G,M);
  const at0=start?start.at:E.current;
  if(!G.pos[at0])return{title,error:`${pname(E,at0)} aún no está en el croquis.`};
  let cur=at0,h=start&&start.h!=null?start.h:(E.currentH!=null?E.currentH:G.pos[cur].h);const items=[],h0=h,stopH=[],legs=[];
  for(const stop of stops){
    if(!G.pos[stop])return{title,error:`${pname(E,stop)} aún no está en el croquis: crea una ruta que llegue ahí.`};
    if(stop===cur){stopH.push(h);continue}
    const p=shortest(ed,cur,stop);
    if(!p)return{title,error:`No hay rutas que lleven de ${pname(E,cur)} a ${pname(E,stop)}.`};
    legs.push({from:cur,to:stop,via:p.slice(0,-1).map(e=>e.to),direct:E.routes.some(r=>r.from===cur&&r.to===stop)});
    p.forEach((e0,pi)=>{let e=e0,d=Math.round(n180(e.startH-h));
      // si la ruta empieza con un giro, la alineación se suma a ese giro
      if(Math.abs(d)>=3&&e.route.steps[0]&&e.route.steps[0].type==='turn'){
        const f=e.route.steps[0],nd=Math.round(n180(d+f.degrees)),steps=Math.abs(nd)<3?e.route.steps.slice(1):[tn(nd,f.power),...e.route.steps.slice(1)];
        const route=Object.assign({},e.route,{steps,merged:true});e=Object.assign({},e,{route,startH:h,cost:routeDur(route)});d=0}
      if(Math.abs(d)>=3)items.push({kind:'align',deg:d,at:e.from});
      items.push({kind:'route',e});h=e.endH;
      if(pi<p.length-1)items.push({kind:'pass',at:e.to});
    });
    if(stop==='base'){const d=Math.round(n180(G.pos.base.h-h));if(Math.abs(d)>=3){items.push({kind:'align',deg:d,at:'base'});h=G.pos.base.h}}
    items.push({kind:'stop',at:stop});stopH.push(h);cur=stop;
  }
  const list=[];
  for(const it of items){
    if(it.kind==='align')list.push({st:tn(it.deg),align:true,leg:'Alineación en '+pname(E,it.at)});
    else if(it.kind==='route'){const leg=`${pname(E,it.e.from)} → ${pname(E,it.e.to)}`;it.e.route.steps.forEach(st=>list.push({st,leg}))}
    else list.push({mark:it.kind,at:it.at});
  }
  const trims={};simplifyPlan(list,trims,M);
  const parts=[];let x=G.pos[at0].x,y=G.pos[at0].y,hh=h0;
  list.forEach(o=>{if(!o.st)return;const st=o.st;
    if(st.type==='move'){const m=M.meters(st),r=(hh+DIROFF[st.direction||'F'])*Math.PI/180,dx=Math.sin(r)*m,dy=Math.cos(r)*m;parts.push({kind:'move',x0:x,y0:y,x1:x+dx,y1:y+dy,h:hh,st,leg:o.leg});x+=dx;y+=dy}
    else if(st.type==='turn'){parts.push({kind:'turn',x0:x,y0:y,h0:hh,h1:hh+st.degrees,st,align:o.align,leg:o.leg});hh+=st.degrees}});
  const steps=list.filter(o=>o.st).map(o=>o.st);
  const secs=steps.reduce((a,s)=>a+stepDur(s),0);
  return{title,items,parts,steps,trims,legs,stopH,start:at0,end:cur,endH:h,secs,stops};
}

/* ---------- conversión al formato de la app (RouteBook / DirectEngine) ---------- */
/* Paso del croquis → paso de RouteBook. Si el paso ya venía de la app (con corrección de rumbo, parada propia,
   letrero…), esos ajustes se conservan y solo se normalizan tiempo, grados, potencia y dirección. */
function toAppStep(st){
  const p=Math.max(1,Math.min(100,Math.round(st.power||45)));
  if(st.type==='move'){const d=['F','B','L','R'].includes(st.direction)?st.direction:'F';
    return Object.assign({type:'move',holdHeading:d==='F',headingGain:1,headingLimit:12,presentation:{}},st,{seconds:Math.max(.1,Math.min(60,Math.round(st.seconds*10)/10)),power:p,direction:d})}
  return Object.assign({type:'turn',turnMode:'angle',seconds90:1,seconds:1,presentation:{}},st,{degrees:Math.max(-360,Math.min(360,Math.round(st.degrees))),power:p});
}
/* Un avance de más de 60 s (límite de RouteBook) se parte en tramos seguidos. Los giros de menos de 1° se omiten. */
function toAppSteps(steps){
  const out=[];
  for(const st of steps){
    if(!isMotion(st)){out.push(JSON.parse(JSON.stringify(st)));continue}   // decir, esperar, letrero, audio… pasan tal cual
    if(st.type==='turn'){if(Math.abs(Math.round(st.degrees))>=1)out.push(toAppStep(st));continue}
    let left=Math.round(st.seconds*10)/10;
    while(left>60.05){out.push(toAppStep(Object.assign({},st,{seconds:60})));left=Math.round((left-60)*10)/10}
    if(left>=.1)out.push(toAppStep(Object.assign({},st,{seconds:left})));
  }
  return out;
}
const safeId=s=>String(s).replace(/[^a-zA-Z0-9_]/g,'_').slice(0,48);
function toAppRoute(o){
  const steps=toAppSteps(o.steps);
  if(!steps.length)throw new Error('La ruta no tiene pasos.');
  if(steps.length>MAX_STEPS)throw new Error(`Tiene ${steps.length} pasos y la app admite ${MAX_STEPS} por ruta. Agrega una parada intermedia o simplifica la ruta.`);
  const target=String(o.target).trim().slice(0,80),source=String(o.source).trim().slice(0,80);
  return{id:safeId(o.id),name:String(o.name||`${source} → ${target}`).slice(0,80),source,target,
    presentation:{mood:'happy',color:'#25dce6',title:target.toUpperCase()==='BASE'?'Regresando a':'Dirigiéndose a',target,subtitle:''},finishSpeech:'',steps};
}
/* Misión de guía completa a partir del croquis:
   BASE → USUARIO (recoger) · USUARIO → aula (guiar) · aula → BASE (volver) · si cancela: USUARIO → BASE.
   Cada tramo sale con el rumbo con que terminó el anterior. code: aula como en la app (p. ej. A601). */
const AULA=/^[A-Z][0-9]{3}$/;
function missionFromCroquis(E,M,opt){
  // 4.8.1: nombres libres. El destino es el nombre que verá el visitante (por defecto, el del punto); la llamada, el punto elegido.
  const user=opt.user,dest=opt.dest,code=String(opt.code||pname(E,dest)||'').trim().slice(0,40);
  if(!code||sameName(code,'BASE'))throw new Error('Escribe el nombre del destino, por ejemplo A601 o Baño.');
  if(!user||!dest||user===dest||user==='base'||dest==='base')throw new Error('Elige el punto de llamada y el aula (distintos de BASE).');
  const G=solve(E,M);for(const id of ['base',user,dest])if(!G.pos[id])throw new Error(`${pname(E,id)} aún no está en el croquis.`);
  const baseH=G.pos.base.h;
  const pick=makePlan(E,[user],'Recoger',{at:'base',h:baseH},M);if(pick.error)throw new Error('BASE → USUARIO: '+pick.error);
  const guide=makePlan(E,[dest],'Guiar',{at:user,h:pick.endH},M);if(guide.error)throw new Error('USUARIO → '+code+': '+guide.error);
  const back=makePlan(E,['base'],'Volver',{at:dest,h:guide.endH},M);if(back.error)throw new Error(code+' → BASE: '+back.error);
  const cancel=makePlan(E,['base'],'Si cancela',{at:user,h:pick.endH},M);if(cancel.error)throw new Error('USUARIO → BASE: '+cancel.error);
  const pre=safeId('cq_'+(E.id||'env')+'_'+code.toLowerCase()).slice(0,40);
  const U=pname(E,user).slice(0,80);   // nombre real del punto de llamada (p. ej. «Usuario casa»)
  const routes=[
    toAppRoute({id:pre+'_rec',name:'Trayecto · BASE → '+U,source:'BASE',target:U,steps:pick.steps}),
    toAppRoute({id:pre+'_gui',name:'Trayecto · '+U+' → '+code,source:U,target:code,steps:guide.steps}),
    toAppRoute({id:pre+'_vol',name:'Trayecto · '+code+' → BASE',source:code,target:'BASE',steps:back.steps}),
    toAppRoute({id:pre+'_can',name:'Trayecto · '+U+' → BASE (si cancela)',source:U,target:'BASE',steps:cancel.steps})];
  routes.forEach(r=>{r.env=E.id;r.trip=true});   // trayectos calculados: se ven en Rutas, no como rutas del croquis
  const R=id=>({type:'route',route:id});
  const mission={id:safeId('m_'+pre),env:E.id,name:String(opt.name||('Guiar a '+code)).slice(0,80),destination:code,enabled:!!opt.enabled,
    sequence:[R(routes[0].id),{type:'confirm_start',timeout:30,prompt:'Hola, soy ROGY. ¿Comenzamos el recorrido?'},R(routes[1].id),{type:'confirm_finish',timeout:30,prompt:'Ya llegamos. Confirma cuando finalice la guía.'},R(routes[2].id)],
    cancelSequence:[R(routes[3].id)]};
  return{routes,mission,plans:{pick,guide,back,cancel}};
}
/* ---------- 4.8 · un solo libro: las rutas de la app SON las rutas del croquis ----------
   Cada ruta de la app lleva env (ambiente). En el croquis, su origen y destino son puntos con ese nombre
   (sin distinguir mayúsculas). Si un nombre aún no es un punto, el punto se crea solo (queda donde termina la ruta).
   Una ruta sin llegada marcada usa el destino OPEN. Los trayectos generados para misiones (trip:true) no se
   dibujan como rutas del croquis: se calculan a partir de ellas. */
const OPEN='(por marcar)';
const sameName=(a,b)=>String(a||'').trim().toUpperCase()===String(b||'').trim().toUpperCase();
function pointByName(E,name){return E.points.find(p=>sameName(p.name,name))}
function hydrateEnv(E,bookRoutes,newId){
  const added=[];
  const idFor=name=>{name=String(name||'').trim();if(!name||name===OPEN)return null;let p=pointByName(E,name);
    if(!p){p={id:newId(),name:name.slice(0,40),fixed:false,h:null};E.points.push(p);added.push(p)}return p.id};
  const routes=(bookRoutes||[]).filter(r=>r.env===E.id&&!r.trip).map(r=>({id:r.id,from:idFor(r.source)||'base',to:r.target===OPEN?null:idFor(r.target),
    steps:JSON.parse(JSON.stringify(r.steps||[])),app:{name:r.name,source:r.source,target:r.target,presentation:r.presentation,finishSpeech:r.finishSpeech}}));
  return{routes,added};
}
function baselineOf(envs){const b={};for(const E of envs)for(const r of E.routes||[]){const d=dehydrateRoute(E,r);b[d.id]={env:E.id,json:JSON.stringify(d)}}return b}
function dehydrateRoute(E,r){
  const src=pname(E,r.from),tgt=r.to==null?OPEN:pname(E,r.to),a=r.app||{};
  const autoName=!a.name||sameName(a.name,`${a.source} → ${a.target}`);
  let pres=a.presentation?JSON.parse(JSON.stringify(a.presentation)):null;
  const title=sameName(tgt,'BASE')?'Regresando a':'Dirigiéndose a';
  if(!pres)pres={mood:'happy',color:'#25dce6',title,target:tgt===OPEN?'':tgt,subtitle:''};
  else if(a.target!==undefined&&pres.target===a.target){pres.target=tgt===OPEN?'':tgt;if(pres.title==='Dirigiéndose a'||pres.title==='Regresando a')pres.title=title}
  return{id:r.id,name:(autoName?`${src} → ${tgt}`:a.name).slice(0,80),source:src.slice(0,80),target:tgt.slice(0,80),env:E.id,presentation:pres,finishSpeech:a.finishSpeech||'',steps:toAppSteps(r.steps)};
}
/* Qué cambiar en el libro para que refleje el croquis: rutas nuevas o cambiadas, rutas borradas y, si se borró un
   ambiente, sus trayectos y misiones. Los campos que el croquis no conoce se conservan. */
/* baseline (opcional): {id:{env,json}} cómo estaba cada ruta cuando el croquis la leyó del libro. Con él solo se envía lo
   que cambió EN el croquis y solo se borran rutas que el croquis conocía; así no se pisa lo editado en Rutas. */
function bookDiff(book,envs,baseline){
  const ids=new Set(),envIds=new Set(envs.map(e=>e.id)),upserts=[];
  for(const E of envs)for(const r of E.routes||[]){const d=dehydrateRoute(E,r);ids.add(d.id);
    if(baseline&&baseline[d.id]&&baseline[d.id].json===JSON.stringify(d))continue;   // sin cambios en el croquis
    const cur=(book.routes||[]).find(x=>x.id===d.id);const next=Object.assign({},cur||{},d);if(!cur||JSON.stringify(next)!==JSON.stringify(cur))upserts.push(next)}
  const inBook=new Set((book.routes||[]).map(x=>x.id));
  const deleteRoutes=baseline
    ?[...Object.keys(baseline).filter(id=>!ids.has(id)&&inBook.has(id)&&envIds.has(baseline[id].env)),...(book.routes||[]).filter(x=>x.env&&!envIds.has(x.env)).map(x=>x.id)]
    :(book.routes||[]).filter(x=>x.env&&((envIds.has(x.env)&&!x.trip&&!ids.has(x.id))||!envIds.has(x.env))).map(x=>x.id);
  const deleteMissions=(book.missions||[]).filter(m=>m.env&&!envIds.has(m.env)).map(m=>m.id);
  return{upserts,deleteRoutes,deleteMissions,empty:!upserts.length&&!deleteRoutes.length&&!deleteMissions.length};
}
function applyBookDiff(book,diff){const next=JSON.parse(JSON.stringify(book));const gone=new Set(diff.deleteRoutes),mg=new Set(diff.deleteMissions);
  next.routes=(next.routes||[]).filter(r=>!gone.has(r.id));for(const r of diff.upserts){const i=next.routes.findIndex(x=>x.id===r.id);if(i>=0)next.routes[i]=r;else next.routes.push(r)}
  next.missions=(next.missions||[]).filter(m=>!mg.has(m.id));return next}
/* Inserta o reemplaza rutas y la misión en una copia del libro. Si la nueva misión va habilitada,
   deshabilita las otras de la misma aula (la app solo admite una habilitada por aula). */
function mergeIntoBook(book,routes,mission){
  const next=JSON.parse(JSON.stringify(book));next.routes=next.routes||[];next.missions=next.missions||[];
  for(const r of routes){const i=next.routes.findIndex(x=>x.id===r.id);if(i>=0)next.routes[i]=r;else next.routes.push(r)}
  if(mission){
    if(mission.enabled)next.missions.forEach(m=>{if(m.id!==mission.id&&m.destination===mission.destination)m.enabled=false});
    const i=next.missions.findIndex(x=>x.id===mission.id);if(i>=0)next.missions[i]=mission;else next.missions.push(mission);
  }
  return next;
}
/* ---------- 4.9.2 · Ejemplo «Piso 6 · UTEC (plano)» ----------
   Tomado del plano del autor (11-12-2026). Los números del plano son la distancia TOTAL desde el ascensor
   (punto de llamada, USUARIO) hasta cada espacio. El plano no está a escala, así que cada ruta sigue la forma
   de los pasillos del plano (en píxeles) y se estira para sumar exactamente su total. Los espacios sin número
   (M601 y Counter docente) usan la escala de sus vecinos del plano (Counter ← A601; M601 ← P601–P607 y Sala de profesores).
   Velocidad medida por el autor: línea roja BASE → ascensor = 7 m en 11 s al 75 % (avanzar 6 s, girar 90° a la
   derecha al 100 %, avanzar 5 s) → 0,64 m/s al 75 %. */
const P6={v:7/11,pow:75,turnPow:100,
  // recorrido común en píxeles del plano: ascensor → pasillo → cruce junto al 12 → pasillo de abajo
  user:[[724,245],[724,280]],
  places:[
    {id:'p12',name:'OFICINAS P617–P620',m:11,path:[[605,280],[605,267]]},
    {id:'p13',name:'SOPORTE TI S602',m:14,path:[[650,280],[650,262]]},
    {id:'p14',name:'M604',m:22,path:[[597,280],[597,390],[615,390]]},
    {id:'p9',name:'OFICINAS P610–P616',m:16,path:[[597,280],[597,306],[522,306],[522,290]]},
    {id:'p11',name:'M603',m:20,path:[[597,280],[597,306],[586,306],[586,382],[578,382]]},
    {id:'p10',name:'A602',m:21,path:[[597,280],[597,306],[484,306],[484,382],[494,382]]},
    {id:'p8',name:'M602',m:21,path:[[597,280],[597,306],[472,306],[472,384],[462,384]]},
    {id:'p7',name:'A601',m:24,path:[[597,280],[597,306],[436,306],[436,292]]},
    {id:'p5',name:'COUNTER DOCENTE',m:null,like:['p7'],path:[[597,280],[597,306],[380,306],[380,292]]},
    {id:'pb',name:'BAÑOS',m:27,path:[[597,280],[597,306],[356,306],[356,385],[372,385]]},
    {id:'p6',name:'CAFETERÍA',m:35,path:[[597,280],[597,306],[356,306],[356,436],[368,436]]},
    {id:'p4',name:'M601',m:null,like:['p2','p3'],path:[[597,280],[597,306],[356,306],[356,340],[299,340],[299,417],[283,417]]},
    {id:'p2',name:'OFICINAS P601–P607',m:36,path:[[597,280],[597,306],[356,306],[356,340],[299,340],[299,396],[234,396],[234,386]]},
    {id:'p3',name:'SALA DE PROFESORES',m:35,path:[[597,280],[597,306],[356,306],[356,340],[299,340],[299,463],[213,463],[213,444]]}]};
function piso6Plano(){
  const segs=pl=>{const pts=[...P6.user,...pl.path],out=[];for(let i=1;i<pts.length;i++){const dx=pts[i][0]-pts[i-1][0],dy=pts[i][1]-pts[i-1][1],len=Math.hypot(dx,dy);if(len>0)out.push({len,h:norm(Math.round(Math.atan2(dx,-dy)*180/Math.PI))})}return out};
  const pxLen=pl=>segs(pl).reduce((a,s)=>a+s.len,0);
  const known=P6.places.filter(p=>p.m),scale=known.reduce((a,p)=>a+p.m/pxLen(p),0)/known.length;
  const r1=x=>Math.round(x*10)/10;
  const points=[{id:'base',name:'BASE',fixed:true,x:0,y:0,h:270},{id:'usr',name:'USUARIO',fixed:false,h:null}];
  // BASE mira al oeste (hacia el ascensor): las mismas indicaciones que midió el autor
  const routes=[{id:'p6_base_usuario',from:'base',to:'usr',steps:[mv('F',6,P6.pow),tn(90,P6.turnPow),mv('F',5,P6.pow)]}];
  const missions=[],info=[];
  for(const pl of P6.places){
    const kOf=id=>{const q=P6.places.find(x=>x.id===id);return q.m/pxLen(q)},ks=(pl.like||[]).map(kOf),total=pl.m||Math.round(pxLen(pl)*(ks.length?ks.reduce((a,b)=>a+b,0)/ks.length:scale)),k=total/pxLen(pl);let h=0;const steps=[];   // en USUARIO, ROGY mira al ascensor (norte)
    for(const sg of segs(pl)){const d=n180(sg.h-h);if(Math.abs(d)>=1){steps.push(tn(d,P6.turnPow));h=sg.h}
      const sec=Math.max(.1,r1(sg.len*k/P6.v));const last=steps[steps.length-1];
      if(last&&last.type==='move')last.seconds=r1(last.seconds+sec);else steps.push(mv('F',sec,P6.pow))}
    points.push({id:pl.id,name:pl.name,fixed:false,h:null});
    routes.push({id:'p6_usuario_'+pl.id,from:'usr',to:pl.id,steps});
    missions.push({id:'m_'+pl.id,name:'Guiar a '+pl.name,stops:['usr',pl.id,'base']});
    info.push({name:pl.name,meters:total,estimated:!pl.m,seconds:r1(steps.filter(s=>s.type==='move').reduce((a,s)=>a+s.seconds,0))});
  }
  const env={id:'piso6plano',name:'Piso 6 · UTEC (plano)',mapUp:'N',refs:{N:'Subida Armendáriz',E:'',S:'Jr. Medrano Silva',O:''},useRev:true,
    points,routes,current:'base',currentH:null,missions,activeRoute:'p6_base_usuario',calId:'cal_p6'};
  const cal={id:'cal_p6',name:'Piso 6 · 7 m en 11 s al 75 %',groups:defaultCal().map(g=>g.p===75?{p:75,open:true,rows:[{s:11,m:7},{s:null,m:null},{s:null,m:null},{s:null,m:null}]}:Object.assign(g,{open:false}))};
  return{env,cal,info,scale};
}
/* 4.9.3 · Piso 6 completo: además de la ida y la guía, el regreso de cada destino a BASE y la vuelta si el visitante
   no acepta (USUARIO → BASE), como trayectos (trip:true, no se dibujan), y una misión de la app por destino.
   Una misión nace habilitada solo si no hay otra habilitada con el mismo destino (no se tocan las misiones del autor). */
function piso6Trips(E,M,book){
  const G=solve(E,M);if(!G.pos.base||!G.pos.usr)throw new Error('Carga primero el ejemplo del piso 6');
  const pick=makePlan(E,['usr'],'Recoger',{at:'base',h:G.pos.base.h},M);if(pick.error)throw new Error(pick.error);
  const strong=steps=>steps.map(s=>s.type==='turn'?Object.assign({},s,{power:P6.turnPow}):s);
  const cancel=makePlan(E,['base'],'Si cancela',{at:'usr',h:pick.endH},M);if(cancel.error)throw new Error(cancel.error);
  const routes=[toAppRoute({id:'p6_usuario_base',name:'USUARIO → BASE (si no acepta la guía)',source:'USUARIO',target:'BASE',steps:strong(cancel.steps)})];
  const on=new Set((book&&book.missions||[]).filter(m=>m.enabled&&!String(m.id).startsWith('m_p6_')).map(m=>String(m.destination).trim().toUpperCase()));
  const R=id=>({type:'route',route:id}),missions=[];
  for(const pl of P6.places){
    if(!E.routes.some(r=>r.id==='p6_usuario_'+pl.id)||!G.pos[pl.id])continue;
    const guide=makePlan(E,[pl.id],'Guiar',{at:'usr',h:pick.endH},M);if(guide.error)throw new Error(guide.error);
    const back=makePlan(E,['base'],'Volver',{at:pl.id,h:guide.endH},M);if(back.error)throw new Error(pl.name+' → BASE: '+back.error);
    routes.push(toAppRoute({id:'p6_'+pl.id+'_base',name:pl.name+' → BASE',source:pl.name,target:'BASE',steps:strong(back.steps)}));
    missions.push({id:'m_p6_'+pl.id,env:E.id,name:'Guiar a '+pl.name,destination:pl.name,enabled:!on.has(pl.name.toUpperCase()),
      sequence:[R('p6_base_usuario'),{type:'confirm_start',timeout:30,prompt:'Hola, soy ROGY. ¿Te acompaño a {destino}?'},R('p6_usuario_'+pl.id),{type:'confirm_finish',timeout:30,prompt:'Llegamos a {destino}. Confirma cuando termines.'},R('p6_'+pl.id+'_base')],
      cancelSequence:[R('p6_usuario_base')]});
  }
  routes.forEach(r=>{r.env=E.id;r.trip=true});
  return{routes,missions};
}
/* 4.9.11 · ¿La ruta termina donde dice? Recorre sus pasos desde la posición (y el rumbo) de su punto de origen y mide
   cuánto queda lejos del punto de llegada según el croquis. null si alguno de los dos puntos aún no tiene posición. */
function routeGap(E,M,G,r){const a=pointByName(E,r.source),b=pointByName(E,r.target);if(!a||!b||a.id===b.id)return null;const s=G.pos[a.id],t=G.pos[b.id];if(!s||!t)return null;
  const w=walk({steps:r.steps||[]},{x:s.x,y:s.y,h:s.h==null?0:s.h},M);return Math.hypot(w.end.x-t.x,w.end.y-t.y)}
const GAP_OK=0.35;   // metros: más que esto se avisa
return{routeGap,GAP_OK,piso6Plano,piso6Trips,P6,OPEN,sameName,pointByName,hydrateEnv,dehydrateRoute,baselineOf,bookDiff,applyBookDiff,LIMIT,MAX_STEPS,DIROFF,norm,n180,mv,tn,clampP,routeDur,stepDur,isMotion,defaultCal,fitGroup,makeModel,pt,pname,walk,solve,reverseRoute,edges,shortest,simplifyPlan,makePlan,toAppStep,toAppSteps,toAppRoute,missionFromCroquis,mergeIntoBook,safeId};
});
