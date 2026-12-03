// Arranque: crea el almacén, decide qué pantalla mostrar según la sesión y el rol (RF-9, RF-10, RF-15) y la dibuja.
// Servido por `npm start` (Spec 004): los datos viven en el servidor y la sesión se recupera ANTES del primer dibujo.
// Desde GitHub Pages (sin /api): demostración en memoria, al recargar todo vuelve a empezar (RF-72).
import { crearAlmacen } from './ui/api.js';
import { esPublica, puedeVerRuta } from './core/permissions.js';
import { html, montar } from './ui/dom.js';
import { analizarHash, resolver } from './ui/router.js';
import { shell } from './ui/layout.js';
import { aviso } from './ui/avisos.js';
import { icono } from './ui/icons.js';
import { fmtDate } from './core/dates.js';

const raiz = document.getElementById('app');
let limpiarPantalla = null;
let contador = 0;
let escribiendo = false;   // la persona tocó un formulario desde el último dibujo

// RF-92: si otra persona cambió algo, se redibuja la pantalla, salvo que esta persona esté escribiendo (no se pierde nada).
function alActualizar({ sesionPerdida = false } = {}) {
  if (sesionPerdida) { aviso('Su sesión terminó. Entre de nuevo.', 'mal'); pintar(); return; }
  const a = document.activeElement;
  const enCampo = a && raiz.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
  if (!escribiendo && !enCampo) pintar({ conservar: true });
}
raiz.addEventListener('input', () => { escribiendo = true; });
raiz.addEventListener('change', () => { escribiendo = true; });

const store = await crearAlmacen({ avisar: aviso, alActualizar });

export function navegar(ruta) {
  const destino = `#/${ruta}`;
  if (location.hash === destino) pintar(); else location.hash = destino;
}

const ctx = { store, ruta: '', params: {}, consulta: new URLSearchParams(), navegar, rerender: () => pintar(), aviso };

function enlazarMarco() {
  raiz.querySelector('.saltar')?.addEventListener('click', (e) => {
    e.preventDefault();
    const principal = raiz.querySelector('#principal');
    principal?.focus();
    principal?.scrollIntoView({ block: 'start' });
  });

  // RF-166: buscador global de puntos y muestras, solo sobre lo que la sesión ya puede ver.
  const buscador = raiz.querySelector('#buscador-global');
  if (buscador) {
    const campo = buscador.querySelector('#busqueda-global');
    const caja = buscador.querySelector('#resultados-global');
    const normal = (s) => String(s ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
    const cerrarResultados = () => { caja.hidden = true; campo.setAttribute('aria-expanded', 'false'); };
    let temporizador = null;
    const pintarResultados = () => {
      const q = normal(campo.value.trim());
      if (q.length < 2) { cerrarResultados(); return; }
      const puntos = store.data.puntos.filter((p) => normal(`${p.id} ${p.nombre} ${p.comunidad}`).includes(q)).slice(0, 5);
      const muestras = store.data.muestras.filter((m) => {
        const p = store.puntoPorId(m.puntoId);
        return normal(`${m.folio} ${m.puntoId} ${p?.nombre ?? ''} ${p?.comunidad ?? ''}`).includes(q);
      }).slice(0, 5);
      caja.replaceChildren();
      if (!puntos.length && !muestras.length) {
        const vacio = document.createElement('p');
        vacio.className = 'vacio';
        vacio.textContent = 'No se encontraron puntos ni muestras.';
        caja.append(vacio);
      }
      const grupo = (titulo, items) => {
        if (!items.length) return;
        const h = document.createElement('p');
        h.className = 'chico negrita';
        h.textContent = titulo;
        const ul = document.createElement('ul');
        items.forEach(({ href, texto }) => {
          const li = document.createElement('li');
          const a = document.createElement('a');
          a.href = href;
          a.textContent = texto;
          li.append(a);
          ul.append(li);
        });
        caja.append(h, ul);
      };
      grupo('Pozos y puntos', puntos.map((p) => ({ href: `#/puntos/${p.id}`, texto: `${p.id} · ${p.nombre} · ${p.comunidad}` })));
      grupo('Muestras', muestras.map((m) => ({ href: `#/muestras/${m.folio}`, texto: `${m.folio} · ${store.puntoPorId(m.puntoId)?.nombre ?? m.puntoId} · ${fmtDate(m.fechaHora)}` })));
      caja.hidden = false;
      campo.setAttribute('aria-expanded', 'true');
    };
    campo.addEventListener('input', () => { clearTimeout(temporizador); temporizador = setTimeout(pintarResultados, 180); });
    campo.addEventListener('keydown', (e) => { if (e.key === 'Escape') { cerrarResultados(); } });
    buscador.addEventListener('focusout', (e) => { if (!buscador.contains(e.relatedTarget)) cerrarResultados(); });
    buscador.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = campo.value.trim();
      if (!q) { pintarResultados(); return; }
      cerrarResultados();
      navegar(`historial?texto=${encodeURIComponent(q)}`);
    });
  }

  const cerrar = () => document.body.classList.remove('menu-abierto');
  raiz.querySelector('[data-abrir-menu]')?.addEventListener('click', () => document.body.classList.add('menu-abierto'));
  raiz.querySelector('[data-cerrar-menu]')?.addEventListener('click', cerrar);
  raiz.querySelectorAll('.menu a').forEach((a) => a.addEventListener('click', cerrar));
  raiz.querySelector('[data-salir]')?.addEventListener('click', async () => {
    cerrar();
    const r = await store.logout();
    if (r && !r.ok) { aviso(Object.values(r.errores).join(' '), 'mal'); return; }   // sin conexión: la sesión sigue abierta
    aviso('Sesión cerrada.');
    navegar('acceso');
  });
}

function mostrarMarco(titulo, contenido, subtitulo = '') {
  montar(raiz, shell(ctx, { titulo, subtitulo, contenido }));
  enlazarMarco();
}

const sinPermiso = html`<div class="aviso aviso-mal">${icono('candado')}<div><strong>No tiene permiso para abrir esta pantalla.</strong>Su rol no incluye esta acción. Use el menú para ir a una pantalla disponible.</div></div>`;
const noEncontrada = html`<div class="aviso aviso-amarillo">${icono('alerta')}<div><strong>La pantalla no existe.</strong>Revise la dirección o use el menú.</div></div>`;

async function pintar({ conservar = false } = {}) {
  const mio = ++contador;
  const desplazamiento = window.scrollY;
  escribiendo = false;
  limpiarPantalla?.();
  limpiarPantalla = null;
  document.body.classList.remove('menu-abierto');
  const { ruta, consulta } = analizarHash(location.hash);
  if (!ruta) return navegar(store.usuario ? 'panel' : 'acceso');
  Object.assign(ctx, { ruta, consulta, params: {} });
  const user = store.usuario;
  const publica = esPublica(ruta);
  if (!publica && !user) return navegar('acceso');                    // RF-10
  if (publica && user && ruta === 'acceso') return navegar('panel');
  const destino = resolver(ruta);
  if (!destino) { if (user) mostrarMarco('No encontrada', noEncontrada); else navegar('acceso'); return; }
  if (!publica && !puedeVerRuta(user, ruta)) { mostrarMarco('No tiene permiso', sinPermiso); return; }   // RF-15
  ctx.params = destino.params;
  try {
    const modulo = await destino.cargar();
    if (mio !== contador) return;                                      // llegó otra navegación mientras cargaba
    const p = await modulo.default(ctx);                               // algunas pantallas esperan al servidor antes de dibujarse
    if (mio !== contador) return;
    if (publica) { montar(raiz, p.contenido); p.montar?.(raiz); }
    else { mostrarMarco(p.titulo, p.contenido, p.subtitulo); p.montar?.(raiz.querySelector('#principal')); }
    limpiarPantalla = p.limpiar ?? null;
    if (conservar) window.scrollTo(0, desplazamiento);               // redibujo por cambios de otra persona: no mover la pantalla
    else { window.scrollTo(0, 0); (raiz.querySelector('#principal') ?? raiz).focus({ preventScroll: true }); }
  } catch (err) {
    console.error(err);
    const caja = html`<div class="aviso aviso-mal">${icono('alerta')}<div><strong>Ocurrió un error al mostrar la pantalla.</strong>Recargue la página. (Detalle técnico en la consola del navegador.)</div></div>`;
    if (user) mostrarMarco('Error', caja); else montar(raiz, caja);
  }
}

window.addEventListener('hashchange', pintar);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.body.classList.remove('menu-abierto'); });
pintar();
