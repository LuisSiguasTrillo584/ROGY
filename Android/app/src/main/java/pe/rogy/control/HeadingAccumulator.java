package pe.rogy.control;

/**
 * Rumbo continuo alrededor de la vertical real (gravedad), independiente del
 * montaje del celular.
 *
 * 4.4 elegía UNA vez el eje del teléfono más horizontal y medía su azimut.
 * Si la app se abría con el celular en la mano o acostado, podía elegir un
 * eje que luego quedaba vertical al montarlo: la lectura se perdía y la ruta
 * se detenía ("un día funciona y al otro no").
 *
 * 4.5 no elige ningún eje. Entre dos lecturas consecutivas calcula la rotación
 * relativa en el marco del mundo, D = R_actual · R_anteriorᵀ, y suma solo su
 * componente alrededor del eje vertical Z. Funciona igual en vertical,
 * inclinado (90°–120°) o acostado, y sin importar cómo se sostuvo al abrir.
 *
 * Convención conservada: positivo = giro a la derecha (sentido horario visto
 * desde arriba), igual que en 4.4.
 */
final class HeadingAccumulator {
    private boolean initialized;
    private final float[] previous = new float[9];
    double continuous;

    /** @param r matriz de rotación 3×3 (fila mayor) de SensorManager.getRotationMatrixFromVector. */
    boolean update(float[] r) {
        if (r == null || r.length < 9) return false;
        for (int i = 0; i < 9; i++) if (!Float.isFinite(r[i])) return false;
        if (!initialized) {
            System.arraycopy(r, 0, previous, 0, 9);
            continuous = 0;
            initialized = true;
            return true;
        }
        // D = R · Pᵀ  ->  D[i][j] = Σk R[i][k]·P[j][k]. Solo hacen falta D00, D01, D10, D11.
        double d00 = r[0] * previous[0] + r[1] * previous[1] + r[2] * previous[2];
        double d01 = r[0] * previous[3] + r[1] * previous[4] + r[2] * previous[5];
        double d10 = r[3] * previous[0] + r[4] * previous[1] + r[5] * previous[2];
        double d11 = r[3] * previous[3] + r[4] * previous[4] + r[5] * previous[5];
        double ccw = Math.atan2(d10 - d01, d00 + d11);   // giro antihorario sobre Z del mundo
        if (!Double.isFinite(ccw)) return false;
        continuous -= Math.toDegrees(ccw);               // horario positivo
        System.arraycopy(r, 0, previous, 0, 9);
        return true;
    }

    void reset() {
        initialized = false;
        continuous = 0;
    }
}
