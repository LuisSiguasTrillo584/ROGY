"""ROGY 4.9 · Logo «carrito guía» en crema, celeste y grafito (como el robot real: celular con rostro sobre chasis con ruedas mecanum).
Genera desde una sola lista de formas:
  - app/src/main/res/drawable/rogy_icon_bg.xml   fondo del ícono adaptable
  - app/src/main/res/drawable/rogy_icon_fg.xml   robot (primer plano, dentro de la zona segura de 66 dp)
  - app/src/main/res/drawable/rogy_icon_mono.xml silueta de un color (íconos temáticos de Android 13+)
  - app/src/main/res/drawable/rogy_icon.xml      ícono completo (respaldo)
  - app/src/main/assets/rogy-mark.svg            marca pequeña de la cabecera de la app y la página del visitante
  - icono_rogy/rogy_icon.svg y vista_previa.html  para revisar el diseño antes de compilar
La versión neón 4.7 quedó en Respaldo_antes_4_9/icono_rogy/generar_icono_4_7.py.
Uso: python Android/icono_rogy/generar_icono.py
"""
from pathlib import Path
HERE=Path(__file__).resolve().parent;RES=HERE.parent/'app/src/main/res';ASSETS=HERE.parent/'app/src/main/assets'
CREAM='#F4EEE2';IVORY='#FFFDF8';SKY='#5BB8E0';SKYD='#2A86B3';SKYS='#DCEDF5';NAVY='#34406A';NAVYD='#252F52';GRAPH='#232A33';SILVER='#B9BEC5';ROLL='#5A6069';WHITE='#FFFFFF'
DARK=GRAPH;BLACK=NAVYD

def rr(x,y,w,h,r):
    return (f'M{x+r},{y}H{x+w-r}Q{x+w},{y} {x+w},{y+r}V{y+h-r}Q{x+w},{y+h} {x+w-r},{y+h}'
            f'H{x+r}Q{x},{y+h} {x},{y+h-r}V{y+r}Q{x},{y} {x+r},{y}Z')
def circ(cx,cy,r):return f'M{cx-r},{cy}a{r},{r} 0 1,0 {2*r},0a{r},{r} 0 1,0 {-2*r},0Z'
# (pathData, fill, stroke, strokeWidth)  · lienzo 108 × 108, zona segura 21–87
FG=[
 # ruta guía: trazo celeste punteado centrado bajo el robot (sale del centro de su base)
 ('M54,77V83', None, SKY, 2.4),
 ('M30,88H38', None, SKY, 2.4),('M44,88H64', None, SKY, 2.4),('M70,88H78', None, SKY, 2.4),
 # cuello y perillas del soporte reclinable
 (rr(49,49,10,8,2), NAVY, None, 0),
 (circ(46,53,2.4), SKY, None, 0),(circ(62,53,2.4), SKY, None, 0),
 # chasis con placa ROGY
 (rr(31,57,46,18,6), NAVY, None, 0),
 (rr(38,61,32,8,3), NAVYD, None, 0),
 (rr(41,63.5,26,3,1.5), SKY, None, 0),
 # ruedas mecanum (frente) con rodillos en diagonal
 (rr(22,59,12,23,4), SILVER, None, 0),
 (rr(74,59,12,23,4), SILVER, None, 0),
 ('M24,65L32,61M24,71L32,67M24,77L32,73', None, ROLL, 2.2),
 ('M76,61L84,65M76,67L84,71M76,73L84,77', None, ROLL, 2.2),
 # celular en horizontal (la «cabeza») con pantalla grafito
 (rr(27,21,54,30,7), NAVY, None, 0),  # PHONE: en la versión de un color se dibuja solo el contorno
 (rr(30.5,24.5,47,23,5), GRAPH, None, 0),
 # ojos celestes con brillo y sonrisa
 (circ(45,35,5.2), SKY, None, 0),(circ(63,35,5.2), SKY, None, 0),
 (circ(46.8,33.2,1.5), WHITE, None, 0),(circ(64.8,33.2,1.5), WHITE, None, 0),
 ('M49,42Q54,45.5 59,42', None, SKY, 2.2),
]
PHONE=rr(27,21,54,30,7)
def android(shapes,bg=None,mono=False):
    out=['<?xml version="1.0" encoding="utf-8"?>',
         '<!-- Generado por icono_rogy/generar_icono.py: edita ese archivo, no este. -->',
         '<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">']
    if bg:out.append(f'<path android:fillColor="{bg}" android:pathData="M0,0h108v108H0z"/>')
    for d,fill,stroke,w in shapes:
        a=[f'android:pathData="{d}"']
        if mono and d==PHONE:
            a+=['android:strokeColor="#FFFFFFFF"','android:strokeWidth="3.5"','android:strokeLineJoin="round"']
        elif mono:
            if fill and fill not in (DARK,BLACK,NAVYD,ROLL,WHITE):a.append('android:fillColor="#FFFFFFFF"')
            if stroke:a+= [f'android:strokeColor="#FFFFFFFF"',f'android:strokeWidth="{w}"','android:strokeLineCap="round"','android:strokeLineJoin="round"']
        else:
            if fill:a.append(f'android:fillColor="{fill}"')
            if stroke:a+=[f'android:strokeColor="{stroke}"',f'android:strokeWidth="{w}"','android:strokeLineCap="round"','android:strokeLineJoin="round"']
        out.append('<path '+' '.join(a)+'/>')
    out.append('</vector>');return '\n'.join(out)+'\n'
BGS=[(rr(0,0,108,108,0),CREAM,None,0),(circ(54,52,36),IVORY,None,0),('M22,90Q54,96 86,90',None,'#E6DCCB',4)]
def svg(shapes,size=108):
    body=''.join(f'<path d="{d}" fill="{f or "none"}"'+(f' stroke="{s}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"' if s else '')+'/>' for d,f,s,w in shapes)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108" width="{size}" height="{size}">{body}</svg>'
(RES/'drawable/rogy_icon_bg.xml').write_text(android(BGS),encoding='utf-8')
(RES/'drawable/rogy_icon_fg.xml').write_text(android(FG),encoding='utf-8')
(RES/'drawable/rogy_icon_mono.xml').write_text(android(FG,mono=True),encoding='utf-8')
(RES/'drawable/rogy_icon.xml').write_text(android(BGS+FG),encoding='utf-8')
(RES/'mipmap-anydpi-v26').mkdir(exist_ok=True)
(RES/'mipmap-anydpi-v26/rogy_launcher.xml').write_text('<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n <background android:drawable="@drawable/rogy_icon_bg"/>\n <foreground android:drawable="@drawable/rogy_icon_fg"/>\n <monochrome android:drawable="@drawable/rogy_icon_mono"/>\n</adaptive-icon>\n',encoding='utf-8')
full=svg(BGS+FG,256);(HERE/'rogy_icon.svg').write_text(full,encoding='utf-8')
(ASSETS/'rogy-mark.svg').write_text(svg(BGS+FG,64).replace('<svg ','<svg role="img" aria-label="ROGY" '),encoding='utf-8')
mono=svg([(d,None,'#2b2b2b',3.5) if d==PHONE else (d,('#2b2b2b' if f and f not in (DARK,BLACK,NAVYD,ROLL,WHITE) else None),('#2b2b2b' if s else None),w) for d,f,s,w in FG],140)
page=f'''<!doctype html><meta charset="utf-8"><title>ROGY · logo 4.9</title>
<style>body{{background:#efe8da;color:#2f343b;font:15px system-ui;margin:24px}}.row{{display:flex;gap:28px;flex-wrap:wrap;align-items:flex-end}}figure{{margin:0;text-align:center}}
.c{{width:140px;height:140px;border-radius:50%;overflow:hidden}}.s{{width:140px;height:140px;border-radius:32px;overflow:hidden}}.t{{width:56px;height:56px;border-radius:50%;overflow:hidden}}
.m{{width:140px;height:140px;border-radius:50%;background:#d9e7ff;display:grid;place-items:center}}svg{{display:block;width:100%;height:100%}}figcaption{{margin-top:8px;color:#6f767f;font-size:13px}}</style>
<h2>ROGY · logo «carrito guía» (crema, celeste y grafito)</h2><div class="row">
<figure><div class="c">{svg(BGS+FG)}</div><figcaption>Círculo</figcaption></figure>
<figure><div class="s">{svg(BGS+FG)}</div><figcaption>Cuadrado redondeado</figcaption></figure>
<figure><div class="m"><div style="width:140px;height:140px">{mono}</div></div><figcaption>Tema del sistema (Android 13+)</figcaption></figure>
<figure><div class="t">{svg(BGS+FG)}</div><figcaption>Tamaño real</figcaption></figure></div>'''
(HERE/'vista_previa.html').write_text(page,encoding='utf-8')
print('Íconos generados en',RES)
