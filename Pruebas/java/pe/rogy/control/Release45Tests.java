package pe.rogy.control;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.nio.file.Files;

/** 4.5 · Historial de paradas y tolerancias revisadas del secuenciador. */
public class Release45Tests {
    static int checks;
    static void ok(boolean c, String m) { checks++; if (!c) throw new AssertionError(m); }

    static class Host implements DirectEngine.Host {
        public void present(JSONObject p, String d) {}
        public void speak(String s) {}
        public void audio(String id, long a, long b) {}
        public void silence() {}
        public boolean speechBusy() { return false; }
        public boolean audioBusy() { return false; }
    }

    static DirectEngine.Input in(double yaw, char applied, int pwm) {
        DirectEngine.Input i = new DirectEngine.Input();
        i.bt = true; i.angleFresh = true; i.yaw = yaw; i.applied = applied; i.pwm = pwm;
        return i;
    }

    static JSONObject route(String stepJson) throws Exception {
        return new JSONObject("{\"id\":\"r1\",\"name\":\"Prueba\",\"source\":\"BASE\",\"target\":\"USUARIO\",\"steps\":[" + stepJson + "]}");
    }

    public static void main(String[] args) throws Exception {
        // ---------- Historial persistente
        File dir = Files.createTempDirectory("rogy45").toFile();
        File file = new File(dir, "fault-log.json");
        FaultLog log = new FaultLog(file);
        ok(log.snapshot().length() == 0, "historial vacío al inicio");
        log.record(1000, "fallo", "Lectura angular perdida", new JSONObject().put("route", "BASE → USUARIO").put("step", 3));
        log.record(2000, "detenido", "Parada del operador", null);
        JSONArray s = log.snapshot();
        ok(s.length() == 2 && s.getJSONObject(0).getString("reason").equals("Parada del operador"), "el más reciente primero");
        ok(s.getJSONObject(1).getJSONObject("context").getInt("step") == 3, "guarda contexto");
        FaultLog reopened = new FaultLog(file);
        ok(reopened.snapshot().length() == 2, "sobrevive a cerrar la app");
        for (int i = 0; i < 60; i++) reopened.record(3000 + i, "fallo", "x" + i, null);
        ok(reopened.snapshot().length() == FaultLog.MAX, "limitado a " + FaultLog.MAX + " entradas");
        ok(reopened.snapshot().getJSONObject(0).getString("reason").equals("x59"), "conserva los más recientes");
        reopened.record(9, null, "", null);
        ok(reopened.snapshot().getJSONObject(0).getString("reason").equals("Sin motivo"), "motivo vacío controlado");
        reopened.clear();
        ok(new FaultLog(file).snapshot().length() == 0, "borrar historial persiste");
        Files.write(file.toPath(), "{dañado".getBytes("UTF-8"));
        ok(new FaultLog(file).snapshot().length() == 0, "archivo dañado no bloquea la app");

        // ---------- Tolerancias del secuenciador
        // Demora de la interfaz de 0.9 s ya no aborta (el ESP32 se protege solo con su vigilancia).
        DirectEngine e = new DirectEngine(new Host());
        e.start(route("{\"type\":\"move\",\"direction\":\"F\",\"power\":100,\"seconds\":2}"), -1, "", in(0, 'S', 0), 0);
        e.tick(in(0, 'S', 0), 50);
        e.tick(in(0, 'F', 255), 100);
        e.tick(in(0, 'F', 255), 1000);
        ok(e.active(), "demora de 0.9 s tolerada");
        e.tick(in(0, 'F', 255), 2200);
        ok(!e.active() && e.snapshot().getString("status").equals("failed"), "demora mayor de 1 s sí detiene");
        ok(e.snapshot().getString("reason").contains("1 s"), "motivo claro de la demora");

        // Giro por ángulo: un cabeceo de 10° al arrancar ya no se toma como 'giro al revés'.
        DirectEngine t = new DirectEngine(new Host());
        t.start(route("{\"type\":\"turn\",\"turnMode\":\"angle\",\"degrees\":90,\"power\":100}"), -1, "", in(0, 'S', 0), 0);
        long now = 0;
        for (int k = 0; k < 4; k++) { now += 50; t.tick(in(0, 'E', 255), now); }
        now += 50; t.tick(in(-10, 'E', 255), now);
        ok(t.active(), "cabeceo de -10° tolerado");
        now += 50; t.tick(in(-16, 'E', 255), now);
        ok(!t.active() && t.snapshot().getString("reason").contains("contrario"), "-16° sí indica giro invertido");

        // Giro por ángulo completa y se detiene (luego el firmware frena).
        DirectEngine g = new DirectEngine(new Host());
        g.start(route("{\"type\":\"turn\",\"turnMode\":\"angle\",\"degrees\":90,\"power\":100}"), -1, "", in(0, 'S', 0), 0);
        now = 0; double yaw = 0;
        for (int k = 0; k < 200 && g.active(); k++) {
            now += 50;
            char cmd = g.command();
            if (cmd == 'E') yaw += 2.5;
            g.tick(in(yaw, cmd, cmd == 'S' ? 0 : 255), now);
        }
        ok(!g.active() && g.snapshot().getString("status").equals("completed"), "giro de 90° completo: " + g.snapshot().optString("reason"));
        ok(Math.abs(yaw - 90) <= 3.5, "termina dentro del margen de 3°: " + yaw);

        System.out.println("PASS " + checks + " release 4.5 checks · historial persistente, demora 1 s, cabeceo 15°, giro completo");
    }
}
