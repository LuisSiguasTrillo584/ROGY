package pe.rogy.control;

import org.json.JSONArray;
import org.json.JSONObject;

/** 4.9 · Pruebas por tramos en Entrenamiento: llamada (ida y vuelta), guía sin regreso y misión completa. */
public class Release49Tests {
    static int checks;
    static void ok(boolean c, String m) { checks++; if (!c) throw new AssertionError(m); }
    interface Risky { void run() throws Exception; }
    static String rejects(Risky r, String why) { try { r.run(); } catch (Exception ex) { checks++; return ex.getMessage(); } throw new AssertionError(why); }

    /** Motor simulado: registra qué rutas se ejecutan y qué muestra el rostro. */
    static class Motion implements TrainingSession.Motion {
        boolean running; String result = "idle", lastTitle = "", lastTarget = "";
        final java.util.List<String> ran = new java.util.ArrayList<>();
        public boolean ready() { return false; }
        public boolean running() { return running; }
        public String result() { return result; }
        public void run(JSONObject r, String d, boolean s) { running = true; result = "running"; ran.add(r.optString("id")); }
        public void prompt(String text, String title, String target) { lastTitle = title; lastTarget = target; }
        public void stop() { running = false; result = "cancelled"; }
        public void completeSimulation() { running = false; result = "completed"; }
    }

    static JSONObject block(String type, String route) throws Exception {
        JSONObject b = new JSONObject().put("type", type);
        if (route != null) b.put("route", route); else b.put("timeout", 30).put("prompt", "");
        return b;
    }
    /** Libro de ejemplo con la misión A601 en forma de bloques (sequence/cancelSequence). */
    static JSONObject book(boolean withReturn, boolean withCancel) throws Exception {
        JSONObject b = RouteBook.defaults();
        JSONObject m = b.getJSONArray("missions").getJSONObject(0);
        JSONArray seq = new JSONArray().put(block("route", "base_usuario")).put(block("confirm_start", null)).put(block("route", "usuario_a601")).put(block("confirm_finish", null));
        if (withReturn) seq.put(block("route", "a601_base"));
        m.put("sequence", seq).put("cancelSequence", withCancel ? new JSONArray().put(block("route", "usuario_base")) : new JSONArray());
        return b;
    }
    static void finishRoute(TrainingSession t, long n) throws Exception { t.completeRoute(n); t.tick(n); }

    public static void main(String[] args) throws Exception {
        // 1) Llamada: BASE → USUARIO → confirmar → USUARIO → BASE (la guía y el regreso del aula no hacen falta)
        {
            Motion mo = new Motion(); TrainingSession t = new TrainingSession(mo);
            t.start(book(false, true), "m_a601", true, false, false, 1000, "call");
            ok(mo.ran.equals(java.util.List.of("base_usuario")), "Llamada empieza con BASE → USUARIO");
            ok(t.snapshot(1000).getString("scope").equals("call"), "El estado informa el tipo de prueba");
            finishRoute(t, 1100);
            ok(t.snapshot(1100).getString("phase").equals("waiting_pickup"), "Llamada espera la confirmación de inicio");
            t.answer("start", 1200);
            ok(mo.ran.get(mo.ran.size() - 1).equals("usuario_base"), "En la prueba de llamada, «comenzar» también vuelve a BASE");
            ok(t.snapshot(1200).getString("phase").equals("returning"), "El regreso se muestra como regreso");
            finishRoute(t, 1300);
            JSONObject s = t.snapshot(1300);
            ok(!s.getBoolean("active") && s.getString("status").equals("completed"), "Llamada completada");
            ok(s.getString("reason").contains("llamada") && s.getString("reason").contains("BASE"), "Mensaje claro al terminar la llamada");
            ok(!mo.ran.contains("usuario_a601"), "La llamada nunca ejecuta la guía");
        }
        // 1b) Llamada con «Cancelar»
        {
            Motion mo = new Motion(); TrainingSession t = new TrainingSession(mo);
            t.start(book(false, true), "m_a601", true, false, false, 1000, "call");
            finishRoute(t, 1100); t.answer("cancel", 1200);
            ok(mo.ran.get(mo.ran.size() - 1).equals("usuario_base"), "Cancelar en la llamada vuelve a BASE");
            finishRoute(t, 1300);
            ok(t.snapshot(1300).getString("status").equals("completed"), "Llamada cancelada termina en BASE");
        }
        // 1c) Llamada sin la ruta de vuelta: error claro
        {
            TrainingSession t = new TrainingSession(new Motion());
            String why = rejects(() -> t.start(book(false, false), "m_a601", true, false, false, 1000, "call"), "Llamada sin regreso se rechaza");
            ok(why.contains("USUARIO → BASE"), "El aviso dice qué ruta falta: " + why);
            ok(!t.active(), "Sin prueba activa tras el rechazo");
        }
        // 2) Guía sin regreso: BASE → USUARIO → confirmar → A601 → confirmar llegada → fin (sin a601_base ni usuario_base)
        {
            Motion mo = new Motion(); TrainingSession t = new TrainingSession(mo);
            t.start(book(false, false), "m_a601", true, false, false, 1000, "guide");
            finishRoute(t, 1100); t.answer("start", 1200);
            ok(mo.ran.equals(java.util.List.of("base_usuario", "usuario_a601")), "Guía ejecuta ida y guía");
            ok(t.snapshot(1200).getString("phase").equals("guide"), "Tramo de guía (no «regresando»)");
            finishRoute(t, 1300);
            ok(t.snapshot(1300).getString("phase").equals("waiting_arrival"), "Espera la confirmación de llegada");
            t.answer("finish", 1400);
            JSONObject s = t.snapshot(1400);
            ok(s.getString("status").equals("completed"), "Guía completada sin ruta de regreso");
            ok(s.getString("reason").contains("A601") && s.getString("reason").contains("BASE"), "Avisa que ROGY quedó en A601 y hay que llevarlo a BASE: " + s.getString("reason"));
            ok(mo.lastTitle.equals("Llegamos a") && mo.lastTarget.equals("A601"), "El rostro no dice «Disponible en BASE» si quedó en el aula");
            ok(mo.ran.size() == 2, "No ejecuta ningún regreso");
        }
        // 2b) Guía con la misión completa guardada: aun así no ejecuta el regreso
        {
            Motion mo = new Motion(); TrainingSession t = new TrainingSession(mo);
            t.start(book(true, true), "m_a601", true, false, false, 1000, "guide");
            finishRoute(t, 1100); t.answer("start", 1200); finishRoute(t, 1300); t.answer("finish", 1400);
            ok(!mo.ran.contains("a601_base"), "Guía no ejecuta A601 → BASE aunque exista");
        }
        // 2c) Guía cancelada sin lista alternativa: termina en el punto de llamada
        {
            Motion mo = new Motion(); TrainingSession t = new TrainingSession(mo);
            t.start(book(false, false), "m_a601", true, false, false, 1000, "guide");
            finishRoute(t, 1100); t.answer("cancel", 1200);
            JSONObject s = t.snapshot(1200);
            ok(s.getString("status").equals("completed") && s.getString("reason").contains("USUARIO"), "Cancelar sin regreso termina en USUARIO: " + s.getString("reason"));
        }
        // 2d) Guía sin confirmación de llegada: termina al llegar al destino
        {
            JSONObject b = book(false, false);
            b.getJSONArray("missions").getJSONObject(0).getJSONArray("sequence").remove(3);
            Motion mo = new Motion(); TrainingSession t = new TrainingSession(mo);
            t.start(b, "m_a601", true, false, false, 1000, "guide");
            finishRoute(t, 1100); t.answer("start", 1200); finishRoute(t, 1300);
            ok(t.snapshot(1300).getString("status").equals("completed"), "Guía sin «Confirmar finalización» termina al llegar");
        }
        // 2e) Guía sin destino o sin la ruta de guía
        {
            JSONObject b = book(false, false);
            b.getJSONArray("missions").getJSONObject(0).put("destination", "");
            rejects(() -> new TrainingSession(new Motion()).start(b, "m_a601", true, false, false, 1000, "guide"), "Guía sin destino se rechaza");
            JSONObject c = book(false, false);
            JSONArray seq = c.getJSONArray("missions").getJSONObject(0).getJSONArray("sequence");
            seq.remove(3); seq.remove(2);
            String why = rejects(() -> new TrainingSession(new Motion()).start(c, "m_a601", true, false, false, 1000, "guide"), "Guía sin ruta al destino se rechaza");
            ok(why.contains("A601"), "El aviso nombra el destino: " + why);
            JSONObject d = book(false, false);
            d.getJSONArray("missions").getJSONObject(0).getJSONArray("sequence").remove(1);
            why = rejects(() -> new TrainingSession(new Motion()).start(d, "m_a601", true, false, false, 1000, "guide"), "Sin confirmar inicio se rechaza");
            ok(why.contains("Confirmar inicio"), "El aviso pide «Confirmar inicio»: " + why);
        }
        // 3) Misión completa: sigue exigiendo el regreso (sin cambios)
        {
            rejects(() -> new TrainingSession(new Motion()).start(book(false, true), "m_a601", true, false, false, 1000, "full"), "Completa sin regreso se rechaza");
            Motion mo = new Motion(); TrainingSession t = new TrainingSession(mo);
            t.start(book(true, true), "m_a601", true, false, false, 1000, "full");
            finishRoute(t, 1100); t.answer("start", 1200); finishRoute(t, 1300); t.answer("finish", 1400); finishRoute(t, 1500);
            ok(mo.ran.equals(java.util.List.of("base_usuario", "usuario_a601", "a601_base")), "Completa ejecuta ida, guía y regreso");
            ok(t.snapshot(1500).getString("reason").contains("regreso a BASE"), "Completa termina en BASE");
            // la firma anterior (sin tipo) sigue siendo la misión completa
            rejects(() -> new TrainingSession(new Motion()).start(book(false, true), "m_a601", true, false, false, 1000), "Firma 4.8 = misión completa");
        }
        // 4) Con motores exige BASE en cualquier tipo
        rejects(() -> new TrainingSession(new Motion()).start(book(false, true), "m_a601", false, false, false, 1000, "call"), "Prueba real exige confirmar BASE");
        // 5) La prueba no cambia el libro guardado ni habilita misiones reales
        {
            JSONObject b = book(false, true); String before = b.toString();
            new TrainingSession(new Motion()).start(b, "m_a601", true, false, false, 1000, "call");
            ok(b.toString().equals(before), "El libro no se modifica al probar");
        }
        // 6) MissionPlan.trial directo: plan recortado
        {
            java.util.Map<String, JSONObject> rr = new java.util.LinkedHashMap<>();
            JSONArray a = RouteBook.defaults().getJSONArray("routes");
            for (int i = 0; i < a.length(); i++) rr.put(a.getJSONObject(i).getString("id"), a.getJSONObject(i));
            JSONObject m = book(true, true).getJSONArray("missions").getJSONObject(0);
            JSONObject g = MissionPlan.trial(m, rr, "guide");
            ok(g.getJSONArray("sequence").length() == 4 && g.getString("trialEnd").equals("A601"), "Plan de guía corta en la confirmación de llegada");
            JSONObject c = MissionPlan.trial(m, rr, "call");
            ok(c.getJSONArray("sequence").length() == 2 && c.getBoolean("trialThenAlternate"), "Plan de llamada corta en la confirmación de inicio");
            rejects(() -> MissionPlan.trial(m, rr, "otro"), "Tipo desconocido se rechaza");
        }
        // 7) 4.9.2 · el ejemplo del plano del piso 6 (generado por ui49_test.py) pasa la validación real del celular
        if (args.length > 0 && new java.io.File(args[0]).exists()) {
            JSONObject b = new JSONObject(new String(java.nio.file.Files.readAllBytes(java.nio.file.Path.of(args[0])), java.nio.charset.StandardCharsets.UTF_8));
            java.nio.file.Path dir = java.nio.file.Files.createTempDirectory("rogy492");
            RouteBook rb = new RouteBook(dir.resolve("direct-routes.json").toFile());
            JSONObject res = new BookEditor(rb).save(b, "");
            ok(res.optBoolean("saved"), "El libro con el piso 6 se guarda en el celular");
            JSONObject snap = rb.snapshot(); int p6 = 0; String mid = null;
            JSONArray rr = snap.getJSONArray("routes");
            for (int i = 0; i < rr.length(); i++) if (rr.getJSONObject(i).optString("env").equals("piso6plano") && !rr.getJSONObject(i).optBoolean("trip")) p6++;
            ok(p6 == 15, "15 rutas del plano en el libro: " + p6);
            int tr = 0; for (int i = 0; i < rr.length(); i++) if (rr.getJSONObject(i).optString("id").startsWith("p6_") && rr.getJSONObject(i).optBoolean("trip")) tr++;
            ok(tr == 15, "15 trayectos de regreso (14 destinos + si no acepta): " + tr);
            JSONArray mm = snap.getJSONArray("missions");
            int full = 0;
            for (int i = 0; i < mm.length(); i++) { String id = mm.getJSONObject(i).getString("id"); if (!id.startsWith("m_p6_")) continue; mid = id;
                Motion fm = new Motion(); TrainingSession ft = new TrainingSession(fm); ft.start(snap, id, true, false, false, 1000, "full");
                ft.completeRoute(1100); ft.tick(1100); ft.answer("start", 1200); ft.completeRoute(1300); ft.tick(1300); ft.answer("finish", 1400); ft.completeRoute(1500); ft.tick(1500);
                ok(ft.snapshot(1500).getString("status").equals("completed") && fm.ran.size() == 3, "Piso 6 · " + id + ": ida, guía y regreso completos"); full++; }
            ok(full == 14, "14 misiones completas del piso 6: " + full);
            ok(mid != null, "Misiones del plano guardadas");
            for (String sc : new String[]{"call", "guide", "full"}) {
                Motion mo = new Motion(); TrainingSession t = new TrainingSession(mo);
                t.start(snap, mid, true, false, false, 1000, sc);
                ok(t.active() && mo.ran.size() == 1, "Piso 6 · A601 lista para la prueba «" + sc + "»");
                t.stop("fin");
            }
        }
        // 8) 4.9.12 · «Acerca de»: solo se abren el correo y el GitHub del autor
        ok(ExternalLinks.allowed("mailto:luis.e.siguas.trillo@gmail.com"), "Correo del autor permitido");
        ok(ExternalLinks.allowed("https://github.com/LuisSiguasTrillo584/ROGY"), "Repositorio del autor permitido");
        ok(!ExternalLinks.allowed("mailto:otro@ejemplo.com"), "Otro correo rechazado");
        ok(!ExternalLinks.allowed("mailto:luis.e.siguas.trillo@gmail.com?body=x"), "Correo con parámetros rechazado");
        ok(!ExternalLinks.allowed("https://github.com/otro/ROGY"), "Otro GitHub rechazado");
        ok(!ExternalLinks.allowed("https://github.com/LuisSiguasTrillo584.evil.com/x"), "Dominio falso rechazado");
        ok(!ExternalLinks.allowed("https://github.com/LuisSiguasTrillo584/ROGY?x=1"), "Parámetros rechazados");
        ok(!ExternalLinks.allowed("javascript:alert(1)") && !ExternalLinks.allowed(null) && !ExternalLinks.allowed("intent://x"), "Esquemas peligrosos rechazados");
        System.out.println("PASS Release49Tests " + checks + " comprobaciones · pruebas por tramos: llamada, guía sin regreso, misión completa");
    }
}
