// "Acerca de" reutilizable. Cambia solo estos datos para cada proyecto.
const ACERCA = {
  app: 'ROGY',
  descripcion: 'Robot guía para llegar a tu aula.',
  version: '4.9.12', // la app la reemplaza con la versión real del celular (app.js)
  icono: 'rogy-mark.svg', // ícono de la app (lo genera icono_rogy/generar_icono.py)
  autor: 'Luis Enrique Siguas Trillo',
  titulo: 'Ingeniería Mecatrónica',
  correo: 'luis.e.siguas.trillo@gmail.com',
  // Código libre: dónde está y con qué licencia (deja repositorio en ''
  // para no mostrar esa parte).
  repositorio: 'https://github.com/LuisSiguasTrillo584/ROGY',
  licencia: 'MIT',
  anio: 2026,
};

(function () {
  const raiz = document.getElementById('acerca');
  if (!raiz) return;

  const t = (texto) => document.createTextNode(texto);
  function el(etiqueta, clase, hijos = [], attrs = {}) {
    const n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    for (const h of [].concat(hijos)) n.append(typeof h === 'string' ? t(h) : h);
    return n;
  }

  // Aviso corto abajo ("Correo copiado").
  const aviso = el('div', 'acerca__aviso', [], { role: 'status', 'aria-live': 'polite' });
  let temporizador;
  function avisar(texto) {
    aviso.textContent = texto;
    aviso.classList.add('visible');
    clearTimeout(temporizador);
    temporizador = setTimeout(() => aviso.classList.remove('visible'), 2500);
  }

  // Copiar: primero la forma moderna; si el WebView no la permite, la clásica.
  async function copiar(texto, mensaje) {
    try {
      await navigator.clipboard.writeText(texto);
    } catch (_) {
      const area = el('textarea', '', [], { readonly: '' });
      area.value = texto;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    avisar(mensaje);
  }

  // Abrir correo o página. En Android (WebView) se usa el puente de la app,
  // porque la vista bloquea los enlaces por seguridad. Ver LEEME.md.
  function abrir(url, siFalla) {
    const puente = window.Rogy || window.AppPuente;
    if (puente && typeof puente.openExternal === 'function') {
      if (!puente.openExternal(url)) siFalla();
      return;
    }
    const w = window.open(url, '_blank', 'noopener');
    if (!w && !url.startsWith('mailto:')) siFalla();
  }

  const partes = [];
  if (ACERCA.icono) {
    partes.push(el('img', 'acerca__icono', [], { src: ACERCA.icono, alt: `Ícono de ${ACERCA.app}` }));
  }
  partes.push(el('h2', 'acerca__app', ACERCA.app));
  if (ACERCA.descripcion) partes.push(el('p', 'acerca__descripcion', ACERCA.descripcion));
  if (ACERCA.version) partes.push(el('p', 'acerca__version', `Versión ${ACERCA.version}`));
  partes.push(el('div', 'acerca__separador', 'Desarrollado por'));
  partes.push(el('img', 'acerca__emblema', [], { src: 'img/leon_creador.webp', alt: 'Emblema del creador' }));
  partes.push(el('p', 'acerca__autor', ACERCA.autor));
  if (ACERCA.titulo) partes.push(el('p', 'acerca__titulo', ACERCA.titulo));

  // Correo: tocar abre el correo; si no hay app de correo, se copia.
  const correo = el(
    'button',
    'acerca__correo',
    [el('span', '', '✉', { 'aria-hidden': 'true' }), el('span', '', ACERCA.correo)],
    { type: 'button', 'aria-label': `Escribir a ${ACERCA.correo}` },
  );
  correo.addEventListener('click', () =>
    abrir(`mailto:${ACERCA.correo}`, () => copiar(ACERCA.correo, 'Correo copiado')),
  );
  partes.push(correo);
  const copiarCorreo = el('button', 'acerca__boton-texto', 'Copiar correo', { type: 'button' });
  copiarCorreo.addEventListener('click', () => copiar(ACERCA.correo, 'Correo copiado'));
  partes.push(el('div', '', copiarCorreo));

  if (ACERCA.repositorio) {
    const direccion = ACERCA.repositorio.replace(/^https?:\/\//, '');
    const enlace = el('button', 'acerca__enlace', 'Ver el código', {
      type: 'button',
      'aria-label': `Abrir el código en ${direccion}`,
    });
    enlace.addEventListener('click', () =>
      abrir(ACERCA.repositorio, () => copiar(ACERCA.repositorio, 'Dirección copiada')),
    );
    partes.push(
      el('section', 'acerca__codigo', [
        el('h3', '', 'Código libre'),
        el('p', '', `Puedes verlo, aprender de él y mejorarlo (licencia ${ACERCA.licencia}).`),
        enlace,
        el('span', 'acerca__direccion', direccion),
      ]),
    );
  }

  partes.push(el('p', 'acerca__derechos', `© ${ACERCA.anio} ${ACERCA.autor}.`));
  raiz.classList.add('acerca');
  raiz.replaceChildren(...partes, aviso);
})();
