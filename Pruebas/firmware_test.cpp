// Pruebas del firmware ROGY 4.5.1 con dobles de Arduino/ESP32 (sin placa física).
#include "esp32_stubs/Arduino.h"
#include <string>
#include <stdexcept>
#include <algorithm>
uint32_t clockNow = 1000; std::map<int,int> pins, duties; std::vector<int> configured; SerialStub Serial;
#include "../ESP32/ROGY_Directo_BT/ROGY_Directo_BT.ino"

int checks = 0;
void ok(bool c, const char* message) { checks++; if (!c) throw std::runtime_error(message); }
void order(std::string s) { std::vector<char> v(s.begin(), s.end()); v.push_back(0); process(v.data()); }
void hello() { order("HELLO,aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa,ROGY42"); }
void advance(uint32_t ms) { clockNow += ms; updateMotors(); }
// Deja pasar el tiempo en pasos cortos, con latido de órdenes para no disparar la vigilancia.
uint32_t seqNo = 100;
void hold(uint32_t ms, const std::string& cmd) { for (uint32_t t = 0; t < ms; t += 50) { clockNow += 50; order(cmd.substr(0, cmd.find(',')) + "," + std::to_string(++seqNo) + cmd.substr(cmd.find(',', cmd.find(',') + 1))); updateMotors(); } }
bool braked(int i) { return pins[A[i]] == HIGH && pins[B[i]] == HIGH && pins[STBY] == HIGH; }
bool allBraked() { for (int i = 0; i < 4; i++) if (!braked(i)) return false; return true; }
bool allFree() { if (pins[STBY] != LOW) return false; for (int i = 0; i < 4; i++) if (pins[A[i]] || pins[B[i]] || duties[i]) return false; return true; }
// Arranca y completa la rampa: devuelve con el movimiento estable.
// Simula el latido de la app (lastCmd) para que la rampa de 300 ms no dispare la vigilancia de 350 ms.
void start(const std::string& firstCmd) { order(firstCmd); advance(DEAD_MS); for (uint32_t t = 0; t < RAMP_MS + 20; t += 10) { lastCmd = clockNow; advance(10); } lastCmd = clockNow; }
int maxDuty() { int m = 0; for (int i = 0; i < 4; i++) m = std::max(m, duties[i]); return m; }
uint32_t expectedRamp(int pwm) { return (uint32_t)((uint64_t)RAMP_MS * (uint64_t)std::min(pwm, PWM_MAX) / 255u); }  // ms de 0 a pwm con tope

int main() {
  setup();
  // --- Arranque y saludo
  order("HELLO,aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa,ROGY4");
  ok(!sessionOk && applied == 'S', "Protocolo antiguo no arma el firmware");
  ok(applied == 'S' && pins[13] == LOW, "Arranque detenido");
  for (int forbidden : {2, 4, 14, 35, 34, 36, 5, 15})
    ok(std::find(configured.begin(), configured.end(), forbidden) == configured.end(), "Pines de sensores/servos sin usar");
  order("CMD,1,F,255"); ok(applied == 'S' && !sessionOk, "Sin movimiento antes del saludo");
  hello(); ok(sessionOk, "Saludo ROGY42");

  // --- Tiempo muerto y rampa
  order("CMD,1,F,255"); ok(pending && applied == 'S', "Tiempo muerto antes de arrancar");
  advance(79); ok(applied == 'S', "Tiempo muerto respetado");
  advance(1); ok(applied == 'F' && actualPower == 255, "100 % = PWM 255 confirmado");
  ok(pins[16] == LOW && pins[17] == HIGH && pins[21] == HIGH && pins[22] == LOW, "Inversiones del PDF");
  ok(duties[0] < 40, "La rampa empieza bajo, no al tope de golpe");
  lastCmd = clockNow; advance(RAMP_MS / 2);
  ok(std::abs(duties[0] - 127) <= 3, "Rampa a mitad de camino (255 / RAMP_MS por ms)");
  lastCmd = clockNow; advance(expectedRamp(255) - RAMP_MS / 2 - 5);
  ok(duties[0] < PWM_MAX, "Antes de completar la rampa no llega al tope");
  advance(10); ok(duties[0] == PWM_MAX && duties[3] == PWM_MAX, "La rampa termina en PWM_MAX, no en 255");
  ok(actualPower == 255 && wheelApplied[0] == 255, "La potencia confirmada sigue siendo la pedida (255)");
  lastCmd = clockNow; advance(RAMP_MS); ok(maxDuty() == PWM_MAX, "El tope se mantiene en marcha estable");
  lastCmd = clockNow;
  order("CMD,2,F,128"); ok(actualPower == 128 && !pending && duties[0] == 128, "Bajar potencia es inmediato");

  // --- Inversión en marcha: frena durante el tiempo muerto
  order("CMD,3,B,128"); ok(applied == 'S' && pending, "Inversión con tiempo muerto");
  ok(allBraked(), "Durante la inversión se frena en lugar de dejar libre");
  clockNow += 40; order("CMD,4,B,128"); advance(40);
  ok(applied == 'B', "El latido no reinicia el tiempo muerto");
  ok(!braking, "Al aplicar se sale del freno");
  advance(351); ok(applied == 'S' && !sessionOk, "Vigilancia detiene e invalida la sesión");
  ok(allBraked(), "La vigilancia frena");
  advance(BRAKE_MS); ok(allFree(), "Tras BRAKE_MS las salidas quedan libres (STBY BAJO)");
  order("CMD,5,F,255"); ok(applied == 'S' && !pending, "Cola vieja no reanuda tras vigilancia");

  // --- Rueda individual
  hello(); order("CMD,1,2,130"); advance(80); lastCmd = clockNow; advance(RAMP_MS); lastCmd = clockNow;
  ok(applied == '2' && duties[1] == 130 && duties[0] == 0 && duties[2] == 0 && duties[3] == 0, "Solo M2");
  order("CMD,1,F,255"); ok(applied == 'S' && !pending, "Secuencia repetida detiene");
  order("CMD,2,F,999"); ok(applied == 'S', "PWM inválido rechazado");
  order("CMD,3,X,100"); ok(applied == 'S', "Dirección desconocida rechazada");
  order("STOP"); advance(BRAKE_MS); ok(applied == 'S' && pins[13] == LOW, "STOP termina con drivers deshabilitados");

  // --- Freno corto en parada normal (orden S)
  hello(); start("CMD,1,F,200");
  ok(applied == 'F' && duties[0] == 200, "Marcha estable");
  order("CMD,2,S,0");
  ok(applied == 'S' && actualPower == 0 && allBraked(), "Orden S = freno corto (IN1=IN2=ALTO, STBY ALTO)");
  for (int i = 0; i < 4; i++) ok(duties[i] == 0 && wheelApplied[i] == 0, "Durante el freno no hay PWM de avance");
  ok(BT.output.find("ACK,2,S,0,") != std::string::npos, "Confirma S con potencia 0 durante el freno");
  clockNow += 90; order("CMD,3,S,0"); clockNow += 90; order("CMD,4,S,0"); updateMotors();
  ok(allBraked(), "Latidos S no prolongan el freno antes de BRAKE_MS");
  clockNow += 30; updateMotors(); ok(allFree(), "Freno acotado: libre a los 210 ms aunque sigan llegando S");
  order("CMD,5,S,0"); ok(allFree(), "Parado + S = libre, sin volver a frenar");

  // --- Arrancar mientras frena: mantiene freno durante tiempo muerto y luego rampa
  start("CMD,6,F,255"); order("CMD,7,S,0"); ok(allBraked(), "Freno");
  clockNow += 50; order("CMD,8,F,255"); ok(pending && allBraked(), "Arranque durante freno: sigue frenado en tiempo muerto");
  advance(DEAD_MS); ok(applied == 'F' && !braking && duties[0] < 60, "Luego arranca con rampa");

  // --- PARAR, desconexión y errores también frenan y terminan libres
  lastCmd = clockNow; for (int t = 0; t < 20; t++) advance(10); lastCmd = clockNow;
  order("STOP"); ok(allBraked(), "STOP en marcha frena"); advance(BRAKE_MS); ok(allFree(), "STOP termina libre");
  hello(); start("CMD,1,F,255"); connected = true; BT.client = false; loop();
  ok(applied == 'S' && !sessionOk && allBraked(), "Perder Bluetooth detiene con freno");
  advance(BRAKE_MS); ok(allFree(), "Sin Bluetooth queda libre"); BT.client = true; connected = false;
  hello(); start("CMD,1,F,255"); BT.input = std::string(110, 'x') + "\n"; loop(); loop();
  ok(applied == 'S', "Línea demasiado larga detiene"); advance(BRAKE_MS); ok(allFree(), "Error termina libre");

  // --- Vectores por rueda (corrección de rumbo)
  hello(); start("VEC,1,180,140,140,180");
  ok(applied == 'V' && duties[0] == 180 && duties[1] == 140 && duties[2] == 140 && duties[3] == 180, "PWM independiente por rueda");
  order("VEC,2,175,145,145,175");
  ok(!pending && applied == 'V' && duties[0] == 175 && duties[1] >= 140, "Correcciones no interrumpen el avance");
  advance(10); ok(duties[1] == 145, "Pequeñas subidas de corrección se completan rápido");
  order("VEC,3,-175,-145,-145,-175"); ok(pending && applied == 'S' && allBraked(), "Inversión vectorial frena en tiempo muerto");
  advance(80); ok(applied == 'V' && wheelApplied[0] == -175, "Vector inverso tras tiempo muerto");
  order("STOP"); ok(applied == 'S' && wheelApplied[0] == 0 && wheelWanted[0] == 0, "STOP limpia el vector");
  hello(); order("VEC,1,256,0,0,0"); ok(applied == 'S' && !sessionOk, "Vector fuera de rango invalida sesión");
  hello(); order("VEC,1,140,140,140,140"); advance(80); advance(351);
  ok(applied == 'S' && !sessionOk, "Vigilancia detiene las cuatro ruedas");
  order("VEC,2,140,140,140,140"); ok(!pending && applied == 'S', "Vector no reanuda sesión vencida");
  advance(BRAKE_MS); ok(allFree(), "Todo termina libre");

  // --- 4.5.1 · Tope de PWM: ninguna rueda supera PWM_MAX y el ACK confirma lo pedido
  hello(); order("CMD,1,F,255"); advance(DEAD_MS);
  { bool under = true; for (uint32_t t = 0; t < RAMP_MS + 100; t += 5) { lastCmd = clockNow; advance(5); if (maxDuty() > PWM_MAX) under = false; } ok(under, "Durante toda la rampa ninguna rueda supera PWM_MAX"); }
  ok(maxDuty() == PWM_MAX, "255 pedido -> PWM real = PWM_MAX");
  BT.output.clear(); order("CMD,2,F,255");
  ok(BT.output.find("ACK,2,F,255,") != std::string::npos, "El ACK informa 255 cuando se pide 255");
  ok(BT.output.find(",255,255,255,255") != std::string::npos, "El ACK informa 255 en las cuatro ruedas");
  ok(maxDuty() == PWM_MAX, "El latido a 255 no supera el tope");
  order("CMD,3,F,230"); ok(maxDuty() == PWM_MAX && actualPower == 230, "230 pedido: PWM real PWM_MAX, ACK 230");
  order("CMD,4,F,128"); ok(duties[0] == 128 && actualPower == 128, "Bajo el tope no cambia nada y bajar es inmediato");
  order("STOP"); ok(allBraked(), "STOP con tope sigue frenando"); advance(BRAKE_MS); ok(allFree(), "Y termina libre");
  hello(); start("VEC,1,255,240,-255,100");
  ok(duties[0] == PWM_MAX && duties[1] == PWM_MAX && duties[2] == PWM_MAX && duties[3] == 100, "Vector: cada rueda con tope, la baja intacta");
  ok(wheelApplied[0] == 255 && wheelApplied[1] == 240 && wheelApplied[2] == -255 && actualPower == 255, "Vector: se confirman los valores pedidos");
  ok(pins[A[2]] == LOW && pins[B[2]] == HIGH, "El tope no cambia el sentido de giro");
  BT.output.clear(); order("VEC,2,255,240,-255,100");
  ok(BT.output.find("ACK,2,V,255,") != std::string::npos && BT.output.find(",255,240,-255,100") != std::string::npos, "ACK del vector con valores pedidos");
  order("STOP"); advance(BRAKE_MS); ok(allFree(), "Vector con tope termina libre");
  ok(RAMP_MS == 300 && PWM_MAX == 215 && BRAKE_MS == 200 && DEAD_MS == 80 && WATCHDOG_MS == 350, "Constantes 4.5.1 (rampa, tope) y de seguridad sin cambios");

  // --- Giro (E) y parada con freno: usado en giros por ángulo
  hello(); start("CMD,1,E,255");
  ok(pins[A[0]] == HIGH && pins[B[0]] == LOW, "Giro E: M1 hacia atrás (invertido)");
  order("CMD,2,S,0"); ok(allBraked(), "Fin de giro con freno: menos sobregiro");

  printf("PASS %d assertions · firmware 4.5.1 · core %d · freno %u ms · rampa %u ms · tope PWM %d\n", checks, ESP_ARDUINO_VERSION_MAJOR, (unsigned)BRAKE_MS, (unsigned)RAMP_MS, PWM_MAX);
}
