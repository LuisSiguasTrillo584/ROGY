# ROGY · Robot guía

<img src="docs/img/rogy.webp" alt="ROGY, el robot guía, con su rostro en el celular" width="320" align="right">

Robot que lleva a una persona desde un punto de llamada hasta un aula y vuelve solo a su base.
Proyecto de aula (MVP) de Ingeniería Mecatrónica en UTEC, hecho con un presupuesto mínimo: **S/ 290.40 en materiales** ([detalle](docs/PRESUPUESTO.md)), reutilizando el chasis y sin encoders ni sensores de posición.

- **El celular es el cerebro:** app Android con rutas, misiones, voz, un rostro animado y el giroscopio para girar por ángulo.
- **El ESP32 solo mueve las ruedas:** 4 motores con ruedas mecanum, por Bluetooth.
- **El visitante pide la guía** escaneando un QR con su propio celular. Todo funciona en la red local, sin internet.

Versión actual: **app 4.9.12 · firmware 4.5.1**.

<br clear="right">

## El problema que resuelve

ROGY nació en UTEC para ayudar a **estudiantes nuevos, profesores y visitantes** que no saben dónde quedan las aulas, los laboratorios o la cafetería. En lugar de preguntar o perderse, la persona llama a ROGY desde su celular y el robot la acompaña hasta el lugar.

## Hacia dónde va

La idea es que ROGY sea un **guía para cualquier edificio**: universidades, hospitales, hoteles y otros lugares donde la gente necesita llegar a un sitio que no conoce.

- **Estudiantes, profesores y visitantes:** aulas, laboratorios, auditorios, salas de presentación y cafeterías.
- **Pacientes o huéspedes:** consultorios, habitaciones y recepción.
- **Personal técnico:** áreas de mantenimiento, tableros eléctricos y centros de control.

Cada edificio se carga como un **ambiente** propio, con su plano, sus rutas y sus destinos.

## Cómo funciona una misión

```
BASE ──► punto de llamada ──► el visitante confirma ──► destino ──► confirma la llegada ──► BASE
                                     │
                                     └── si dice «Ahora no» o no responde ──► BASE
```

Las rutas son pasos por **tiempo** (avanzar N s, con «Mantener rumbo») y **giros por ángulo** medidos con el giroscopio del celular. No hay encoders: la distancia depende del tiempo, la batería y el piso, por eso cada ambiente tiene su calibración.

## Capturas (app 4.9.12)

| Entrenamiento | Misiones de un ambiente | Qué hace ROGY en cada caso |
|---|---|---|
| <img src="docs/img/app_01_entrenamiento.webp" alt="Pantalla de entrenamiento con el rostro y el estado" width="240"> | <img src="docs/img/app_03_misiones.webp" alt="Tarjetas de misiones del piso 6, todas con sus 4 casos listos" width="240"> | <img src="docs/img/app_04_casos.webp" alt="Pasos que sigue ROGY si el visitante acepta, dice que no o no responde" width="240"> |

| Mapa del piso 6 | Mapa de Casa (Pruebas) | Página del visitante |
|---|---|---|
| <img src="docs/img/app_05_mapa_piso6.webp" alt="Mapa del piso 6 con el recorrido hacia un aula" width="240"> | <img src="docs/img/app_06_mapa_casa.webp" alt="Plano pequeño de la casa con su ruta" width="240"> | <img src="docs/img/app_13_visitante_espera.webp" alt="Página del visitante esperando su confirmación" width="240"> |

| Modo independiente (horizontal) | Rostro a pantalla completa |
|---|---|
| <img src="docs/img/app_09_independiente.webp" alt="Modo independiente con el rostro y el botón PARAR" width="420"> | <img src="docs/img/app_10_rostro.webp" alt="Rostro de ROGY a pantalla completa" width="420"> |

Hay más capturas (rutas, ajustes, «Acerca de» y versiones con letra grande) en [`docs/img/`](docs/img/). Se regeneran con `python docs/img/capturar.py`.

## Pruebas reales y avance físico

| Ruta completa hasta M803 | Robot integrado | Placa soldada |
|---|---|---|
| [<img src="docs/videos/prueba-exitosa-ruta-base-usuario-m803.jpg" alt="Video de ROGY recorriendo el pasillo hasta M803" width="200">](docs/videos/prueba-exitosa-ruta-base-usuario-m803.mp4) | <img src="docs/fotos/integracion/integracion-completa-1.jpeg" alt="ROGY armado sobre piso de cemento" width="260"> | <img src="docs/fotos/cableado/placa-perforada-cableado-1.jpeg" alt="Pistas soldadas bajo la placa perforada" width="160"> |

- **[Videos de pruebas](docs/videos/)**: BASE → USUARIO, regreso, calibración y la ruta exitosa hasta el aula M803.
- **[Fotos del avance](docs/fotos/)**: desde la versión con Arduino hasta la integración completa.
- **[Soporte del celular](docs/SOPORTE.md)**: diseño en Fusion, reclinable de 0° a 40°, con su video de armado.
- **[Presupuesto](docs/PRESUPUESTO.md)**: materiales instalados en la v1, con precios (S/ 290.40 sin el celular).
- **[Registro de versiones](CHANGELOG.md)**: el avance de la app, el firmware y el hardware, versión por versión.
- **[Bitácora del proyecto](docs/HISTORIA.md)**: por qué motores DC sin encoders, cómo funciona la parada en inversa, los cortes del BMS, pros y contras, lo aprendido y lo planeado para la próxima versión (motores con encoder).

## Qué trae

- **Rutas, misiones y croquis por ambiente** (por ejemplo «Piso 6» y «Casa (Pruebas)»), con un mapa visual de cada recorrido.
- **Aviso de rutas que no llegan:** la app recorre los pasos en el plano y avisa si una ruta queda a más de 35 cm de su destino.
- **Pruebas por tramos:** solo la llamada, solo la guía o la misión completa.
- **«Qué hace ROGY en cada caso»:** acepta, dice «Ahora no», no responde o nadie confirma la llegada.
- **Parada en inversa:** al terminar un tramo manda una contramarcha breve y frena, para que el robot no siga avanzando por inercia.
- **Seguridad del movimiento:** el ESP32 para si pasan 350 ms sin órdenes o si se pierde el Bluetooth; freno corto, rampa de arranque y tope de potencia del 85 % para que el BMS no corte.
- **Historial de paradas** (Ajustes → Diagnóstico) y respaldo ZIP de todas las rutas.

## Tecnologías

| Parte | Tecnología |
|---|---|
| App (cerebro) | Android en Java, interfaz en HTML, CSS y JavaScript dentro de una WebView, voz (texto a voz) y giroscopio del celular |
| Robot (tracción) | ESP32 programado en C++ con Arduino, Bluetooth clásico (SPP) con protocolo propio ROGY42 |
| Visitante | Servidor web local en el celular (puerto 8765) y código QR, sin internet |
| Electrónica | 2 × TB6612FNG, pack 4S Li-ion con BMS, reductores XL4005, placa perforada soldada |
| Diseño | Autodesk Fusion (soporte del celular) y diagramas de conexión generados con Python |
| Pruebas | Java, C++ (g++ o Visual Studio), Node.js y Python con Playwright |

## Hardware y conexiones

ESP32 DevKit V1 · 2 × TB6612FNG · 4 motores DC de 5 V con ruedas mecanum · pack 4S Li-ion con BMS · 3 reductores XL4005 a 5 V.

| Alimentación | Motores |
|---|---|
| [![Batería, BMS, fusible, interruptor y reductores](docs/diagramas/2_alimentacion.png)](docs/diagramas/2_alimentacion.png) | [![ESP32, TB6612 y motores](docs/diagramas/3_motores.png)](docs/diagramas/3_motores.png) |

Todas las tablas de pines, las reglas de seguridad eléctrica y los diagramas están en **[docs/CONEXIONES.md](docs/CONEXIONES.md)**.

## Estructura

| Carpeta | Contenido |
|---|---|
| `Android/` | App (abrir esta carpeta en Android Studio). Java + WebView; la interfaz está en `app/src/main/assets/`. |
| `ESP32/ROGY_Directo_BT/` | Firmware de tracción (Arduino IDE 2). |
| `Pruebas/` | Pruebas automáticas: firmware, lógica Java, mapa y croquis, interfaz en el navegador. |
| `docs/` | [Conexiones](docs/CONEXIONES.md), [bitácora](docs/HISTORIA.md), diagramas, capturas, [fotos](docs/fotos/) y [videos](docs/videos/). |
| `Demo_Croquis/` | Primera demo del croquis (referencia). |
| `LEEME_PRIMERO.md` | Manual de uso paso a paso. |
| `VALIDACION.md` | Qué se probó y cómo. |
| `CHANGELOG.md` | Registro de versiones: cómo avanzó ROGY, versión por versión. |
| `CONTEXTO.md` | Contexto técnico para modificar el código: pines, protocolo, historial de versiones y reglas. |

## Instalar y ejecutar

**Usar la app:** descarga `ROGY_4.9.12.apk` desde [Releases](https://github.com/LuisSiguasTrillo584/ROGY/releases) e instálala en un celular con Android 8.0 o superior. Con el robot encendido, conéctate desde la app por Bluetooth. El manual paso a paso está en [LEEME_PRIMERO.md](LEEME_PRIMERO.md).

**Compilar la app:** abrir `Android/` en Android Studio (JDK 21) → Build → Generate APKs.

> La llave de firma **no está en el repositorio** (a propósito). Sin ella, `build.gradle` no encuentra `Firma_privada/`: para compilar tu propia copia, crea tu llave o quita el bloque `signingConfigs` en tu copia. Una APK firmada con otra llave no se instala encima de la original.

**Firmware:** Arduino IDE 2, placa «ESP32 Dev Module» o «DOIT ESP32 DEVKIT V1» (paquete esp32 de Espressif 2.x o 3.x).

## Pruebas

```powershell
mkdir build\json; javac -d build\json Pruebas\org_json_replica\*.java; jar cf build\json.jar -C build\json .
python Pruebas\run_tests.py build\json.jar
```

- Firmware: 82 comprobaciones por núcleo (2.x y 3.x). En Windows se compila con Visual Studio (MSVC) si no hay `g++`.
- Lógica Java, rumbo, misiones y la versión 4.9.
- Interfaz con Playwright y Edge: `python Pruebas\ui49_test.py` y `python Pruebas\ruta_llega_test.py`.
- La integración app ↔ firmware (`firmware_bridge.cpp`) solo corre en Linux o MSYS2.

## Estado actual y próximos pasos

**Estado:** prototipo funcional (app 4.9.12 · firmware 4.5.1). Recorrió con éxito la ruta BASE → punto de llamada → aula M803 en los pasillos de UTEC ([video](docs/videos/prueba-exitosa-ruta-base-usuario-m803.mp4)). Las pruebas son siempre acompañadas.

**Próximos pasos:**
- Motores con encoder, para medir la distancia real en vez de calibrar por tiempo.
- Imprimir y montar el soporte del celular ya diseñado.
- Instalar el fusible previsto y medir la carga de la batería del robot.
- Activar los sensores ultrasónicos ya cableados, para frenar ante obstáculos.

## Equipo

ROGY nació en el curso **Proyectos Interdisciplinarios III** de UTEC. Fue un trabajo en equipo: todos participamos en los informes y las presentaciones del curso, y cada integrante aportó desde su área.

| Integrante | Rol | Aportes |
|---|---|---|
| **Luis Enrique Siguas Trillo**<br>[@LuisSiguasTrillo584](https://github.com/LuisSiguasTrillo584) | Líder del proyecto y desarrollo técnico | App Android · firmware del ESP32 · electrónica y cableado · soporte del celular en Fusion · diagnóstico de fallas · pruebas en campo · documentación técnica |
| **César Arias Vergara** | Diseño e impresión 3D | Piezas complementarias impresas en el laboratorio de UTEC para la presentación de la primera versión · ilustraciones y propuestas del soporte del celular |
| **Piero Cerron Mancilla** | Electrónica y pruebas | Soldadura de la placa · pruebas de funcionamiento · diagnóstico de fallas de la placa |
| **José Guerrero Cueva**<br>[@josegc02](https://github.com/josegc02) | Software y pruebas | Códigos de prueba de las ruedas · diagnóstico de fallas en el código y la placa · propuestas de mejora |
| **Nelson Mendoza Mamani** | Investigación con usuarios y pruebas | Entrevistas con usuarios · pruebas de funcionamiento · diagnóstico de fallas de la placa |

Gracias a quienes respondieron las encuestas y acompañaron las pruebas en el campus.

## Privacidad

La app no tiene publicidad ni rastreo. La página del visitante se sirve desde el propio celular en la red local, y ningún dato sale de esa red.

## Licencia

Código libre bajo [licencia MIT](LICENSE) © 2026 Luis Enrique Siguas Trillo.
La tipografía Playfair Display va con su licencia OFL en `Android/app/src/main/assets/fuentes/`.
