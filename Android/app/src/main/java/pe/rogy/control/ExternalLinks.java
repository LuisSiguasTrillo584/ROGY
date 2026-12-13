package pe.rogy.control;

/** 4.9.12 · Enlaces externos permitidos desde la pantalla «Acerca de» (Kit_Acerca_de).
 *  La WebView bloquea toda navegación; solo estos dos destinos del autor se pueden abrir fuera de la app:
 *  su correo (mailto exacto) y sus páginas de GitHub. Cualquier otra dirección se rechaza. */
final class ExternalLinks {
    static final String MAIL = "mailto:luis.e.siguas.trillo@gmail.com";
    static final String GITHUB = "https://github.com/LuisSiguasTrillo584/";

    private ExternalLinks() {}

    static boolean allowed(String url) {
        if (url == null || url.length() > 200) return false;
        if (url.equals(MAIL)) return true;
        if (!url.startsWith(GITHUB)) return false;
        String rest = url.substring(GITHUB.length());
        return rest.matches("[A-Za-z0-9._-]{0,100}(/[A-Za-z0-9._-]{1,100}){0,3}/?");
    }

    static boolean isMail(String url) {
        return url != null && url.startsWith("mailto:");
    }
}
