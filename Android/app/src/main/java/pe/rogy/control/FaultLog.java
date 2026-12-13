package pe.rogy.control;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Historial de paradas (4.5). Guarda en el celular las últimas {@link #MAX}
 * detenciones con hora, ruta, paso, motivo y el estado de los sensores en ese
 * instante, para diagnosticar después de una prueba sin tener que mirar la
 * pantalla mientras el robot avanza.
 */
final class FaultLog {
    static final int MAX = 40;
    private final File file;
    private JSONArray entries = new JSONArray();

    FaultLog(File file) {
        this.file = file;
        try {
            JSONArray loaded = new JSONArray(new String(RouteBook.read(file, 200000), StandardCharsets.UTF_8));
            for (int i = 0; i < loaded.length() && i < MAX; i++) {
                JSONObject e = loaded.optJSONObject(i);
                if (e != null) entries.put(e);
            }
        } catch (Exception ignored) {
            entries = new JSONArray();
        }
    }

    /** Registra un evento; el más reciente queda primero. Nunca lanza excepciones. */
    synchronized void record(long wallMs, String kind, String reason, JSONObject context) {
        try {
            JSONObject e = new JSONObject()
                    .put("at", wallMs)
                    .put("kind", kind == null ? "info" : kind)
                    .put("reason", reason == null || reason.isEmpty() ? "Sin motivo" : reason);
            if (context != null) e.put("context", context);
            JSONArray next = new JSONArray().put(e);
            for (int i = 0; i < entries.length() && next.length() < MAX; i++) next.put(entries.get(i));
            entries = next;
            save();
        } catch (Exception ignored) {
        }
    }

    synchronized void clear() {
        entries = new JSONArray();
        save();
    }

    synchronized JSONArray snapshot() {
        try {
            return new JSONArray(entries.toString());
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    private void save() {
        File tmp = new File(file.getPath() + ".tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(entries.toString().getBytes(StandardCharsets.UTF_8));
            out.getFD().sync();
        } catch (Exception e) {
            return;
        }
        if (!tmp.renameTo(file)) {
            file.delete();
            tmp.renameTo(file);
        }
    }
}
