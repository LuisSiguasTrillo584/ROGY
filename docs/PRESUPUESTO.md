# Presupuesto de ROGY v1

Lista de lo que **está instalado** en el prototipo que funciona (app 4.9.12 · firmware 4.5.1). Precios en soles, tomados de la lista de materiales del proyecto y corregidos por el autor (12/12/2026). Más abajo están comparados con tiendas peruanas en línea.

No se cuenta lo que se compró pero quedó fuera de esta versión: servos, ultrasónicos, el tercer reductor (solo alimenta a los servos) ni el ESP32 de reserva.

## Materiales del robot

| N.º | Material | Cant. | Precio unit. | Subtotal | Para qué sirve |
|---:|---|:---:|---:|---:|---|
| 1 | ESP32 DevKit V1 | 1 | S/ 35.00 | S/ 35.00 | Recibe las órdenes por Bluetooth y mueve los motores. |
| 2 | Driver de motores TB6612FNG | 2 | S/ 12.00 | S/ 24.00 | Controla los 4 motores (2 por driver). |
| 3 | Motor DC con reductor, 5–6 V (sin encoder) | 4 | S/ 6.50 | S/ 26.00 | Tracción de las 4 ruedas. |
| 4 | Rueda mecanum | 4 | S/ 18.00 | S/ 72.00 | Avance, retroceso, desplazamiento lateral y giros. |
| 5 | Pack de litio 4S (4 celdas 18650) | 1 | S/ 30.00 | S/ 30.00 | Fuente de energía (precio del conjunto). |
| 6 | Portabaterías 18650 para 4 celdas | 1 | S/ 3.20 | S/ 3.20 | Sujeta y conecta las celdas. |
| 7 | BMS 4S con balanceo | 1 | S/ 30.00 | S/ 30.00 | Protege y balancea las celdas. |
| 8 | Reductor XL4005 · rama de motores | 1 | S/ 15.00 | S/ 15.00 | Baja la batería a 5 V para los motores. |
| 9 | Reductor XL4005 · rama de control | 1 | S/ 15.00 | S/ 15.00 | 5 V para el ESP32. |
| 10 | Interruptor | 1 | S/ 2.20 | S/ 2.20 | Apaga todo el robot. |
| 11 | Chasis (reutilizado) | 1 | S/ 15.00 | S/ 15.00 | Carcasa del carrito; valor básico porque ya se tenía. |
| 12 | Placa perforada | 1 | S/ 6.00 | S/ 6.00 | Base soldada del ESP32 y los drivers. |
| 13 | Borneras de tornillo de 2 contactos | 8 | S/ 1.50 | S/ 12.00 | Conexiones desmontables de energía y motores. |
| 14 | Cable de señal 24–26 AWG (m) | 5 | S/ 1.00 | S/ 5.00 | Cableado de la placa. |
| | **Costo del robot (sin celular)** | | | **S/ 290.40** | |

## Equipo propio (no se compró para el robot)

| Material | Valor | Para qué sirve |
|---|---:|---|
| Samsung Galaxy A34 | S/ 1,075.00 | Cerebro del robot: app, giroscopio, voz, rostro y servidor del QR. |
| **Valor total con celular** | **S/ 1,365.40** | |

## Notas

- **Por qué es barato:** no se compraron encoders ni sensores de posición. Los giros se miden con el giroscopio del celular y las distancias se calibran por tiempo (ver [HISTORIA.md](HISTORIA.md)).
- **Diferencias con la hoja «Materiales usados v1»** (S/ 259.60):
  - Se suma el chasis reutilizado (S/ 15.00), la placa perforada, las borneras y el cable que se ven en las [fotos](fotos/) (S/ 23.00 en total).
  - El ESP32 cuesta S/ 35.00 (la hoja decía S/ 40.00), el precio habitual en tiendas peruanas.
  - Se cuenta **1** interruptor, el único del circuito, en lugar de 2.
- **Sin comprar todavía:**
  - Fusible y portafusible (S/ 4.10). Está previsto en el circuito, pero su valor depende del consumo medido.
  - Filamento PLA para el soporte del celular (S/ 45.00 el rollo de 1 kg).
- **Próxima versión:** los motores con encoder subirían el costo de la tracción. Cotizarlos antes de decidir.

## Comparación con tiendas peruanas (consultado el 12/12/2026)

Precios publicados en tiendas en línea de Perú, en soles. Cambian seguido y no incluyen el envío. Las tiendas consultadas fueron Naylamp, Saisac, MTLab, Tesla Electronic, Electromanía, Stacktronics, HD Multimedia y Mercado Libre Perú.

| Material | Precio usado | Rango en tiendas | Ejemplos | Resultado |
|---|---:|---:|---|---|
| ESP32 DevKit V1 | S/ 35.00 | S/ 30 – 40 | [Naylamp](https://naylampmechatronics.com/espressif-esp/384-esp32-devkit-v1-nodemcu-32-30-pin-esp32-wifi-micro-usb.html) S/ 35 · [Stacktronics](https://stacktronics.com/producto/esp-wroom-32-nodemcu-esp32-devkit-v1/) S/ 30–35 · [MTLab](https://mtlab.pe/producto/esp32-devkit-v1-30-pines-micro-usb-wi-fi-bluetooth-2-4-ghz/) S/ 40 | Dentro del rango |
| TB6612FNG (c/u) | S/ 12.00 | S/ 10.50 – 25 | [Saisac](https://mecatronica.saisac.pe/producto/driver-puente-h-tb6612fng/) S/ 10.50 · [Tesla](https://www.teslaelectronic.com.pe/producto/driver-puente-h-tb6612fng-para-motores/) S/ 16 · [MTLab](https://mtlab.pe/producto/driver-tb6612fng-para-2-motores-dc-5-15v-1-2a-motor/) S/ 25 | Dentro del rango (bajo) |
| Motor DC con reductor TT (c/u) | S/ 6.50 | S/ 6 – 13 | [Naylamp](https://naylampmechatronics.com/motores-dc/606-motor-dc-tt-6v200rpm.html) S/ 7 · [Electromanía](https://www.electromania.pe/producto/motorreductor-con-llanta-amarilla/) S/ 8.50 · [Tesla](https://www.teslaelectronic.com.pe/producto/motor-reductor-tt-para-carro-robot-6v/) S/ 13 | Dentro del rango (bajo) |
| Rueda mecanum (c/u) | S/ 18.00 | ≈ S/ 15 | [Naylamp](https://naylampmechatronics.com/robotica/853-rueda-mecanum-d60mm-kit-x4.html) y [Saisac](https://mecatronica.saisac.pe/categoria-producto/ruedas/): kit de 4 de 60 mm a S/ 60 | **Algo más caro** (S/ 72 frente a S/ 60 el juego) |
| BMS 4S con balanceo | S/ 30.00 | S/ 14 – 26 | [Saisac](https://mecatronica.saisac.pe/producto/modulo-bms-4s-con-balanceador-para-baterias-li-ion/) S/ 25 · [Mercado Libre](https://listado.mercadolibre.com.pe/electronica/bms-4s) S/ 17 – 26 | **Algo más caro** |
| XL4005 (c/u) | S/ 15.00 | S/ 6.59 – 15 | [Naylamp](https://naylampmechatronics.com/conversores-dc-dc/49-convertidor-voltaje-dc-dc-step-down-5a-xl4005.html) S/ 15 · [MTLab](https://mtlab.pe/producto/er16/) S/ 13 · [Electromanía](https://www.electromania.pe/producto/regulador-de-voltaje-dc-dc-step-down-xl4005e1-5a/) S/ 6.59 | En el tope del rango |
| Pack 4S (4 celdas 18650) | S/ 30.00 | S/ 60 – 120 (4 celdas) | Celda de 2000 mAh: [HD Multimedia](https://hdmultimediaperu.com/producto/bateria-de-li-ion-de-3-7v-de-2000mah-icr18650-opalux/) S/ 15 · [Naylamp](https://naylampmechatronics.com/baterias/1309-bateria-litio-18650-1600mah-37v.html) S/ 15 (1600 mAh) a S/ 30 (2000 mAh) | **Más barato** que comprarlas nuevas |

No se encontró un precio confiable en soles para el portabaterías, la placa perforada, las borneras ni el interruptor. Se dejan los de la lista del proyecto.

**Conclusión:** el total está bien encaminado. Las diferencias se compensan: las ruedas y el BMS salen unos S/ 17 más caros que en tienda, y las celdas, entre S/ 30 y S/ 90 más baratas. Con precios de tienda, el robot costaría entre S/ 300 y S/ 360, según las celdas.
