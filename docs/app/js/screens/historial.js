// Láminas 12 y 26 — Historial y reportes: filtros, búsqueda, orden, paginación, selección y exportación (RF-61, RF-62, RF-160, RF-164).
import { html, montar } from '../ui/dom.js';
import { entrada, entradaFecha, selector, leer, mostrarErrores } from '../ui/forms.js';
import { icono } from '../ui/icons.js';
import { exportarPdf, exportarExcel } from '../ui/exportar.js';
import { coordTexto, profundidadTexto, insigniaMuestra, insigniaClase, enlaceMuestra } from '../ui/formato.js';
import { lineaTiempo, bloqueResultados, bloqueCampo } from '../ui/componentes.js';
import { fmtDate, fmtDateTime } from '../core/dates.js';
import { TIPOS_AGUA } from '../core/normativa.js';
import { ETAPAS } from '../core/store-flujo.js';
import { paginar, seleccionar, resumenSeleccion } from '../core/historial-utils.js';

const filtros = { tipoAgua: '', puntoId: '', desde: '', hasta: '', estado: '', texto: '', orden: 'fecha_desc', dictamen: '', grupo: '' };   // se conservan durante la visita
const seleccion = new Set();   // folios marcados para exportación selectiva (solo en memoria)
let pagina = 1;
const ORDENES = [
  { valor: 'fecha_desc', etiqueta: 'Fecha (más reciente primero)' },
  { valor: 'fecha_asc', etiqueta: 'Fecha (más antigua primero)' },
  { valor: 'folio_asc', etiqueta: 'Folio (A–Z)' },
  { valor: 'folio_desc', etiqueta: 'Folio (Z–A)' },
  { valor: 'pozo_asc', etiqueta: 'Pozo o punto (A–Z)' },
];

export default function historial(ctx) {
  const { store } = ctx;
  // RF-165: el panel puede abrir el historial con un filtro oculto (dictamen o pendientes de laboratorio).
  for (const clave of ['desde', 'hasta', 'dictamen', 'grupo', 'texto']) {
    if (ctx.consulta.has(clave)) filtros[clave] = ctx.consulta.get(clave) ?? '';
  }

  const tarjeta = (m) => {
    const p = store.puntoPorId(m.puntoId);
    const seguimientos = store.data.muestras.filter((x) => x.referenciaFolio === m.folio);
    return html`<article class="tarjeta" style="box-shadow:none"><div class="fila fila-entre"><div><h3>${enlaceMuestra(m.folio)} · ${m.clasificacion === 'referencia' ? 'Referencia' : 'Seguimiento'}</h3>
      <p class="chico suave">${fmtDate(m.fechaHora)} · ${p.id} · ${p.nombre} · ${m.tipoAgua} · ${m.objetivo}</p></div><div class="fila">
        <label class="chico negrita" style="display:inline-flex;align-items:center;gap:6px"><input type="checkbox" data-seleccion="${m.folio}"${seleccion.has(m.folio) ? ' checked' : ''} aria-label="Seleccionar la muestra ${m.folio}"> Seleccionar</label>
        ${insigniaClase(m)} ${insigniaMuestra(store, m)}</div></div>
      <p class="chico" style="margin:8px 0">${m.referenciaFolio ? html`Enlazado a referencia <a href="#/muestras/${m.referenciaFolio}">${m.referenciaFolio}</a>. ` : ''}${seguimientos.length ? html`Referencia enlazada al seguimiento ${seguimientos.map((x) => html`<a href="#/muestras/${x.folio}">${x.folio}</a> `)}. ` : ''}Lluvia registrada: ${m.lluvia ? `${m.lluvia.mm} mm (${m.lluvia.periodo})` : 'sin dato'}.</p>
      ${store.notasDe(m).length ? html`<div style="margin:8px 0"><div class="chico negrita">Notas (${store.notasDe(m).length})</div><ol class="notas">${store.notasDe(m).map((x) => html`<li><p>${x.texto}</p><div class="chico suave">${store.nombreDe(x.autorId)} · ${fmtDateTime(x.fecha)}</div></li>`)}</ol></div>` : ''}
      <details><summary class="negrita" style="cursor:pointer">Línea de tiempo, resultados y mediciones de campo</summary><div class="rejilla rejilla-2" style="margin-top:12px">
        <div><h3 style="margin-bottom:8px">Línea de tiempo del proceso</h3>${lineaTiempo(store.cronologia(m))}<p class="chico suave">Los estados corresponden a etapas del proceso, no a dictámenes de cumplimiento.</p></div>
        <div><h3 style="margin-bottom:8px">Resultados de laboratorio</h3>${bloqueResultados(m)}<h3 style="margin:14px 0 8px">Mediciones de campo</h3>${bloqueCampo(m)}</div></div></details></article>`;
  };

  let ultimo = { r: { muestras: [], errores: {} }, totalPaginas: 1, visibles: [], seleccionadas: [] };

  const resultado = () => {
    const r = store.historial(filtros);
    if (Object.keys(r.errores).length) return { r, vista: '', totalPaginas: 1, visibles: [], seleccionadas: [] };
    const p = paginar(r.muestras, pagina);
    pagina = p.pagina;
    const { totalPaginas, visibles } = p;
    const seleccionadas = seleccionar(r.muestras, seleccion);
    const punto = filtros.puntoId ? store.puntoPorId(filtros.puntoId) : null;
    const vista = html`${filtros.dictamen || filtros.grupo ? html`<div class="aviso aviso-info" style="margin-bottom:14px">${icono('buscar')}<div><strong>Filtro del panel activo</strong>${filtros.dictamen ? `Dictamen: ${filtros.dictamen}` : 'Muestras pendientes de laboratorio'}.
      <button type="button" class="btn-enlace" data-quitar-extra>Quitar filtro</button></div></div>` : ''}
      ${punto ? html`<div class="aviso aviso-gris" style="margin-bottom:14px">${icono('pin')}<div><strong>${punto.id} · ${punto.nombre}</strong>${coordTexto(punto.lat, punto.lng)} · Comunidad ${punto.comunidad}${punto.tipo === 'Pozo' ? ` · Profundidad: ${profundidadTexto(punto.profundidad)}` : ''}<br><span class="chico">ID permanente · distinto del folio de muestra</span></div></div>` : ''}
      <div class="fila fila-entre" style="margin-bottom:12px"><p class="negrita" aria-live="polite">${r.muestras.length} muestra${r.muestras.length === 1 ? '' : 's'} encontrada${r.muestras.length === 1 ? '' : 's'}${r.muestras.length ? ` · página ${pagina} de ${totalPaginas}` : ''}</p>
        <div class="fila"><button type="button" class="btn btn-sec btn-chico" data-exportar="pdf">${icono('descarga', 16)} Exportar PDF</button><button type="button" class="btn btn-sec btn-chico" data-exportar="excel">${icono('descarga', 16)} Exportar datos (Excel)</button></div></div>
      <div class="fila seleccion-barra" style="margin-bottom:12px"><button type="button" class="btn btn-neutro btn-chico" data-sel="todo">Seleccionar todo</button><button type="button" class="btn btn-neutro btn-chico" data-sel="limpiar">Limpiar selección</button>
        <span class="chico" id="resumen-seleccion" aria-live="polite">${resumenSeleccion(seleccionadas.length)}</span>
        <button type="button" class="btn btn-sec btn-chico" data-exportar-sel="pdf"${seleccionadas.length ? '' : ' disabled'}>${icono('descarga', 16)} PDF de seleccionadas</button><button type="button" class="btn btn-sec btn-chico" data-exportar-sel="excel"${seleccionadas.length ? '' : ' disabled'}>${icono('descarga', 16)} Excel de seleccionadas</button></div>
      <div class="apilado">${r.muestras.length === 0 ? html`<div class="aviso aviso-gris">${icono('buscar')}<div>No hay muestras con estos filtros. Pruebe con otra búsqueda o limpie los filtros.</div></div>` : visibles.map(tarjeta)}</div>
      ${totalPaginas > 1 ? html`<nav class="paginacion" aria-label="Paginación del historial">
        <button type="button" class="btn btn-neutro btn-chico" data-pagina="${pagina - 1}"${pagina === 1 ? ' disabled' : ''}>← Anterior</button>
        <span class="chico negrita" aria-live="polite">Página ${pagina} de ${totalPaginas}</span>
        <button type="button" class="btn btn-neutro btn-chico" data-pagina="${pagina + 1}"${pagina === totalPaginas ? ' disabled' : ''}>Siguiente →</button></nav>` : ''}`;
    return { r, vista, totalPaginas, visibles, seleccionadas };
  };

  const contenido = html`<section class="tarjeta"><h2>Filtros de búsqueda</h2>
    <form id="filtros" novalidate style="margin-top:12px"><div class="rejilla rejilla-3">
      ${entrada('texto', 'Buscar por texto', { valor: filtros.texto, placeholder: 'Folio, pozo, comunidad o tipo de agua', auto: 'off', ayuda: 'Se busca dentro de los resultados permitidos para su rol.' })}
      ${selector('orden', 'Ordenar por', ORDENES, { valor: filtros.orden, vacio: null })}
      ${selector('tipoAgua', 'Tipo de agua', TIPOS_AGUA, { valor: filtros.tipoAgua, vacio: 'Todos' })}
      ${selector('puntoId', 'Pozo o punto', store.data.puntos.map((p) => ({ valor: p.id, etiqueta: `${p.id} · ${p.nombre}` })), { valor: filtros.puntoId, vacio: 'Todos' })}
      ${selector('institucion', 'Institución', ['MiAMBIENTE', 'IDAAN', 'MINSA'], { valor: 'MiAMBIENTE', vacio: null, ayuda: 'Informativo: en esta entrega no filtra el historial.' })}
      ${entradaFecha('desde', 'Desde', { valor: filtros.desde })}${entradaFecha('hasta', 'Hasta', { valor: filtros.hasta })}
      ${selector('estado', 'Estado de proceso', ETAPAS, { valor: filtros.estado, vacio: 'Todos' })}</div>
      <div class="acciones-form" style="margin-top:0"><button class="btn" type="submit">Aplicar filtros</button><button class="btn btn-neutro" type="reset">Limpiar filtros</button></div></form></section>
    <section class="tarjeta"><h2>Historial por pozo</h2><div id="resultado" style="margin-top:12px"></div></section>`;

  return {
    titulo: 'Historial y reportes',
    subtitulo: 'Registro histórico y seguimiento por pozo, con búsqueda, orden y exportación selectiva.',
    contenido,
    montar(raiz) {
      const form = raiz.querySelector('#filtros');
      const zona = raiz.querySelector('#resultado');

      const actualizarSeleccion = () => {
        const n = ultimo.seleccionadas.length;
        zona.querySelectorAll('[data-exportar-sel]').forEach((b) => { b.disabled = n === 0; });
        const resumen = zona.querySelector('#resumen-seleccion');
        if (resumen) resumen.textContent = resumenSeleccion(n);
      };

      const exportar = (tipo, muestras) => {
        if (!muestras.length) { ctx.aviso('Seleccione al menos una muestra para exportar.', 'mal'); return; }
        if (tipo === 'pdf') { exportarPdf(store, muestras, filtros); ctx.aviso('PDF generado.'); }
        else { exportarExcel(store, muestras, filtros); ctx.aviso('Excel generado.'); }
      };

      const pintar = () => {
        const { r, vista, totalPaginas, visibles, seleccionadas } = resultado();
        ultimo = { r, totalPaginas, visibles, seleccionadas };
        if (Object.keys(r.errores).length) { mostrarErrores(form, r.errores); zona.textContent = ''; return; }
        mostrarErrores(form, {});
        montar(zona, vista);
        zona.querySelector('[data-exportar="pdf"]')?.addEventListener('click', () => exportar('pdf', r.muestras));
        zona.querySelector('[data-exportar="excel"]')?.addEventListener('click', () => exportar('excel', r.muestras));
        zona.querySelector('[data-exportar-sel="pdf"]')?.addEventListener('click', () => exportar('pdf', ultimo.seleccionadas));
        zona.querySelector('[data-exportar-sel="excel"]')?.addEventListener('click', () => exportar('excel', ultimo.seleccionadas));
        zona.querySelector('[data-quitar-extra]')?.addEventListener('click', () => { filtros.dictamen = ''; filtros.grupo = ''; pagina = 1; pintar(); });
        zona.querySelectorAll('[data-pagina]').forEach((b) => b.addEventListener('click', () => { pagina = Number(b.dataset.pagina) || 1; pintar(); }));
        zona.querySelector('[data-sel="todo"]')?.addEventListener('click', () => {
          r.muestras.forEach((m) => seleccion.add(m.folio));
          zona.querySelectorAll('[data-seleccion]').forEach((c) => { c.checked = seleccion.has(c.dataset.seleccion); });
          ultimo.seleccionadas = seleccionar(r.muestras, seleccion);
          actualizarSeleccion();
        });
        zona.querySelector('[data-sel="limpiar"]')?.addEventListener('click', () => {
          seleccion.clear();
          zona.querySelectorAll('[data-seleccion]').forEach((c) => { c.checked = false; });
          ultimo.seleccionadas = [];
          actualizarSeleccion();
        });
      };

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const v = leer(form);
        Object.assign(filtros, { tipoAgua: v.tipoAgua, puntoId: v.puntoId, desde: v.desde, hasta: v.hasta, estado: v.estado, texto: v.texto, orden: v.orden || 'fecha_desc' });
        pagina = 1;
        seleccion.clear();
        pintar();
      });
      form.addEventListener('reset', (e) => {
        e.preventDefault();   // «reset» devolvería los valores con que se dibujó el formulario; aquí se vacían a propósito
        form.querySelectorAll('input, select:not([name=institucion])').forEach((el) => { el.value = ''; });
        form.orden.value = 'fecha_desc';
        Object.assign(filtros, { tipoAgua: '', puntoId: '', desde: '', hasta: '', estado: '', texto: '', orden: 'fecha_desc', dictamen: '', grupo: '' });
        pagina = 1;
        seleccion.clear();
        pintar();
      });
      zona.addEventListener('change', (e) => {
        const folio = e.target.dataset?.seleccion;
        if (!folio) return;
        if (e.target.checked) seleccion.add(folio); else seleccion.delete(folio);
        ultimo.seleccionadas = seleccionar(ultimo.r.muestras, seleccion);
        actualizarSeleccion();
      });
      pintar();
    },
  };
}
