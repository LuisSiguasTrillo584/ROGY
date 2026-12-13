# Validación ROGY Directo 4.6

## Comprobado para 4.6 (en Windows, sin placa ni celular físicos)

- APK compilada con Gradle 8.9 / AGP 8.7.3 (JDK 21), firmada con `Firma_privada/rogy-v3-pruebas.keystore` (SHA-256 del certificado `ae8ef05e…39729`, el mismo de antes).
- 35 comprobaciones nuevas (`Release46Tests`): contramarcha apagada por defecto, duración y potencia limitadas, opuestos de cada sentido, mantener rumbo, giros por ángulo sin contramarcha, PARAR y pérdida de Bluetooth sin contramarcha, recortes de 600 ms / 60 %, validación y compatibilidad del archivo.
- Todas las pruebas Java existentes y la de Bluetooth: PASS.
- Navegador (412 × 820 px): placa del destino visible, sin repetición «Dirigiéndome a Usuario / USUARIO», destinos largos en dos líneas, rostro centrado; ajustes de parada rápida guardados, rechazo de valores fuera de rango y recarga correcta.

- 4.6.1: 13 comprobaciones más en `Release46Tests` (48 en total): calibración por indicación con la general apagada, `off` con la general encendida, `general` ignora valores propios, límite por potencia del tramo, tramo de 12 s, validación con mensajes claros. Navegador: lista compacta de indicaciones y de bloques de misión, guardado real de `stopMode`, modo Independiente en preparación, disponible y con solicitud en curso.

**No verificado aquí:** pruebas de firmware en C++ (falta `g++`; el firmware no cambió), la parada rápida con los motores reales, las barras del sistema en el Galaxy A34.

---

# Validación ROGY Directo 4.5

## Comprobado para 4.5 (en software, sin placa ni celular físicos)

- 64 comprobaciones de firmware en cada rama de la API Arduino-ESP32 (2 y 3): freno corto (IN1 = IN2 = ALTO con STBY ALTO), duración acotada a 200 ms aunque sigan llegando órdenes S, paso a libre después, freno en PARAR/vigilancia/desconexión/error, rampa de 150 ms, bajadas de potencia inmediatas, freno durante la inversión, pines de sensores y servos sin configurar, y todas las comprobaciones de 4.2.
- Prueba integrada del código Bluetooth real de la app contra el sketch 4.5 compilado en C++: saludo, vectores, corrección, inversión y STOP siguen siendo válidos para la app (el protocolo no cambió).
- 1956 comprobaciones del nuevo cálculo de rumbo: montajes de 90°, 100°, 110°, 120°, 160° y 180°, celular torcido en el soporte, vueltas completas, vibración de ±8° sin giro falso, datos inválidos. Reproduce el fallo de 4.4 (eje elegido con el celular en la mano, proyección 0,00 al montarlo) y comprueba que 4.5 lo mide bien.
- 16 comprobaciones de 4.5: historial persistente, límite de 40 entradas, archivo dañado, demora de 1 s, cabeceo de 15° y giro de 90° completo.
- Todas las pruebas Java de 4.4 (secuenciador, misiones, editor, laboratorio, HTTP), con dos ajustes por las nuevas tolerancias.
- Prueba de navegador completa del editor y del modo Independiente (412 y 844 px), y capturas de la interfaz nueva sin errores de JavaScript.

**No verificado aquí:** la compilación de `DirectActivity.java` con el SDK de Android (solo se comprobó su sintaxis; los cambios son pequeños y revisados), la APK instalada, el Bluetooth, el giroscopio y los motores reales. La primera prueba física debe ser rueda por rueda, con el robot levantado.

---

# Validación ROGY Directo 4.4 (histórico)

APK: SDK35, mínimo Android8/API26, target35; paquete `pe.rogy.control.guia3`, versión4.4.0, código114. Conserva certificado y clave de actualización de4.2/4.3. Instalar sobre la anterior sin desinstalar conserva la biblioteca local.

## Verificado en software

- 46 comprobaciones Java del secuenciador, biblioteca, misión y HTTP.
- 25 comprobaciones de giro por tiempo, recortes, respaldo y pronunciación.
- 26 comprobaciones de corrección de rumbo, mezcla, saturación y fallos.
- 28 comprobaciones de secuencias de misión, confirmaciones, esperas, ramas, exclusividad y migración.
- 44 comprobaciones nuevas de guardado y laboratorio: creación persistida inmediatamente, recarga real del archivo, varios borradores por aula, misión sin aula, resolución de misiones habilitadas para una misma aula, guardado de misión incompleta como borrador con motivo, rechazo transaccional de tiempos/potencias inválidos, cambios de ruta que deshabilitan una misión afectada, permiso de edición durante revisión con motores detenidos, bloqueo solo mientras hay ejecución/llamadas activas, prueba local sin Bluetooth, pruebas de cancelación/vencimiento, pausas entre rutas, continuación manual/automática, imposibilidad de adelantar un tramo real y paro por pérdida de Bluetooth.
- Prueba de transporte Bluetooth y prueba integrada Java ↔ parser/motores del sketch C++ por tuberías, con dobles de API Android/Arduino/Bluetooth.
- 36 comprobaciones de firmware en cada rama de API Arduino-ESP32(2 y3), con dobles. El sketch no cambió respecto a4.2: protocoloROGY42.
- 65 comprobaciones de navegador: pruebas integradas del editor contra `EditorFixture`, que ejecuta los archivos Java reales de almacenamiento/validación/secuenciador/laboratorio, mediante un puente HTTP de prueba. No acepta guardados incondicionalmente: reproduce rechazos reales y comprueba la lectura del archivo al recargar. Se revisan recuperación de ediciones temporales, importación frente a borradores previos, creación/guardado/eliminación, rutas y pruebas individuales, editor de bloques, simulación de solicitud/confirmación/cancelación/vencimiento/regreso, diseño vertical y servidor real de visitantes con exclusión de una segunda solicitud.

## Límites de esta validación

No se ejecutó la APK en un Android físico/emulador ni se conectó un ESP32 físico. El puente de pruebas usa las mismas clases de lógica y persistencia, pero no reemplaza una prueba de Android WebView, Bluetooth real, TTS, giroscopio, pantalla encendida y motores. Falta esa comprobación en tu equipo. Las rutas validan enlaces lógicos por nombre, no la posición real del robot.

El laboratorio usa una instancia separada del controlador de misiones y no modifica el registro de una solicitud real. Una misión real interrumpida sigue reservada hasta confirmar físicamente BASE; esa reserva ya no bloquea editar con el motor detenido. Las pruebas locales no se reanudan tras salir de la app y no habilitan visitantes por sí solas.

La simulación manda solo paro al transporte físico. Dar un tramo por terminado se permite exclusivamente en la simulación local. Vencer espera modifica el reloj virtual de confirmaciones/pausas del laboratorio; no modifica el reloj del motor. Las pruebas reales conservan confirmaciones del ESP32, watchdog y tiempos del secuenciador.

La biblioteca sigue en esquema5; se admiten respaldos esquema4/5. Rutas y calibración anteriores se conservan al actualizar4.2/4.3 sin desinstalar. Las ediciones temporales de la interfaz son recuperables localmente y no se exportan hasta guardarlas.

APK SHA256: `e87e42f5cafe46345a4f69a8b526938b371b1732abed39c766f3ccdc389c9d53`.
