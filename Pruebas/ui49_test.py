"""ROGY 4.9 · Prueba de la interfaz: tema crema, pruebas por tramos, Ajustes plegables, página del visitante y puntos del piso 6.
Reutiliza el celular simulado (window.Rogy) de croquis_ui_test.py.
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
MOCK=r"""(()=>{const mk=(id,a,b)=>({id,name:a+' → '+b,source:a,target:b,presentation:{mood:'happy',color:'#25dce6',title:'Dirigiéndose a',target:b,subtitle:''},finishSpeech:'',steps:[{type:'move',seconds:1,power:45,direction:'F',holdHeading:false,headingGain:1,headingLimit:12,presentation:{}}]});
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
# Captura lo que la interfaz envía al celular (para ver el tipo de prueba elegido)
SPY=r"""(()=>{const wait=setInterval(()=>{if(!window.Rogy||window.Rogy.__spy)return;const act=window.Rogy.act;window.sent=[];window.Rogy.act=v=>{window.sent.push(JSON.parse(v));return act(v)};window.Rogy.__spy=1;clearInterval(wait)},5)})();"""
with sync_playwright() as p:
 browser=p.chromium.launch(channel=None if os.environ.get('ROGY_BROWSER')=='chromium' else 'msedge',headless=True)
 ctx=browser.new_context(viewport={'width':412,'height':915},is_mobile=True,has_touch=True);ctx.add_init_script(MOCK);ctx.add_init_script(SPY);page=ctx.new_page()
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(f'http://127.0.0.1:{port}/index.html');page.wait_for_function('window.RogyCroquis&&window.CroquisCore&&window.sent')
 # Tema crema por defecto, sin tocar la preferencia antigua
 check(page.evaluate("document.body.classList.contains('theme-cream')&&!document.body.classList.contains('theme-neon')"),'Tema crema es el predeterminado')
 check(page.evaluate("getComputedStyle(document.body).backgroundColor")=='rgb(244, 238, 226)','Fondo crema marfil')
 check(page.evaluate("getComputedStyle(document.querySelector('h1')).fontFamily").lower().find('serif')>=0,'Títulos con serifa')
 # Nada se sale del ancho del celular
 check(page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),'Sin desborde horizontal en 412 px')
 # Misiones: tres tipos de prueba, «Guía» por defecto
 page.locator('[data-tab=missions]').click();page.wait_for_timeout(300)
 check(page.locator('input[name=trialScope]').count()==3,'Tres tipos de prueba')
 check(page.locator('input[name=trialScope]:checked').get_attribute('value')=='guide','«Guía» elegida por defecto')
 check('✓' in page.locator('#scopeGuide').inner_text() and '✓' in page.locator('#scopeCall').inner_text() and '✓' in page.locator('#scopeFull').inner_text(),'Misión de ejemplo: los tres tipos listos')
 check('guía' in page.locator('#trialStart').inner_text(),'El botón nombra lo que se prueba')
 # Misión sin regreso: guía lista, completa no
 page.evaluate("()=>{const m=mockState.book.missions[0];m.sequence=[{type:'route',route:'base_usuario'},{type:'confirm_start',timeout:30,prompt:''},{type:'route',route:'usuario_a601'},{type:'confirm_finish',timeout:30,prompt:''}];m.cancelSequence=[];mockState.bookRevision++;receiveState(JSON.stringify(mockState))}")
 page.wait_for_timeout(700)
 check('✓' in page.locator('#scopeGuide').inner_text(),'Sin regreso: la guía sigue lista')
 check('○' in page.locator('#scopeFull').inner_text() and '○' in page.locator('#scopeCall').inner_text(),'Sin regreso: llamada y completa piden lo que falta')
 check('USUARIO → BASE' in page.locator('#scopeCall').inner_text(),'La llamada dice qué ruta falta')
 page.locator('#trialStart').click();page.wait_for_timeout(400)
 st=[a for a in page.evaluate('sent') if a.get('op')=='trialStart']
 check(st and st[-1]['scope']=='guide','Iniciar envía el tipo de prueba al celular')
 page.locator('.scope-card:has(input[value=call])').click();page.wait_for_timeout(200)
 check(page.evaluate("localStorage.getItem('rogy49_trialScope')")=='call','La elección se recuerda en este celular')
 check('llamada' in page.locator('#trialStart').inner_text(),'El botón cambia a «llamada»')
 # Ajustes: apartados plegables con los mismos controles
 page.locator('[data-tab=settings]').click();page.wait_for_timeout(200)
 check(page.locator('#settingsPanel details.set-group').count()>=8,'Apartados plegables en Ajustes')
 for i in ['appTheme','yawSign','voice','ttsEngine','quickStop','visitorIp','backupBook','faultList','clearFaults','saveSettings']:
  check(page.locator('#'+i).count()==1,'Ajustes conserva #'+i)
 check(page.locator('#saveSettings').is_visible(),'Guardar ajustes siempre a la vista')
 # 4.9.12 · «Acerca de ROGY» (Kit_Acerca_de con los colores de la app)
 check(page.locator('#settingsPanel details.set-group').count()==9,'Ajustes: apartado «Acerca de ROGY»')
 page.locator('.acerca-group > summary').click();page.wait_for_timeout(300)
 check(page.locator('.acerca__app').inner_text()=='ROGY' and 'Versión 4.8.0' in page.locator('.acerca__version').inner_text(),'Acerca de: nombre y versión real del celular')
 check(page.evaluate("document.querySelector('.acerca__emblema').naturalWidth>0&&document.querySelector('.acerca__icono').naturalWidth>0"),'Acerca de: emblema e ícono cargan')
 check(page.evaluate("getComputedStyle(document.querySelector('.acerca__enlace')).backgroundImage").find('gradient')>=0,'Acerca de: botón celeste como la app')
 page.evaluate("()=>{window.opened=[];window.Rogy.openExternal=u=>{opened.push(u);return true}}")
 page.locator('.acerca__correo').click();page.locator('.acerca__enlace').click();page.wait_for_timeout(100)
 check(page.evaluate("opened")==['mailto:luis.e.siguas.trillo@gmail.com','https://github.com/LuisSiguasTrillo584/ROGY'],'Acerca de: abre el correo y el GitHub con el puente de la app')
 page.locator('#appTheme').select_option('neon');page.wait_for_timeout(100)
 check(page.evaluate("document.body.classList.contains('theme-neon')&&!document.body.classList.contains('theme-cream')"),'Se puede volver al neón')
 page.locator('#appTheme').select_option('cream')
 # Croquis: puntos del piso 6
 page.locator('[data-tab=croquis]').click();page.wait_for_timeout(600)
 # 4.9.4 · mapa visual del piso 6 sobre el plano
 check(page.locator('#mapaChips .mapa-chip').count()==14,'Mapa visual: 14 destinos para elegir')
 check(page.locator('#mapaSvg image').count()==1 and page.locator('#mapaSvg .mp-line.guide').count()==1,'Mapa visual: plano con la ruta de guía dibujada')
 page.locator('#mapaChips .mapa-chip:has-text("CAFETERÍA")').click();page.wait_for_timeout(200)
 check(page.locator('#mapaName').inner_text()=='CAFETERÍA' and '35' in page.locator('#mapaMeters').inner_text(),'Mapa visual: elegir un destino muestra sus metros')
 check(page.locator('#mapaSteps li').count()>=5 and 'Gira' in page.locator('#mapaSteps').inner_text(),'Mapa visual: pasos en palabras')
 ok_all=True
 for pid in ['p3','p12','p2','p14']:
  page.evaluate("id=>RogyMapa.pick(id)",pid);page.wait_for_timeout(500)
  vb=[float(x) for x in page.locator('#mapaSvg').get_attribute('viewBox').split()]
  e=page.evaluate("id=>{const p=CroquisCore.P6.places.find(x=>x.id===id);return p.path[p.path.length-1]}",pid)
  ok_all=ok_all and vb[0]<=e[0]-30 and vb[0]+vb[2]>=783+9 and vb[1]<=e[1]-30 and vb[1]+vb[3]>=e[1]
 check(ok_all,'El encuadre muestra completo cada recorrido (destino, ascensor y BASE), sin deslizar')
 check(page.evaluate("document.getElementById('mapaSvg').getBoundingClientRect().width<=document.getElementById('mapaScroll').clientWidth+1"),'El mapa no es más ancho que su recuadro')
 page.locator('#mapaChips .mapa-chip:has-text("CAFETERÍA")').click();page.wait_for_timeout(200)
 page.locator('#mapaPhases [data-ph=back]').click();page.wait_for_timeout(100)
 check(page.locator('#mapaSvg .mp-line').count()==1 and page.locator('#mapaSvg .mp-line.back').count()==1,'Mapa visual: ver solo el regreso')
 d=page.locator('#mapaSvg .mp-line.back').get_attribute('d')
 check('724 245' not in d and d.endswith('783 271'),'Regreso dibujado directo a BASE, sin pasar por el ascensor')
 check('regreso a BASE' in page.locator('#mapaSub').inner_text() and page.locator('#mapaSteps li').count()>=6,'Regreso: muestra sus pasos reales')
 page.locator('#mapaPhases [data-ph=all]').click()
 check(not page.evaluate("document.getElementById('cq_adv').open") and not page.locator('#cq_map').is_visible(),'El editor avanzado empieza plegado: el croquis es solo visual')
 page.locator('#cq_adv > summary').click();page.wait_for_timeout(400)
 check(page.locator('#cq_map').is_visible() and page.evaluate("localStorage.getItem('rogy49_cqAdv')")=='1','Abrir el editor avanzado muestra el croquis y se recuerda')
 sec=page.locator('#croquisPanel section:has(#cq_addPiso6)')
 if 'shut' in (sec.get_attribute('class') or ''):sec.locator(':scope > h2').click()
 page.locator('#cq_addPiso6').click();page.wait_for_timeout(300)
 names=page.evaluate("RogyCroquis._state().envs.find(e=>e.id===RogyCroquis._state().envId).points.map(p=>p.name)")
 check(all(n in names for n in ['CAFETERÍA','A603','M601','M602']),'Puntos del piso 6 agregados')
 check(len([n for n in names if n.upper()=='USUARIO'])==1,'Sin puntos repetidos')
 check(page.locator('#cq_map path[transform*=scale]').count()>=3,'Los puntos del mapa llevan ícono')
 # 4.9.2 · ejemplo del plano del piso 6
 page.locator('#cq_envPiso6').click();page.wait_for_timeout(300)
 page.wait_for_function("mockState.book.routes.filter(r=>r.env==='piso6plano').length===15",timeout=8000)
 page.wait_for_function("document.getElementById('cq_sync').textContent.includes('Guardado en el celular')",timeout=8000)
 rr=page.evaluate("mockState.book.routes.filter(r=>r.env==='piso6plano')")
 bu=[r for r in rr if r['id']=='p6_base_usuario'][0]
 check([ (x['type'],x['seconds'] if x['type']=='move' else x['degrees'],x['power']) for x in bu['steps']]==[('move',6,75),('turn',90,100),('move',5,75)] and bu['steps'][1]['turnMode']=='angle','BASE → USUARIO: 6 s al 75 %, giro derecha 90° al 100 %, 5 s al 75 %')
 a601=[r for r in rr if r['target']=='A601'][0]
 secs=sum(x['seconds'] for x in a601['steps'] if x['type']=='move')
 check(abs(secs-24*11/7)<0.6,'A601: 24 m desde el ascensor ≈ %.1f s al 75 %%'%secs)
 check(a601['source']=='USUARIO' and all(x['steps'] for x in rr),'Rutas salen del punto de llamada (USUARIO)')
 st=page.evaluate("RogyCroquis._state()")
 check(any(c['id']=='cal_p6' for c in st['cals']) and [e for e in st['envs'] if e['id']=='piso6plano'][0]['calId']=='cal_p6','Calibración de la línea roja (7 m en 11 s) asignada al ambiente')
 check(page.locator('#cq_map text:has-text("CAFETERÍA")').count()>=1,'El mapa dibuja los destinos del plano')
 # 4.9.3 · ida, guía, regreso, vuelta si no acepta y una misión por destino
 page.wait_for_function("mockState.book.missions.filter(m=>String(m.id).startsWith('m_p6_')).length===14",timeout=15000)
 bk=page.evaluate("mockState.book")
 trips=[r for r in bk['routes'] if r.get('env')=='piso6plano' and r.get('trip')]
 check(len(trips)==15 and any(r['id']=='p6_usuario_base' for r in trips),'Regreso de cada destino y USUARIO → BASE si no acepta')
 ms=[m for m in bk['missions'] if m['id'].startswith('m_p6_')]
 check(all(m['sequence'][-1]['route']=='p6_'+m['id'][5:]+'_base' and m['cancelSequence'][0]['route']=='p6_usuario_base' for m in ms),'Cada misión: ida, guía, regreso y vuelta si cancela')
 check(not [m for m in ms if m['destination']=='A601'][0]['enabled'] and [m for m in ms if m['destination']=='A602'][0]['enabled']==False,'No se roba la misión ya habilitada del autor (A601/A602 quedan en borrador)')
 check(sum(1 for m in ms if m['enabled'])==12,'Las otras 12 nacen habilitadas')
 r6=[r for r in trips if r['id']=='p6_p7_base'][0]
 check(all(x['power']==100 for x in r6['steps'] if x['type']=='turn') and r6['source']=='A601' and r6['target']=='BASE','Regreso A601 → BASE con giros al 100 %')
 page.locator('#cq_envPiso6').click();page.wait_for_timeout(600)
 check(page.evaluate("mockState.book.routes.filter(r=>r.env==='piso6plano').length")==30 and page.evaluate("mockState.book.missions.filter(m=>String(m.id).startsWith('m_p6_')).length")==14,'Cargar dos veces no duplica')
 # 4.9.9 · Misiones: lista del ambiente y los cuatro casos explicados
 page.locator('[data-tab=missions]').click();page.wait_for_timeout(300)
 page.evaluate("window.onCroquisEnv&&0");page.locator('#missionsPanel .envPick').select_option('piso6plano');page.wait_for_timeout(400)
 check(page.locator('#missionOverview .mo-item').count()>=14,'Misiones: lista de todas las misiones del ambiente')
 page.locator('#missionOverview .mo-item:has-text("CAFETERÍA")').click();page.wait_for_timeout(400)
 check(page.locator('#missionCases .case-card').count()==4 and page.locator('#missionCases .case-card.ok').count()==4,'Cafetería: los 4 casos listos')
 txt=page.locator('#missionCases').inner_text()
 check('Ahora no' in txt and 'no responde en 30 s' in txt and 'CAFETERÍA → BASE' in txt and 'USUARIO → BASE (si no acepta la guía)' in txt,'Cada caso dice qué ruta usa')
 # 4.9.10 · atender visitantes solo con este ambiente
 page.locator('#envVisitors').click();page.wait_for_timeout(300)
 page.locator('#appChoice button:has-text("Atender con este ambiente")').click();page.wait_for_timeout(600)
 ms=page.evaluate("mockState.book.missions")
 check(all((m.get('env')=='piso6plano')==bool(m['enabled']) or (m.get('env')=='piso6plano' and m['destination'] in ('A601',)) for m in ms) and not any(m['enabled'] for m in ms if m.get('env')!='piso6plano'),'Atender con este ambiente: solo sus misiones quedan habilitadas')
 check('solo' in page.locator('#envVisitorsInfo').inner_text(),'Avisa qué ambiente ven los visitantes')
 page.locator('[data-tab=croquis]').click();page.wait_for_timeout(300)
 page.locator('#mapaCard .envPick').select_option('piso6');page.wait_for_timeout(1300)
 check(page.evaluate("RogyMapa._mode()")=='gen' and page.locator('#mapaSvg .mp-floor').count()==1 and page.locator('#mapaSvg .mp-ctx').count()>=1,'Mapa: al cambiar de ambiente dibuja el plano de ese ambiente con sus rutas')
 check(page.locator('#mapaHeading').inner_text().startswith('Así recorre ROGY: Piso 6 · UTEC (ejemplo)'),'Mapa: el título nombra el ambiente')
 page.locator('#mapaCard .envPick').select_option('piso6plano');page.wait_for_timeout(900)
 check(page.evaluate("RogyMapa._mode()")=='p6' and page.locator('#mapaSvg image').count()==1,'Mapa: vuelve al plano del piso 6')
 # misión de la app hacia A601 en el ambiente del plano
 page.locator('#cq_tabMap').click();page.wait_for_timeout(300)
 sec=page.locator('#croquisPanel section:has(#cq_amUser)')
 if 'shut' in (sec.get_attribute('class') or ''):sec.locator(':scope > h2').click()
 page.locator('#cq_amUser').select_option('usr');page.locator('#cq_amDest').select_option('p7');page.locator('#cq_amCreate').click()
 page.wait_for_function("mockState.book.missions.some(m=>m.env==='piso6plano'&&m.destination==='A601')",timeout=8000)
 open(ROOT/'build/piso6_book.json','w',encoding='utf-8').write(json.dumps(page.evaluate("mockState.book"),ensure_ascii=False))
 check(True,'Misión A601 del plano creada (libro guardado para Release49Tests)')
 # 4.9.3 · rostro nuevo y modo Independiente
 check(page.locator('#face .pupil-dot').count()==2 and page.locator('#face .shine').count()==4,'Rostro: ojos redondos con pupila y brillo')
 page.evaluate("()=>{window.ROGY_IDLE_MS=1500;const s=mockState;s.mode='independent';s.bt={ready:true,reason:''};s.mission={armed:true};receiveState(JSON.stringify(s))}")
 page.set_viewport_size({'width':800,'height':360});page.wait_for_timeout(400)
 check(page.evaluate("document.documentElement.scrollWidth<=innerWidth+1&&document.documentElement.scrollHeight<=innerHeight+2") and page.locator('#panic').bounding_box()['x']+page.locator('#panic').bounding_box()['width']<=800,'Horizontal 800×360: todo cabe y PARAR entero')
 page.set_viewport_size({'width':915,'height':412});page.wait_for_timeout(400)
 fa=page.locator('#faceArea').bounding_box()
 check(fa and fa['height']>220 and fa['width']>380,'Horizontal: el rostro ocupa la mayor parte de la pantalla')
 check(page.evaluate("document.documentElement.scrollWidth<=innerWidth+1&&document.documentElement.scrollHeight<=innerHeight+2"),'Horizontal: todo cabe sin desplazar')
 check(page.locator('#panic').is_visible(),'Horizontal: PARAR visible')
 page.evaluate("()=>{window.immCalls=[];window.Rogy.immersive=v=>immCalls.push(v)}")
 page.wait_for_timeout(2300)
 check(page.evaluate("document.body.classList.contains('face-full')"),'Tras el tiempo sin tocar, el rostro ocupa toda la pantalla')
 check(page.evaluate("immCalls[0]===true"),'Pide a Android ocultar las barras (pantalla completa real)')
 check(page.evaluate("getComputedStyle(document.body).backgroundColor")=='rgb(18, 26, 48)','Bordes del mismo azul que el rostro')
 fb=page.locator('#faceArea').bounding_box();check(fb['height']>=400 and fb['width']>=900,'Rostro a pantalla completa')
 n=page.evaluate("mockLog.length");page.mouse.click(860,30);page.wait_for_timeout(300)
 check(not page.evaluate("document.body.classList.contains('face-full')") and page.evaluate("mockLog.length")==n,'El primer toque solo despierta (no pulsa nada)')
 check(page.locator('#panic').is_visible(),'Al despertar vuelve PARAR')
 check(page.evaluate("immCalls[immCalls.length-1]===false"),'Al despertar vuelven las barras de Android')
 page.evaluate("()=>{mockState.mission={armed:true,occupied:true};mockState.presentation={mood:'happy',color:'#5bb8e0',title:'Dirigiéndome a',target:'A601',subtitle:''};receiveState(JSON.stringify(mockState))}");page.wait_for_timeout(2300)
 check(page.evaluate("document.body.classList.contains('face-full')") and page.locator('.destination').is_visible(),'Durante una guía, el rostro grande conserva el letrero del destino')
 page.mouse.click(400,200);page.evaluate("()=>{mockState.mode='training';mockState.mission={};receiveState(JSON.stringify(mockState))}");page.set_viewport_size({'width':412,'height':915});page.wait_for_timeout(1200)
 check(not page.evaluate("document.body.classList.contains('face-full')"),'Entrenamiento nunca entra en rostro completo')
 check(not errors,'Sin errores de JavaScript: '+'; '.join(errors))
 # Página del visitante: tarjetas de destino y texto seguro
 v=browser.new_context(viewport={'width':412,'height':915},is_mobile=True).new_page();verr=[];v.on('pageerror',lambda e:verr.append(str(e)))
 st={'available':True,'mine':False,'destinations':['A601','CAFETERÍA','<img src=x onerror=alert(1)>'],'reason':''}
 v.route('**/api/**',lambda r:r.fulfill(status=200,content_type='application/json',body=json.dumps(st)))
 v.goto(f'http://127.0.0.1:{port}/visitor.html#'+'b'*32);v.wait_for_timeout(1200)
 check(v.locator('.place').count()==3,'Visitante: una tarjeta por destino')
 check(v.locator('.place img').count()==0 and '<img' in v.locator('.places').inner_text(),'Visitante: los nombres se muestran como texto (sin HTML)')
 check(v.locator('#request').inner_text()=='Llévame a A601','Visitante: «Llévame» nombra el destino')
 check('Aula · Piso 6' in v.locator('.places').inner_text() and 'Cafetería' in v.locator('.places').inner_text(),'Visitante: descripción por tipo de lugar')
 v.locator('.place:has-text("CAFETERÍA")').click();check(v.locator('#request').inner_text()=='Llévame a CAFETERÍA','Visitante: elegir otra tarjeta')
 check(v.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),'Visitante: sin desborde horizontal')
 check(v.locator('img.robot-art').count()==1 and v.evaluate("document.querySelector('img.robot-art').naturalWidth")>100,'Visitante: foto de ROGY incrustada')
 check(not verr,'Visitante: sin errores de JavaScript')
 browser.close()
print('PASS',len(checks),'comprobaciones de la interfaz 4.9')
