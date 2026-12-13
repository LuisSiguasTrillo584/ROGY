"""ROGY · Diagramas de conexiones en estilo de línea (SVG + PNG).

Fuente de verdad: ROGY_Lista_Completa_Conexiones.pdf (registro del 11/11/2026) y el firmware
ESP32/ROGY_Directo_BT/ROGY_Directo_BT.ino (4.5.1). Si cambia el cableado, corrige los datos de este
archivo y vuelve a generarlos:

    python docs/diagramas/generar_diagramas.py

Genera en docs/diagramas/: 1_arquitectura, 2_alimentacion, 3_motores y 4_sensores_servos (.svg y .png).
Los PNG necesitan Playwright con Microsoft Edge (como las pruebas de la app); los SVG no necesitan nada.
"""
from pathlib import Path
from html import escape

HERE = Path(__file__).resolve().parent

# Paleta de la app ROGY 4.9 (crema, celeste y grafito). Cada red eléctrica tiene su color.
BG, CARD, LINE, INK, INK2, MUTE = '#f4eee2', '#fffdf8', '#d8cdb9', '#2f343b', '#5a616a', '#8a8f96'
BAT = '#c0603a'      # batería / BMS (16,8 V máx.)
V5M = '#d0574a'      # 5 V motores
V5C = '#d9822b'      # 5 V control (ESP32 y sensores)
V5S = '#b8862b'      # 5 V servos
V33 = '#2a93c4'      # 3,3 V lógica
SIG = '#1f6f94'      # señales de control
PWM = '#7d6bc2'      # PWM
GND = '#3a4048'      # tierra común
MOT = '#2f9e8f'      # salidas a motores
RES = '#9a9fa6'      # reservado (sin usar en esta versión)


class Svg:
    def __init__(self, w, h, title, subtitle):
        self.w, self.h, self.out = w, h, []
        self.out.append(f'<rect x="0" y="0" width="{w}" height="{h}" fill="{BG}"/>')
        self.text(40, 52, title, size=28, weight=700, family='Georgia, "Noto Serif", serif')
        self.text(40, 80, subtitle, size=14, color=INK2)

    def text(self, x, y, s, size=13, weight=400, color=INK, anchor='start', family='"Segoe UI", Roboto, system-ui, sans-serif', italic=False):
        st = ' font-style="italic"' if italic else ''
        self.out.append(f'<text x="{x}" y="{y}" font-family=\'{family}\' font-size="{size}" font-weight="{weight}" fill="{color}" text-anchor="{anchor}"{st}>{escape(s)}</text>')

    def box(self, x, y, w, h, title, sub='', color=INK, dashed=False, fill=CARD):
        d = ' stroke-dasharray="6 5"' if dashed else ''
        self.out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="14" fill="{fill}" stroke="{color}" stroke-width="1.6"{d}/>')
        self.text(x + 14, y + 24, title, size=15, weight=700, color=color if color != INK else INK)
        if sub:
            for i, line in enumerate(sub.split('\n')):
                self.text(x + 14, y + 42 + i * 16, line, size=12, color=INK2)

    def pin(self, x, y, label, side='left', color=INK, size=11.5):
        """Pin: un punto en (x,y) con su nombre hacia dentro de la caja."""
        self.out.append(f'<circle cx="{x}" cy="{y}" r="3.6" fill="{CARD}" stroke="{color}" stroke-width="1.6"/>')
        if side == 'left':
            self.text(x + 9, y + 4, label, size=size, color=INK)
        else:
            self.text(x - 9, y + 4, label, size=size, color=INK, anchor='end')

    def wire(self, pts, color, width=2.2, dashed=False, label=None, label_at=0.5, label_dy=-7):
        d = 'M' + ' L'.join(f'{x} {y}' for x, y in pts)
        dash = ' stroke-dasharray="7 6"' if dashed else ''
        self.out.append(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"{dash}/>')
        if label:
            # etiqueta sobre el tramo más largo
            segs = [(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
            (x1, y1), (x2, y2) = max(segs, key=lambda s: abs(s[1][0] - s[0][0]) + abs(s[1][1] - s[0][1]))
            lx, ly = x1 + (x2 - x1) * label_at, y1 + (y2 - y1) * label_at
            self.label(lx, ly + label_dy, label, color)

    def label(self, x, y, s, color):
        w = 7.0 * len(s) + 14
        self.out.append(f'<rect x="{x - w / 2}" y="{y - 13}" width="{w}" height="19" rx="9.5" fill="{BG}" stroke="{color}" stroke-width="1"/>')
        self.text(x, y + 1, s, size=11.5, weight=600, color=color, anchor='middle')

    def dot(self, x, y, color):
        self.out.append(f'<circle cx="{x}" cy="{y}" r="4.2" fill="{color}"/>')

    def note(self, x, y, w, lines, color=INK2, title=None, border=LINE):
        h = 16 + 17 * len(lines) + (20 if title else 0)
        self.out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="{CARD}" stroke="{border}" stroke-width="1.2"/>')
        yy = y + 22
        if title:
            self.text(x + 14, yy, title, size=13, weight=700, color=INK)
            yy += 20
        for line in lines:
            self.text(x + 14, yy, line, size=12, color=color)
            yy += 17
        return h

    def legend(self, x, y, items):
        for i, (color, label, dashed) in enumerate(items):
            yy = y + i * 20
            self.wire([(x, yy), (x + 34, yy)], color, width=3, dashed=dashed)
            self.text(x + 44, yy + 4, label, size=12, color=INK2)

    def save(self, name):
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}" width="{self.w}" height="{self.h}" role="img" aria-label="{escape(name)}">' + ''.join(self.out) + '</svg>'
        (HERE / f'{name}.svg').write_text(svg, encoding='utf-8')
        return HERE / f'{name}.svg'


def battery(s, x, y):
    """Pack 4S: cuatro celdas en serie (símbolo de pila), de abajo (B−) hacia arriba (B+)."""
    s.box(x, y, 190, 330, 'Pack 4S Li-ion', '4 celdas en serie\n14,8 V nominal · 16,8 V máx.', color=BAT)
    cx = x + 60
    taps = []
    for i in range(4):
        cy = y + 285 - i * 52
        s.out.append(f'<line x1="{cx - 22}" y1="{cy}" x2="{cx + 22}" y2="{cy}" stroke="{BAT}" stroke-width="2.4"/>')
        s.out.append(f'<line x1="{cx - 12}" y1="{cy + 9}" x2="{cx + 12}" y2="{cy + 9}" stroke="{BAT}" stroke-width="4"/>')
        s.out.append(f'<line x1="{cx}" y1="{cy + 9}" x2="{cx}" y2="{cy + 43}" stroke="{BAT}" stroke-width="1.6"/>')
        s.text(cx + 30, cy + 9, f'Celda {i + 1} · 3,7 V', size=11, color=INK2)
        taps.append((cx, cy))
    return taps


def d1_arquitectura():
    s = Svg(1360, 580, 'ROGY · Arquitectura general', 'El celular piensa; el ESP32 solo mueve las ruedas. Ningún dato sale de la red local.')
    s.box(40, 130, 330, 230, 'Celular Android (cerebro)', 'App ROGY (Java + WebView)\n· Rutas, misiones y croquis\n· Voz (TTS) y rostro animado\n· Giroscopio: rumbo y giros por ángulo\n· Servidor local :8765 + QR', color=SIG)
    s.box(600, 150, 250, 190, 'ESP32 DevKit V1', 'Firmware ROGY_Directo_BT 4.5.1\n· Vigilancia 350 ms\n· Freno corto 200 ms\n· Rampa 300 ms · tope 85 %', color=INK)
    s.box(1050, 130, 230, 110, '2 × TB6612FNG', 'Puentes H de los motores\n(TB1 delanteros, TB2 traseros)', color=PWM)
    s.box(1000, 300, 290, 110, '4 motores DC 5 V', 'Ruedas mecanum · M1 del. der.\nM2 del. izq. · M3 tras. izq. · M4 tras. der.', color=MOT)
    s.box(40, 440, 330, 100, 'Celular del visitante', 'Escanea el QR, elige destino y\nconfirma «Sí, comenzar la guía»', color=V33)
    s.wire([(370, 245), (600, 245)], SIG, width=3)
    s.label(485, 228, 'Bluetooth SPP · ROGY42', SIG)
    s.text(485, 270, 'una orden cada 90 ms', size=11, color=INK2, anchor='middle')
    s.wire([(850, 185), (1050, 185)], PWM, width=3)
    s.label(950, 168, 'GPIO + PWM 15 kHz', PWM)
    s.wire([(1165, 240), (1165, 300)], MOT, width=3)
    s.text(1175, 275, 'salidas AO / BO', size=11, color=INK2)
    s.wire([(205, 440), (205, 360)], V33, width=3, dashed=True)
    s.label(205, 405, 'Wi-Fi local · HTTP :8765', V33)
    s.box(600, 430, 250, 120, 'Alimentación', 'Pack 4S → BMS → fusible →\ninterruptor → 3 × XL4005 a 5 V\n(ver diagrama 2)', color=BAT)
    s.wire([(725, 430), (725, 340)], V5C, width=3)
    s.text(735, 390, '5 V control', size=11, color=INK2)
    s.wire([(850, 490), (1310, 490), (1310, 185), (1280, 185)], V5M, width=3)
    s.label(1060, 473, '5 V motores → VM de los TB6612', V5M)
    return s.save('1_arquitectura')


def d2_alimentacion():
    s = Svg(1580, 1000, 'ROGY · Alimentación (batería, BMS, interruptor y 5 V)', 'Tres ramas de 5 V separadas. Solo se unen los negativos (GND común). Fuente: registro de conexiones 11/11/2026.')
    taps = battery(s, 40, 130)
    # BMS
    bx, by = 330, 140
    s.box(bx, by, 190, 320, 'BMS 4S', 'Protección de la batería\n(sobrecorriente, sobre/subcarga)', color=BAT)
    bpins = {'B+': by + 110, 'B3': by + 150, 'B2': by + 190, 'B1': by + 230, 'B−': by + 270}
    for k, yy in bpins.items():
        s.pin(bx, yy, k, 'left', BAT)
    s.pin(bx + 190, by + 110, 'P+', 'right', BAT)
    s.pin(bx + 190, by + 270, 'P−', 'right', GND)
    # cables batería → BMS
    top = taps[3]; bottom = taps[0]
    s.wire([(top[0], top[1] - 12), (top[0], by + 95), (bx - 40, by + 95), (bx - 40, bpins['B+']), (bx, bpins['B+'])], BAT)
    s.label(top[0] + 60, by + 82, 'B+', BAT)
    for i, k in enumerate(['B1', 'B2', 'B3']):
        cx, cy = taps[i + 1]
        s.wire([(cx + 20, cy + 26 - 52 + 52), (bx - 70 + i * 10, cy + 26), (bx - 70 + i * 10, bpins[k]), (bx, bpins[k])], BAT, width=1.4)
    s.wire([(bottom[0], bottom[1] + 43), (bottom[0], by + 340), (bx - 30, by + 340), (bx - 30, bpins['B−']), (bx, bpins['B−'])], GND)
    s.label(bx - 100, by + 340, 'B−', GND)
    s.text(bx + 95, by + 345, 'Cables de balance B1–B3 a cada celda', size=11, color=INK2, anchor='middle')
    # Fusible e interruptor en el positivo
    fx, fy = 600, by + 110
    s.out.append(f'<rect x="{fx}" y="{fy - 12}" width="70" height="24" rx="12" fill="{CARD}" stroke="{BAT}" stroke-width="1.6"/>')
    s.out.append(f'<path d="M{fx + 10} {fy} Q{fx + 22} {fy - 10} {fx + 35} {fy} T{fx + 60} {fy}" fill="none" stroke="{BAT}" stroke-width="1.6"/>')
    s.text(fx + 35, fy - 20, 'Fusible (previsto)', size=12, weight=700, color=BAT, anchor='middle')
    s.text(fx + 35, fy + 30, 'por instalar; valor', size=10.5, color=INK2, anchor='middle')
    s.text(fx + 35, fy + 43, 'según el consumo', size=10.5, color=INK2, anchor='middle')
    sx = 740
    s.out.append(f'<circle cx="{sx}" cy="{fy}" r="4" fill="{BAT}"/><circle cx="{sx + 46}" cy="{fy}" r="4" fill="{BAT}"/>')
    s.out.append(f'<line x1="{sx}" y1="{fy}" x2="{sx + 40}" y2="{fy - 20}" stroke="{BAT}" stroke-width="2.4" stroke-linecap="round"/>')
    s.text(sx + 23, fy - 30, 'Interruptor', size=12, weight=700, color=BAT, anchor='middle')
    s.text(sx + 23, fy + 30, 'apaga todo el robot', size=10.5, color=INK2, anchor='middle')
    s.wire([(bx + 190, fy), (fx, fy)], BAT)
    s.wire([(fx + 70, fy), (sx, fy)], BAT)
    # Barras de entrada a los reguladores
    plus_x, minus_x = 860, 880
    s.wire([(sx + 46, fy), (plus_x, fy), (plus_x, 670)], BAT, width=3)
    s.label(plus_x - 95, 560, '+BAT protegido → IN+', BAT)
    s.wire([(bx + 190, by + 270), (minus_x - 300, by + 270), (minus_x - 300, 800), (minus_x, 800)], GND, width=3)
    s.wire([(minus_x, 800), (minus_x, 270)], GND, width=3)
    s.label(minus_x - 170, 800 - 14, 'P− (negativo protegido) → IN−', GND)
    # Tres XL4005
    regs = [('XL4005 n.º 1', '5 V · motores', V5M, 230), ('XL4005 n.º 2', '5 V · control', V5C, 450), ('XL4005 n.º 3', '5 V · servos', V5S, 670)]
    rx = 960
    for name, sub, col, ry in regs:
        s.box(rx, ry - 70, 190, 150, name, f'Reductor\n{sub}', color=col)
        s.pin(rx, ry, 'IN+', 'left', BAT); s.pin(rx, ry + 40, 'IN−', 'left', GND)
        s.pin(rx + 190, ry, 'OUT+', 'right', col); s.pin(rx + 190, ry + 40, 'OUT−', 'right', GND)
        s.wire([(plus_x, ry), (rx, ry)], BAT); s.dot(plus_x, ry, BAT)
        s.wire([(minus_x, ry + 40), (rx, ry + 40)], GND); s.dot(minus_x, ry + 40, GND)
    # Consumidores
    cx = 1260
    s.box(cx, 140, 220, 120, 'TB1 y TB2 · VM', 'Potencia de los 4 motores\n(TB6612: 1,2 A cont. · 3,2 A pico)', color=V5M)
    s.box(cx, 330, 220, 150, 'ESP32 · VIN/5V', 'Por bornera removible:\nquitar SOLO este +5 V\nal conectar el USB\n(dejar GND conectado)', color=V5C)
    s.box(cx, 500, 220, 80, 'US1–US3 · VCC', 'Ultrasónicos (reservados)', color=RES, dashed=True)
    s.box(cx, 630, 220, 110, 'SV1 y SV2 · rojo', 'Servos MG90S (reservados)\nnunca desde 3V3 del ESP32', color=RES, dashed=True)
    s.wire([(rx + 190, 230), (1210, 230), (1210, 200), (cx, 200)], V5M, width=3)
    s.wire([(rx + 190, 450), (1210, 450), (1210, 400), (cx, 400)], V5C, width=3)
    s.wire([(1210, 450), (1210, 540), (cx, 540)], V5C, width=2, dashed=True)
    s.wire([(rx + 190, 670), (1225, 670), (1225, 690), (cx, 690)], V5S, width=3, dashed=True)
    # GND común
    gy = 880
    s.wire([(560, gy), (1540, gy)], GND, width=5)
    s.label(1020, gy + 26, 'GND COMÚN · todos los negativos', GND)
    for _, _, _, ry in regs:
        s.wire([(rx + 190, ry + 40), (rx + 230, ry + 40), (rx + 230, gy)], GND); s.dot(rx + 230, gy, GND)
    s.wire([(minus_x, 800), (minus_x, gy)], GND, width=3); s.dot(minus_x, gy, GND)
    for yy in (230, 420, 540, 700):
        s.wire([(cx + 220, yy), (1530, yy), (1530, gy)], GND, width=1.6)
    s.dot(1530, gy, GND)
    s.text(1520, gy - 10, 'GND de TB1/TB2, ESP32, sensores y servos', size=11, color=INK2, anchor='end')
    # 3V3
    s.wire([(cx + 110, 330), (cx + 110, 280), (cx + 30, 280), (cx + 30, 260)], V33, width=2)
    s.label(cx + 150, 300, '3V3 → VCC lógico TB', V33)
    # Notas
    s.note(40, 520, 460, ['• No puentear B− con P−: el BMS corta por P−.', '• Los tres OUT+ van separados; solo se unen los OUT−.', '• Con USB: retirar únicamente el +5 V que llega a VIN/5V.', '• Si el BMS corta en arranques fuertes: firmware 4.5.1', '  limita el PWM al 85 % y sube la potencia en 300 ms.', '• Confirmar la serigrafía de bornes del BMS concreto.'], title='Reglas de seguridad')
    s.note(40, 680, 460, ['• 470–1000 µF/16 V en 5 V motores, junto a los TB6612.', '• 470 µF/16 V en 5 V control, cerca del ESP32.', '• 1000 µF/16 V y 100 nF en 5 V servos.', '• 100 nF junto a cada HC-SR04.', '• 16 V solo en ramas de 5 V, nunca en la batería (16,8 V).'], title='Condensadores recomendados (instalación no confirmada)')
    s.legend(560, 920, [(BAT, 'Batería / BMS (hasta 16,8 V)', False), (GND, 'GND común', False)])
    s.legend(860, 920, [(V5M, '5 V motores', False), (V5C, '5 V control', False)])
    s.legend(1130, 920, [(V5S, '5 V servos (reservado)', True), (V33, '3,3 V lógica', False)])
    return s.save('2_alimentacion')


def d3_motores():
    s = Svg(1720, 960, 'ROGY · Control de motores (ESP32 → 2 × TB6612 → M1–M4)', 'Posiciones mirando el robot desde atrás. INVERTIR = {true, true, false, false} validado físicamente: no cambiar.')
    ex, ey = 40, 130
    s.box(ex, ey, 250, 640, 'ESP32 DevKit V1', 'Firmware ROGY_Directo_BT 4.5.1', color=INK)
    rows = [('GPIO16 · RX2', 'AIN1', 'TB1', SIG), ('GPIO17 · TX2', 'AIN2', 'TB1', SIG), ('GPIO25', 'PWMA', 'TB1', PWM),
            ('GPIO18', 'BIN1', 'TB1', SIG), ('GPIO19', 'BIN2', 'TB1', SIG), ('GPIO26', 'PWMB', 'TB1', PWM),
            ('GPIO21', 'AIN1', 'TB2', SIG), ('GPIO22', 'AIN2', 'TB2', SIG), ('GPIO27', 'PWMA', 'TB2', PWM),
            ('GPIO23', 'BIN1', 'TB2', SIG), ('GPIO32', 'BIN2', 'TB2', SIG), ('GPIO33', 'PWMB', 'TB2', PWM)]
    tb = {'TB1': (560, 140), 'TB2': (560, 490)}
    tbpin = {'AIN1': 50, 'AIN2': 80, 'PWMA': 110, 'BIN1': 150, 'BIN2': 180, 'PWMB': 210, 'STBY': 250}
    for name, (tx, ty) in tb.items():
        sub = 'Motores delanteros (M1, M2)' if name == 'TB1' else 'Motores traseros (M3, M4)'
        s.box(tx, ty, 240, 320, f'{name} · TB6612FNG', sub, color=PWM)
        for p, dy in tbpin.items():
            s.pin(tx, ty + dy + 30, p, 'left', SIG if p != 'STBY' else V33)
        for i, p in enumerate(['AO1', 'AO2', 'BO1', 'BO2']):
            s.pin(tx + 240, ty + 90 + i * 40, p, 'right', MOT)
        s.text(tx + 120, ty + 308, 'VCC 3V3 · VM 5 V motores · GND común', size=10.5, color=INK2, anchor='middle')
    for i, (g, p, t, col) in enumerate(rows):
        y = ey + 80 + i * 44
        s.pin(ex + 250, y, g, 'right', col)
        tx, ty = tb[t]
        ty2 = ty + tbpin[p] + 30
        mid = 330 + i * 16
        s.wire([(ex + 250, y), (mid, y), (mid, ty2), (tx, ty2)], col, width=1.8)
    # STBY: una sola línea que une GPIO13 con el STBY de TB1 y de TB2
    sy = ey + 80 + 12 * 44 + 6
    s1, s2 = tb['TB1'][1] + 280, tb['TB2'][1] + 280
    s.pin(ex + 250, sy, 'GPIO13', 'right', V33)
    s.wire([(ex + 250, sy), (520, sy)], V33, width=2.2)
    s.wire([(tb['TB1'][0], s1), (520, s1), (520, s2), (tb['TB2'][0], s2)], V33, width=2.2)
    s.dot(520, sy, V33)
    s.label(300, sy + 48, 'STBY de ambos TB (BAJO = motores libres)', V33)
    # Robot visto desde arriba: ruedas fuera del chasis, cada una con su par de cables
    rx, ry, rw, rh = 1180, 150, 360, 560
    s.out.append(f'<rect x="{rx}" y="{ry}" width="{rw}" height="{rh}" rx="40" fill="{CARD}" stroke="{INK}" stroke-width="1.8"/>')
    s.text(rx + rw / 2, ry + 34, '▲ FRENTE', size=14, weight=700, color=INK, anchor='middle')
    s.text(rx + rw / 2, ry + rh / 2 + 4, 'Chasis · vista desde arriba', size=12, color=INK2, anchor='middle')
    s.text(rx + rw / 2, ry + rh / 2 + 22, '(izquierda y derecha como desde atrás)', size=11, color=INK2, anchor='middle')
    L, R = rx - 70, rx + rw + 10           # x de las ruedas izquierdas y derechas
    F, B = ry + 50, ry + rh - 170          # y de las ruedas delanteras y traseras
    wheels = {'M1': (R, F, 'delantero der.', 'TB1 · AO1/AO2', 'invertido', 'end'),
              'M2': (L, F, 'delantero izq.', 'TB1 · BO1/BO2', 'invertido', 'start'),
              'M3': (L, B, 'trasero izq.', 'TB2 · AO1/AO2', 'normal', 'start'),
              'M4': (R, B, 'trasero der.', 'TB2 · BO1/BO2', 'normal', 'end')}
    for m, (wx, wy, pos, ch, inv, anc) in wheels.items():
        s.out.append(f'<rect x="{wx}" y="{wy}" width="60" height="120" rx="14" fill="{BG}" stroke="{MOT}" stroke-width="2"/>')
        for k in range(5):
            yy = wy + 14 + k * 22
            s.out.append(f'<line x1="{wx + 10}" y1="{yy + 12}" x2="{wx + 50}" y2="{yy}" stroke="{MOT}" stroke-width="1.6"/>')
        tx = rx + 22 if anc == 'start' else rx + rw - 22
        s.text(tx, wy + 26, m, size=18, weight=700, color=MOT, anchor=anc)
        s.text(tx, wy + 46, pos, size=12, color=INK, anchor=anc)
        s.text(tx, wy + 64, ch, size=11.5, weight=600, color=MOT, anchor=anc)
        s.text(tx, wy + 81, inv, size=11, color=INK2, anchor=anc, italic=True)
    # Pares de cables (sin cruces): salida del TB → borde de su rueda
    o = {t: [tb[t][1] + 90 + i * 40 for i in range(4)] for t in tb}   # AO1, AO2, BO1, BO2
    X = tb['TB1'][0] + 240
    pairs = [
        ('M1', [[(X, o['TB1'][0]), (830, o['TB1'][0]), (830, 118), (R + 110, 118), (R + 110, F + 70), (R + 60, F + 70)],
                [(X, o['TB1'][1]), (845, o['TB1'][1]), (845, 128), (R + 100, 128), (R + 100, F + 50), (R + 60, F + 50)]], (1000, 124)),
        ('M2', [[(X, o['TB1'][2]), (860, o['TB1'][2]), (860, F + 80), (L, F + 80)],
                [(X, o['TB1'][3]), (875, o['TB1'][3]), (875, F + 100), (L, F + 100)]], (990, F + 91)),
        ('M3', [[(X, o['TB2'][0]), (860, o['TB2'][0]), (860, B + 50), (L, B + 50)],
                [(X, o['TB2'][1]), (875, o['TB2'][1]), (875, B + 70), (L, B + 70)]], (990, B + 61)),
        ('M4', [[(X, o['TB2'][2]), (845, o['TB2'][2]), (845, 770), (R + 100, 770), (R + 100, B + 70), (R + 60, B + 70)],
                [(X, o['TB2'][3]), (830, o['TB2'][3]), (830, 780), (R + 110, 780), (R + 110, B + 50), (R + 60, B + 50)]], (1000, 776)),
    ]
    for m, ws, (lx, ly) in pairs:
        for w in ws:
            s.wire(w, MOT, width=2)
            s.dot(w[-1][0], w[-1][1], MOT)
        s.label(lx, ly + 5, f'{m} · {wheels[m][2]}', MOT)
    s.note(40, 850, 980, ['Cada motor va entre sus dos salidas (AO1/AO2 o BO1/BO2); ningún cable de motor va a GND. En los módulos rojos BO2 puede estar antes que BO1: seguir la serigrafía.'], title='Salidas a las ruedas')
    s.legend(1180, 830, [(SIG, 'Dirección (IN1 / IN2)', False), (PWM, 'Velocidad (PWM 15 kHz, 8 bits)', False), (V33, 'STBY (habilitación)', False), (MOT, 'Salida a motor', False)])
    return s.save('3_motores')


def d4_sensores():
    s = Svg(1400, 860, 'ROGY · Ultrasónicos y servos (RESERVADOS en esta versión)', 'Cableados y con pines reservados, pero la app y el firmware 4.5.1 no los usan. No integrarlos sin decisión del autor.')
    # Divisor de ECHO (detalle de US1)
    s.box(40, 130, 260, 170, 'HC-SR04 · US1', 'VCC 5 V control · GND común\nTRIG directo a su GPIO\nECHO por divisor (5 V → ~2,9 V)', color=RES, dashed=True)
    s.pin(300, 180, 'TRIG', 'right', SIG); s.pin(300, 230, 'ECHO', 'right', V5C)
    s.wire([(300, 180), (760, 180)], SIG, label='TRIG directo · GPIO2', label_at=0.5)
    # resistencias en serie
    def resistor(x, y, val):
        s.out.append(f'<path d="M{x} {y} l6 -8 l8 16 l8 -16 l8 16 l8 -16 l8 16 l6 -8" fill="none" stroke="{INK}" stroke-width="1.8" stroke-linejoin="round"/>')
        s.text(x + 26, y - 14, val, size=11.5, weight=700, color=INK, anchor='middle')
    x = 300
    s.wire([(x, 230), (x + 40, 230)], V5C)
    for i, v in enumerate(['0,9 kΩ', '220 Ω', '220 Ω']):
        resistor(x + 40 + i * 110, 230, v)
        s.wire([(x + 92 + i * 110, 230), (x + 150 + i * 110, 230)], V5C)
    px = x + 150 + 2 * 110
    s.dot(px, 230, SIG)
    s.text(px, 214, 'P1', size=13, weight=700, color=SIG, anchor='middle')
    s.wire([(px, 230), (760, 230)], SIG, label='GPIO35', label_at=0.6)
    # 1,9k a GND (vertical)
    s.out.append(f'<path d="M{px} 230 L{px} 262 l-8 6 l16 8 l-16 8 l16 8 l-16 8 l16 8 l-8 6 L{px} 340" fill="none" stroke="{INK}" stroke-width="1.8" stroke-linejoin="round"/>')
    s.text(px + 14, 300, '1,9 kΩ', size=11.5, weight=700, color=INK)
    s.wire([(px, 340), (px, 360)], GND, width=2.4)
    s.out.append(f'<path d="M{px - 16} 360 h32 M{px - 10} 366 h20 M{px - 4} 372 h8" stroke="{GND}" stroke-width="2"/>')
    s.text(px + 24, 368, 'GND común', size=11, color=INK2)
    s.box(760, 130, 220, 150, 'ESP32', 'GPIO2 = TRIG US1\nGPIO35 = ECHO US1\n(solo entrada)', color=INK)
    s.note(40, 400, 640, ['ECHO crudo → P: 0,9 kΩ + 220 Ω + 220 Ω = 1,34 kΩ · P → GND: 1,9 kΩ.', 'Con ECHO alto de 5 V, P queda en ≈ 2,93 V (seguro para el ESP32).', 'Comprobar sin batería ni USB: ECHO–P 1,34 kΩ · P–GND 1,9 kΩ · ECHO–GND 3,24 kΩ.', 'Los puntos P1, P2 y P3 van separados; cada sensor tiene su propio divisor.'], title='Divisor de ECHO (igual en los tres sensores)')
    # Tabla de sensores
    s.note(720, 400, 640, ['US1 · TRIG GPIO2 (D2) · ECHO GPIO35 (D35) por P1', 'US2 · TRIG GPIO4 (D4) · ECHO GPIO34 (D34) por P2', 'US3 · TRIG GPIO14 (D14) · ECHO GPIO36 (VP) por P3', 'VCC de los tres: 5 V del XL4005 n.º 2 · GND: común.'], title='Tres ultrasónicos HC-SR04')
    # Servos
    s.box(40, 600, 300, 150, 'Servos MG90S · SV1 y SV2', 'Señal naranja/amarilla · rojo 5 V\nmarrón/negro GND común\nRojo SIEMPRE del XL4005 n.º 3', color=RES, dashed=True)
    s.note(380, 600, 470, ['SV1 · señal GPIO5 (D5) · rojo 5 V servos · GND común', 'SV2 · señal GPIO15 (D15) · rojo 5 V servos · GND común', 'Verificar el orden del conector antes de insertarlo.', 'Funcionamiento individual aún no confirmado.'], title='Conexiones de servos')
    s.note(890, 600, 470, ['R1 · GPIO13 (STBY) a GND · recomendada', 'R2 · GPIO2 (TRIG US1) a GND · opcional', 'R3 · GPIO5 (SV1) a 3V3 · opcional', 'R4 · GPIO15 (SV2) a 3V3 · opcional (nunca a 5 V)'], title='Resistencias de estado de 10 kΩ (derivación)')
    s.legend(40, 790, [(SIG, 'Señal (TRIG / ECHO protegido)', False), (V5C, 'ECHO crudo (5 V)', False)])
    s.legend(400, 790, [(GND, 'GND común', False), (RES, 'Reservado (sin usar en 4.9)', True)])
    return s.save('4_sensores_servos')


def png(svgs):
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print('Playwright no está instalado: solo se generaron los SVG.')
        return
    with sync_playwright() as p:
        b = p.chromium.launch(channel='msedge', headless=True)
        for svg in svgs:
            txt = svg.read_text(encoding='utf-8')
            w = int(txt.split('width="')[1].split('"')[0]); h = int(txt.split('height="')[1].split('"')[0])
            pg = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=1.5)
            pg.goto(svg.as_uri()); pg.screenshot(path=str(svg.with_suffix('.png'))); pg.close()
        b.close()


if __name__ == '__main__':
    files = [d1_arquitectura(), d2_alimentacion(), d3_motores(), d4_sensores()]
    png(files)
    print('Diagramas generados en', HERE)
