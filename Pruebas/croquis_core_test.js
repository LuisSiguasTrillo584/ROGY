// ROGY 4.7 · Pruebas del núcleo del croquis (Node, sin dependencias): node Pruebas/croquis_core_test.js
'use strict';
const path=require('path');
const C=require(path.join(__dirname,'..','Android','app','src','main','assets','croquis-core.js'));
let n=0;const ok=(c,m)=>{if(!c){console.error('FALLA:',m);process.exit(1)}n++};
const near=(a,b,e=1e-6)=>Math.abs(a-b)<=e;
const fmt=st=>st.type==='move'?`${st.direction}${st.seconds}`:`${st.degrees>0?'R':'L'}${Math.abs(st.degrees)}`;

// --- calibración: mínimos cuadrados e interpolación
{const one=C.makeModel([{p:45,rows:[{s:1,m:1}]}]);ok(near(one.dist(1.5,45),1.5),'una medida: proporción 1 s = 1 m → 1,5 s = 1,5 m');
 const two=C.makeModel([{p:45,rows:[{s:1,m:1},{s:2,m:2.3}]}]);const f=C.fitGroup({rows:[{s:1,m:1},{s:2,m:2.3}]});
 ok(near(f.v,1.3)&&near(f.a,-0.3),'dos medidas: recta v=1,3 m/s, a=−0,3 m');ok(near(two.dist(1.5,45),1.65),'dos medidas: 1,5 s = 1,65 m');
 ok(near(two.secs(1.65,45),1.5),'conversión inversa metros → segundos');
 const three=C.fitGroup({rows:[{s:1,m:1},{s:2,m:2.3},{s:3,m:3.5},{s:5,m:null}]});ok(three.n===3&&near(three.v,1.25)&&near(three.a,-0.2333333333,1e-6),'tres medidas: mejor recta, ignora vacías');
 const two2=C.makeModel([{p:40,rows:[{s:1,m:.3},{s:2,m:.7}]},{p:80,rows:[{s:1,m:.7},{s:2,m:1.5}]}]);
 ok(near(two2.model(60).v,.6)&&two2.model(60).interp,'interpola entre 40 % y 80 %');ok(near(two2.model(20).v,.2)&&two2.model(20).est,'bajo la mínima: escala en proporción');
 const none=C.makeModel([{p:45,rows:[{s:1,m:null}]}],{mps:.27,calPow:45});ok(near(none.dist(10,45),2.7)&&none.model(45).est,'sin medidas: valor aproximado');
 ok(C.fitGroup({rows:[{s:2,m:1},{s:2,m:1.2}]}).a===0,'mismo tiempo repetido: promedio simple');}

const M=C.makeModel([{p:45,rows:[{s:1,m:1}]}]);   // 1 s = 1 m a 45 %: las coordenadas quedan en segundos
// --- ruta inversa (ejemplo del autor)
{const ida={id:'g',from:'base',to:'b',steps:[C.mv('F',1),C.tn(90),C.mv('F',1),C.tn(-90),C.mv('F',2)]};
 const rv=C.reverseRoute(ida);ok(rv.steps.map(fmt).join(' ')==='R180 F2 R90 F1 L90 F1','inversa: 180°, pasos al revés y giros cambiados');
 ok(rv.from==='b'&&rv.to==='base','inversa: origen y destino intercambiados');}

// --- escenario A-B-C del autor
function abc(withBlue){const E={id:'abc',name:'Prueba',useRev:true,points:[{id:'base',name:'BASE',h:180},{id:'b',name:'USUARIO',h:null},{id:'c',name:'AULA C',h:null}],
  routes:[{id:'g',from:'base',to:'b',steps:[C.mv('F',1),C.tn(90),C.mv('F',1),C.tn(-90),C.mv('F',3)]},
          {id:'r',from:'b',to:'c',steps:[C.tn(180),C.mv('F',1.5),C.tn(90),C.mv('F',1),C.tn(90),C.mv('F',2),C.tn(-90),C.mv('F',6),C.tn(-90),C.mv('F',3.5)]}],
  current:'base',currentH:null,missions:[]};
 if(withBlue)E.routes.push({id:'bl',from:'c',to:'base',steps:[C.tn(180),C.mv('F',3.5),C.tn(90),C.mv('F',6),C.tn(90),C.mv('F',4.5)]});return E}
{const E=abc(false),G=C.solve(E,M);ok(near(G.pos.b.x,-1)&&near(G.pos.b.y,-4),'B queda al final de su ruta (−1; −4)');ok(near(G.pos.c.x,6)&&near(G.pos.c.y,-1),'C queda al final de su ruta (6; −1)');
 const P=C.makePlan(E,['b','c','base'],'Guiar',null,M);ok(!P.error,'trayecto sin error');
 const last=P.parts.filter(p=>p.kind==='move').pop();ok(near(last.x1,0,1e-6)&&near(last.y1,0,1e-6),'vuelta termina en BASE');
 ok(P.trims.b>0.3,'pasa por B sin entrar: recorta la ida y vuelta');ok(P.legs.some(l=>l.from==='c'&&l.to==='base'&&l.via.includes('b')&&!l.direct),'avisa el rodeo C → BASE por B');
 const endH=C.norm(P.parts[P.parts.length-1].h1);ok(near(endH,180),'en BASE queda mirando como se estaciona (Sur)');
 const cancel=C.makePlan(E,['base'],'Cancela',{at:'b',h:P.stopH[0]},M);ok(cancel.steps.map(fmt).join(' ')==='R180 F3 R90 F1 L90 F1 R180','si cancela: 180°, ida al revés y 180° en BASE');}
{const E=abc(true),P=C.makePlan(E,['b','c','base'],'Guiar',null,M);
 ok(P.legs.every(l=>!l.via.length),'con la ruta celeste ya no pasa por B');ok(P.secs<53,'la ruta directa es más corta');
 const last=P.parts.filter(p=>p.kind==='move').pop();ok(near(last.x1,0,1e-6)&&near(last.y1,0,1e-6),'ruta celeste llega a BASE');}
{const E=abc(false);E.useRev=false;const P=C.makePlan(E,['b','c','base'],'x',null,M);ok(P.error&&/No hay rutas/.test(P.error),'sin rutas inversas no hay vuelta');}
{const E=abc(false);E.routes.push({id:'o',from:'c',to:null,steps:[C.mv('F',2)]});const G=C.solve(E,M);ok(G.res.o.open&&!('null' in G.pos),'ruta abierta: no crea puntos');}

// --- conversión a la app
{const s=C.toAppSteps([C.mv('F',130,45),C.tn(.2),C.tn(-90,70),C.mv('L',2)]);
 ok(s.map(x=>x.type==='move'?x.seconds:x.degrees).join(',')==='60,60,10,-90,2','avance largo partido en tramos de 60 s; giro de 0,2° omitido');
 ok(s[0].holdHeading===true&&s[4].holdHeading===false,'mantener rumbo solo al avanzar de frente');ok(s[3].turnMode==='angle'&&s[3].power===70,'giro por ángulo con su potencia');
 let threw='';try{C.toAppRoute({id:'x',source:'A',target:'B',steps:Array.from({length:81},()=>C.mv('F',1))})}catch(e){threw=e.message}ok(/80/.test(threw),'más de 80 pasos: error claro');
 ok(C.toAppRoute({id:'a-b c',source:'BASE',target:'USUARIO',steps:[C.mv('F',1)]}).id==='a_b_c','ID seguro para RouteBook');}
{const E=abc(true),X=C.missionFromCroquis(E,M,{user:'b',dest:'c',code:'A601',enabled:true});
 ok(X.mission.destination==='A601'&&X.routes.length===4,'misión con 4 rutas');
 ok(X.routes[0].source==='BASE'&&X.routes[0].target==='USUARIO'&&X.routes[1].target==='A601'&&X.routes[2].source==='A601'&&X.routes[2].target==='BASE'&&X.routes[3].source==='USUARIO','orígenes y destinos como exige MissionPlan');
 ok(X.mission.sequence.map(n=>n.type).join(',')==='route,confirm_start,route,confirm_finish,route','secuencia con dos confirmaciones');
 ok(X.routes.every(r=>/^[a-zA-Z0-9_]{1,48}$/.test(r.id)&&r.steps.length>0&&r.steps.length<=80),'rutas válidas para RouteBook');
 const Y=C.missionFromCroquis(E,M,{user:'b',dest:'c'});ok(Y.mission.destination==='AULA C'&&Y.routes[0].target==='USUARIO'&&Y.routes[1].source==='USUARIO'&&Y.routes[1].target==='AULA C','nombres libres: destino = nombre del punto, llamada = punto elegido');
 let e1='';try{C.missionFromCroquis(E,M,{user:'b',dest:'c',code:'base'})}catch(e){e1=e.message}ok(/destino/.test(e1),'el destino no puede llamarse BASE');
 const book={routes:[{id:'old'}],missions:[{id:'m_x',destination:'A601',enabled:true}]},nb=C.mergeIntoBook(book,X.routes,X.mission);
 ok(nb.routes.length===5&&nb.missions.find(m=>m.id==='m_x').enabled===false&&nb.missions.find(m=>m.id===X.mission.id).enabled,'al habilitarla, deshabilita la otra misión de A601');
 ok(book.missions[0].enabled===true,'no modifica el libro original');
 const again=C.mergeIntoBook(nb,X.routes,X.mission);ok(again.routes.length===5&&again.missions.length===2,'volver a crearla reemplaza, no duplica');
 // misión para que Release47Tests la valide con RouteBook/MissionPlan/DirectEngine reales
 const out=process.argv[2];if(out){require('fs').writeFileSync(out,JSON.stringify({routes:X.routes,mission:X.mission},null,1));n++}}
// --- 4.8 · un solo libro: rutas de la app = rutas del croquis, por ambiente
{let k=0;const nid=()=>'p'+(++k);
 const E={id:'casa',name:'Casa',points:[{id:'base',name:'BASE',h:180},{id:'u',name:'USUARIO',h:null}],routes:[]};
 const book={routes:[
   {id:'r1',env:'casa',name:'BASE → USUARIO',source:'BASE',target:'usuario',presentation:{mood:'happy',color:'#25dce6',title:'Dirigiéndose a',target:'usuario'},finishSpeech:'',steps:[C.toAppStep(C.mv('F',1.2)),{type:'say',text:'Hola',presentation:{}},C.toAppStep(C.tn(-90))]},
   {id:'r2',env:'casa',name:'Mi ruta al baño',source:'USUARIO',target:'Baño',steps:[{type:'move',direction:'F',seconds:.5,power:45,holdHeading:true,headingGain:1.4,headingLimit:12,stopMode:'off',presentation:{}}]},
   {id:'r3',env:'casa',name:'Sin llegar',source:'Baño',target:C.OPEN,steps:[C.toAppStep(C.mv('F',.3))]},
   {id:'t1',env:'casa',trip:true,name:'Trayecto',source:'BASE',target:'Baño',steps:[]},
   {id:'otro',env:'utec',name:'x',source:'BASE',target:'A601',steps:[]},
   {id:'viejo',name:'Base -> Usuario',source:'BASE',target:'USUARIO',steps:[]}],missions:[{id:'mu',env:'utec'},{id:'mv'}]};
 const H=C.hydrateEnv(E,book.routes,nid);
 ok(H.routes.length===3&&!H.routes.some(r=>r.id==='t1'||r.id==='otro'||r.id==='viejo'),'el croquis muestra solo las rutas de su ambiente (sin trayectos calculados)');
 ok(H.routes[0].to==='u','destino por nombre sin distinguir mayúsculas');ok(H.added.length===1&&H.added[0].name==='Baño','un lugar nuevo de Rutas crea su punto');ok(H.routes[2].to===null,'ruta sin llegada marcada = abierta');
 E.routes=H.routes;const M1=C.makeModel([{p:45,rows:[{s:1,m:1}]}]);const G=C.solve(E,M1);
 ok(Math.abs(G.pos.u.y+1.2)<1e-9,'decir no mueve a ROGY: USUARIO a 1,2 m');ok(Math.abs(C.routeDur(H.routes[0])-2.2)<1e-9,'duración: decir cuenta 0 s');
 const base=C.baselineOf([E]);
 {const D0=C.bookDiff(book,[E],base);ok(!D0.upserts.length&&D0.deleteRoutes.join()==='otro','sin cambios en el croquis no se envía ninguna ruta (solo se limpia el ambiente que no existe)')}
 const d0=C.dehydrateRoute(E,E.routes[1]);ok(d0.steps[0].headingGain===1.4&&d0.steps[0].stopMode==='off','ajustes de la app se conservan');ok(d0.name==='Mi ruta al baño','nombre propio se conserva');
 E.points.find(p=>p.id==='u').name='Usuario casa';const D=C.bookDiff(book,[E],base);
 ok(D.upserts.length===2&&D.upserts.find(r=>r.id==='r1').target==='Usuario casa'&&D.upserts.find(r=>r.id==='r1').presentation.target==='Usuario casa','renombrar un punto cambia origen, destino y letrero');
 ok(D.upserts.find(r=>r.id==='r1').name==='BASE → Usuario casa','nombre automático sigue al punto');ok(D.upserts.find(r=>r.id==='r1').steps[1].type==='say','el paso decir se conserva');
 E.points.find(p=>p.id==='u').name='USUARIO';
 const edited=JSON.parse(JSON.stringify(book));edited.routes[1].steps.push({type:'wait',seconds:2,presentation:{}});
 ok(!C.bookDiff(edited,[E],base).upserts.length,'lo editado en Rutas no se pisa si el croquis no tocó esa ruta');
 E.routes[0].steps[0].seconds=1.5;const D2=C.bookDiff(edited,[E],base);ok(D2.upserts.length===1&&D2.upserts[0].id==='r1'&&D2.upserts[0].steps[0].seconds===1.5,'solo se envía la ruta cambiada en el croquis');
 E.routes=E.routes.filter(r=>r.id!=='r3');const D3=C.bookDiff(edited,[E],base);ok(D3.deleteRoutes.includes('r3')&&!D3.deleteRoutes.some(id=>['r1','r2','t1','viejo'].includes(id)),'borrar en el croquis borra solo esa ruta del libro (ni trayectos ni rutas sin ambiente)');
 const fresh=JSON.parse(JSON.stringify(edited));fresh.routes.push({id:'nueva',env:'casa',source:'BASE',target:'USUARIO',steps:[]});
 ok(!C.bookDiff(fresh,[E],base).deleteRoutes.includes('nueva'),'una ruta creada en Rutas no se borra desde un croquis atrasado');
 const D4=C.bookDiff(book,[E],base);ok(D4.deleteRoutes.includes('otro')&&D4.deleteMissions.join()==='mu','ambiente borrado: se van sus rutas y misiones');
 ok(!D4.deleteRoutes.includes('viejo')&&!D4.deleteMissions.includes('mv'),'rutas y misiones sin ambiente no se tocan');
 const nb=C.applyBookDiff(book,D3);ok(!nb.routes.some(r=>r.id==='r3')&&nb.routes.find(r=>r.id==='r1').steps[0].seconds===1.5&&book.routes.length===6,'aplicar cambios sobre una copia del libro');
 const T=C.toAppSteps([C.mv('F',.2),{type:'say',text:'Hola',presentation:{}},C.tn(30)]);ok(T.length===3&&T[1].text==='Hola'&&T[0].seconds===.2,'décimas de segundo y pasos que no mueven pasan a la app');
 const X=C.missionFromCroquis(abc(true),M,{user:'b',dest:'c',code:'A601'});ok(X.routes.every(r=>r.env==='abc'&&r.trip)&&X.mission.env==='abc','misión del croquis queda en su ambiente; sus trayectos marcados');}
console.log('PASS',n,'comprobaciones del núcleo del croquis · calibración, inversa, A-B-C, recorte, conversión a la app');
