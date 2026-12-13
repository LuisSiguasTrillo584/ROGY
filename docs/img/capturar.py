"""Capturas de la app ROGY para la documentación (docs/img/*.webp).

Usa la interfaz real (Android/app/src/main/assets) con un celular simulado (window.Rogy) y un libro con el
piso 6 y «Casa (Pruebas)». Tamaños del Galaxy A34: vertical 384 × 790 y horizontal 701 × 328 (letra al 108 %);
«letra grande» simula la letra del sistema al 130 %.

Uso: python docs/img/capturar.py
Antes: python Pruebas/ui49_test.py (deja build/piso6_book.json). Necesita Playwright, Edge y Pillow.
"""
from pathlib import Path
import functools, http.server, io, json, threading
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / 'Android/app/src/main/assets'
OUT = Path(__file__).resolve().parent
VERSION = '4.9.12'


def libro():
    p6 = json.loads((ROOT / 'build/piso6_book.json').read_text(encoding='utf-8'))
    # Casa ya corregida (la ruta de regreso llega a BASE); si no está, la de la prueba (con el aviso de 0,8 m).
    fuente = ROOT / 'build/casa_corregida.json'
    if not fuente.exists():
        fuente = ROOT / 'Pruebas/fixtures/casa_book.json'
    casa = json.loads(fuente.read_text(encoding='utf-8'))
    # Sin las rutas y misiones de ejemplo anteriores a 4.8 (sin ambiente)
    p6['routes'] = [r for r in p6['routes'] if r.get('env')]
    p6['missions'] = [m for m in p6['missions'] if m.get('env')]
    p6['routes'] += casa['routes']
    p6['missions'] += casa['missions']
    d, c = p6['croquis']['data'], casa['croquis']['data']
    ids = {x['id'] for x in d['cals']}
    d['cals'] += [x for x in c['cals'] if x['id'] not in ids]
    d['envs'] += c['envs']
    d['envId'] = 'piso6plano'
    return p6


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


MOCK = r"""(()=>{const book=__BOOK__;
 const s={ack:'',ok:true,bookRevision:1,version:'__VER__',book,mode:'training',notice:'Listo',bt:{ready:false,reason:'Simulación sin robot'},engine:{},mission:{},trial:{},writeResult:{},faults:[],sensor:{},presentation:{},angle:{},addresses:['192.168.1.20'],audioNames:{},voiceList:[],engineList:[]};
 window.mockState=s;
 window.Rogy={snapshot:()=>JSON.stringify(s),immersive:()=>{},openExternal:()=>{},act:v=>{const a=JSON.parse(v);setTimeout(()=>{s.ack=a.ticket;s.ok=true;
  if(a.op==='mode')s.mode=a.mode; else if(a.op==='saveCroquis'){s.book.croquis=a.croquis;s.bookRevision++}
  window.receiveState&&window.receiveState(JSON.stringify(s))},30)}};})();"""


def webp(png_bytes, name, width=720):
    im = Image.open(io.BytesIO(png_bytes)).convert('RGB')
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(OUT / f'{name}.webp', 'WEBP', quality=82)
    print('  ', name, im.size)


def main():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ASSETS)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{srv.server_address[1]}'
    mock = MOCK.replace('__BOOK__', json.dumps(libro(), ensure_ascii=False)).replace('__VER__', VERSION)
    errores = []
    with sync_playwright() as p:
        b = p.chromium.launch(channel='msedge', headless=True)
        for tag, w, h, dsf in [('', 384, 790, 2.8125), ('_letra_grande', 296, 608, 3.65)]:
            ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dsf, is_mobile=True, has_touch=True)
            ctx.add_init_script(mock)
            ctx.add_init_script("localStorage.setItem('rogy49_cqAdv','0')")
            pg = ctx.new_page()
            pg.on('pageerror', lambda e: errores.append(str(e)))
            pg.goto(url + '/index.html')
            pg.wait_for_function('window.RogyMapa&&window.RogyCroquis')
            pg.wait_for_timeout(1200)
            pg.evaluate("RogyCroquis.setEnv('piso6plano')")
            pg.wait_for_timeout(500)
            webp(pg.screenshot(), 'app_01_entrenamiento' + tag)
            pg.add_style_tag(content='header{position:static!important}')
            pg.locator('button[data-tab=routes]').click(); pg.wait_for_timeout(600)
            webp(pg.locator('#routesPanel').screenshot(), 'app_02_rutas' + tag)
            pg.locator('button[data-tab=missions]').click(); pg.wait_for_timeout(900)
            webp(pg.locator('#missionOverview').screenshot(), 'app_03_misiones' + tag)
            webp(pg.locator('#missionCases').screenshot(), 'app_04_casos' + tag)
            pg.locator('button[data-tab=croquis]').click(); pg.wait_for_timeout(1000)
            webp(pg.locator('#mapaCard').screenshot(), 'app_05_mapa_piso6' + tag)
            pg.evaluate("RogyCroquis.setEnv('jqj60ju')"); pg.wait_for_timeout(900)
            webp(pg.locator('#mapaCard').screenshot(), 'app_06_mapa_casa' + tag)
            pg.evaluate("RogyCroquis.setEnv('piso6plano')"); pg.wait_for_timeout(400)
            pg.locator('button[data-tab=settings]').click(); pg.wait_for_timeout(500)
            webp(pg.locator('#settingsPanel').screenshot(), 'app_07_ajustes' + tag)
            pg.locator('.acerca-group > summary').click(); pg.wait_for_timeout(700)
            webp(pg.locator('.acerca-group').screenshot(), 'app_08_acerca' + tag)
            ctx.close()
        # Modo independiente en horizontal (A34 con letra al 108 %)
        ctx = b.new_context(viewport={'width': 701, 'height': 328}, device_scale_factor=3.0375, is_mobile=True, has_touch=True)
        ctx.add_init_script(mock)
        ctx.add_init_script('window.ROGY_IDLE_MS=2500')
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: errores.append(str(e)))
        pg.goto(url + '/index.html'); pg.wait_for_function('window.RogyCroquis'); pg.wait_for_timeout(600)
        pg.evaluate("""()=>{const s=mockState;s.mode='independent';s.mission={armed:true};s.presentation={mood:'happy',color:'#6cc7ef',title:'Disponible en',target:'BASE',subtitle:''};receiveState(JSON.stringify(s))}""")
        pg.wait_for_timeout(900); webp(pg.screenshot(), 'app_09_independiente', 1100)
        pg.wait_for_timeout(2600); webp(pg.screenshot(), 'app_10_rostro', 1100)
        pg.evaluate("""()=>{const s=mockState;s.mission={armed:true,occupied:true};s.presentation={mood:'happy',color:'#6cc7ef',title:'Dirigiéndome a',target:'A601',subtitle:''};receiveState(JSON.stringify(s))}""")
        pg.mouse.click(350, 160); pg.wait_for_timeout(900); webp(pg.screenshot(), 'app_11_guiando', 1100)
        ctx.close()
        # Página del visitante (su propio celular)
        dest = sorted({m['destination'] for m in libro()['missions'] if m.get('enabled') and m.get('env') == 'piso6plano'})
        v = b.new_context(viewport={'width': 384, 'height': 790}, device_scale_factor=2.8125, is_mobile=True).new_page()
        st = {'available': True, 'mine': False, 'destinations': dest, 'reason': ''}
        v.route('**/api/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(st)))
        v.goto(url + '/visitor.html#' + 'a' * 32); v.wait_for_timeout(1300)
        webp(v.screenshot(full_page=True), 'app_12_visitante')
        st.clear(); st.update({'available': False, 'mine': True, 'phase': 'waiting_pickup', 'destination': 'A601', 'destinations': ['A601'], 'id': 'x'})
        v.wait_for_timeout(2600); webp(v.screenshot(full_page=True), 'app_13_visitante_espera')
    print('Errores de la página:', errores or 'ninguno')


if __name__ == '__main__':
    main()
