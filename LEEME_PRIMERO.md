# ROGY Directo 4.5

**Actualización desde 4.2 / 4.3 / 4.4:** instala la APK nueva **sin desinstalar** la anterior: conserva rutas, misiones, voz, calibraciones y audios (misma firma y mismo paquete). **Vuelve a cargar el firmware** `ESP32/ROGY_Directo_BT/ROGY_Directo_BT.ino`: es el que trae el freno corto y el arranque suave. El protocolo sigue siendo **ROGY42**, así que la app 4.5 también funciona con el firmware 4.2 (sin freno) y la app 4.4 con el firmware 4.5.

## Firmware 4.5.1 (corte de energía por el BMS)

**Síntoma.** A mitad de recorrido se apagaba todo: el ESP32 y el LED del XL4005. Solo volvía al apagar y encender el interruptor. Era el BMS del pack 4S cortando por sobrecorriente en los picos (arranques a 100 %, inversiones, giros con las cuatro ruedas).

**Qué cambió (solo firmware; la app y el protocolo ROGY42 no cambian):**

| Cambio | Antes (4.5) | Ahora (4.5.1) | Efecto |
|---|---|---|---|
| Tope de PWM real (`PWM_MAX`) | 255 | **215** (≈ 85 %) | Ninguna rueda recibe más de 215, aunque la app pida 255. Baja el pico y la corriente sostenida. |
| Rampa de arranque (`RAMP_MS`) | 150 ms | **300 ms** | El PWM sube la mitad de rápido: menor pico al arrancar. |

- El ACK sigue confirmando la potencia **pedida**. Si pides 100 %, la app muestra 100 %, aunque la rueda recibe ≈ 85 %. La app no nota diferencia.
- No cambian la vigilancia de 350 ms, el tiempo muerto de 80 ms, el freno corto de 200 ms, los pines ni `INVERTIR`.
- Bajar la potencia sigue siendo inmediato; solo las subidas pasan por la rampa.

**Qué tienes que hacer en la app:**
1. **Giros al 70–75 % de potencia.** Un giro mueve las cuatro ruedas a la vez con mucho esfuerzo lateral de las mecanum: es donde más corriente se pide.
2. **Recalibra los tramos.** Con el tope y la rampa más lenta, ROGY recorre menos distancia en el mismo tiempo. Repite la calibración de los tramos de 30 m y de los giros por tiempo.
3. **Recalibra la parada rápida** (app 4.6). La contramarcha también sube con la rampa de 300 ms, así que frena un poco menos con el mismo tiempo. Si hace falta, súbela de 50 en 50 ms.
4. **«Mantener rumbo» a potencias altas.** Por encima de ≈ 75 %, el tope recorta la rueda que corrige más rápido y la corrección pierde fuerza. Usa 70–75 % en esos tramos.

**Quitar el tope.** En el sketch, pon `const int PWM_MAX = 255;` y vuelve a cargarlo. Para la rampa de antes, pon `RAMP_MS = 150`. Hazlo solo si el BMS ya no corta (por ejemplo, con un pack o un BMS de mayor corriente).

**Comprobar la versión cargada:** en el Monitor Serie (115200 baudios), al reiniciar debe aparecer `ROGY DIRECTO 4.5.1 listo...`.

## Qué cambia en 4.5

| Cambio | Dónde | Efecto |
|---|---|---|
| **Rumbo independiente del montaje** | App | Corrige "un día funciona y al otro se detiene": 4.4 elegía un eje del celular con la primera lectura y, si la app se abría con el celular en la mano, podía perder la lectura al montarlo. 4.5 mide el giro sobre la vertical real, a cualquier inclinación (90°–120° recomendado). |
| **Freno corto al parar** | Firmware | Al terminar cada avance o giro, IN1 = IN2 = ALTO durante 200 ms: el motor se frena con su propia fuerza contraelectromotriz y luego queda libre. No invierte el sentido. Menos rodadura por inercia y menos sobregiro. |
| **Arranque suave** | Firmware | El PWM sube de 0 al valor pedido en 150 ms. Menor pico de corriente, menos patinaje de las mecanum y menos tirón sobre el celular. |
| **Inversión protegida** | Firmware | Si una rueda cambia de sentido en marcha, se frena durante el tiempo muerto de 80 ms en lugar de girar libre: menor corriente de inversión en el TB6612. |
| **Tolerancias revisadas** | App | Lectura del giroscopio válida hasta 0,4 s (antes 0,2 s); demora de la app hasta 1 s (antes 0,4 s; el ESP32 sigue parando solo a los 350 ms sin órdenes); un cabeceo de hasta 15° al iniciar un giro ya no se toma como "giro al revés" (antes 8°). |
| **Historial de paradas** | App · Ajustes | Cada ruta que se detiene queda registrada con hora, ruta, paso, motivo y estado del giroscopio/Bluetooth. Se conserva al cerrar la app (40 últimas). |
| **Interfaz industrial** | App | Consola de acero con amarillo de señalización; PARAR como seta de emergencia. Sin cambios de funciones ni de ubicación de botones. |

**Seguridad eléctrica.** La corriente de frenado la genera solo el motor mientras gira, así que no supera la corriente de arranque a 5 V y se extingue al detenerse; el TB6612FNG la soporta (1,2 A continuos / 3,2 A pico por canal). En freno corto los transistores superiores están apagados: no hay camino directo de VM a GND. El freno está acotado a 200 ms y después STBY vuelve a BAJO. Si se pierde Bluetooth o vence la vigilancia, también frena y luego desconecta. Para desactivar freno o rampa, pon `BRAKE_MS = 0` o `RAMP_MS = 0` al inicio del sketch.

**Calibración.** El freno reduce unos centímetros la rodadura final y la rampa resta una fracción de segundo de avance en cada arranque. Repite la calibración de tus tramos (en especial los de 30 m) con el firmware 4.5 cargado.

## Compilar la APK (Android Studio, Windows)

1. Abre la carpeta `Android/` en Android Studio y espera la sincronización de Gradle.
2. Menú **Build → Build App Bundle(s) / APK(s) → Build APK(s)**, o en la terminal: `gradlew.bat assembleDebug`.
3. La APK queda en `Android/app/build/outputs/apk/debug/app-debug.apk`. Se firma con `Firma_privada/` (la misma clave de 4.2–4.4), por eso se instala encima sin perder datos. No muevas ni borres esa carpeta.
4. Instálala con un cable USB (botón Run ▶ con el celular en modo depuración) o copiando el archivo al celular.

## Empezar

1. Carga `ESP32/ROGY_Directo_BT/ROGY_Directo_BT.ino` con Arduino IDE y el paquete de placas **esp32 de Espressif**. Selecciona **DOIT ESP32 DEVKIT V1** o **ESP32 Dev Module**, para el ESP32 original con Bluetooth clásico. Este programa no sirve para ESP32-C3/S3.
2. Mantén el cableado del PDF incluido. Este firmware reemplaza al anterior; la app nueva no usa el protocolo de la antigua central ni el firmware4.0/4.1. No inicializa servos ni ultrasónicos; puedes dejarlos fuera de esta prueba.
3. Instala la APK 4.5 compilada sobre la versión anterior en el celular Android (8.0 o posterior), sin desinstalar: conserva sus rutas, misiones, audios y ajustes. Las bibliotecas de la antigua central3.x no se convierten automáticamente; conserva sus exportaciones aparte.
4. En Ajustes de Android → Bluetooth, vincula **ROGY_DIRECTO_BT**. Mantén Android System WebView actualizado. Abre la app, pulsa **Conectar ESP32**, permite Dispositivos cercanos si Android lo solicita y elige el ESP32 vinculado. La app solo enumera equipos ya vinculados.
5. **Monta el celular en el soporte antes de abrir la app** (en 4.5 ya no es obligatorio, pero es buena práctica) y prueba primero **una rueda por vez**, con las ruedas levantadas y potencia moderada. Verifica M1–M4 y el sentido de avance. Luego prueba el avance y los giros con el robot acompañado.
6. Edita las rutas de ejemplo y guarda. Son marcadores de **1 segundo**, no un recorrido real calibrado. Las misiones A601/A602 empiezan deshabilitadas.

## Entrenamiento

- Crea, renombra o elimina rutas. Configura origen y destino. Para misiones, usa exactamente **BASE**, **USUARIO** y el aula, por ejemplo **A601**.
- Agrega y ordena indicaciones: avance/reversa/lateral, giro, espera, rostro/letrero, texto hablado, archivo de audio y prueba individual de rueda.
- **Probar** ejecuta solo la indicación de esa fila y se detiene; no ejecuta las siguientes ni el mensaje final. Puedes empezar por cualquier fila.
- **Simular** muestra la secuencia sin enviar movimiento al ESP32. Está identificada con una banda visible. Es útil para gestos, tiempos y voz, pero no calibra físicamente la ruta.
- **Ejecutar ruta completa** recorre todas las indicaciones y el mensaje final opcional. No salta por sí sola a otra ruta en Entrenamiento.
- Para cada ruta configura gesto, color, mensaje de franja inferior, destino destacado y subtítulo. En cada indicación puedes heredar esos valores o cambiarlos. `{destino}` se sustituye por el aula de la misión; en una prueba de ruta se usa su destino.
- Una indicación **Decir** reproduce la voz instalada de Android y anima la boca. **Audio importado** copia un MP3/WAV/OGG/M4A/AAC, hasta 10 MB, a la app y anima la boca durante su reproducción. Pulsa **Recortar y escuchar** para elegir inicio y fin en segundos o con los deslizadores, escuchar el fragmento y guardar el intervalo en la indicación (hasta 300 s). El original se conserva; no se genera otro MP3. El recorte se lleva junto al respaldo. La duración máxima del paso puede cortar antes un audio largo. La precisión audible del punto de corte depende del formato y de MediaPlayer.
- En Ajustes puedes escoger motor y voz en español, escuchar una muestra y cambiar ritmo y tono. Las voces marcadas Internet requieren conexión; las disponibles dependen del motor del celular. **Voces de Android** abre sus ajustes para descargar o cambiar voces. El nombre escrito sigue siendo ROGY; para la síntesis se sustituye por la pronunciación editable **Rogui**. Al confirmar la conexión Bluetooth suena una señal breve original, desactivable en Ajustes.
- Si Android no tiene una voz española disponible, instala o descarga la voz desde sus ajustes de texto a voz. La app muestra el texto cuando la voz no está disponible.
- Pulsa Guardar para confirmar el registro en el celular. La edición temporal de cada ruta/misión se recupera si recargas la interfaz; conserva el aviso CAMBIOS SIN GUARDAR hasta que el guardado nativo termine. Cambiar de ruta o misión conserva esas ediciones temporales. Estas ediciones aún no guardadas no entran en un respaldo. Exportar/importar JSON respalda rutas, misiones y presentaciones. **El JSON no contiene los binarios de audio**. Para trasladar todo, guarda primero los cambios y usa **Enviar respaldo a otro celular** (abre el selector de apps de Android) o **Guardar respaldo con audios · ZIP**. En el otro celular instala ROGY y pulsa **Importar JSON o respaldo ZIP**. Se importan rutas, misiones, tiempos, potencias, gestos, voz y archivos de audio con sus recortes. El archivo es un ZIP portable, de hasta 100 MB, sin cuentas ni servidor. Una voz que no exista en el nuevo equipo usará la predeterminada; podrás elegir otra. Los tiempos se conservan, aunque el cambio de peso, alimentación o montaje puede exigir un ajuste físico corto. No desinstales ni borres los datos de la app sin respaldo.

## Nuevo en4.4: guardar y probar una solicitud desde ROGY

- **Nueva ruta / Nueva misión** abre un formulario dentro de la app. Al pulsar Crear se guarda inmediatamente con un identificador propio, aparece en la lista y se conserva al volver a abrir. Una misión tiene nombre y aula separados; puedes empezar un borrador sin aula.
- Puedes tener varios borradores para A601. Solo una misión habilitada puede recibir llamadas para esa aula. Al habilitar una nueva, la anterior se deshabilita y se informa del cambio.
- **Guardar misión** conserva listas incompletas como borrador y explica qué ruta/confirmación falta. Si marcaste Habilitada pero la secuencia aún no está completa, se guarda deshabilitada: no se pierde el trabajo y no puede atender visitantes hasta completarse. Un tiempo inválido o una potencia fuera de rango sigue rechazándose, conservando la edición en pantalla.
- GUARDADO solo aparece al recibir la confirmación del almacenamiento nativo. El mensaje de error permanece visible, sin desaparecer por las actualizaciones de estado.
- Una misión real interrumpida queda reservada para revisión, pero sus motores detenidos ya no impiden editar y guardar. Esa reserva solo se libera para nuevas solicitudes reales al confirmar físicamente BASE en Independiente.

### Probar tramo por tramo

En **Entrenamiento → Misiones**, cada bloque de ruta tiene **Simular tramo** y **Probar tramo con ESP32**. Ejecutan toda esa ruta guardada y terminan; no arrancan el resto de la misión ni requieren que toda la misión esté completa. Para probar una sola indicación usa los botones de cada fila en **Rutas**. PARAR permite terminar cualquier prueba. Los dos tipos de prueba se excluyen entre sí: termina la prueba actual antes de iniciar otra.

### Simular el caso completo de un visitante

1. En **Entrenamiento → Misiones**, selecciona la misión y comprueba sus rutas guardadas: BASE → USUARIO; confirmar inicio; USUARIO → A601; confirmar finalización; A601 → BASE. La lista alternativa debe unir USUARIO → BASE. Puedes probar una misión completa aunque siga como borrador y no esté habilitada para visitantes.
2. En **Laboratorio / Solicitud de visitante**, deja **Simular sin motores** y **Esperar Siguiente tramo entre rutas**. Pulsa **Simular solicitud de ayuda**. No requiere Bluetooth, QR, Internet ni segundo celular. La simulación nunca manda órdenes de movimiento al ESP32.
3. Se ejecuta BASE → USUARIO. Puedes esperar su duración o usar **Dar tramo por terminado · simulación** para comprobar la lógica más rápido. Este botón omite el resto de ese tramo únicamente en simulación, incluidos sus audios/mensaje final pendientes. No está disponible en pruebas reales y no sirve para calibrar distancias.
4. Al llegar, pulsa **Confirmar inicio de guía**. Quedará preparado USUARIO → A601. Pulsa **Ejecutar siguiente tramo** para iniciarlo; el carrito permanece detenido hasta ese momento cuando activaste la pausa entre rutas.
5. Tras llegar al aula, pulsa **Confirmar finalización de guía**, luego **Ejecutar siguiente tramo** para A601 → BASE. La prueba solo se declara completada al finalizar el regreso.
6. Repite el caso usando **Cancelar solicitud de prueba** al llegar a USUARIO: se elige la lista alternativa USUARIO → BASE. También puedes usar **Vencer espera ahora** para comprobar el vencimiento sin esperar los segundos configurados. Este botón adelanta la espera de confirmación/pausa, no un movimiento real.
7. Para ensayar los movimientos, cambia a **Prueba real con ESP32**, conecta Bluetooth y confirma que el robot está físicamente en BASE. Se siguen usando las confirmaciones locales del laboratorio, sin otro celular. Respeta los tiempos reales; no permite dar un tramo real por terminado artificialmente. Si quieres ejecutar todas las rutas consecutivamente, desmarca Esperar Siguiente tramo.
8. **Terminar prueba y detener motores** cierra la solicitud local y permite editar/guardar enseguida. PARAR, perder Bluetooth en prueba real, cambiar de modo o salir de la app también la detienen. Una prueba local interrumpida no se reanuda ni reserva una solicitud de visitante real. Si existía antes una misión real pendiente de revisión, su reserva sigue intacta.

La pantalla permanece despierta durante la prueba local, incluidas confirmaciones y pausas entre tramos. Para el funcionamiento final con otro usuario se mantiene Independiente y su QR local. El laboratorio utiliza el mismo controlador de misiones y secuenciador de rutas, con una solicitud separada de las solicitudes reales.

## Potencia y giros

**100 % corresponde a PWM 255**, no a una velocidad medida. La velocidad y distancia reales dependen de alimentación, suelo, carga y deslizamiento de las ruedas mecanum.

- Giro **por ángulo del celular**: toma el ángulo al entrar en esa indicación y busca el cambio relativo solicitado, positivo a la derecha, negativo a la izquierda. Necesita el celular firmemente sujeto al chasis y lecturas recientes del sensor. Puedes invertir el signo en Ajustes si el montaje lo requiere. Reduce la potencia al acercarse al objetivo; una potencia demasiado baja puede no vencer el rozamiento. El margen de control es 3°, pero eso **no certifica una precisión física de ±3°**. Comprueba el resultado real y calibra.
- Giro **por tiempo**: configura su sentido, potencia y **Duración del giro · segundos**. No consulta ni espera lecturas del giroscopio y no multiplica el tiempo por el ángulo. Usa un temporizador continuo del celular que empieza al recibir la primera confirmación de giro aplicado del ESP32. La latencia de Bluetooth, el periodo de actualización y la inercia siguen existiendo; los segundos no garantizan un número de grados. PARAR, pérdida de Bluetooth o salida de la app sí detienen el giro. Las instrucciones antiguas que usaban segundos por 90° se convierten al tiempo total equivalente, conservando el comportamiento anterior hasta que las edites.
- Avance y desplazamiento lateral se ejecutan por tiempo. Puedes activar la corrección de rumbo por giroscopio en cada indicación de movimiento; los giros por tiempo siguen funcionando sin giroscopio. No hay encoders, cámara, localización ni medición de metros en esta versión.
- El tiempo de movimiento cuenta cuando el ESP32 confirma el comando aplicado. El temporizado y el paro tienen latencia; no sustituyen la medición de distancia. Con el firmware 4.5, el paro aplica freno corto durante 200 ms y luego deshabilita STBY; no invierte motores para frenar. Con el firmware 4.2 deja rodar por inercia.

## Mantener rumbo mientras avanza

En cada indicación **Avanzar / desplazar** aparece **Mantener rumbo con giroscopio**. Las instrucciones existentes y nuevas empiezan con esta opción desactivada. Para probarla:

1. Carga el firmware 4.5 y conecta la app. Sujeta el celular verticalmente al chasis; no debe moverse respecto al robot.
2. Abre una indicación de avance, activa la casilla y deja al principio los valores predeterminados: intensidad1 y límite12. Son valores iniciales para probar, **no una calibración física de tu robot**.
3. Guarda y usa **Probar** para ejecutar solo ese paso, en una zona despejada y acompañado. Primero comprueba con una prueba breve que la corrección reduce el desvío. Una prueba en simulación no verifica el montaje ni el sentido físico de ruedas.
4. El panel de ejecución muestra referencia, error angular, corrección y las órdenes por rueda M1–M4. No son medidas de velocidad ni encoders.

La referencia es el ángulo al entrar en esa indicación. Un control proporcional calcula una compensación de giro a partir del error; su salida cambia suavemente. El mezclador mecanum suma esa compensación a la orden de desplazamiento y manda simultáneamente cuatro PWM con signo al ESP32. El robot sigue avanzando; no intercala pasos de parar y girar para corregirse. Cada nueva indicación toma su propia referencia.

- **Fuerza de corrección:** puntos de potencia por grado de error; rango0.1–5, valor inicial1. Aumentarla produce una corrección mayor; demasiado puede causar oscilaciones.
- **Corrección máxima:** corrección máxima solicitada en puntos de potencia; rango1–40, inicial12. Además se limita internamente a la mitad de la potencia base para no invertir ruedas durante una corrección de rumbo.
- Hay una banda muerta de0.6° y una limitación de cambio de40 puntos de potencia por segundo. No hay término integral; puede quedar un pequeño error residual.
- A potencia alta, si una rueda superaría100%, se normalizan las cuatro órdenes. Esto conserva su proporción, pero puede reducir el avance: **el mismo tiempo no garantiza la misma distancia** al activar corrección.
- Si desaparece la lectura del giroscopio, se pierde Bluetooth, la app se demora o el desvío supera30°, se detiene. Este último caso requiere revisar el signo del sensor, ruedas y potencia antes de repetir; no se reanuda automáticamente. Si quieres probar el paso solo por tiempo, desactiva la casilla.
- La opción también está disponible en reversa y laterales. El signo y colocación de rodillos mecanum deben comprobarse en el montaje real. El ajuste **Sentido del ángulo del celular** afecta también a esta corrección.
- Corrige **orientación**. Un desplazamiento lateral conservando el mismo ángulo no puede detectarse únicamente con el giroscopio. No estima posición ni sustituye encoders/visión. Tampoco corrige fallas de alimentación.

Las rutas guardadas, sus potencias, tiempos e intensidad/límite se incluyen en JSON y en el respaldo ZIP. Al importarlas en otro celular usa la app4.3 y verifica montaje y signo angular. No hace falta añadir sensores externos ni cambiar pines para usar esta función.

## Qué significan1 y12 en la corrección de rumbo

**No son grados permitidos de desvío.**

| Ajuste | Significado con los valores iniciales |
|---|---|
| Fuerza1 | Por cada1° de error se solicita1 punto de potencia de compensación. |
| Máximo12 | La compensación solicitada no supera12 puntos de potencia. No significa12°. |
| Banda muerta0.6° | Dentro de±0.6° se solicita corrección0; es un valor fijo separado de los dos controles. |
| Parada30° | Si el error supera30°, se detiene para revisar montaje/signos. Tampoco es el valor12. |

Ejemplo, con potencia base60%, fuerza1 y error3°: se solicita una diferencia de3 puntos; las ruedas de un lado reciben aproximadamente57% y las del otro63%, con el sentido que compense el giro. La aplicación suaviza los cambios y limita/normaliza las órdenes cuando hace falta.

Para empezar deja1 y12. Si corrige con movimientos de vaivén, baja la fuerza, por ejemplo a0.5. Si corrige muy poco, súbela gradualmente, por ejemplo a1.2, probando una indicación corta cada vez. El máximo permite limitar una reacción excesiva. No certifica grados de precisión ni compensa una rueda defectuosa o alimentación inestable.

## Independiente y QR

1. Entrena los cuatro tramos de cada aula: **BASE → USUARIO**, **USUARIO → AULA**, **AULA → BASE** y **USUARIO → BASE**. Deben enlazar físicamente con posición y orientación correctas. El software comprueba los nombres de origen/destino, pero no puede verificar la posición real.
2. En **Misiones** crea o elige el aula. Ahora hay dos listas de bloques, como en el editor de indicaciones:
   - **Recorrido principal:** ejecutar BASE → USUARIO; confirmar inicio; ejecutar USUARIO → A601; confirmar finalización; ejecutar A601 → BASE.
   - **Si cancela o no confirma el inicio:** ejecutar USUARIO → BASE.
   - Agrega **Ejecutar ruta**, **Confirmar inicio**, **Confirmar finalización** o **Esperar**. Usa ↑/↓ para ordenar y × para quitar un bloque. Cada bloque de ruta selecciona una ruta que ya guardaste: no vuelve a programar sus movimientos. Puedes encadenar varias rutas entre confirmaciones, por ejemplo BASE → PASILLO y PASILLO → USUARIO.
   - En las confirmaciones abre **Texto y tiempo de espera** para editar su mensaje y espera (5–300 s). Una espera normal permite0.1–300 s sin moverse. Al confirmar inicio continúa el siguiente bloque principal. Si cancela o vence esa primera espera, ejecuta exclusivamente la lista alternativa.
   - Al confirmar finalización o vencer su espera, continúa el siguiente bloque principal, normalmente el retorno a BASE. Puedes intercalar esperas antes del regreso.
   - La vista resumida muestra ambos resultados. Los nombres de origen/destino de las rutas deben enlazar; la confirmación de inicio va en USUARIO y la de finalización en el aula. Ambas listas terminan en BASE. El celular valida esto al habilitar la misión.
   - Quitar un bloque de misión **no elimina la ruta** de la biblioteca. Eliminar una ruta desde Rutas deshabilita las misiones que la utilizan. Puedes guardar misiones incompletas como borrador. Si no pueden ejecutarse, el guardado desmarca **Habilitada para visitantes** y explica el motivo.
   - Guarda, activa la misión cuando esté lista y continúa con los pasos de Independiente.
3. Usa una red local propia/hotspot que permita comunicación entre ambos celulares. Puedes activar el hotspot en el celular del robot y conectar el del visitante, si el teléfono permite alcanzar su servidor desde ese hotspot. No requiere Internet. La red universitaria puede aislar dispositivos aunque compartan SSID. Si el fabricante bloquea el acceso al anfitrión del hotspot, usa un router/hotspot propio distinto.
4. Elige **Independiente**. La pantalla permanece en vertical, muestra la carita y el destino destacado y permanece encendida mientras la app esté en primer plano. Conecta Bluetooth, coloca ROGY en BASE, marca la confirmación física y habilita llamadas.
5. **Mostrar QR** abre el enlace `http://IP_DEL_CELULAR:8765/#CLAVE`. El visitante lo escanea, elige aula y pulsa **Quiero la guía de ROGY**. Abrir el QR no inicia movimiento. Si hay varias IP locales, puedes seleccionar la correcta en Ajustes antes de entrar al modo.
6. La primera solicitud válida recibida se reserva de forma exclusiva. ROGY ejecuta BASE → USUARIO. Cuando llega, el visitante confirma **Sí, comenzar la guía**. Si cancela o vence la espera, se ejecuta USUARIO → BASE.
7. Tras llegar al aula, espera la confirmación **Finalizar guía** o el vencimiento configurado y ejecuta AULA → BASE. El letrero de retorno debe configurarse como **Regresando a** + **BASE** (los ejemplos ya lo incluyen).
8. Las demás solicitudes se rechazan durante toda la misión, incluido el retorno. No se encolan. El robot vuelve a estar disponible al completar la ruta de regreso.

El QR sirve para esta red local, **no para solicitar desde redes distintas o datos móviles**. Su clave se conserva entre aperturas de la app; si cambia la IP, cambia el enlace. La página del visitante no tiene controles de motores ni edición de rutas. Una página perdida puede volver a abrirse en el mismo navegador para recuperar su solicitud, siempre que conserve sus datos locales y use la misma dirección.

## Gestos

El guiño es una animación breve de un solo ojo que vuelve a feliz; no se reinicia con cada actualización de estado. Descansando muestra ojos cerrados, respiración suave y Zzz flotantes; entusiasmo usa ojos abiertos, sonrisa amplia y destellos. La boca se anima durante voz y audio. La franja inferior mantiene el mensaje y el destino, adaptados al celular vertical.

## Detener y recuperar

- **PARAR** envía paro. Cambiar de aplicación/bloquear la pantalla, perder Bluetooth o una demora grande del secuenciador detienen la ejecución. Independiente mantiene la pantalla despierta, pero no trabaja como servicio oculto ni reanuda automáticamente tras reinicios.
- El ESP32 exige un saludo ROGY42 compatible, confirma las cuatro salidas aplicadas y deja de accionar los motores si caduca su vigilancia de 350 ms. Los cambios de sentido tienen un intervalo sin potencia de 80 ms. Estas medidas no son un sistema certificado de seguridad.
- Una misión interrumpida permanece reservada para revisión; no se acepta otra y no se repite un movimiento automáticamente. Recoloca físicamente el robot en BASE, marca la casilla y pulsa **Confirmar BASE y cerrar misión interrumpida**. Esto permite volver a entrenar incluso si Bluetooth está desconectado. Para habilitar nuevas llamadas sí necesitas Bluetooth conectado.
- Esta base no detecta obstáculos, personas, escaleras ni bordes. Realiza las pruebas acompañado en una zona despejada. No se necesita desactivar sensores porque esta versión no los utiliza.

## Cableado utilizado

| Motor | Posición | IN1 | IN2 | PWM | Inversión |
|---|---|---:|---:|---:|---|
| M1 | Frontal derecha | 16 | 17 | 25 | Sí |
| M2 | Frontal izquierda | 18 | 19 | 26 | Sí |
| M3 | Trasera izquierda | 21 | 22 | 27 | No |
| M4 | Trasera derecha | 23 | 32 | 33 | No |

Ambos TB6612: **STBY GPIO13**, VCC lógico 3.3 V y GND común, según tu PDF. Las asignaciones laterales mecanum deben comprobarse en el montaje real; si los rodillos o los sentidos físicos difieren, revisa el firmware antes de usarlas. La alimentación de motores del PDF está regulada a 5 V; no conectes directamente el cargador de 16 V a VM ni a VIN. Al conectar USB para programar, sigue la separación de alimentación indicada en el PDF.

## Código y validación

- `Android/`: proyecto Android Studio, interfaz local incluida; Java nativo + WebView, sin Firebase. Compila con JDK17+, SDK35 y Gradle wrapper (`gradlew assembleDebug`). ZXing Core3.5.3 genera el QR en el propio celular. WheelMix y HeadingHold implementan mezcla y corrección de rumbo.
- `ESP32/`: sketch para Arduino-ESP322.x/3.x; los ensayos de este paquete compilaron las ramas de API con dobles de prueba, **no con el SDK completo ni en la placa física**.
- `Pruebas/`: pruebas Java del secuenciador, persistencia, exclusión de solicitudes y servidor HTTP; pruebas C++ del firmware y pruebas de la interfaz/navegador.
- `Firma_privada/`: conserva la clave de desarrollo para futuras actualizaciones compatibles. No publiques ese archivo como clave de una app comercial.

La APK se compiló y se comprobó su firma. Se probaron la edición y las llamadas con navegador y secuenciador Java. **No se dispone aquí de tu ESP32/celular para comprobar instalación, enlace Bluetooth, voz, orientación y movimiento reales.** La primera prueba física debe ser la de cada rueda antes de ejecutar rutas.

Referencias técnicas: [Bluetooth Android](https://developer.android.com/develop/connectivity/bluetooth/bt-permissions), [mantener pantalla encendida](https://developer.android.com/develop/background-work/background-tasks/awake/screen-on), [LEDC Arduino-ESP32](https://docs.espressif.com/projects/arduino-esp32/en/latest/api/ledc.html).
