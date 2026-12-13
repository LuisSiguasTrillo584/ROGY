package pe.rogy.control;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** 4.6 · Parada rápida opcional (contramarcha corta al terminar un tramo por tiempo). */
public class Release46Tests {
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

    /** Una orden enviada con su instante y potencia. */
    static final class Sample { final long t; final char c; final int p; final int[] w; Sample(long t, char c, int p, int[] w) { this.t = t; this.c = c; this.p = p; this.w = w; } }

    /** Simula el ESP32 confirmando al instante la orden del tick anterior. */
    static List<Sample> run(DirectEngine e, String step, long until) throws Exception {
        List<Sample> out = new ArrayList<>();
        e.start(route(step), -1, "", in(0, 'S', 0), 0);
        char applied = 'S'; int pwm = 0;
        for (long now = 50; now <= until && e.active(); now += 50) {
            e.tick(in(0, applied, pwm), now);
            int[] w = e.wheels();
            char c = w != null ? 'V' : e.command();
            out.add(new Sample(now, c, e.power(), w));
            applied = c; pwm = c == 'S' ? 0 : 200;
        }
        return out;
    }

    static long duration(List<Sample> s, char c) { long first = -1, last = -1; for (Sample x : s) if (x.c == c) { if (first < 0) first = x.t; last = x.t; } return first < 0 ? 0 : last - first + 50; }
    static boolean has(List<Sample> s, char c) { for (Sample x : s) if (x.c == c) return true; return false; }
    static int powerOf(List<Sample> s, char c) { for (Sample x : s) if (x.c == c) return x.p; return -1; }

    static void rejects(JSONObject book, String why) { try { RouteBook.validate(book); } catch (Exception ex) { checks++; return; } throw new AssertionError(why); }

    public static void main(String[] args) throws Exception {
        // ---------- Apagada (valor por defecto): comportamiento idéntico a 4.5
        DirectEngine off = new DirectEngine(new Host());
        List<Sample> a = run(off, "{\"type\":\"move\",\"direction\":\"F\",\"power\":45,\"seconds\":1}", 5000);
        ok(has(a, 'F') && !has(a, 'B'), "apagada: no hay contramarcha");
        ok(off.snapshot().getString("status").equals("completed"), "apagada: la ruta termina");

        // ---------- Encendida: F -> B corto con potencia limitada -> S -> siguiente
        DirectEngine on = new DirectEngine(new Host());
        on.quickStop(true, 200, 30);
        List<Sample> b = run(on, "{\"type\":\"move\",\"direction\":\"F\",\"power\":45,\"seconds\":1}", 5000);
        ok(has(b, 'B'), "encendida: aparece la contramarcha B");
        long rev = duration(b, 'B');
        ok(rev >= 150 && rev <= 250, "contramarcha dura unos 200 ms (" + rev + ")");
        ok(powerOf(b, 'B') == 30, "contramarcha limitada al 30 %");
        int lastB = -1, firstF = -1, lastF = -1;
        for (int k = 0; k < b.size(); k++) { if (b.get(k).c == 'B') lastB = k; if (b.get(k).c == 'F') { if (firstF < 0) firstF = k; lastF = k; } }
        ok(lastF < lastB, "la contramarcha va después del avance");
        ok(b.get(lastB + 1).c == 'S', "después de la contramarcha se manda S (freno corto)");
        ok(on.snapshot().getString("status").equals("completed"), "encendida: la ruta termina");
        ok(duration(b, 'F') >= 1000, "el tramo de avance conserva su duración");

        // ---------- La potencia de contramarcha nunca supera la del tramo
        DirectEngine low = new DirectEngine(new Host());
        low.quickStop(true, 200, 50);
        List<Sample> c = run(low, "{\"type\":\"move\",\"direction\":\"F\",\"power\":20,\"seconds\":0.5}", 5000);
        ok(powerOf(c, 'B') == 20, "contramarcha no supera la potencia del tramo");

        // ---------- Sentidos opuestos
        String[][] pairs = {{"B", "F"}, {"L", "R"}, {"R", "L"}};
        for (String[] p : pairs) {
            DirectEngine d = new DirectEngine(new Host()); d.quickStop(true, 200, 30);
            List<Sample> s = run(d, "{\"type\":\"move\",\"direction\":\"" + p[0] + "\",\"power\":40,\"seconds\":0.5}", 5000);
            ok(has(s, p[1].charAt(0)), "contramarcha de " + p[0] + " es " + p[1]);
        }
        DirectEngine turn = new DirectEngine(new Host()); turn.quickStop(true, 200, 30);
        List<Sample> t = run(turn, "{\"type\":\"turn\",\"turnMode\":\"time\",\"degrees\":90,\"power\":40,\"seconds\":0.6}", 5000);
        ok(has(t, 'E') && has(t, 'Q'), "giro por tiempo a la derecha se frena con Q");
        DirectEngine wheel = new DirectEngine(new Host()); wheel.quickStop(true, 200, 30);
        List<Sample> w = run(wheel, "{\"type\":\"motor\",\"motor\":2,\"power\":40,\"seconds\":0.5}", 5000);
        ok(has(w, '2') && has(w, '6'), "prueba de rueda 2 se frena con 6");
        ok(DirectEngine.opposite('S') == 'S' && DirectEngine.opposite('7') == '3', "opuestos de S y 7");

        // ---------- Mantener rumbo (vector por rueda): contramarcha simple sin corrección
        DirectEngine hold = new DirectEngine(new Host()); hold.quickStop(true, 200, 30);
        List<Sample> h = run(hold, "{\"type\":\"move\",\"direction\":\"F\",\"power\":45,\"seconds\":0.5,\"holdHeading\":true}", 5000);
        ok(has(h, 'V') && has(h, 'B'), "mantener rumbo: V y luego B");
        for (Sample x : h) if (x.c == 'B') ok(x.w == null, "contramarcha sin vector de corrección");

        // ---------- Giro por ángulo: no se aplica (lazo cerrado con giroscopio)
        DirectEngine ang = new DirectEngine(new Host()); ang.quickStop(true, 200, 30);
        ang.start(route("{\"type\":\"turn\",\"turnMode\":\"angle\",\"degrees\":30,\"power\":40}"), -1, "", in(0, 'S', 0), 0);
        char ap = 'S'; double yaw = 0; boolean sawQ = false;
        for (long now = 50; now < 6000 && ang.active(); now += 50) {
            ang.tick(in(yaw, ap, ap == 'S' ? 0 : 200), now);
            ap = ang.command(); if (ap == 'E') yaw += 3; if (ap == 'Q') sawQ = true;
        }
        ok(!sawQ, "giro por ángulo sin contramarcha");
        ok(ang.snapshot().getString("status").equals("completed"), "giro por ángulo termina");

        // ---------- PARAR y fallos: nunca contramarcha
        DirectEngine stop = new DirectEngine(new Host()); stop.quickStop(true, 300, 30);
        stop.start(route("{\"type\":\"move\",\"direction\":\"F\",\"power\":45,\"seconds\":3}"), -1, "", in(0, 'S', 0), 0);
        stop.tick(in(0, 'S', 0), 50); stop.tick(in(0, 'F', 200), 100); stop.tick(in(0, 'F', 200), 150);
        stop.stop("Parada del operador");
        ok(stop.command() == 'S' && !stop.active(), "PARAR manda S de inmediato");
        stop.tick(in(0, 'S', 0), 200);
        ok(stop.command() == 'S', "PARAR no genera contramarcha");
        DirectEngine lost = new DirectEngine(new Host()); lost.quickStop(true, 300, 30);
        lost.start(route("{\"type\":\"move\",\"direction\":\"F\",\"power\":45,\"seconds\":3}"), -1, "", in(0, 'S', 0), 0);
        lost.tick(in(0, 'S', 0), 50); lost.tick(in(0, 'F', 200), 100);
        DirectEngine.Input gone = in(0, 'S', 0); gone.bt = false;
        lost.tick(gone, 150);
        ok(lost.command() == 'S' && lost.snapshot().getString("status").equals("failed"), "Bluetooth perdido: S sin contramarcha");

        // ---------- Límites de los ajustes
        DirectEngine clamp = new DirectEngine(new Host()); clamp.quickStop(true, 5000, 99);
        List<Sample> k = run(clamp, "{\"type\":\"move\",\"direction\":\"F\",\"power\":100,\"seconds\":0.5}", 6000);
        ok(duration(k, 'B') <= 650, "tiempo recortado a 600 ms");
        ok(powerOf(k, 'B') == 60, "potencia recortada al 60 %");

        // ---------- Validación y compatibilidad del archivo de rutas
        JSONObject book = RouteBook.defaults();
        RouteBook.validate(book); checks++;                                   // archivo 4.5 sin claves nuevas
        JSONObject good = new JSONObject(book.toString()).put("quickStop", true).put("quickStopMs", 250).put("quickStopPower", 35);
        RouteBook.validate(good); checks++;
        rejects(new JSONObject(book.toString()).put("quickStop", "si"), "quickStop debe ser booleano");
        rejects(new JSONObject(book.toString()).put("quickStopMs", 50), "tiempo mínimo 100 ms");
        rejects(new JSONObject(book.toString()).put("quickStopMs", 700), "tiempo máximo 600 ms");
        rejects(new JSONObject(book.toString()).put("quickStopPower", 70), "potencia máxima 60 %");
        rejects(new JSONObject(book.toString()).put("quickStopPower", 5), "potencia mínima 10 %");

        // ---------- Calibración por indicación (stopMode)
        DirectEngine own = new DirectEngine(new Host());                      // general apagada, la indicación calibra
        List<Sample> o = run(own, "{\"type\":\"move\",\"direction\":\"F\",\"power\":80,\"seconds\":1,\"stopMode\":\"custom\",\"stopMs\":400,\"stopPower\":50}", 6000);
        long ownRev = duration(o, 'B');
        ok(ownRev >= 350 && ownRev <= 450, "calibrada: 400 ms aunque la general esté apagada (" + ownRev + ")");
        ok(powerOf(o, 'B') == 50, "calibrada: 50 %");
        DirectEngine none = new DirectEngine(new Host()); none.quickStop(true, 200, 30);
        List<Sample> n = run(none, "{\"type\":\"move\",\"direction\":\"F\",\"power\":80,\"seconds\":1,\"stopMode\":\"off\"}", 6000);
        ok(!has(n, 'B'), "sin contramarcha en esta indicación aunque la general esté activa");
        ok(none.snapshot().getString("status").equals("completed"), "stopMode off termina");
        DirectEngine gen = new DirectEngine(new Host()); gen.quickStop(true, 200, 30);
        List<Sample> g = run(gen, "{\"type\":\"move\",\"direction\":\"F\",\"power\":80,\"seconds\":1,\"stopMode\":\"general\",\"stopMs\":500,\"stopPower\":55}", 6000);
        ok(powerOf(g, 'B') == 30 && duration(g, 'B') <= 250, "general ignora los valores propios guardados");
        DirectEngine capped = new DirectEngine(new Host());
        List<Sample> cp = run(capped, "{\"type\":\"move\",\"direction\":\"F\",\"power\":25,\"seconds\":1,\"stopMode\":\"custom\",\"stopMs\":300,\"stopPower\":60}", 6000);
        ok(powerOf(cp, 'B') == 25, "calibrada tampoco supera la potencia del tramo");
        DirectEngine longRun = new DirectEngine(new Host()); longRun.quickStop(true, 200, 30);
        List<Sample> lr = run(longRun, "{\"type\":\"move\",\"direction\":\"F\",\"power\":100,\"seconds\":12,\"stopMode\":\"custom\",\"stopMs\":350,\"stopPower\":45}", 20000);
        ok(duration(lr, 'F') >= 12000 && powerOf(lr, 'B') == 45, "tramo de 12 s con su propia calibración");
        String step = "{\"type\":\"move\",\"direction\":\"F\",\"power\":45,\"seconds\":1%s}";
        JSONObject r1 = route(String.format(step, ",\"stopMode\":\"custom\",\"stopMs\":250,\"stopPower\":35")).put("presentation", new JSONObject());
        RouteBook.route(r1); checks++;
        for (String bad : new String[]{",\"stopMode\":\"rapido\"", ",\"stopMode\":\"custom\"", ",\"stopMode\":\"custom\",\"stopMs\":50,\"stopPower\":30", ",\"stopMode\":\"custom\",\"stopMs\":300,\"stopPower\":80"}) {
            try { RouteBook.route(route(String.format(step, bad))); throw new IllegalStateException("aceptó " + bad); }
            catch (IllegalStateException ex) { throw new AssertionError(ex.getMessage()); }
            catch (Exception ex) { checks++; }
        }
        RouteBook.route(route(String.format(step, ",\"stopMode\":\"off\""))); checks++;

        System.out.println("PASS Release46Tests " + checks + " comprobaciones");
    }
}
