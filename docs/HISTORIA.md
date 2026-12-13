# Bitácora de ROGY: decisiones, problemas y aprendizajes

Este documento cuenta cómo se llegó a la versión actual (app 4.9.12 · firmware 4.5.1): qué se decidió y por qué, qué falló, cómo se resolvió y qué se aprendió. Las fotos y videos citados están en [`fotos/`](fotos/) y [`videos/`](videos/).

## 1. Punto de partida y restricciones

- **Origen:** idea presentada en el curso Proyectos Interdisciplinarios III (UTEC) y desarrollada en equipo. Ver los aportes de cada integrante en [Equipo](../README.md#equipo).
- **Objetivo (MVP de aula):** guiar a una persona desde un punto de llamada (el ascensor) hasta un aula y volver solo a la base.
- **Presupuesto mínimo (S/ 290.40 en materiales, ver [PRESUPUESTO.md](PRESUPUESTO.md)):** se reutilizó el chasis, se usaron **motores DC simples, sin encoders**, y un celular Android propio como cerebro.
- **Pruebas supervisadas**, en piso de cemento plano y sin obstáculos en el recorrido.

## 2. Evolución del hardware

| Etapa | Qué se hizo | Evidencia |
|---|---|---|
| Versión 1 · Arduino | Arduino Uno con un shield de motores y celdas 18650. Sirvió para mover las cuatro ruedas por primera vez. | [v1-arduino-shield](fotos/integracion/v1-arduino-shield.jpeg) |
| Versión 2 · ESP32 | Cambio a ESP32 (Bluetooth integrado) y dos TB6612 en placa perforada. Tres reductores XL4005 dentro del chasis: uno para cada rama de 5 V. | [v2-esp32-reductores](fotos/integracion/v2-esp32-reductores.jpeg), [con batería](fotos/integracion/v2-esp32-reductores-bateria.jpeg) |
| Placa soldada | Pistas de cable esmaltado por debajo de la placa perforada, con los divisores de los ultrasónicos y el GND común. | [cableado 1](fotos/cableado/placa-perforada-cableado-1.jpeg), [cableado 2](fotos/cableado/placa-perforada-cableado-2.jpeg) |
| Versión 3 · pack 4S | Pack de 4 celdas en serie con BMS 4S, bornera para el ESP32 y cables de motor recubiertos. | [v3-esp32-tb6612-bms](fotos/integracion/v3-esp32-tb6612-bms.jpeg) |
| Sensores y servos | Se montaron 3 HC-SR04 en un parachoques impreso y 2 servos MG90S. Están cableados, pero **quedaron fuera de esta versión** para cerrar primero el guiado. | [vista superior](fotos/integracion/sensores-servos-vista-superior.jpeg), [vista lateral](fotos/integracion/sensores-servos-vista-lateral.jpeg) |
| Soporte del celular | Soporte reclinable de 0° a 40° diseñado en Fusion, para llevar el celular en horizontal. Tornillería comercial y sin pegamento. | [SOPORTE.md](SOPORTE.md), [video](videos/soporte-celular-armado.mp4) |
| Integración completa | Robot armado probado en un piso de cemento. | [integración 1](fotos/integracion/integracion-completa-1.jpeg), [integración 2](fotos/integracion/integracion-completa-2.jpeg) |

## 3. Evolución del software

- **Versión anterior con central en laptop:** una laptop servía la consola «Enséñale el camino» (`localhost:8765`), y el celular hacía de rostro y cámara. Ver [celular](fotos/integracion/version-anterior-app-celular.jpeg) y [laptop](fotos/integracion/version-anterior-central-laptop.jpeg).
- **Versión «Directo» (4.x, la actual):** el celular es el único cerebro. Guarda las rutas, habla, muestra el rostro, mide los giros con su giroscopio y sirve la página del visitante. Ya no hace falta la laptop.

### Mejoras de la app por versión

La versión publicada es la **4.9.12**: la primera versión pública, que reúne todas estas mejoras.

| Versión | Mejora principal |
|---|---|
| 4.5 | Rumbo calculado sin elegir un eje del celular: funciona con cualquier montaje. Más tolerancia del sensor. Historial de paradas (Ajustes → Diagnóstico). |
| 4.6 | **Parada rápida**: contramarcha breve al terminar un tramo, para que no siga avanzando por inercia. Barras del sistema y letrero corregidos. |
| 4.6.1 | Parada configurable en cada indicación. Pasos y misiones plegables con resumen. |
| 4.7 – 4.7.1 | Pantalla **Croquis**: plano con rutas en segundos o metros, calibración por potencia y misiones creadas desde el plano. Navegación con dos dedos. |
| 4.8 | Rutas, misiones y croquis en **un solo libro, separado por ambientes**. |
| 4.8.1 – 4.8.2 | Misiones con nombres libres («Usuario casa», «Baño»). Ventanas propias en lugar de los avisos del sistema. |
| 4.8.3 | Los giros por ángulo ya llegan al ángulo pedido: si el giro se traba, la potencia sube sola. |
| 4.9 | Pruebas por tramos (llamada, guía o misión completa). Tema crema. Página del visitante e ícono nuevos. |
| 4.9.2 – 4.9.3 | Ejemplo del **piso 6** con 14 destinos y sus regresos. Modo Independiente en horizontal. Rostro a pantalla completa tras 30 s sin tocar. |
| 4.9.4 – 4.9.8 | Mapa visual sobre el plano real del piso 6. Arreglos del horizontal en el Galaxy A34 (zoom de la WebView, bordes de la pantalla). |
| 4.9.9 – 4.9.11 | «Qué hace ROGY en cada caso» por misión. Mapa por ambiente (incluido Casa). **Aviso automático de rutas que no llegan a su destino.** |

## 4. Decisiones de diseño, con sus pros y contras

### Motores DC simples, sin encoders (por presupuesto)

| A favor | En contra |
|---|---|
| Costo cero: venían con el chasis. | Sin encoders no se mide cuánto giró cada rueda. Las rutas se programan por **tiempo**, así que la distancia real cambia con la carga de la batería, el piso y el peso. |
| Control muy simple: dirección más PWM. | Cada ambiente necesita su propia calibración, por ejemplo 7 m en 11 s al 75 % en el piso 6. |
| | El robot puede desviarse un poco en tramos largos. Se compensa con «Mantener rumbo», que usa el giroscopio del celular. |

### Parada en inversa («parada en seco»)

Al cortar la potencia, el robot seguía avanzando unos centímetros por inercia. Ahora frena en tres pasos:
1. **Firmware 4.5:** freno corto de 200 ms (las dos entradas en ALTO) y luego libera las salidas.
2. **App 4.6, «Parada rápida»:** al terminar un tramo por tiempo, manda unos 100–600 ms de **marcha contraria** con potencia limitada (10–60 %) y después la orden de parar.
3. Resultado con el firmware 4.5: unos 80 ms de tiempo muerto, la contramarcha con rampa y el freno corto. Así se detiene casi en seco.

Nunca se usa en el botón PARAR, en fallos, al perder el Bluetooth ni en los giros por ángulo. Se puede apagar o ajustar en cada indicación.

### El celular como cerebro

| A favor | En contra |
|---|---|
| Giroscopio, pantalla, voz y Wi-Fi gratis, ya incluidos. | Si el celular no está bien fijado, el rumbo se pierde (pasó en 4.4). |
| El rostro y el letrero hacen al robot amable con el visitante. | Depende de la batería del celular y de las particularidades de Android (orientación, zoom, barras del sistema). |

### Ruedas mecanum

| A favor | En contra |
|---|---|
| Puede desplazarse de lado y girar sobre su eje. | Patinan más que una rueda normal, así que la distancia por tiempo es menos exacta. Necesitan más corriente al arrancar. |

## 5. Percances y cómo se resolvieron

### El BMS cortaba toda la energía a mitad del recorrido

- **Síntoma:** el robot se apagaba de golpe durante una ruta.
- **Causa:** al arrancar o invertir, los cuatro motores piden un **pico de corriente** grande al mismo tiempo. El BMS 4S lo toma como sobrecorriente y corta. Esos picos también hacen bajar y subir de golpe el voltaje de las ramas de 5 V.
- **Solución (firmware 4.5.1):**
  - Rampa de arranque más lenta (150 → 300 ms).
  - Tope de potencia real del 85 % (`PWM_MAX = 215`).
  - Desde el firmware 4.5, al invertir en marcha frena en lugar de pasar de golpe al otro sentido.
  - Recomendaciones: giros al 70–75 %, condensadores en cada rama de 5 V (ver [CONEXIONES.md](CONEXIONES.md)) y ramas de 5 V separadas con GND común.
- **Pendiente:** confirmar en el robot que los condensadores recomendados están instalados.

### Las rutas se detenían a mitad de camino (4.4)

- **Causa:** el cálculo del rumbo elegía **un eje** del celular con la primera lectura. Si la app se abría con el celular en la mano, elegía un eje que al montarlo quedaba vertical, y la lectura se perdía.
- **Solución (4.5):** el rumbo se calcula con la rotación real proyectada sobre la vertical, sin elegir ejes. Además se fijó mejor el celular.

### Los giros no llegaban al ángulo (4.8.3)

Al final del giro la app bajaba la potencia al 40 %. Con la rampa y el tope del 85 % eso no alcanzaba para mover las mecanum. Ahora, si el giro se traba, la potencia sube sola hasta la pedida.

### Rutas que «casi» llegan (4.9.11)

En Casa, la ruta de regreso se quedaba a unos 0,76 m de BASE. Ahora la app recorre cada ruta sobre el plano y avisa si queda a más de 35 cm de su destino.

## 6. Lo que se aprendió

1. **Sin encoders, todo es calibración:** medir la velocidad real en cada piso, con la batería cargada, y anotarla.
2. **La energía primero:** separar las ramas de 5 V, unir solo los negativos y arrancar con rampa evita apagones del BMS.
3. **El montaje del celular es parte del sensor:** si se mueve, el giroscopio miente.
4. **Frenar es tan importante como avanzar:** sin freno ni contramarcha, la inercia arruina la precisión de cada tramo.
5. **Probar por partes:** llamada, guía y misión completa por separado aíslan los errores más rápido.
6. **Pruebas automáticas:** encontraron errores antes de llegar al robot, como un nombre de calibración demasiado largo o una ruta que no llegaba.
7. **Documentar el cableado** con una sola fuente de verdad (el PDF y estos diagramas) evita conectar de memoria.

## 7. Próxima versión (planeado)

- **Motores con encoder:** medir la distancia real de cada rueda en lugar de usar el tiempo. Eso permite tramos en metros exactos, menos calibración y corregir el patinaje.
- Otras ideas posibles, sin decisión aún:
  - Activar los ultrasónicos ya cableados para frenar ante un obstáculo.
  - Medir la batería del robot.
  - Imprimir y montar el soporte del celular ya diseñado (ver [SOPORTE.md](SOPORTE.md)).

## 8. Pruebas en video

| Video | Duración | Qué muestra |
|---|---|---|
| [prueba-base-a-usuario.mp4](videos/prueba-base-a-usuario.mp4) | 15 s | Tramo BASE → punto de llamada (ascensor). |
| [prueba-usuario-a-base.mp4](videos/prueba-usuario-a-base.mp4) | 18 s | Regreso del punto de llamada a BASE. |
| [calibracion-ruta-base-usuario-m803.mp4](videos/calibracion-ruta-base-usuario-m803.mp4) | 1 min 7 s | Calibración de la ruta BASE → USUARIO → M803. |
| [soporte-celular-armado.mp4](videos/soporte-celular-armado.mp4) | 18 s | Diseño del soporte del celular en Fusion: armado paso a paso. |
| [prueba-exitosa-ruta-base-usuario-m803.mp4](videos/prueba-exitosa-ruta-base-usuario-m803.mp4) | 1 min 17 s | Ruta completa BASE → USUARIO → aula M803, guiando por el pasillo. |
