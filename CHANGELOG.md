# Registro de versiones

Cómo avanzó ROGY, versión por versión. La versión publicada es la **4.9.12** (app) con el firmware **4.5.1**, y reúne todo lo de esta lista.

## Hardware

| Etapa | Avance |
|---|---|
| Versión 1 | Arduino Uno con shield de motores: primeras pruebas de las cuatro ruedas. |
| Versión 2 | ESP32 con Bluetooth y dos TB6612 en placa perforada. Tres ramas de 5 V con reductores XL4005. |
| Versión 3 | Pack 4S con BMS, bornera para el ESP32 y cables de motor recubiertos. |
| Integración | Robot completo probado en pasillos: ruta BASE → punto de llamada → aula M803. |
| Soporte | Soporte reclinable del celular (0° a 40°) diseñado en Fusion, para llevarlo en horizontal. |

## Firmware (ESP32)

### 4.5.1
- Arranque más suave (rampa de 300 ms) y tope de potencia del 85 % para que el BMS no corte la energía en los arranques.
- Mismo protocolo: la app no necesita cambios.

### 4.5
- Freno corto de 200 ms al detenerse.
- Rampa de arranque.
- Freno antes de invertir el sentido en marcha.
- Se conservan la vigilancia de 350 ms y el paro al perder el Bluetooth.

## App Android

### 4.9.12 · versión publicada
- Pantalla «Acerca de ROGY» en Ajustes.

### 4.9.9 – 4.9.11
- «Qué hace ROGY en cada caso»: cada misión muestra qué pasa si el visitante acepta, dice «Ahora no», no responde o nadie confirma la llegada.
- Mapa por ambiente: plano del piso 6 y plano pequeño para los demás, como Casa.
- «Atender visitantes con este ambiente»: habilita las misiones de un solo ambiente.
- Aviso automático de rutas que no llegan a su destino (más de 35 cm).

### 4.9.3 – 4.9.8
- Modo Independiente en horizontal, pensado para el soporte del celular.
- Rostro a pantalla completa tras 30 s sin tocar, sin franjas de otro color.
- Rostro nuevo, parecido al robot real.
- Mapa visual sobre el plano del piso 6, encuadrado en el recorrido elegido.
- Pantalla ajustada al Galaxy A34 en horizontal, incluso con letra grande.

### 4.9 – 4.9.2
- Pruebas por tramos: solo la llamada, solo la guía o la misión completa.
- Tema crema (marfil, celeste y gris plata) con títulos con serifa.
- Página del visitante e ícono nuevos.
- Ejemplo del piso 6 con 14 destinos, cada uno con ida, guía, regreso y vuelta si el visitante no acepta.

### 4.8 – 4.8.3
- Rutas, misiones y croquis en un solo libro, separado por ambientes.
- Misiones con nombres libres («Usuario casa», «Baño»).
- Ventanas propias para confirmar acciones, con «Guardar», «Descartar» y «Cancelar».
- Los giros por ángulo llegan al ángulo pedido aunque el robot se trabe.

### 4.7 – 4.7.1
- Pantalla Croquis: plano con rutas en segundos o metros y calibración por potencia.
- Misiones creadas desde el plano.
- Navegación con uno y dos dedos.
- Tema neón (opcional) y logo «carrito guía».

### 4.6 – 4.6.1
- Parada rápida: contramarcha breve al terminar un tramo, para que el robot no siga avanzando por inercia. Se ajusta en general o en cada indicación.
- Indicaciones y misiones plegables con resumen.
- Modo Independiente con el rostro y el letrero arriba.

### 4.5
- Rumbo calculado sin depender de cómo esté montado el celular.
- Mayor tolerancia a lecturas lentas del sensor.
- Historial de paradas (Ajustes → Diagnóstico).
- Tema industrial con PARAR como seta de emergencia.

## Próxima versión (planeado)

- Motores con encoder, para medir la distancia real de cada rueda.
