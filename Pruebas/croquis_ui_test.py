"""ROGY 4.7 · Prueba de la pantalla Croquis (y su unión con Rutas y Misiones, 4.8) dentro de la interfaz real de la app.
Uso: python Pruebas/croquis_ui_test.py
Simula el celular (window.Rogy) con un libro en memoria que responde saveCroquis y saveBook como DirectActivity.
La validación nativa de lo que se guarda la cubre Release47Tests con el código Java real.
Necesita Playwright y un navegador del sistema: usa Microsoft Edge (channel 'msedge'); con ROGY_BROWSER=chromium usa el de Playwright.
"""
from pathlib import Path
import threading,http.server,functools,os,json
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];ASSETS=ROOT/'Android/app/src/main/assets'
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def end_headers(self):self.send_header('Cache-Control','no-store');super().end_headers()
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ASSETS)));port=server.server_address[1]
threading.Thread(target=server.serve_forever,daemon=True).start()
# Libro inicial con la forma de RouteBook.defaults(): 6 rutas y 2 misiones.
MOCK=r"""(()=>{try{localStorage.setItem('rogy49_cqAdv','1')}catch(e){}/* 4.9.4: el editor avanzado del croquis abierto para las pruebas */const mk=(id,a,b)=>({id,name:a+' → '+b,source:a,target:b,presentation:{mood:'happy',color:'#25dce6',title:'Dirigiéndose a',target:b,subtitle:''},finishSpeech:'',steps:[{type:'move',seconds:1,power:45,direction:'F',holdHeading:false,headingGain:1,headingLimit:12,presentation:{}}]});
 const book={schema:5,yawSign:1,voice:true,routes:[mk('base_usuario','BASE','USUARIO'),mk('usuario_base','USUARIO','BASE'),mk('usuario_a601','USUARIO','A601'),mk('a601_base','A601','BASE'),mk('usuario_a602','USUARIO','A602'),mk('a602_base','A602','BASE')],
  missions:['A601','A602'].map(d=>({id:'m_'+d.toLowerCase(),destination:d,pickup:'base_usuario',guide:'usuario_'+d.toLowerCase(),return:d.toLowerCase()+'_base',timeoutReturn:'usuario_base',enabled:true}))};
 const s={ack:'',ok:true,bookRevision:1,version:'4.8.0',book,mode:'training',notice:'Listo',bt:{ready:false,reason:'Sin conexión'},engine:{},mission:{},trial:{},writeResult:{},faults:[],sensor:{},presentation:{},angle:{},addresses:[],audioNames:{},voiceList:[],engineList:[]};
 window.mockLog=[];window.mockState=s;
 window.Rogy={snapshot:()=>JSON.stringify(s),act:v=>{const a=JSON.parse(v);window.mockLog.push(a.op);setTimeout(()=>{s.ack=a.ticket;s.ok=true;
  if(a.op==='saveCroquis'){const b=s.book,gone=new Set(a.deleteRoutes||[]),mg=new Set(a.deleteMissions||[]);b.croquis=a.croquis;b.routes=b.routes.filter(r=>!gone.has(r.id));
    for(const r of a.routes||[]){const i=b.routes.findIndex(x=>x.id===r.id);if(i>=0)b.routes[i]=r;else b.routes.push(r)}b.missions=b.missions.filter(m=>!mg.has(m.id));
    s.writeResult={saved:true,id:'croquis',warnings:[]};s.bookRevision++}
  else if(a.op==='saveRoute'){const b=s.book,i=b.routes.findIndex(x=>x.id===a.route.id);if(i>=0)b.routes[i]=a.route;else b.routes.push(a.route);s.writeResult={saved:true,id:a.route.id,warnings:[]};s.bookRevision++;s.notice='Ruta guardada en este celular'}
  else if(a.op==='saveBook'){s.book=a.book;s.writeResult={saved:true,id:'',warnings:[]};s.bookRevision++;s.notice='Guardado en este celular'}
  else if(a.op==='mode'){s.mode=a.mode}
  else{s.ok=false;s.notice='Acción no simulada: '+a.op}
  window.receiveState&&window.receiveState(JSON.stringify(s))},30)}};})();"""
checks=[]
def check(c,m):
 assert c,m;checks.append(m)
with sync_playwright() as p:
 browser=p.chromium.launch(channel=None if os.environ.get('ROGY_BROWSER')=='chromium' else 'msedge',headless=True)
 ctx=browser.new_context(viewport={'width':1280,'height':900});ctx.add_init_script(MOCK);page=ctx.new_page()
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 dialogs=[];page.on('dialog',lambda d:(dialogs.append(d.message),d.accept()))  # registra avisos nativos (p. ej. «cambios sin guardar»)
 page.goto(f'http://127.0.0.1:{port}/index.html');page.wait_for_function('window.RogyCroquis&&window.CroquisCore')
 page.get_by_role('button',name='◩ Croquis',exact=True).click()
 check(page.locator('#croquisPanel').is_visible() and not page.locator('#routesPanel').is_visible(),'Pestaña Croquis muestra su panel')
 check(page.locator('#cq_map text').count()>10,'El croquis se dibuja (texto en el mapa)')
 # 4.8: las rutas del ejemplo pasan al libro (son las mismas de Rutas), con su ambiente
 page.wait_for_function("mockState.book.routes.some(r=>r.id==='c_piso6_r1'&&r.env==='piso6')",timeout=8000)
 page.wait_for_function("document.getElementById('cq_sync').textContent.includes('Guardado en el celular')",timeout=8000)
 check(page.evaluate("mockState.book.routes.length")==9 and page.evaluate("!mockState.book.croquis.data.envs[0].routes"),'Rutas del croquis en el libro (no dentro del croquis)')
 # cambiar solo la vista (ejes, pestaña) es preferencia local: no ocupa la conexión con el celular
 n0=page.evaluate("mockLog.filter(x=>x==='saveCroquis').length")
 page.locator('#cq_cartBtn').click();page.locator('#cq_tabMap').click();page.locator('#cq_tabEdit').click();page.wait_for_timeout(2200)
 check(page.evaluate("mockLog.filter(x=>x==='saveCroquis').length")==n0,'Cambiar la vista no guarda el libro (solo preferencia local)')
 # agregar un paso en décimas: se guarda con saveCroquis directo, sin la cola de una operación de app.js
 page.locator('#cq_qVal').fill('0.4');page.locator('#croquisPanel [data-mv=F]').click()
 check(page.evaluate("pending===null"),'El guardado del croquis no bloquea los botones de la app')
 page.wait_for_function("mockState.book.routes.find(r=>r.id==='c_piso6_r1').steps.length===6",timeout=8000)
 page.wait_for_function("document.getElementById('cq_sync').textContent.includes('Guardado en el celular')",timeout=8000)
 r=page.evaluate("mockState.book.routes.find(r=>r.id==='c_piso6_r1')")
 check(r['source']=='BASE' and r['target']=='USUARIO' and r['env']=='piso6','La ruta del croquis es la ruta de la app (origen, destino, ambiente)')
 check(r['steps'][5]['seconds']==0.4 and r['steps'][0]['holdHeading'] is True and r['steps'][1]['turnMode']=='angle','Paso de 0,4 s en el formato del motor')
 check(page.evaluate("mockState.book.routes.length")==9,'Solo cambió esa ruta')
 page.wait_for_function("!localStorage.getItem('rogy47_croquisDraft')",timeout=8000)
 check(page.evaluate("!dirty&&!missionDirty"),'Guardar el croquis no marca cambios falsos en Rutas ni Misiones')
 # la misma ruta en la pestaña Rutas: se edita allá y el croquis lo ve
 page.locator('#cq_toApp').click();page.wait_for_timeout(200)
 check(page.locator('#routesPanel').is_visible() and page.locator('#routeSelect').input_value()=='c_piso6_r1','«Abrir en Rutas» muestra la misma ruta')
 opts=page.locator('#routeSelect option').evaluate_all('o=>o.map(x=>x.value)')
 check('c_piso6_r2' in opts and 'usuario_a601' in opts,'Rutas muestra las del ambiente y las sin ambiente')
 page.locator('#addType').select_option('say');page.locator('#addStep').click();page.locator('#saveRoute').click()
 page.wait_for_function("mockState.book.routes.find(r=>r.id==='c_piso6_r1').steps.some(s=>s.type==='say')",timeout=8000);page.wait_for_timeout(900)
 check(page.evaluate("RogyCroquis._state().envs.find(e=>e.id==='piso6').routes.find(r=>r.id==='c_piso6_r1').steps.some(s=>s.type==='say')"),'Lo agregado en Rutas aparece en el croquis')
 page.get_by_role('button',name='◩ Croquis',exact=True).click();page.wait_for_timeout(200)
 check(page.locator('#cq_steps .st.nomove').count()==1,'El paso «Decir» se ve en el croquis y no mueve a ROGY')
 n1=page.evaluate("mockLog.filter(x=>x==='saveCroquis').length");page.wait_for_timeout(2000)
 check(page.evaluate("mockLog.filter(x=>x==='saveCroquis').length")==n1,'Leer cambios de Rutas no provoca otro guardado')
 # misión de la app desde el mapa
 page.locator('#cq_tabMap').click()
 sec=page.locator('#croquisPanel section:has(#cq_amUser)');check('shut' in sec.get_attribute('class') and not page.locator('#cq_amUser').is_visible(),'Apartado «Misión de la app» empieza plegado')
 sec.locator(':scope > h2').click();check(page.locator('#cq_amUser').is_visible(),'Tocar el título lo despliega')
 page.locator('#cq_amUser').select_option('usr');page.locator('#cq_amDest').select_option('a1')
 check(page.locator('#cq_amCode').input_value()=='A601','Código del aula sugerido por el nombre del punto')
 page.locator('#cq_amCreate').click()
 page.wait_for_function("mockState.book.missions.some(m=>m.id.startsWith('m_cq_'))",timeout=8000)
 b=page.evaluate("mockState.book")
 mine=[m for m in b['missions'] if m['id'].startswith('m_cq_')][0]
 check(mine['destination']=='A601' and mine['enabled'],'Misión A601 creada y habilitada')
 check(not [m for m in b['missions'] if m['id']=='m_a601'][0]['enabled'],'La misión anterior de A601 se deshabilita')
 check(len([x for x in b['routes'] if x['id'].startswith('cq_piso6_a601_') and x.get('trip') and x.get('env')=='piso6'])==4 and mine.get('env')=='piso6','Cuatro trayectos en el ambiente: recoger, guiar, volver y si cancela')
 check(not any(r['id'].startswith('cq_piso6_a601_') for r in page.evaluate("RogyCroquis._state().envs.find(e=>e.id==='piso6').routes")),'Los trayectos calculados no se dibujan como rutas del croquis')
 check('Recoger' in page.locator('#cq_amInfo').inner_text(),'Resumen de tiempos de la misión')
 # trayecto como ruta
 page.locator('#cq_goTo').select_option('a2');page.locator('#cq_goBtn').click();page.locator('#cq_planApp').click()
 page.wait_for_function("mockState.book.routes.some(r=>r.id==='cq_piso6_t_base_a2'&&r.trip&&r.env==='piso6')",timeout=8000)
 check(True,'Trayecto calculado guardado como ruta de la app')
 # importar un respaldo con otro croquis
 page.evaluate("""()=>{const s=mockState;const c=JSON.parse(JSON.stringify(s.book.croquis));c.data.envs[0].name='Casa importada';c.updatedAt=1;s.book.croquis=c;s.bookRevision++;s.writeResult={importToken:'imp1'};receiveState(JSON.stringify(s))}""")
 page.wait_for_function("document.getElementById('cq_envSel').selectedOptions[0].text==='Casa importada'",timeout=5000)
 check(True,'Un respaldo importado reemplaza el croquis')
 # cambiar de ambiente: inmediato y sin guardar el libro
 page.locator('#cq_envNew').click();page.locator('#cq_dName').fill('Casa');page.locator('#cq_envDlg button[value=ok]').click()
 page.wait_for_function("mockState.book.croquis.data.envs.length===2",timeout=8000);page.wait_for_timeout(300)
 n0=page.evaluate("mockLog.filter(x=>x==='saveCroquis').length")
 for i in range(6):page.locator('#cq_envSel').select_option(index=i%2)
 page.wait_for_timeout(2200)
 check(page.evaluate("mockLog.filter(x=>x==='saveCroquis').length")==n0,'Cambiar de ambiente no vuelve a guardar el libro')
 check(page.locator('#cq_map text').count()>5,'Tras cambiar de ambiente el croquis se dibuja')
 # Independiente oculta el croquis y no pregunta por cambios que no existen
 page.locator('#cq_tabEdit').click();dialogs.clear()
 page.locator('#independentMode').click();page.wait_for_function("mockState.mode==='independent'",timeout=5000);page.wait_for_timeout(200)
 check(not page.locator('#croquisPanel').is_visible(),'Modo Independiente oculta el croquis')
 check(not dialogs,'Sin aviso falso de cambios sin guardar: '+'; '.join(dialogs))
 # con cambios reales: ventana propia (no la del navegador) y «Descartar» no vuelve a preguntar
 page.locator('#trainingModeFloating').click();page.wait_for_function("mockState.mode==='training'",timeout=5000)
 page.get_by_role('button',name='⌁ Rutas',exact=True).click();page.locator('#routeEditToggle').click() if page.locator('#routeFields').is_hidden() else None
 page.locator('#routeName').fill('Cambio sin guardar');dialogs.clear()
 page.locator('#independentMode').click();page.wait_for_timeout(300)
 check(page.locator('#appChoice').is_visible() and not dialogs,'Cambios reales: ventana propia con opciones (no «La página file:// dice»)')
 page.get_by_role('button',name='Descartar cambios').click();page.wait_for_function("mockState.mode==='independent'",timeout=5000)
 page.locator('#trainingModeFloating').click();page.wait_for_function("mockState.mode==='training'",timeout=5000)
 page.locator('#independentMode').click();page.wait_for_function("mockState.mode==='independent'",timeout=5000)
 check(not page.locator('#appChoice').is_visible() and page.evaluate("!dirty&&!localStorage.getItem('rogy44_routeDrafts').includes('Cambio sin guardar')"),'Tras descartar, el aviso no reaparece')
 page.locator('#trainingModeFloating').click();page.wait_for_function("mockState.mode==='training'",timeout=5000)
 page.get_by_role('button',name='◩ Croquis',exact=True).click();page.wait_for_timeout(200)
 # navegar el mapa: rueda acerca, arrastre desplaza, Encuadrar vuelve, Ampliar usa toda la pantalla
 page.locator('#cq_map').scroll_into_view_if_needed();page.wait_for_timeout(150);box=page.locator('#cq_map').bounding_box();cx,cy=box['x']+box['width']/2,box['y']+box['height']/2
 k0=page.evaluate("RogyCroquis._view().k");page.mouse.move(cx,cy);page.mouse.wheel(0,-400);page.wait_for_timeout(150)
 k1=page.evaluate("RogyCroquis._view().k");check(k1>k0,'La rueda acerca el croquis')
 v0=page.evaluate("RogyCroquis._view().cx");page.mouse.move(cx,cy);page.mouse.down();page.mouse.move(cx-80,cy,steps=6);page.mouse.up();page.wait_for_timeout(150)
 check(page.evaluate("RogyCroquis._view().cx")>v0,'Arrastrar desplaza el croquis')
 ka=page.evaluate("RogyCroquis._view().k");page.locator('#cq_zoomOut').click();page.wait_for_timeout(100);check(page.evaluate("RogyCroquis._view().k")<ka,'Botón － aleja')
 page.locator('#cq_fitBtn').click();page.wait_for_timeout(100);check(abs(page.evaluate("RogyCroquis._view().k")-k0)<1e-6,'Encuadrar vuelve a ver todo centrado')
 page.locator('#cq_fullBtn').click();page.wait_for_timeout(150)
 fb=page.locator('#croquisPanel .cq-map').bounding_box();vw=page.evaluate('innerWidth');vh=page.evaluate('innerHeight')
 check(abs(fb['width']-vw)<2 and abs(fb['height']-vh)<2,'Ampliar usa toda la pantalla')
 page.locator('#cq_fullBtn').click();page.wait_for_timeout(100);check(page.locator('#croquisPanel .cq-map').bounding_box()['height']<vh-10,'Salir de pantalla completa')
 # pellizco con dos dedos (eventos táctiles simulados)
 page.evaluate("""()=>{const svg=document.getElementById('cq_map'),r=svg.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
   const ev=(t,id,x)=>svg.dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:x,clientY:cy,bubbles:true,pointerType:'touch',isPrimary:id===1}));
   window._k0=RogyCroquis._view().k;ev('pointerdown',1,cx-20);ev('pointerdown',2,cx+20);ev('pointermove',1,cx-60);ev('pointermove',2,cx+60);ev('pointerup',1,cx-60);ev('pointerup',2,cx+60)}""")
 page.wait_for_timeout(100);check(page.evaluate("RogyCroquis._view().k>=Math.min(window._k0*2.5,600)-1e-6"),'Pellizcar con dos dedos acerca (hasta el máximo de 600 px/m)')
 page.locator('#cq_fitBtn').click();page.wait_for_timeout(100)
 # dedo «fantasma»: un dedo cuyo levantar nunca llegó (el elemento tocado se redibujó) no debe hacer zoom con el siguiente dedo
 page.evaluate("""()=>{const svg=document.getElementById('cq_map'),r=svg.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
   const ev=(t,id,x,p)=>svg.dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:x,clientY:cy,bubbles:true,pointerType:'touch',isPrimary:p}));
   window._k0=RogyCroquis._view().k;window._c0=RogyCroquis._view().cx;ev('pointerdown',7,cx,true);   // sin pointerup
   ev('pointerdown',8,cx,true);ev('pointermove',8,cx-90,true);ev('pointerup',8,cx-90,true)}""")
 page.wait_for_timeout(100);check(page.evaluate("RogyCroquis._view().k===window._k0&&RogyCroquis._view().cx>window._c0"),'Un solo dedo desplaza y no hace zoom aunque quede un dedo fantasma')
 page.locator('#cq_fitBtn').click()
 # potencia: control tipo volumen y aviso sobre 75 %
 bg=page.evaluate("getComputedStyle(document.querySelector('#cq_qVol .bars i.on')).backgroundColor")
 check(bg not in ('rgba(0, 0, 0, 0)','transparent'),'Las barras de potencia tienen color: '+bg)
 page.locator('#cq_tabEdit').click()
 plus=page.locator('#cq_qVol .pm').nth(1)
 for _ in range(8):plus.click()
 check(page.locator('#cq_qVol output').inner_text()=='85 %' and 'over' in page.locator('#cq_qVol .vol').get_attribute('class'),'Potencia sobre 75 % en rojo neón')
 page.get_by_role('button',name='⌁ Rutas',exact=True).click()
 pw=page.get_by_label('Potencia · %',exact=True).first;pw.fill('80');pw.dispatch_event('input')
 check('power-over' in pw.get_attribute('class') and page.locator('.power-warn').first.is_visible(),'Editor de rutas: potencia 80 % marcada y con aviso')
 # Rutas por ambiente: el selector de Rutas cambia el ambiente del croquis
 page.locator('#saveRoute').click();page.wait_for_timeout(300)
 page.locator('#routesPanel .envPick').select_option('piso6');page.wait_for_timeout(200)
 check(page.evaluate("RogyCroquis.envInfo().id")=='piso6' and page.locator('#cq_envSel').input_value()=='piso6','El ambiente de Rutas es el mismo del croquis')
 check(page.locator('#missionsPanel .envPick').input_value()=='piso6','Misiones usa el mismo ambiente')
 # editor de ruta plegable con lugares del croquis
 page.locator('#routeSelect').select_option('usuario_a601');page.wait_for_timeout(150)
 check(page.locator('#routeFields').is_hidden() and '→' in page.locator('#routeSummary').inner_text(),'Ruta elegida: datos plegados con resumen')
 page.locator('#routeEditToggle').click();check(page.locator('#routeFields').is_visible(),'«Editar ruta» despliega los datos')
 opts=page.locator('#routeTargetPick option').all_inner_texts()
 check('A601' in opts and 'A602' in opts and 'USUARIO' in opts,'Destino se elige entre los puntos del croquis')
 check(page.locator('#routeTarget').is_hidden(),'El texto libre queda oculto si el lugar es un punto del croquis')
 page.locator('#routeTargetPick').select_option('A602');check(page.locator('#routeTarget').input_value()=='A602' and page.evaluate('dirty'),'Elegir un punto cambia el destino')
 page.locator('#routeTargetPick').select_option('__otro');check(page.locator('#routeTarget').is_visible(),'«Escribir otro lugar…» deja escribir')
 page.locator('#routeTarget').fill('A601');page.locator('#saveRoute').click();page.wait_for_timeout(300)
 # tema
 page.get_by_role('button',name='⚙ Ajustes',exact=True).click();page.wait_for_timeout(200)
 page.locator('#appTheme').select_option('neon-light')
 check(page.evaluate("document.body.classList.contains('theme-neon')&&document.body.classList.contains('theme-light')"),'Tema neón con fondo blanco')
 page.locator('#appTheme').select_option('industrial');check(page.evaluate("!document.body.classList.contains('theme-neon')"),'Tema industrial disponible')
 page.reload();page.wait_for_function('window.RogyCroquis');check(page.evaluate("!document.body.classList.contains('theme-neon')"),'El tema elegido se recuerda')
 page.get_by_role('button',name='⚙ Ajustes',exact=True).click();page.locator('#appTheme').select_option('neon')
 # celular en vertical
 for w,h in [(360,800),(390,844),(412,915)]:
  page.set_viewport_size({'width':w,'height':h});page.get_by_role('button',name='◩ Croquis',exact=True).click();page.wait_for_timeout(150)
  check(page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),f'Croquis cabe en {w} px sin desplazamiento lateral')
 page.screenshot(path=str(ROOT/'build/croquis-celular.png'),full_page=False)
 check(not errors,'Sin errores de JavaScript: '+'; '.join(errors))
 browser.close()
server.shutdown()
print('PASS',len(checks),'comprobaciones de la pantalla Croquis');print('\n'.join(checks))
