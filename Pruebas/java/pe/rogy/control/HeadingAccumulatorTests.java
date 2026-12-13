package pe.rogy.control;

/**
 * 4.5 · Rumbo independiente del montaje. Genera matrices de rotación como las de
 * Android (dispositivo -> mundo ENU, fila mayor) para un robot que gira sobre la
 * vertical con el celular fijo a distintos ángulos, y para el caso que fallaba
 * en 4.4: la app abierta con el celular acostado en la mano y luego montado.
 */
public class HeadingAccumulatorTests {
    static int checks;
    static void ok(boolean c, String m) { checks++; if (!c) throw new AssertionError(m); }

    static double[][] mul(double[][] a, double[][] b) {
        double[][] r = new double[3][3];
        for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) for (int k = 0; k < 3; k++) r[i][j] += a[i][k] * b[k][j];
        return r;
    }
    static double[][] rz(double deg) { double t = Math.toRadians(deg), c = Math.cos(t), s = Math.sin(t); return new double[][]{{c, -s, 0}, {s, c, 0}, {0, 0, 1}}; }
    static double[][] rx(double deg) { double t = Math.toRadians(deg), c = Math.cos(t), s = Math.sin(t); return new double[][]{{1, 0, 0}, {0, c, -s}, {0, s, c}}; }
    static double[][] ry(double deg) { double t = Math.toRadians(deg), c = Math.cos(t), s = Math.sin(t); return new double[][]{{c, 0, s}, {0, 1, 0}, {-s, 0, c}}; }
    static float[] flat(double[][] m) { float[] f = new float[9]; for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) f[i * 3 + j] = (float) m[i][j]; return f; }

    /** Celular sobre el robot con rumbo horario {@code headingCw} e inclinación de montaje {@code mount}. */
    static float[] pose(double headingCw, double[][] mount) { return flat(mul(rz(-headingCw), mount)); }

    /** Azimut que medía 4.4 con el eje fijo elegido. */
    static double oldAzimuth(float[] r, int axis) { return Math.toDegrees(Math.atan2(r[axis], r[3 + axis])); }

    static double run(double[][] mount, double from, double to, double stepDeg) {
        HeadingAccumulator h = new HeadingAccumulator();
        ok(h.update(pose(from, mount)), "primera lectura aceptada");
        double start = h.continuous;
        for (double a = from; Math.abs(a - to) > 1e-9; ) {
            a = stepDeg > 0 ? Math.min(to, a + stepDeg) : Math.max(to, a + stepDeg);
            ok(h.update(pose(a, mount)), "lectura aceptada");
        }
        return h.continuous - start;
    }

    public static void main(String[] args) {
        // Montajes: vertical (90°), inclinado hacia atrás 100/110/120°, casi acostado 160°, acostado 180°.
        double[] tilts = {90, 100, 110, 120, 160, 180};
        for (double tilt : tilts) {
            double[][] mount = rx(tilt);                 // retrato, pantalla hacia atrás del robot
            ok(Math.abs(run(mount, 0, 90, 2) - 90) < 0.05, "giro +90 con montaje " + tilt);
            ok(Math.abs(run(mount, 30, -60, -3) + 90) < 0.05, "giro -90 con montaje " + tilt);
            ok(Math.abs(run(mount, 0, 720, 4) - 720) < 0.1, "dos vueltas sin saltos con montaje " + tilt);
        }
        // Montaje torcido además (celular rotado 15° en su soporte).
        double[][] skew = mul(rx(105), ry(15));
        ok(Math.abs(run(skew, 10, 100, 1) - 90) < 0.05, "montaje torcido mide los mismos grados");

        // Misma convención que 4.4 cuando 4.4 funcionaba: positivo = derecha.
        double[][] vertical = rx(90);
        float[] a = pose(0, vertical), b = pose(25, vertical);
        double oldDelta = oldAzimuth(b, 2) - oldAzimuth(a, 2);
        while (oldDelta > 180) oldDelta -= 360; while (oldDelta <= -180) oldDelta += 360;
        ok(Math.abs(oldDelta - 25) < 0.01, "referencia 4.4 con eje correcto");
        ok(Math.abs(run(vertical, 0, 25, 1) - oldDelta) < 0.05, "4.5 conserva el signo de 4.4");

        // Caso que fallaba en 4.4: primera lectura con el celular acostado en la mano.
        double[][] inHand = ry(20);                      // pantalla hacia arriba, ladeado 20° en la mano
        float[] first = pose(0, inHand);
        int axis = -1; double best = -1;
        for (int i = 0; i < 3; i++) { double n = Math.hypot(first[i], first[3 + i]); if (n > best + 1e-6) { best = n; axis = i; } }
        float[] mounted = pose(0, vertical);
        double projection = Math.hypot(mounted[axis], mounted[3 + axis]);
        ok(axis == 1 && projection < .35, "4.4 elegía el eje largo, que queda vertical al montar: sin lectura");
        HeadingAccumulator h = new HeadingAccumulator();
        ok(h.update(first), "4.5 acepta la lectura en la mano");
        // Se monta el celular (el robot no gira): el paso de acostado a vertical no debe sumar rumbo.
        for (double t = 20; t >= 0; t -= 2) ok(h.update(pose(0, ry(t))), "enderezar en la mano");
        for (double t = 0; t <= 90; t += 5) ok(h.update(pose(0, rx(t))), "montaje progresivo aceptado");
        double base = h.continuous;
        ok(Math.abs(base) < 0.05, "montar el celular no inventa giro");
        for (double d = 0; d <= 90; d += 3) ok(h.update(pose(d, vertical)), "lectura tras montar");
        ok(Math.abs(h.continuous - base - 90) < 0.05, "4.5 mide el giro tras montar (4.4 perdía la lectura aquí)");
        System.out.println("  · 4.4 habría usado el eje " + axis + " con proyección " + String.format("%.2f", projection) + (projection < .35 ? " (< 0.35: sin lectura -> ruta detenida)" : ""));

        // Cabeceo por vibración/frenado: oscilar ±8° sobre un eje horizontal no suma rumbo.
        HeadingAccumulator v = new HeadingAccumulator();
        for (int i = 0; i <= 200; i++) ok(v.update(flat(mul(rz(-40), mul(rx(105 + 8 * Math.sin(i * 0.7)), ry(3 * Math.cos(i)))))), "vibración aceptada");
        ok(Math.abs(v.continuous) < 2.5, "vibración del soporte no se interpreta como giro: " + v.continuous);

        // Datos inválidos rechazados sin romper el acumulado.
        HeadingAccumulator n = new HeadingAccumulator();
        n.update(pose(0, vertical));
        float[] bad = pose(10, vertical); bad[4] = Float.NaN;
        ok(!n.update(bad), "NaN rechazado");
        ok(n.update(pose(10, vertical)) && Math.abs(n.continuous - 10) < 0.05, "continúa tras lectura inválida");
        n.reset(); ok(n.update(pose(200, vertical)) && n.continuous == 0, "reset reinicia la referencia");

        System.out.println("PASS " + checks + " heading-accumulator checks · montaje 90°–180°, eje elegido en mano, vibración, NaN");
    }
}
