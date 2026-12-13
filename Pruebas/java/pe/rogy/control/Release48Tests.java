package pe.rogy.control;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.nio.file.Files;
import java.nio.file.Path;

/** 4.8 · Rutas, Misiones y Croquis son un solo libro organizado por ambientes (env). */
public class Release48Tests {
    static int checks;
    static void ok(boolean c, String m) { checks++; if (!c) throw new AssertionError(m); }
    interface Risky { void run() throws Exception; }
    static void rejects(Risky r, String why) { try { r.run(); } catch (Exception ex) { checks++; return; } throw new AssertionError(why); }

    static JSONObject croquis48() throws Exception {
        return new JSONObject("{\"version\":2,\"updatedAt\":1764200000000,\"data\":{\"v\":2,\"envId\":\"casa\",\"envs\":[{\"id\":\"casa\",\"name\":\"Casa\",\"points\":[{\"id\":\"base\",\"name\":\"BASE\",\"h\":180},{\"id\":\"u\",\"name\":\"USUARIO\"}],\"missions\":[]}]}}");
    }
    static JSONObject route(String id, String env, String src, String tgt) throws Exception {
        JSONObject r = new JSONObject().put("id", id).put("name", src + " → " + tgt).put("source", src).put("target", tgt).put("finishSpeech", "")
            .put("presentation", new JSONObject().put("mood", "happy").put("color", "#25dce6").put("title", "Dirigiéndose a").put("target", tgt))
            .put("steps", new JSONArray().put(new JSONObject().put("type", "move").put("direction", "F").put("seconds", 1.2).put("power", 45).put("presentation", new JSONObject()))
                .put(new JSONObject().put("type", "move").put("direction", "F").put("seconds", 0.1).put("power", 45).put("presentation", new JSONObject())));
        if (env != null) r.put("env", env);
        return r;
    }

    public static void main(String[] args) throws Exception {
        Path dir = Files.createTempDirectory("rogy48");
        RouteBook book = new RouteBook(dir.resolve("direct-routes.json").toFile());
        BookEditor ed = new BookEditor(book);
        int legacy = book.snapshot().getJSONArray("routes").length();

        // croquis 4.8 sin rutas dentro (viven en book.routes)
        ok(ed.croquis(croquis48()).optBoolean("saved"), "croquis 4.8 sin rutas dentro es válido");

        // una sola escritura: croquis + rutas nuevas
        JSONArray up = new JSONArray().put(route("r_a", "casa", "BASE", "USUARIO")).put(route("r_b", "casa", "USUARIO", "(por marcar)"));
        JSONObject res = ed.croquis(croquis48(), up, new JSONArray(), new JSONArray());
        JSONObject b = book.snapshot();
        ok(res.optBoolean("saved") && b.getJSONArray("routes").length() == legacy + 2, "saveCroquis agrega las rutas del croquis al libro");
        JSONObject ra = null; for (int i = 0; i < b.getJSONArray("routes").length(); i++) if (b.getJSONArray("routes").getJSONObject(i).getString("id").equals("r_a")) ra = b.getJSONArray("routes").getJSONObject(i);
        ok(ra != null && ra.getString("env").equals("casa") && ra.getJSONArray("steps").getJSONObject(1).getDouble("seconds") == 0.1, "ruta con ambiente y décimas de segundo");

        // reemplazo y borrado en la misma escritura; lo demás no se toca
        JSONObject changed = route("r_a", "casa", "BASE", "USUARIO"); changed.getJSONArray("steps").getJSONObject(0).put("seconds", 2.5);
        ed.croquis(croquis48(), new JSONArray().put(changed), new JSONArray().put("r_b"), new JSONArray());
        b = book.snapshot(); int count = 0; double secs = 0; boolean hasB = false;
        for (int i = 0; i < b.getJSONArray("routes").length(); i++) { JSONObject r = b.getJSONArray("routes").getJSONObject(i); if (r.getString("id").equals("r_a")) { count++; secs = r.getJSONArray("steps").getJSONObject(0).getDouble("seconds"); } if (r.getString("id").equals("r_b")) hasB = true; }
        ok(count == 1 && secs == 2.5 && !hasB && b.getJSONArray("routes").length() == legacy + 1, "reemplaza sin duplicar y borra la ruta quitada en el croquis");

        // una ruta inválida rechaza toda la escritura (nada a medias)
        JSONObject bad = route("r_c", "casa", "BASE", "USUARIO"); bad.getJSONArray("steps").getJSONObject(0).put("power", 500);
        int before = book.snapshot().getJSONArray("routes").length();
        rejects(() -> ed.croquis(croquis48(), new JSONArray().put(bad), new JSONArray(), new JSONArray()), "ruta inválida rechazada");
        ok(book.snapshot().getJSONArray("routes").length() == before, "rechazo sin escrituras a medias");

        // env y trip validados
        rejects(() -> RouteBook.route(route("r_d", "con espacio", "BASE", "USUARIO")), "env inválido");
        JSONObject trip = route("r_e", "casa", "BASE", "USUARIO"); trip.put("trip", "sí");
        rejects(() -> RouteBook.route(trip), "trip debe ser verdadero/falso");
        trip.put("trip", true); RouteBook.route(trip); checks++;

        // crear ruta y misión en un ambiente (Rutas y Misiones)
        JSONObject cr = ed.createRoute("Nueva", "casa");
        JSONObject created = null; for (int i = 0; i < book.snapshot().getJSONArray("routes").length(); i++) if (book.snapshot().getJSONArray("routes").getJSONObject(i).getString("id").equals(cr.getString("id"))) created = book.snapshot().getJSONArray("routes").getJSONObject(i);
        ok(created != null && created.getString("env").equals("casa"), "Nueva ruta queda en el ambiente elegido");
        ok(!book.snapshot().getJSONArray("routes").getJSONObject(0).has("env"), "rutas anteriores siguen sin ambiente");
        JSONObject cm = ed.createMission("Guía", "A601", "casa");
        JSONObject mission = null; for (int i = 0; i < book.snapshot().getJSONArray("missions").length(); i++) if (book.snapshot().getJSONArray("missions").getJSONObject(i).getString("id").equals(cm.getString("id"))) mission = book.snapshot().getJSONArray("missions").getJSONObject(i);
        ok(mission != null && mission.getString("env").equals("casa"), "Nueva misión queda en el ambiente elegido");
        rejects(() -> { JSONObject x = book.snapshot(); x.getJSONArray("missions").getJSONObject(0).put("env", "a b"); RouteBook.validate(x); }, "env de misión inválido");

        // borrar un ambiente: sus misiones se van en la misma escritura
        ed.croquis(croquis48(), new JSONArray(), new JSONArray().put(cr.getString("id")), new JSONArray().put(cm.getString("id")));
        boolean still = false; for (int i = 0; i < book.snapshot().getJSONArray("missions").length(); i++) if (book.snapshot().getJSONArray("missions").getJSONObject(i).getString("id").equals(cm.getString("id"))) still = true;
        ok(!still, "deleteMissions borra las misiones del ambiente");

        // límites ampliados: 150 rutas y 60 misiones
        JSONObject big = book.snapshot(); JSONArray rr = big.getJSONArray("routes"); for (int i = rr.length(); i < 150; i++) rr.put(route("r_x" + i, "casa", "BASE", "USUARIO"));
        RouteBook.validate(big); checks++;
        rr.put(route("r_over", "casa", "BASE", "USUARIO"));
        rejects(() -> RouteBook.validate(big), "más de 150 rutas");

        // un croquis 4.7 (rutas dentro) sigue siendo válido para poder migrarlo
        JSONObject old = croquis48(); old.getJSONObject("data").getJSONArray("envs").getJSONObject(0).put("routes", new JSONArray().put(new JSONObject("{\"id\":\"r1\",\"from\":\"base\",\"to\":\"u\",\"steps\":[{\"type\":\"move\",\"direction\":\"F\",\"seconds\":1,\"power\":45}]}")));
        RouteBook.croquis(old); checks++;
        // ---------- 4.8.1 · misiones con nombres libres (casa: «Usuario casa» y «Baño»)
        RouteBook home = new RouteBook(dir.resolve("casa.json").toFile());
        BookEditor he = new BookEditor(home);
        JSONArray hr = new JSONArray().put(route("h1", "casa", "BASE", "Usuario casa")).put(route("h2", "casa", "Usuario casa", "Baño"))
            .put(route("h3", "casa", "Baño", "BASE")).put(route("h4", "casa", "Usuario casa", "BASE"));
        he.croquis(croquis48(), hr, new JSONArray(), new JSONArray());
        JSONObject created2 = he.createMission("Guiar al baño", "Baño", "casa");
        JSONObject hm = null; for (int i = 0; i < home.snapshot().getJSONArray("missions").length(); i++) if (home.snapshot().getJSONArray("missions").getJSONObject(i).getString("id").equals(created2.getString("id"))) hm = home.snapshot().getJSONArray("missions").getJSONObject(i);
        JSONArray seq = hm.getJSONArray("sequence");
        ok(hm.getString("destination").equals("Baño") && seq.getJSONObject(0).getString("route").equals("h1") && seq.getJSONObject(2).getString("route").equals("h2")
            && seq.getJSONObject(4).getString("route").equals("h3") && hm.getJSONArray("cancelSequence").getJSONObject(0).getString("route").equals("h4"),
            "Nueva misión en Casa toma sus rutas: llamada «Usuario casa», destino «Baño»");
        hm.put("enabled", true);
        JSONObject saved = he.mission(hm);
        ok(saved.optString("issue").isEmpty() && saved.optBoolean("enabled"), "misión con nombres libres queda habilitada: " + saved.optString("issue"));
        // confirmación de inicio en BASE: rechazada
        JSONObject atBase = RouteBook.obj(hm.toString()); JSONArray s2 = atBase.getJSONArray("sequence"); JSONObject cs = s2.getJSONObject(1); s2.remove(1);
        JSONArray s3 = new JSONArray().put(cs); for (int i = 0; i < s2.length(); i++) s3.put(s2.getJSONObject(i)); atBase.put("sequence", s3);
        ok(!BookEditor.problem(home.snapshot(), atBase).isEmpty(), "confirmación de inicio en BASE rechazada");
        // el regreso si cancela debe salir del punto de llamada
        JSONObject badCancel = RouteBook.obj(hm.toString()); badCancel.put("cancelSequence", new JSONArray().put(new JSONObject().put("type", "route").put("route", "h3")));
        ok(BookEditor.problem(home.snapshot(), badCancel).toUpperCase().contains("USUARIO CASA"), "regreso si cancela debe unir el punto de llamada con BASE");
        // finalización en otro lugar: rechazada con el nombre del destino
        JSONObject otherDest = RouteBook.obj(hm.toString()); otherDest.put("destination", "Cocina");
        ok(BookEditor.problem(home.snapshot(), otherDest).toUpperCase().contains("COCINA"), "finalización debe ser en el destino elegido");
        rejects(() -> RouteBook.missionBase(new JSONObject().put("id", "m_x").put("destination", "x".repeat(41)).put("sequence", new JSONArray()).put("cancelSequence", new JSONArray())), "destino de más de 40 caracteres");
        rejects(() -> RouteBook.missionBase(new JSONObject().put("id", "m_x").put("destination", "Ba\u0007ño").put("sequence", new JSONArray()).put("cancelSequence", new JSONArray())), "destino con caracteres de control");
        // una sola misión habilitada por destino, sin importar mayúsculas
        JSONObject twin = RouteBook.obj(hm.toString()); twin.put("id", "m_twin").put("destination", "BAÑO");
        JSONObject b2 = home.snapshot(); b2.getJSONArray("missions").put(twin);
        rejects(() -> RouteBook.validate(b2), "dos misiones habilitadas al mismo destino (Baño y BAÑO)");
        // ---------- 4.8.3 · giro por ángulo atascado cerca del objetivo: la potencia vuelve a subir
        DirectEngine eng = new DirectEngine(new Release46Tests.Host());
        JSONObject turn = new JSONObject("{\"id\":\"t\",\"name\":\"g\",\"source\":\"BASE\",\"target\":\"X\",\"steps\":[{\"type\":\"turn\",\"degrees\":90,\"power\":100,\"turnMode\":\"angle\"}]}");
        DirectEngine.Input gi = Release46Tests.in(0, 'S', 0);
        eng.start(turn, -1, "", gi, 0);
        int early = -1, stuck = -1, moving = -1;
        for (long t = 50; t <= 1800; t += 50) { DirectEngine.Input x = Release46Tests.in(80, 'E', 200); eng.tick(x, t); if (t == 300) early = eng.power(); if (t == 1800) stuck = eng.power(); }
        ok(early == 40, "cerca del ángulo (faltan 10°) baja al 40 %: " + early);
        ok(stuck == 100, "atascado más de 1,5 s: vuelve a la potencia pedida: " + stuck);
        eng.tick(Release46Tests.in(84, 'E', 200), 1850); moving = eng.power();
        ok(moving == 40, "en cuanto avanza otra vez, vuelve a frenar para no pasarse: " + moving);
        for (long t = 1900; t <= 2400; t += 50) eng.tick(Release46Tests.in(89, 'E', 200), t);
        ok(eng.command() == 'S', "dentro de ±3° se detiene");
        System.out.println("PASS Release48Tests " + checks + " comprobaciones · un solo libro por ambientes: guardado conjunto, env, límites, migración; misiones con nombres libres");
    }
}
