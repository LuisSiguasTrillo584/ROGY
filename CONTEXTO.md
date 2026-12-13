# Contexto técnico del proyecto · ROGY

Referencia para quien vaya a modificar el código: qué es cada parte, qué no se debe romper y cómo se llegó a la versión actual (**app 4.9.12 · firmware 4.5.1**). Para la historia contada con fotos, ver [docs/HISTORIA.md](docs/HISTORIA.md).

## Qué es ROGY

Robot guía de un proyecto de aula (MVP) de Ingeniería Mecatrónica en UTEC. Lleva a una persona desde un punto de llamada hasta un aula y vuelve a su base. Las pruebas son siempre supervisadas y sin obstáculos en el recorrido.

- **Escenario:** piso de cemento plano. Tramos de unos 30 m. Solo avance, retroceso y giros por ángulo, sin curvas.
- **Presupuesto mínimo:** sin encoders ni sensores de posición (ver [docs/PRESUPUESTO.md](docs/PRESUPUESTO.md)).
- **Fuera de esta versión:** servos (brazos) y ultrasónicos. Están cableados, pero no se usan: sus pines quedan reservados.

## Arquitectura

```
Celular Android (cerebro)  ──Bluetooth clásico SPP, protocolo ROGY42──>  ESP32 (tracción)  ──>  2 × TB6612FNG  ──>  4 motores DC 5 V, ruedas mecanum
  · App Java + WebView (interfaz HTML/JS)                                  · Solo mueve ruedas
  · Rutas, misiones, voz (TTS), rostro animado                             · Vigilancia de 350 ms, freno corto, rampa
  · Giroscopio del celular: rumbo y giros por ángulo
  · Servidor HTTP local :8765 + QR para que el visitante pida la guía
```

**Misión:** BASE → punto de llamada → el visitante confirma el inicio → destino → confirma el fin → BASE. Si cancela o no responde: punto de llamada → BASE.

Las rutas son pasos por **tiempo** (avanzar N s, con «Mantener rumbo» opcional) y **giros por ángulo** medidos con el giroscopio. No hay odometría: la distancia depende del tiempo, la batería y el piso, por eso cada ambiente tiene su calibración.

## Estructura

| Ruta | Contenido |
|---|---|
| `Android/` | Proyecto de Android Studio (abrir **esta** carpeta). Paquete `pe.rogy.control`, applicationId `pe.rogy.control.guia3`, minSdk 26, targetSdk 35, AGP 8.7.3. |
| `Android/app/src/main/java/pe/rogy/control/` | `DirectActivity` (actividad principal y puente con la WebView), `DirectEngine` (secuenciador de pasos), `DirectBluetooth` (protocolo), `MissionController` y `MissionPlan` (misiones), `HeadingAccumulator` / `PhoneOrientation` (rumbo), `HeadingHold` / `WheelMix` (corrección por rueda), `FaultLog` (historial de paradas), `VisitorServer` (HTTP :8765), `RouteBook` / `BookEditor` (guardado), `ExternalLinks` (enlaces permitidos). |
| `Android/app/src/main/assets/` | Interfaz: `index.html`, `app.js`, `app.css`, `croquis-core.js` (lógica pura del croquis), `croquis.js`, `mapa.js`, `acerca.*` y la página del visitante (`visitor.*`). |
| `ESP32/ROGY_Directo_BT/ROGY_Directo_BT.ino` | Firmware de tracción, comentado. |
| `Pruebas/` | Pruebas automáticas: firmware en C++ con dobles de Arduino, lógica Java, integración app↔firmware, croquis (Node) e interfaz (Playwright). `org_json_replica/` permite compilar las pruebas Java fuera de Android. |
| `docs/` | Conexiones, diagramas, presupuesto, bitácora, soporte del celular, capturas, fotos y videos. |
| `ROGY_Lista_Completa_Conexiones.pdf` | Cableado completo: es la fuente de verdad de los pines. |
| `LEEME_PRIMERO.md`, `VALIDACION.md` | Manual de uso y qué se validó. |

La llave de firma **no está en el repositorio**. `build.gradle` la busca en `../../Firma_privada/`. Sin la misma llave, la APK no se instala encima de la anterior y se pierden las rutas guardadas en el celular.

## Hardware y pines (ESP32 DevKit V1)

Motores vistos desde atrás. `INVERTIR = {true, true, false, false}` está **validado en el robot**: no cambiar.

| Motor | IN1 | IN2 | PWM | Notas |
|---|---|---|---|---|
| M1 delantero derecho | 16 | 17 | 25 | invertido |
| M2 delantero izquierdo | 18 | 19 | 26 | invertido |
| M3 trasero izquierdo | 21 | 22 | 27 | |
| M4 trasero derecho | 23 | 32 | 33 | |
| STBY (ambos TB6612) | 13 | | | |

- **Reservados, sin usar:** US1 TRIG 2 / ECHO 35 · US2 TRIG 4 / ECHO 34 · US3 TRIG 14 / ECHO 36 · SV1 GPIO 5 · SV2 GPIO 15.
- **Libres:** GPIO 39 (solo entrada) y GPIO 12 (strapping, usar con cuidado).
- **Alimentación:** pack 4S Li-ion con BMS; motores a 5 V con un XL4005. PWM de 15 kHz y 8 bits. TB6612: 1,2 A continuos y 3,2 A de pico por canal.

Detalle completo y diagramas: [docs/CONEXIONES.md](docs/CONEXIONES.md).

## Protocolo ROGY42 (mantener la compatibilidad)

```
HELLO,<32 hex>,ROGY42          -> READY,ROGY42,<boot>
CMD,<seq>,<dir>,<pwm 0-255>    dir: S F B Q E L R 1-8
VEC,<seq>,<m1>,<m2>,<m3>,<m4>  PWM con signo -255..255 por rueda
STOP
Respuesta: ACK,<seq>,<dir>,<pwm>,<boot>,<m1>,<m2>,<m3>,<m4>
```

- La app envía una orden cada 90 ms. El ESP32 para si pasan 350 ms sin órdenes válidas, si se pierde el Bluetooth o si la secuencia no es creciente.
- Durante el freno, el ESP32 confirma `S` con potencia 0.
- Las apps 4.4 a 4.9 y los firmwares 4.2 a 4.5.1 se entienden entre sí.

## Historial de versiones

**4.4:** funcionó en pruebas, pero un día después las rutas se detenían a mitad de camino. `HeadingAccumulator` elegía **un eje** del celular con la primera lectura; si la app se abría con el celular en la mano, elegía el eje que al montarlo quedaba vertical y la lectura se perdía. Además, el celular no estaba bien fijado.

**4.5 (app y firmware):**
1. Rumbo calculado con la rotación relativa entre lecturas proyectada sobre la vertical real (`D = R·Pᵀ`). No elige ejes y funciona con cualquier montaje. Convención: positivo = giro a la derecha.
2. Tolerancias: lectura del sensor válida hasta 400 ms (antes 200), demora de la app hasta 1 s (antes 0,4), cabeceo inicial en giros de hasta −15° (antes −8°).
3. `FaultLog`: historial de las 40 últimas paradas en Ajustes → Diagnóstico (`fault-log.json`).
4. Firmware: freno corto de 200 ms al parar (`BRAKE_MS`; IN1 = IN2 = ALTO con STBY ALTO y luego salidas libres), rampa de arranque (`RAMP_MS`) y freno durante una inversión en marcha. Con `0` en una constante se desactiva esa función.

**Firmware 4.5.1 (app y protocolo sin cambios):** el BMS 4S cortaba la energía por sobrecorriente a mitad del recorrido.
- `RAMP_MS` pasa de 150 a 300.
- Nuevo `PWM_MAX = 215` (≈ 85 %): tope al PWM real.
- El ACK sigue informando la potencia pedida, así que la app no ve diferencia. Con `PWM_MAX = 255` se quita el tope.
- Giros recomendados al 70–75 %.

**4.6:**
- **Parada rápida** opcional: al terminar un tramo por tiempo manda unos ms en sentido contrario con potencia limitada y luego `S`. Con el firmware 4.5 da unos 80 ms de tiempo muerto, la contramarcha con rampa y el freno corto. Claves en `direct-routes.json`: `quickStop`, `quickStopMs` (100–600, 200), `quickStopPower` (10–60 %, 30). Nunca se aplica en PARAR, en fallos, al perder el Bluetooth ni en giros por ángulo.
- La WebView va dentro de un `FrameLayout` que aplica los bordes de las barras del sistema (targetSdk 35).

**4.6.1:** parada configurable en cada indicación (`stopMode` = `general` / `custom` / `off`). Indicaciones y bloques de misión plegables con resumen. En Independiente, las llamadas se bloquean durante una solicitud y se reabren al volver a BASE.

**4.7 – 4.7.1:** pantalla **Croquis**:
- Ambientes con BASE como ancla, rutas en segundos o metros y calibración por potencia con regresión lineal.
- Trayectos encadenados (Dijkstra) y misiones creadas desde el plano.
- Datos en la clave `croquis` de `direct-routes.json`, guardados con `saveCroquis` sin tocar rutas ni misiones.
- Navegación con dos dedos y avisos de «cambios sin guardar» solo cuando hay cambios reales.

**4.8 – 4.8.3:**
- Rutas, misiones y croquis en un solo libro, separado por ambientes (campo `env`).
- Misiones con nombres libres (≤ 40 caracteres): el punto de llamada es donde ROGY pide la confirmación de inicio.
- Ventanas propias (`appChoice`) en lugar de los avisos nativos.
- Los giros por ángulo ya llegan al ángulo: si el giro no avanza (menos de 1° en 0,5 s), la potencia sube hacia la pedida.

**4.9 – 4.9.12 (versión publicada):**
- Pruebas por tramos en Entrenamiento: llamada, guía o misión completa (`MissionPlan.trial()`).
- Tema crema (marfil, celeste y gris plata).
- Página del visitante con tarjetas de destino y cabecera `Content-Security-Policy`.
- Ejemplo del **piso 6** con 14 destinos, sus regresos y la ruta de cancelación. Velocidad medida: 7 m en 11 s al 75 %.
- **Independiente en horizontal** (Entrenamiento sigue en vertical) y rostro a pantalla completa tras 30 s sin tocar.
- Mapa visual sobre el plano del piso 6 y plano pequeño para los demás ambientes.
- «Qué hace ROGY en cada caso» por misión.
- Aviso de rutas que no llegan a su destino (más de 0,35 m, `GAP_OK`).
- Pantalla «Acerca de ROGY».

## Reglas para modificar el proyecto

- **Seguridad eléctrica primero.** Todo cambio en el firmware debe mantener: vigilancia de 350 ms, paro al perder el Bluetooth, tiempo muerto antes de invertir, freno acotado en tiempo y STBY en BAJO en reposo. Nunca aplicar voltaje en ambos sentidos ni dejar el freno activo de forma indefinida. Los motores son pequeños, de 5 V: no subir la tensión ni quitar los límites.
- **No cambiar el protocolo ROGY42** sin mantener la compatibilidad hacia atrás.
- **No cambiar** `applicationId` ni la configuración de firma.
- **Conservar los datos del usuario:** las claves de `localStorage` (`rogy44_*` a `rogy49_*`) y los archivos `direct-routes.json` (con su clave `croquis`), `fault-log.json` y `audio/` deben seguir siendo compatibles.
- **Estilo del código:** los archivos Java heredados están escritos en líneas largas y compactas. Respetarlo al editar; si conviene reformatear, hacerlo en un commit aparte, sin cambios de lógica.
- **Cada cambio de lógica lleva su prueba** en `Pruebas/`, y todas deben pasar antes de dar algo por terminado.
- **Textos de la interfaz** en español, claros y amables.

## Compilar y probar (Windows)

**APK:** abrir `Android/` en Android Studio (JDK 21) → Build → Generate APKs. Antes de instalar encima, hacer un respaldo ZIP desde la app (Ajustes).

**Firmware:** Arduino IDE 2, placa «ESP32 Dev Module» o «DOIT ESP32 DEVKIT V1» (paquete esp32 de Espressif, núcleo 2.x o 3.x).

**Pruebas:**
```powershell
mkdir build\json; javac -d build\json Pruebas\org_json_replica\*.java; jar cf build\json.jar -C build\json .
python Pruebas\run_tests.py build\json.jar
```

- Las pruebas de firmware se compilan con `g++` o, si no está, con Visual Studio (MSVC): 82 comprobaciones por núcleo.
- La integración app↔firmware (`firmware_bridge.cpp`) solo corre en Linux o MSYS2.
- Interfaz: `python Pruebas\ui49_test.py` y `python Pruebas\ruta_llega_test.py` (Playwright con Edge).

**Pendiente:** `Pruebas/browser_test.py` usa rutas de otro equipo y un selector de la página del visitante que ya no existe.
