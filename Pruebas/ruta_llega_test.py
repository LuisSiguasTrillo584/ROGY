"""ROGY 4.9.11 · Aviso cuando una ruta no llega a su destino (caso real: «Usuario casa → BASE» corta en el ambiente Casa).
Usa Pruebas/fixtures/casa_book.json (rutas de la casa del autor) con el celular simulado de croquis_ui_test.py.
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
BOOK=open(ROOT/'Pruebas/fixtures/casa_book.json',encoding='utf-8').read()
FIXED=[{'type':'move','direction':'F','seconds':2,'power':70},{'type':'turn','degrees':-90,'power':100},{'type':'move','direction':'F','seconds':2,'power':70},{'type':'turn','degrees':180,'power':100}]
with sync_playwright() as p:
 browser=p.chromium.launch(channel=None if os.environ.get('ROGY_BROWSER')=='chromium' else 'msedge',headless=True)
 ctx=browser.new_context(viewport={'width':384,'height':790},is_mobile=True);ctx.add_init_script(MOCK)
 ctx.add_init_script("localStorage.setItem('rogy49_cqAdv','0');window.__BOOK="+BOOK+";(function w(){if(window.mockState){mockState.book=window.__BOOK;mockState.bookRevision=3}else setTimeout(w,1)})()")
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(f'http://127.0.0.1:{port}/index.html');page.wait_for_function('window.RogyMapa&&RogyCroquis.envInfo()');page.wait_for_timeout(800)
 rid=[r['id'] for r in __import__('json').loads(BOOK)['routes'] if r['name']=='Usuario casa → BASE'][0]
 g=page.evaluate("id=>RogyMapa.gapOf('jqj60ju',id)",rid)
 check(g is not None and g>0.35,'La ruta corta «Usuario casa → BASE» se detecta lejos de BASE (%.2f m)'%(g or 0))
 base=[r['id'] for r in __import__('json').loads(BOOK)['routes'] if r['name']=='Baño → BASE'][0]
 check(page.evaluate("id=>RogyMapa.gapOf('jqj60ju',id)",base)<0.35,'«Baño → BASE» sí llega a BASE')
 # Misiones: el caso «Ahora no» queda marcado con el aviso
 page.locator('[data-tab=missions]').click();page.wait_for_timeout(500)
 txt=page.locator('#missionCases').inner_text()
 check('no llega a BASE' in txt and page.locator('#missionCases .case-card.todo').count()==2,'Misiones: «Ahora no» y «no responde» avisan que la vuelta no llega a BASE')
 check(page.locator('#missionCases .case-card.ok').count()==2,'Los otros dos casos siguen listos')
 check('Revisar rutas' in page.locator('#missionOverview').inner_text(),'La lista de misiones marca «Revisar rutas»')
 # Mapa: aviso en la tarjeta
 page.locator('[data-tab=croquis]').click();page.wait_for_timeout(1300)
 check(page.evaluate("RogyMapa._mode()")=='gen' and 'no llega a BASE' in page.locator('#mapaApp').inner_text(),'Mapa: avisa que la ruta no llega a BASE')
 # Corrección: igual que deshacer la ida (2 s · 90° izq. · 2 s · media vuelta)
 page.evaluate("([id,steps])=>{const r=mockState.book.routes.find(x=>x.id===id);r.steps=r.steps.map((s,i)=>Object.assign({},s,steps[i]));mockState.bookRevision++;receiveState(JSON.stringify(mockState))}",[rid,FIXED])
 page.wait_for_timeout(1800)
 g2=page.evaluate("id=>RogyMapa.gapOf('jqj60ju',id)",rid)
 check(g2 is not None and g2<0.35,'Corregida: «Usuario casa → BASE» llega a BASE (%.2f m)'%g2)
 check('no llega' not in page.locator('#mapaApp').inner_text(),'Mapa: el aviso desaparece')
 page.locator('[data-tab=missions]').click();page.wait_for_timeout(600)
 check(page.locator('#missionCases .case-card.ok').count()==4,'Misiones: los 4 casos listos')
 check(not errors,'Sin errores de JavaScript: '+'; '.join(errors))
 browser.close()
print('PASS',len(checks),'comprobaciones del aviso de rutas que no llegan')
