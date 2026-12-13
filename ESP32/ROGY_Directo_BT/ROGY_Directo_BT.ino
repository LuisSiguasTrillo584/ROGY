/* =====================================================================
 * ROGY Directo 4.5.1 · Firmware de tracción
 * ESP32 original (DOIT DEVKIT V1 / ESP32 Dev Module) · 2 × TB6612FNG
 * 4 motores DC de 5 V con ruedas mecanum. Servos y ultrasónicos: NO se usan.
 *
 * Protocolo ROGY42 (sin cambios): la app 4.4 y la 4.5 funcionan con este
 * firmware, y este firmware entiende exactamente las mismas órdenes.
 *
 *   HELLO,<32 hex>,ROGY42          -> READY,ROGY42,<boot>
 *   CMD,<seq>,<dir>,<pwm 0-255>    dir: S F B Q E L R 1-8
 *   VEC,<seq>,<m1>,<m2>,<m3>,<m4>  PWM con signo -255..255 por rueda
 *   STOP                           parada inmediata
 *   Respuesta: ACK,<seq>,<dir>,<pwm>,<boot>,<m1>,<m2>,<m3>,<m4>
 *
 * Novedades 4.5 (solo cambia el comportamiento eléctrico, no las órdenes):
 *  1. FRENO CORTO al parar: IN1 = IN2 = ALTO con STBY ALTO. El TB6612 une
 *     los dos bornes del motor a GND a través de sus transistores inferiores.
 *     La fuerza contraelectromotriz del motor circula por ese lazo y lo frena.
 *     No aplica voltaje inverso: no puede hacer retroceder la rueda.
 *     Dura BRAKE_MS y después se desconectan las salidas (STBY BAJO).
 *  2. ARRANQUE SUAVE: el PWM sube de forma gradual en RAMP_MS. Reduce el pico
 *     de corriente de arranque, el deslizamiento de las mecanum y el tirón
 *     sobre el celular. Las reducciones de PWM se aplican de inmediato.
 *  3. INVERSIÓN PROTEGIDA: si una rueda debe cambiar de sentido estando en
 *     marcha, primero se frena durante el tiempo muerto (DEAD_MS) en lugar
 *     de dejarla girando libre. Así la corriente de inversión es menor.
 *  4. (4.5.1) TOPE DE PWM: el BMS 4S cortaba toda la energía por sobrecorriente
 *     a mitad de recorrido (se apagaban el ESP32 y el XL4005). Ahora el PWM
 *     real de cada rueda no pasa de PWM_MAX (215 ≈ 85 %) y la rampa de
 *     arranque es de 300 ms (antes 150). Ambos bajan el pico de corriente.
 *     El ACK sigue confirmando la potencia PEDIDA (p. ej. 255), así la app
 *     no ve diferencia. Con PWM_MAX = 255 se quita el tope.
 *     Ojo: con "Mantener rumbo" a potencias altas el tope recorta la rueda
 *     rápida y la corrección pierde fuerza; usar potencias ≤ 70–75 %.
 *
 * Seguridad conservada de 4.2: saludo obligatorio, secuencia creciente,
 * vigilancia de 350 ms, paro al perder Bluetooth, líneas inválidas = paro.
 * Estas medidas reducen riesgos; no son un sistema de seguridad certificado.
 *
 * Cableado (ver ROGY_Lista_Completa_Conexiones.pdf), mirando desde atrás:
 *   M1 delantero derecho  IN1 16  IN2 17  PWM 25  (invertido)
 *   M2 delantero izquierdo IN1 18 IN2 19  PWM 26  (invertido)
 *   M3 trasero izquierdo  IN1 21  IN2 22  PWM 27
 *   M4 trasero derecho    IN1 23  IN2 32  PWM 33
 *   STBY de ambos TB6612: GPIO13
 * Reservados para futuras versiones (este firmware NO los configura):
 *   US1 TRIG 2 / ECHO 35 · US2 TRIG 4 / ECHO 34 · US3 TRIG 14 / ECHO 36
 *   SV1 señal 5 · SV2 señal 15
 * ===================================================================== */
#include <Arduino.h>
#include <BluetoothSerial.h>
#include <esp_arduino_version.h>
#include <esp_system.h>
#include <stdlib.h>
#include <string.h>
#include <errno.h>

#if !defined(CONFIG_BT_ENABLED) || !defined(CONFIG_BLUEDROID_ENABLED) || !defined(CONFIG_BT_SPP_ENABLED)
#error "Selecciona ESP32 Dev Module / DOIT ESP32 DEVKIT V1 (Bluetooth clasico)."
#endif

// ---------------------------------------------------------------- Pines --
BluetoothSerial BT;
const uint8_t A[4]   = {16, 18, 21, 23};   // IN1 de cada motor
const uint8_t B[4]   = {17, 19, 22, 32};   // IN2 de cada motor
const uint8_t PWM[4] = {25, 26, 27, 33};   // PWM de cada motor (canal LEDC = índice)
const bool INVERTIR[4] = {true, true, false, false};  // calibración física validada
const uint8_t STBY = 13;

// ---------------------------------------------------- Tiempos y límites --
const uint32_t WATCHDOG_MS = 350;  // sin órdenes válidas durante este tiempo -> paro
const uint32_t DEAD_MS     = 80;   // pausa obligatoria antes de arrancar o invertir
const uint32_t BRAKE_MS    = 200;  // duración del freno corto. 0 = sin freno (como 4.2)
const uint32_t RAMP_MS     = 300;  // tiempo de 0 a PWM 255. 0 = sin rampa (como 4.2). 4.5: 150
const int PWM_MAX = 215;  // tope de PWM real (~85 %) para no disparar el BMS. 255 = sin tope
const uint32_t PWM_HZ      = 15000;
const uint8_t  PWM_BITS    = 8;

// ---------------------------------------------------------------- Estado --
bool pwmOk = false, sessionOk = false, pending = false, connected = false;
bool braking = false;
uint32_t lastCmd = 0, changedAt = 0, lastSeq = 0, brakeAt = 0, rampAt = 0;
char applied = 'S', wanted = 'S';
int actualPower = 0, wantedPower = 0;
int wheelApplied[4] = {0, 0, 0, 0};   // orden aceptada (lo que se confirma a la app)
int wheelWanted[4]  = {0, 0, 0, 0};
int lastSign[4]     = {0, 0, 0, 0};
float dutyNow[4]    = {0, 0, 0, 0};   // PWM real aplicado durante la rampa
char boot[17], lineBuffer[96];
uint8_t length = 0;
bool overflow = false;

// ------------------------------------------------------- Salidas físicas --
void duty(uint8_t i, int value) {
  if (value < 0) value = 0;
  if (value > 255) value = 255;
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcWriteChannel(i, value);
#else
  ledcWrite(i, value);
#endif
}

// Salidas desconectadas: el motor queda libre. Estado seguro de reposo.
void outputsOff() {
  digitalWrite(STBY, LOW);
  for (int i = 0; i < 4; i++) {
    if (pwmOk) duty(i, 0);
    digitalWrite(A[i], LOW);
    digitalWrite(B[i], LOW);
    wheelApplied[i] = 0;
    dutyNow[i] = 0;
  }
  braking = false;
  applied = 'S';
  actualPower = 0;
}

// Freno corto: IN1 = IN2 = ALTO y STBY ALTO -> OUT1 = OUT2 = BAJO (TB6612FNG).
// La corriente solo la genera el propio motor mientras gira, así que la
// corriente máxima no supera la de arranque y se extingue al detenerse.
// El temporizador no se reinicia si ya estaba frenando: duración acotada.
void brakeAll() {
  if (!pwmOk || BRAKE_MS == 0) { outputsOff(); return; }
  for (int i = 0; i < 4; i++) {
    duty(i, 0);
    digitalWrite(A[i], HIGH);
    digitalWrite(B[i], HIGH);
    wheelApplied[i] = 0;
    dutyNow[i] = 0;
  }
  digitalWrite(STBY, HIGH);
  if (!braking) { braking = true; brakeAt = millis(); }
  applied = 'S';
  actualPower = 0;
}

bool moving() { return applied != 'S'; }

// Parada solicitada (STOP, orden S, vigilancia, desconexión o error).
// Si había movimiento, frena; si ya estaba quieto, solo desconecta.
void stopAll() {
  pending = false;
  wanted = 'S';
  wantedPower = 0;
  for (int i = 0; i < 4; i++) wheelWanted[i] = 0;
  if (moving() || braking) brakeAll();
  else outputsOff();
}

bool validDirection(char d) { return d != '\0' && strchr("SFBQELR12345678", d) != nullptr; }

// Aplica sentidos y objetivos. El PWM real lo lleva la rampa en updateRamp().
void apply() {
  int peak = 0;
  braking = false;
  for (int i = 0; i < 4; i++) {
    int value = wheelWanted[i];
    int sign = (value > 0) - (value < 0);
    int d = INVERTIR[i] ? -sign : sign;
    digitalWrite(A[i], d > 0 ? HIGH : LOW);
    digitalWrite(B[i], d < 0 ? HIGH : LOW);
    int target = abs(value) > PWM_MAX ? PWM_MAX : abs(value);  // 4.5.1: PWM real con tope
    if (RAMP_MS == 0 || target <= dutyNow[i]) dutyNow[i] = target;  // bajar: inmediato
    duty(i, (int)dutyNow[i]);
    wheelApplied[i] = value;
    if (sign) lastSign[i] = sign;
    if (abs(value) > peak) peak = abs(value);  // sin tope: el ACK confirma lo pedido
  }
  digitalWrite(STBY, peak ? HIGH : LOW);
  applied = peak ? wanted : 'S';
  actualPower = peak;
  pending = false;
  rampAt = millis();
}

// Sube el PWM real hacia el objetivo (con tope PWM_MAX) a 255 / RAMP_MS por milisegundo.
void updateRamp() {
  uint32_t now = millis();
  uint32_t elapsed = now - rampAt;
  rampAt = now;
  if (!moving() || braking || RAMP_MS == 0) return;
  float step = 255.0f * (float)elapsed / (float)RAMP_MS;
  for (int i = 0; i < 4; i++) {
    int capped = abs(wheelApplied[i]) > PWM_MAX ? PWM_MAX : abs(wheelApplied[i]);  // 4.5.1
    float target = (float)capped;
    if (dutyNow[i] < target) {
      dutyNow[i] += step;
      if (dutyNow[i] > target) dutyNow[i] = target;
      duty(i, (int)dutyNow[i]);
    }
  }
}

void rememberSigns(const int values[4]) {
  for (int i = 0; i < 4; i++)
    if (values[i]) lastSign[i] = (values[i] > 0) - (values[i] < 0);
}

void queueWheels(char mode, const int values[4]) {
  bool any = false, reverse = false;
  for (int i = 0; i < 4; i++) {
    int sign = (values[i] > 0) - (values[i] < 0);
    any |= sign != 0;
    if (sign && lastSign[i] && sign != lastSign[i]) reverse = true;
    wheelWanted[i] = values[i];
  }
  if (!any) { stopAll(); return; }
  bool stopped = !moving();
  wanted = mode;
  if (pending) {                        // ya esperando tiempo muerto
    if (reverse) {
      if (braking) brakeAll(); else outputsOff();
      changedAt = millis();
      rememberSigns(values);
    }
    return;
  }
  if (stopped || reverse) {
    // Invertir en marcha: frenar durante el tiempo muerto.
    // Arrancar desde reposo: mantener el freno si estaba activo; si no, libre.
    if ((reverse && !stopped) || braking) brakeAll(); else outputsOff();
    changedAt = millis();
    pending = true;
    rememberSigns(values);
  } else {
    apply();                            // ajuste en el mismo sentido: sin pausa
  }
}

// ------------------------------------------------------------- Parsing --
bool unsignedNumber(const char* s, uint32_t& v) {
  if (!s || !*s) return false;
  for (const char* p = s; *p; p++) if (*p < '0' || *p > '9') return false;
  errno = 0;
  char* end;
  unsigned long long n = strtoull(s, &end, 10);
  if (errno || *end || n > 0xffffffffULL) return false;
  v = (uint32_t)n;
  return true;
}

bool wheelNumber(const char* s, int& v) {
  if (!s || !*s) return false;
  bool neg = *s == '-';
  uint32_t number;
  if (!unsignedNumber(s + (neg ? 1 : 0), number) || number > 255) return false;
  v = neg ? -(int)number : (int)number;
  return true;
}

void replyError() { stopAll(); sessionOk = false; BT.println("ERR,ORDEN"); }

void acknowledge(uint32_t seq) {
  BT.printf("ACK,%lu,%c,%d,%s,%d,%d,%d,%d\n", (unsigned long)seq, applied, actualPower, boot,
            wheelApplied[0], wheelApplied[1], wheelApplied[2], wheelApplied[3]);
}

void directionSigns(char mode, int signs[4]) {
  for (int i = 0; i < 4; i++) signs[i] = 0;
  switch (mode) {
    case 'F': for (int i = 0; i < 4; i++) signs[i] = 1; break;
    case 'B': for (int i = 0; i < 4; i++) signs[i] = -1; break;
    case 'E': signs[0] = -1; signs[1] = 1;  signs[2] = 1;  signs[3] = -1; break;  // giro derecha
    case 'Q': signs[0] = 1;  signs[1] = -1; signs[2] = -1; signs[3] = 1;  break;  // giro izquierda
    case 'R': signs[0] = -1; signs[1] = 1;  signs[2] = -1; signs[3] = 1;  break;  // lateral derecha
    case 'L': signs[0] = 1;  signs[1] = -1; signs[2] = 1;  signs[3] = -1; break;  // lateral izquierda
    default:
      if (mode >= '1' && mode <= '4') signs[mode - '1'] = 1;
      else if (mode >= '5' && mode <= '8') signs[mode - '5'] = -1;
  }
}

void process(char* text) {
  if (!strcmp(text, "STOP")) { stopAll(); return; }
  if (!*text) return;
  char* fields[7];
  uint8_t n = 0;
  fields[n++] = text;
  for (char* p = text; *p; p++) {
    if (*p == ',') {
      *p = '\0';
      if (n < 7) fields[n++] = p + 1;
      else { replyError(); return; }
    }
  }
  if (n == 3 && !strcmp(fields[0], "HELLO") && !strcmp(fields[2], "ROGY42")) {
    stopAll();
    if (strlen(fields[1]) != 32 || !pwmOk) { sessionOk = false; BT.println("ERR,SALUDO"); return; }
    for (int i = 0; i < 32; i++)
      if (!strchr("0123456789abcdef", fields[1][i])) { sessionOk = false; BT.println("ERR,SALUDO"); return; }
    sessionOk = true;
    lastSeq = 0;
    lastCmd = millis();
    BT.printf("READY,ROGY42,%s\n", boot);
    return;
  }
  uint32_t seq, power;
  if (n < 2 || !sessionOk || !pwmOk || !unsignedNumber(fields[1], seq) || !seq || seq <= lastSeq) { replyError(); return; }
  int values[4] = {0, 0, 0, 0};
  char mode = 'S';
  if (n == 6 && !strcmp(fields[0], "VEC")) {
    for (int i = 0; i < 4; i++) if (!wheelNumber(fields[i + 2], values[i])) { replyError(); return; }
    mode = 'V';
  } else if (n == 4 && !strcmp(fields[0], "CMD") && strlen(fields[2]) == 1 && validDirection(fields[2][0])
             && unsignedNumber(fields[3], power) && power <= 255) {
    mode = fields[2][0];
    int signs[4];
    directionSigns(mode, signs);
    for (int i = 0; i < 4; i++) values[i] = signs[i] * (int)power;
  } else { replyError(); return; }
  lastSeq = seq;
  lastCmd = millis();
  queueWheels(mode, values);
  acknowledge(seq);
}

// ---------------------------------------------------------- Supervisión --
void updateMotors() {
  uint32_t now = millis();
  if (braking && (uint32_t)(now - brakeAt) >= BRAKE_MS && !pending) outputsOff();  // fin del freno
  if ((pending || moving()) && (!sessionOk || (uint32_t)(now - lastCmd) > WATCHDOG_MS)) {
    stopAll();
    sessionOk = false;
    BT.println("ERR,TIMEOUT");
    return;
  }
  if (pending && (uint32_t)(now - changedAt) >= DEAD_MS) apply();
  updateRamp();
}

void setup() {
  digitalWrite(STBY, LOW);
  pinMode(STBY, OUTPUT);
  for (int i = 0; i < 4; i++) {
    pinMode(A[i], OUTPUT);
    pinMode(B[i], OUTPUT);
    pinMode(PWM[i], OUTPUT);
    digitalWrite(A[i], LOW);
    digitalWrite(B[i], LOW);
    digitalWrite(PWM[i], LOW);
  }
  pwmOk = true;
  for (int i = 0; i < 4; i++) {
#if ESP_ARDUINO_VERSION_MAJOR >= 3
    bool ok = ledcAttachChannel(PWM[i], PWM_HZ, PWM_BITS, i);
#else
    bool ok = ledcSetup(i, PWM_HZ, PWM_BITS) > 0;
    if (ok) ledcAttachPin(PWM[i], i);
#endif
    pwmOk = pwmOk && ok;
    if (ok) duty(i, 0);
  }
  outputsOff();
  Serial.begin(115200);
  snprintf(boot, sizeof(boot), "%08lx%08lx", (unsigned long)esp_random(), (unsigned long)esp_random());
  if (!BT.begin("ROGY_DIRECTO_BT")) {
    Serial.println("ERROR Bluetooth; motores deshabilitados");
    sessionOk = false;
  }
  Serial.println("ROGY DIRECTO 4.5.1 listo. Protocolo ROGY42. Freno corto, rampa 300 ms y tope PWM 215.");
}

void loop() {
  bool client = BT.hasClient();
  if (!client && connected) { stopAll(); sessionOk = false; length = 0; overflow = false; }
  connected = client;
  updateMotors();
  for (uint8_t count = 0; count < 64 && BT.available(); count++) {
    char c = BT.read();
    if (c == '\n' || c == '\r') {
      if (overflow) replyError();
      else { lineBuffer[length] = '\0'; process(lineBuffer); }
      length = 0;
      overflow = false;
    } else if (c < ' ' || c > 126) {
      overflow = true;
      stopAll();
    } else if (!overflow) {
      if (length < sizeof(lineBuffer) - 1) lineBuffer[length++] = c;
      else { overflow = true; stopAll(); }
    }
  }
  updateMotors();
  delay(1);
}
