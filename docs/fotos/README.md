# Evidencias del avance físico

Fotos y videos de cómo se armó y se probó ROGY.

| Carpeta | Qué poner |
|---|---|
| `cableado/` | Batería 4S, BMS, fusible, interruptor, los 3 XL4005, los TB6612 y el ESP32. |
| `chasis/` | Chasis, motores y ruedas mecanum. |
| `integracion/` | Chasis con la placa montada: componentes cableados y cables de motor recubiertos (sin cable pelado). |
| [`../videos/`](../videos/) | Videos cortos de las pruebas de funcionamiento. |

## Fotos

**Desde la web de GitHub (lo más fácil):**
1. Abre el repositorio y entra a `docs/fotos/<carpeta>`.
2. **Add file → Upload files** y arrastra las fotos.
3. Escribe un mensaje corto («Fotos del cableado») y pulsa **Commit changes**.

## Videos

GitHub acepta videos, pero con límites:

| Opción | Límite | Cuándo usarla |
|---|---|---|
| Arrastrar el video al editar un `.md` en la web de GitHub | 10 MB por video (cuenta gratuita), en `.mp4` o `.mov` | Clips cortos (10–30 s). Se ven con reproductor dentro de la página. |
| Archivo dentro de `docs/videos/` | Advierte desde 50 MB y rechaza más de 100 MB | Clips cortos y comprimidos. Cada video agranda el repositorio para siempre. |
| Adjunto en **Releases** | Hasta 2 GB por archivo | Videos largos que se descargan junto con la APK. |
| YouTube «no listado» + enlace aquí | Sin límite práctico | Recorridos completos del piso 6. |

Recomendado: los clips cortos van en el registro de abajo, arrastrados al editarlo en GitHub (se ven con reproductor). Los videos largos van a YouTube «no listado», con su enlace aquí.

## Antes de subir

- Quita la ubicación GPS. En Windows: clic derecho → Propiedades → Detalles → «Quitar propiedades e información personal». Los videos del celular también guardan la ubicación: desactívala en la cámara antes de grabar.
- Que no se vean caras de otras personas sin su permiso, carnés ni pantallas con datos.
- Fotos de menos de 1 MB (JPG o WebP). Nombres con fecha: `2026-11-11_cableado-bms.jpg`.

## Registro de avances

| Fecha | Evidencia | Qué se hizo |
|---|---|---|
| — | [v1-arduino-shield](integracion/v1-arduino-shield.jpeg) | Primera versión: Arduino Uno con shield de motores. |
| — | [v2-esp32-reductores](integracion/v2-esp32-reductores.jpeg) · [con batería](integracion/v2-esp32-reductores-bateria.jpeg) | Cambio a ESP32, dos TB6612 y tres XL4005. |
| — | [cableado 1](cableado/placa-perforada-cableado-1.jpeg) · [cableado 2](cableado/placa-perforada-cableado-2.jpeg) | Pistas soldadas bajo la placa perforada. |
| — | [v3-esp32-tb6612-bms](integracion/v3-esp32-tb6612-bms.jpeg) | Pack 4S con BMS, bornera y cables de motor recubiertos. |
| — | [vista superior](integracion/sensores-servos-vista-superior.jpeg) · [vista lateral](integracion/sensores-servos-vista-lateral.jpeg) | Ultrasónicos y servos montados (reservados en esta versión). |
| — | [app celular](integracion/version-anterior-app-celular.jpeg) · [central laptop](integracion/version-anterior-central-laptop.jpeg) | Versión anterior de la app, con central en laptop. |
| — | [integración 1](integracion/integracion-completa-1.jpeg) · [integración 2](integracion/integracion-completa-2.jpeg) | Robot completo en piso de cemento. |
| 2026-11-11 | — | Registro completo de conexiones (ver [CONEXIONES.md](../CONEXIONES.md)). |

La historia completa, con lo que se aprendió en cada etapa, está en [HISTORIA.md](../HISTORIA.md).
