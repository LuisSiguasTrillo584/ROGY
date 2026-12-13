package pe.rogy.control;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

/** 4.7 · Croquis guardado en el libro del celular y misiones creadas desde el croquis.
 *  Uso: java pe.rogy.control.Release47Tests [build/croquis_fixture.json]
 *  El archivo opcional lo genera Pruebas/croquis_core_test.js con las rutas y la misión que arma el núcleo JS. */
public class Release47Tests {
    static int checks;
    static void ok(boolean c, String m) { checks++; if (!c) throw new AssertionError(m); }
    interface Risky { void run() throws Exception; }
    static void rejects(Risky r, String why) { try { r.run(); } catch (Exception ex) { checks++; return; } throw new AssertionError(why); }

    static JSONObject croquis(String extraEnv) throws Exception {
        String env = "{\"id\":\"e1\",\"name\":\"Casa\",\"points\":[{\"id\":\"base\",\"name\":\"BASE\",\"h\":180},{\"id\":\"p1\",\"name\":\"USUARIO\",\"h\":null}],"
            + "\"routes\":[{\"id\":\"r1\",\"from\":\"base\",\"to\":\"p1\",\"steps\":[{\"type\":\"move\",\"direction\":\"F\",\"seconds\":5,\"power\":45},{\"type\":\"turn\",\"degrees\":-90,\"power\":35}]},"
            + "{\"id\":\"r2\",\"from\":\"p1\",\"to\":null,\"steps\":[]}],\"missions\":[]" + extraEnv + "}";
        return new JSONObject("{\"version\":1,\"updatedAt\":1764100000000,\"data\":{\"unit\":\"s\",\"envId\":\"e1\",\"envs\":[" + env + "],"
            + "\"cals\":[{\"id\":\"calg\",\"name\":\"General\",\"groups\":[{\"p\":45,\"rows\":[{\"s\":1,\"m\":0.2},{\"s\":3,\"m\":null}]}]}],\"defaultCal\":\"calg\"}}");
    }

    public static void main(String[] args) throws Exception {
        Path dir = Files.createTempDirectory("rogy47");
        File file = dir.resolve("direct-routes.json").toFile();

        // ---------- libros anteriores (sin croquis) siguen igual
        JSONObject old = RouteBook.defaults();
        RouteBook.validate(old); checks++;
        RouteBook book = new RouteBook(file);
        ok(!book.snapshot().has("croquis"), "libro nuevo sin croquis");
        BookEditor editor = new BookEditor(book);
        int routesBefore = book.snapshot().getJSONArray("routes").length();

        // ---------- guardar croquis: solo cambia la clave croquis
        JSONObject r = editor.croquis(croquis(""));
        ok(r.optBoolean("saved") && r.optString("id").equals("croquis"), "saveCroquis confirma el guardado");
        ok(book.snapshot().getJSONObject("croquis").getJSONObject("data").getJSONArray("envs").length() == 1, "croquis en el libro");
        ok(book.snapshot().getJSONArray("routes").length() == routesBefore, "guardar croquis no toca las rutas");
        RouteBook reloaded = new RouteBook(file);
        ok(reloaded.snapshot().getJSONObject("croquis").getJSONObject("data").getJSONArray("envs").getJSONObject(0).getString("name").equals("Casa"), "croquis sobrevive al reinicio (disco)");
        ok(reloaded.snapshot().getJSONObject("croquis").getJSONObject("data").getJSONArray("envs").getJSONObject(0).getJSONArray("routes").getJSONObject(1).isNull("to"), "ruta abierta (to = null) se conserva");

        // ---------- croquis inválidos se rechazan sin dañar lo guardado
        rejects(() -> editor.croquis(new JSONObject("{\"data\":{\"envs\":[]}}")), "sin ambientes");
        rejects(() -> editor.croquis(new JSONObject(croquis("").toString().replace("\"id\":\"base\"", "\"id\":\"b0\""))), "ambiente sin BASE");
        rejects(() -> editor.croquis(new JSONObject(croquis("").toString().replace("\"type\":\"turn\"", "\"type\":\"motor\""))), "paso desconocido");
        rejects(() -> editor.croquis(new JSONObject(croquis("").toString().replace("\"power\":45", "\"power\":500"))), "potencia fuera de rango");
        rejects(() -> editor.croquis(new JSONObject(croquis("").toString().replace("\"direction\":\"F\"", "\"direction\":\"X\""))), "dirección inválida");
        rejects(() -> editor.croquis(new JSONObject(croquis("").toString().replace("\"m\":0.2", "\"m\":\"NaN\""))), "medida no numérica");
        rejects(() -> editor.croquis(new JSONObject(croquis("").toString().replace("\"name\":\"Casa\"", "\"name\":\"" + "x".repeat(61) + "\""))), "nombre demasiado largo");
        JSONObject big = croquis(""); JSONArray envs = big.getJSONObject("data").getJSONArray("envs"); for (int i = 0; i < 12; i++) envs.put(new JSONObject(envs.getJSONObject(0).toString()));
        rejects(() -> editor.croquis(big), "más de 12 ambientes");
        JSONObject huge = croquis(""); huge.put("pad", "x".repeat(600001));
        rejects(() -> editor.croquis(huge), "croquis demasiado grande");
        rejects(() -> { JSONObject b = book.snapshot(); b.put("croquis", "texto"); RouteBook.validate(b); }, "saveBook con croquis que no es objeto");
        ok(book.snapshot().getJSONObject("croquis").getJSONObject("data").getJSONArray("envs").getJSONObject(0).getString("name").equals("Casa"), "rechazo no altera el croquis guardado");

        // ---------- un croquis dañado en disco no cuesta las rutas
        JSONObject onDisk = new JSONObject(new String(Files.readAllBytes(file.toPath()), StandardCharsets.UTF_8));
        onDisk.getJSONObject("croquis").getJSONObject("data").put("envs", "roto");
        Files.write(file.toPath(), onDisk.toString().getBytes(StandardCharsets.UTF_8));
        RouteBook survived = new RouteBook(file);
        ok(survived.snapshot().getJSONArray("routes").length() == routesBefore && !survived.snapshot().has("croquis"), "croquis dañado se descarta y las rutas se conservan");
        File[] broken = dir.toFile().listFiles((d, n) -> n.contains(".broken."));
        ok(broken == null || broken.length == 0, "no se marca el libro como dañado");

        // ---------- el respaldo ZIP lleva el croquis
        BookEditor ed2 = new BookEditor(survived); ed2.croquis(croquis(""));
        ByteArrayOutputStream zip = new ByteArrayOutputStream();
        File audio = dir.resolve("audio").toFile(); audio.mkdirs();
        BackupArchive.create(zip, survived.snapshot(), new JSONObject(), audio);
        BackupArchive.Pack pack = BackupArchive.parse(new ByteArrayInputStream(zip.toByteArray()));
        ok(pack.book.getJSONObject("croquis").getJSONObject("data").getJSONArray("envs").length() == 1, "respaldo ZIP incluye el croquis");
        RouteBook target = new RouteBook(dir.resolve("otro.json").toFile());
        target.replace(pack.book);
        ok(target.snapshot().has("croquis"), "importar respaldo restaura el croquis");

        // ---------- misión creada por el núcleo JS: la valida RouteBook/MissionPlan de verdad
        if (args.length > 0 && new File(args[0]).exists()) {
            JSONObject fx = new JSONObject(new String(Files.readAllBytes(Path.of(args[0])), StandardCharsets.UTF_8));
            RouteBook live = new RouteBook(dir.resolve("mision.json").toFile());
            JSONObject b = live.snapshot();
            JSONArray rr = fx.getJSONArray("routes"); for (int i = 0; i < rr.length(); i++) b.getJSONArray("routes").put(rr.getJSONObject(i));
            JSONObject mission = fx.getJSONObject("mission");
            for (int i = 0; i < b.getJSONArray("missions").length(); i++) { JSONObject m = b.getJSONArray("missions").getJSONObject(i); if (m.optString("destination").equals(mission.getString("destination"))) m.put("enabled", false); }
            b.getJSONArray("missions").put(mission);
            JSONObject res = new BookEditor(live).save(b, mission.getString("id"));
            ok(res.optString("issue").isEmpty(), "misión del croquis válida para la app: " + res.optString("issue"));
            ok(res.optBoolean("enabled"), "misión del croquis queda habilitada");
            ok(MissionPlan.find(MissionPlan.main(mission), "confirm_start") == 1 && MissionPlan.cancelled(mission).length() == 1, "secuencia con confirmación y regreso si cancela");
            for (int i = 0; i < rr.length(); i++) RouteBook.route(rr.getJSONObject(i));
            checks++;
            DirectEngine engine = new DirectEngine(new Release46Tests.Host());
            DirectEngine.Input in = new DirectEngine.Input(); in.bt = true; in.angleFresh = true; in.applied = 'S';
            engine.start(rr.getJSONObject(0), -1, "", in, 0);
            ok(engine.active(), "el motor acepta la ruta generada por el croquis");
        } else {
            throw new AssertionError("Falta el archivo de la misión del croquis (genéralo con node Pruebas/croquis_core_test.js)");
        }
        System.out.println("PASS Release47Tests " + checks + " comprobaciones · croquis en el libro, validación, disco dañado, respaldo, misión del croquis en la app");
    }
}
