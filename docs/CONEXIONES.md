# Conexiones eléctricas de ROGY

Fuente de verdad: [`ROGY_Lista_Completa_Conexiones.pdf`](../ROGY_Lista_Completa_Conexiones.pdf) (registro del 11/11/2026).
Los diagramas se generan con [`diagramas/generar_diagramas.py`](diagramas/generar_diagramas.py). Si cambia una conexión, corrige el script y vuelve a correrlo; no edites las imágenes a mano.

```powershell
python docs\diagramas\generar_diagramas.py
```

## 1. Arquitectura general

![Arquitectura](diagramas/1_arquitectura.png)

- El **celular Android** es el cerebro: rutas, misiones, voz, rostro, giroscopio y la página del visitante.
- El **ESP32** solo mueve las ruedas. Recibe una orden cada 90 ms por Bluetooth (protocolo ROGY42) y frena solo si pasan 350 ms sin órdenes.
- Los **2 × TB6612FNG** son los puentes H que dan potencia a los 4 motores.

## 2. Alimentación: batería, BMS, fusible, interruptor y 5 V

![Alimentación](diagramas/2_alimentacion.png)

| Tramo | Conexión |
|---|---|
| Pack 4S Li-ion | 4 celdas en serie · 14,8 V nominal · 16,8 V cargado. |
| Pack → BMS 4S | B− (negativo de la celda 1), B1, B2, B3 (balance entre celdas), B+ (positivo de la celda 4). |
| BMS → fusible → interruptor | Salen P+ y P− (lado protegido). P+ pasa por el interruptor general. El fusible está **previsto** (aún no instalado); su valor se elige con el consumo medido. |
| Interruptor → reductores | +BAT protegido a IN+ de los tres XL4005. P− a IN− de los tres. |
| XL4005 n.º 1 (5 V motores) | OUT+ → VM de TB1 y TB2. |
| XL4005 n.º 2 (5 V control) | OUT+ → VIN/5V del ESP32 por bornera removible, y VCC de los ultrasónicos. |
| XL4005 n.º 3 (5 V servos) | OUT+ → rojo de SV1 y SV2 (reservados). |
| Lógica | 3V3 del ESP32 → VCC de TB1 y TB2. |
| GND común | Todos los OUT−, ESP32, TB6612, sensores y servos. |

**Reglas de seguridad**

- No puentear B− con P−: el BMS corta por P−.
- Los tres OUT+ van separados; solo se unen los negativos.
- Para conectar el USB al ESP32, retirar **solo** el +5 V de VIN/5V (bornera removible) y dejar el GND conectado.
- Si el BMS corta en arranques fuertes: el firmware 4.5.1 limita el PWM al 85 % y sube la potencia en 300 ms.
- Confirmar la serigrafía de los bornes del BMS que se tenga en la mano.
- Condensadores recomendados (instalación aún no confirmada): 470–1000 µF/16 V en 5 V motores junto a los TB6612; 470 µF/16 V en 5 V control cerca del ESP32; 1000 µF/16 V + 100 nF en 5 V servos; 100 nF junto a cada HC-SR04. Los de 16 V solo en ramas de 5 V, **nunca** en la batería.

## 3. Control de motores

![Motores](diagramas/3_motores.png)

Posiciones mirando el robot **desde atrás**. `INVERTIR = {true, true, false, false}` está validado en el robot: no cambiar.

| Motor | Puente | IN1 | IN2 | PWM | Sentido |
|---|---|---|---|---|---|
| M1 delantero derecho | TB1 canal A (AO1/AO2) | GPIO16 | GPIO17 | GPIO25 | invertido |
| M2 delantero izquierdo | TB1 canal B (BO1/BO2) | GPIO18 | GPIO19 | GPIO26 | invertido |
| M3 trasero izquierdo | TB2 canal A (AO1/AO2) | GPIO21 | GPIO22 | GPIO27 | normal |
| M4 trasero derecho | TB2 canal B (BO1/BO2) | GPIO23 | GPIO32 | GPIO33 | normal |
| STBY de TB1 y TB2 | — | GPIO13 | | | BAJO = motores libres |

PWM de 15 kHz y 8 bits. TB6612: 1,2 A continuos y 3,2 A de pico por canal. Cada motor va entre sus dos salidas; ningún cable de motor va a GND. En algunos módulos BO2 aparece antes que BO1: seguir la serigrafía.

## 4. Ultrasónicos y servos (reservados)

![Sensores y servos](diagramas/4_sensores_servos.png)

Están cableados, pero **la app y el firmware 4.5.1 no los usan**. No integrarlos sin decisión del autor.

| Elemento | Pines |
|---|---|
| US1 | TRIG GPIO2 · ECHO GPIO35 por divisor P1 |
| US2 | TRIG GPIO4 · ECHO GPIO34 por divisor P2 |
| US3 | TRIG GPIO14 · ECHO GPIO36 (VP) por divisor P3 |
| SV1 | señal GPIO5 · rojo 5 V servos · GND común |
| SV2 | señal GPIO15 · rojo 5 V servos · GND común |
| Libres | GPIO39 (solo entrada), GPIO12 (strapping, con cuidado) |

**Divisor de ECHO** (uno por sensor): ECHO → 0,9 kΩ + 220 Ω + 220 Ω (1,34 kΩ) → punto P → 1,9 kΩ a GND. Con 5 V en ECHO, P queda en ≈ 2,93 V, seguro para el ESP32. Para comprobarlo sin batería ni USB: ECHO–P 1,34 kΩ · P–GND 1,9 kΩ · ECHO–GND 3,24 kΩ.

**Resistencias de estado de 10 kΩ:** R1 GPIO13 (STBY) a GND, recomendada. R2 GPIO2 a GND, R3 GPIO5 a 3V3, R4 GPIO15 a 3V3, opcionales (nunca a 5 V).
