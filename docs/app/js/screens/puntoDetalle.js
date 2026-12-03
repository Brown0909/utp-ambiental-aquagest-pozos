// Láminas 7 y 17 — Detalle de punto o pozo (RF-25): muestras, cronología, lluvia, resultados, mediciones de campo y estratigrafía.
import { html, aTexto } from '../ui/dom.js';
import { icono } from '../ui/icons.js';
import { coordTexto, profundidadTexto, insigniaMuestra, insigniaClase, num } from '../ui/formato.js';
import { lineaTiempo, bloqueLluvia, bloqueResultados, bloqueCampo } from '../ui/componentes.js';
import { errorForm, mostrarErrores, entradaFecha, selector, leer } from '../ui/forms.js';
import { fmtDate, fmtDateTime } from '../core/dates.js';
import { can } from '../core/permissions.js';
import { tarjetaComparacion, tarjetaHistorico, montarImportacion } from '../ui/serieHistorica.js';
import { exportarPdfPozo } from '../ui/exportar.js';
import { estacionesParaPunto, urlAquarius, DISTANCIA_ADVERTENCIA_KM, SIN_COBERTURA, MAX_BYTES_AQUARIUS, agregarMensualAcp } from '../core/aquarius.js';

const colorSeguro = (c) => (c && /^#[0-9a-fA-F]{6}$/.test(c) ? c : null);

/** Tabla accesible: las mismas cifras que la columna visual, en texto (RF-122). */
const tablaCapas = (capas) => html`<div class="tabla-caja"><table class="tabla-capas">
  <thead><tr><th>Desde (m)</th><th>Hasta (m)</th><th>Material</th><th>Descripción</th><th>Color</th><th>Fuente</th></tr></thead>
  <tbody>${capas.map((c) => {
    const col = colorSeguro(c.color);
    return html`<tr><td>${num(c.desde)}</td><td>${num(c.hasta)}</td><td class="negrita">${c.material}</td><td>${c.descripcion}</td>
      <td>${col ? html`<span class="muestra-color" style="background:${col}"></span> ${col}` : '—'}</td><td>${c.fuente ?? '—'}</td></tr>`;
  })}</tbody></table></div>`;

/** Columna visual: decorativa (aria-hidden) porque la tabla de al lado es la versión accesible. */
const perfilVisual = (capas) => html`<div class="perfil" aria-hidden="true">${capas.map((c) => {
  const col = colorSeguro(c.color);
  const alto = Math.max(0.05, Number(c.hasta) - Number(c.desde));
  return html`<div class="perfil-capa" style="flex:${alto};background:${col ?? '#cbd5e1'}" title="${num(c.desde)}–${num(c.hasta)} m · ${c.material}"></div>`;
})}</div>`;

const filaEditor = (c = {}) => html`<tr data-capa>
  <td><input name="desde" inputmode="decimal" value="${c.desde ?? ''}" aria-label="Desde en metros"></td>
  <td><input name="hasta" inputmode="decimal" value="${c.hasta ?? ''}" aria-label="Hasta en metros"></td>
  <td><input name="material" maxlength="80" value="${c.material ?? ''}" aria-label="Material"></td>
  <td><textarea name="descripcion" rows="2" maxlength="500" aria-label="Descripción">${c.descripcion ?? ''}</textarea></td>
  <td><input name="color" maxlength="7" placeholder="#RRGGBB" value="${c.color ?? ''}" aria-label="Color hexadecimal"></td>
  <td><input name="fuente" maxlength="120" value="${c.fuente ?? ''}" aria-label="Fuente"></td>
  <td><button type="button" class="btn btn-neutro btn-chico" data-quitar aria-label="Quitar esta capa">Quitar</button></td>
</tr>`;

const isoDia = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const mesCorto = (periodo) => `${MESES[Number(periodo.slice(5, 7)) - 1]} ${periodo.slice(0, 4)}`;

/** RF-134 a RF-146: estación ACP del pozo, descarga del CSV y carga de la serie diaria. */
function tarjetaAquarius(store, p) {
  if (p.tipo !== 'Pozo') return '';
  const estaciones = estacionesParaPunto(p);
  const cerca = estaciones[0] ?? null;
  const est = p.estacionAcp;
  const serie = p.lluviaAcp;
  const ahora = store.ahora();
  const desdeDef = isoDia(new Date(ahora.getFullYear(), ahora.getMonth() - 6, 1));
  const hastaDef = isoDia(new Date(ahora.getFullYear(), ahora.getMonth(), 0));
  const mensual = serie ? agregarMensualAcp(serie, { ahoraIso: store.ahoraIso(), estacion: serie.estacion }) : [];
  const sinCobertura = !cerca || cerca.advertencia;
  return html`<section class="tarjeta"><div class="tarjeta-titulo"><h2>Lluvia AQUARIUS ACP</h2>
      ${cerca ? html`<span class="chico suave">Más cercana: ${cerca.codigo} · ${num(cerca.distanciaKm)} km</span>` : ''}</div>
    <p class="chico suave" style="margin:4px 0 12px">Medición en tierra del área del Canal. La descarga la hace su navegador en el portal público; la app no llama a AQUARIUS ni guarda credenciales.</p>
    ${sinCobertura ? html`<div class="aviso aviso-amarillo">${icono('alerta')}<div><strong>${SIN_COBERTURA}</strong>La estación más cercana${cerca ? ` (${cerca.codigo})` : ''} está a ${cerca ? `${num(cerca.distanciaKm)} km` : 'una distancia no calculable'}. Para este pozo use el histórico manual (IMHPA, NASA POWER u otra fuente) e indique la fuente; no se asigna una estación lejana como si fuera representativa.</div></div>` : ''}
    <form id="form-estacion-acp" novalidate class="apilado">${errorForm()}
      ${selector('estacionAcp', 'Estación ACP del pozo', estaciones.map((e) => ({ valor: e.codigo, etiqueta: `${e.codigo} · ${e.nombre} · ${num(e.distanciaKm)} km${e.advertencia ? ' · advertencia' : ''}` })), { valor: est?.codigo ?? '', vacio: 'Sin estación ACP', ayuda: 'La más cercana se sugiere, pero usted confirma la asignación.' })}
      <div class="fila"><button class="btn btn-sec btn-chico" type="submit">Guardar estación</button>${est ? html`<span class="chico suave">Asignada el ${fmtDate(est.asignadoEn)} por ${store.nombreDe(est.asignadoPorId)} · ${num(est.distanciaKm)} km</span>` : ''}</div>
    </form>
    ${est ? html`<div style="margin-top:14px;border-top:1px solid var(--borde);padding-top:12px">
      ${est.advertencia ? html`<div class="aviso aviso-amarillo" style="margin-bottom:10px">${icono('alerta')}<div><strong>Advertencia de representatividad</strong>${est.codigo} está a ${num(est.distanciaKm)} km (${DISTANCIA_ADVERTENCIA_KM} km o más). La lluvia puede no representar al pozo; úsela con esa salvedad.</div></div>` : ''}
      <h3>Descargar el CSV diario</h3>
      <p class="chico suave" style="margin:4px 0 8px">Elija un rango que empiece el día 1 y termine el último día del mes: así los meses cuentan como completos. El portal abre en otra pestaña.</p>
      <form id="form-descarga-aquarius" novalidate class="apilado">
        <div class="rejilla rejilla-2">${entradaFecha('aquariusDesde', 'Desde', { valor: desdeDef })}${entradaFecha('aquariusHasta', 'Hasta', { valor: hastaDef })}</div>
        <div><a class="btn btn-sec btn-chico" id="descargar-aquarius" href="${urlAquarius(est.codigo, desdeDef, hastaDef)}" target="_blank" rel="noopener">${icono('descarga', 16)} Descargar CSV de AQUARIUS</a></div>
      </form>
      <h3 style="margin-top:14px">Subir el CSV descargado</h3>
      <p class="chico suave" style="margin:4px 0 8px">Se verifican la estación ${est.codigo}, la unidad mm y las fechas. No se sobrescribe ningún día ya guardado.</p>
      <div class="fila"><label for="csv-aquarius" class="oculto-visual">CSV diario de AQUARIUS</label><input type="file" id="csv-aquarius" accept=".csv,text/csv"></div>
      <div id="resultado-aquarius" role="status" aria-live="polite" style="margin-top:10px"></div>
      ${serie ? html`<p class="chico suave" style="margin-top:10px">Última importación: ${fmtDateTime(serie.importadoEn)} por ${store.nombreDe(serie.importadoPorId)} · ${serie.dias.length} día(s) · ${fmtDate(serie.desde)} a ${fmtDate(serie.hasta)}${serie.faltantes ? ` · ${serie.faltantes} día(s) faltante(s) dentro del rango` : ' · sin faltantes dentro del rango'}.</p>
        ${serie.estacion !== est.codigo ? html`<div class="aviso aviso-amarillo">${icono('alerta')}<div>La serie guardada es de ${serie.estacion}, no de ${est.codigo}. Importe el CSV de la estación vigente para usarla.</div></div>` : ''}
        ${mensual.length ? html`<div class="tabla-caja" style="margin-top:8px"><table><thead><tr><th>Mes</th><th>Días</th><th>Lluvia (mm)</th><th>Estado</th></tr></thead><tbody>
          ${mensual.map((m) => html`<tr><td>${mesCorto(m.periodo)}</td><td>${m.dias}</td><td>${m.mm === null ? 'Sin dato' : `${num(m.mm)} mm`}</td><td>${m.completo ? html`<span class="badge b-cumple">Completo</span>` : m.parcial ? html`<span class="badge b-pendiente">Parcial (mes en curso)</span>` : html`<span class="badge b-gris">Sin dato · faltan ${m.faltantes} día(s)</span>`}</td></tr>`)}
        </tbody></table></div>` : ''}` : html`<p class="chico suave" style="margin-top:10px">Todavía no hay serie diaria importada para este pozo.</p>`}
    </div>` : ''}
  </section>`;
}

/** Conecta estación, enlace de descarga y carga del CSV (mensajes con textContent, nunca HTML). */
function montarAquarius(raiz, ctx, p) {
  const formEst = raiz.querySelector('#form-estacion-acp');
  formEst?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (formEst.dataset.enviando) return;
    const r = await ctx.store.asignarEstacionAcp(p.id, formEst.estacionAcp.value);
    if (!r.ok) { mostrarErrores(formEst, r.errores); return; }
    formEst.dataset.enviando = '1';
    (r.advertencias ?? []).forEach((a) => ctx.aviso(a, 'mal'));
    ctx.aviso(r.datos ? `Estación ${r.datos.codigo} asignada.` : 'Estación ACP retirada.');
    ctx.rerender();
  });
  const formDescarga = raiz.querySelector('#form-descarga-aquarius');
  const enlace = raiz.querySelector('#descargar-aquarius');
  if (formDescarga && enlace && p.estacionAcp) {
    const actualizar = () => {
      const v = leer(formDescarga);
      const url = v.aquariusDesde && v.aquariusHasta ? urlAquarius(p.estacionAcp.codigo, v.aquariusDesde, v.aquariusHasta) : null;
      if (url) enlace.href = url;
    };
    formDescarga.addEventListener('change', actualizar);
  }
  const archivo = raiz.querySelector('#csv-aquarius');
  if (!archivo) return;
  const salida = raiz.querySelector('#resultado-aquarius');
  const mostrar = (texto, lineas = []) => {
    salida.replaceChildren();
    const caja = document.createElement('div');
    caja.className = 'aviso aviso-mal';
    const cuerpo = document.createElement('div');
    cuerpo.textContent = texto;
    if (lineas.length) {
      const lista = document.createElement('ul');
      lista.style.margin = '6px 0 0';
      for (const l of lineas) { const li = document.createElement('li'); li.textContent = l; lista.append(li); }
      cuerpo.append(lista);
    }
    caja.append(cuerpo);
    salida.append(caja);
  };
  archivo.addEventListener('change', async () => {
    const f = archivo.files[0];
    if (!f) return;
    archivo.value = '';
    if (!/\.csv$/i.test(f.name)) return mostrar('Elija un archivo con extensión .csv.');
    if (!f.size) return mostrar('El archivo está vacío.');
    if (f.size > MAX_BYTES_AQUARIUS) return mostrar('El archivo supera 1 MB.');
    const r = await ctx.store.importarLluviaAcp(p.id, await f.text());
    if (!r.ok) return mostrar(r.errores._form ?? 'No se pudo importar el archivo.', r.detalle ?? []);
    ctx.aviso(`${r.datos.importados} día(s) importado(s); ${r.datos.conservados} ya existían y se conservaron.`);
    ctx.rerender();
  });
}

function tarjetaEstratigrafia(store, p) {
  if (p.tipo !== 'Pozo') return '';
  const versiones = store.versionesEstratigrafia(p);
  const actual = store.estratigrafiaActual(p);
  const puede = store.puedeEditarEstratigrafia(p);
  const sinProfundidad = p.profundidad === null || p.profundidad === undefined;
  return html`<section class="tarjeta"><div class="tarjeta-titulo"><h2>Estratigrafía del pozo</h2>
      <button type="button" class="btn btn-sec btn-chico" data-pdf-pozo>${icono('descarga', 16)} Descargar perfil (PDF)</button></div>
    ${sinProfundidad ? html`<div class="aviso aviso-amarillo">${icono('alerta')}<div><strong>Falta la profundidad.</strong>Registre primero la profundidad del pozo para cargar la estratigrafía.</div></div>`
      : actual ? html`<p class="chico suave" style="margin:4px 0 10px">Versión vigente ${actual.numero} · ${fmtDateTime(actual.fecha)} · ${store.nombreDe(actual.autorId)}</p>
        <div class="perfil-caja"><div>${perfilVisual(actual.capas)}<div class="chico suave" style="text-align:center;margin-top:6px">0 m · ${profundidadTexto(p.profundidad)}</div></div><div style="flex:1;min-width:0">${tablaCapas(actual.capas)}</div></div>`
      : html`<p class="suave">Sin estratigrafía registrada. ${puede ? 'Puede cargar la primera versión abajo.' : ''}</p>`}
    ${versiones.length > 1 ? html`<details style="margin-top:14px"><summary class="negrita">Versiones anteriores (${versiones.length - 1})</summary>
      <div class="apilado" style="margin-top:10px">${versiones.slice(0, -1).reverse().map((v) => html`<div><h3>Versión ${v.numero} · ${fmtDateTime(v.fecha)} · ${store.nombreDe(v.autorId)}</h3>${tablaCapas(v.capas)}</div>`)}</div></details>` : ''}
    ${puede && !sinProfundidad ? html`<details style="margin-top:14px"><summary class="negrita">Registrar nueva versión</summary>
      <form id="form-estratigrafia" novalidate class="apilado" style="margin-top:10px">${errorForm()}
        <p class="chico suave">Cada guardado crea una versión nueva; las anteriores se conservan. Las capas no pueden solaparse ni pasar la profundidad (${profundidadTexto(p.profundidad)}).</p>
        <div class="tabla-caja"><table class="tabla-capas"><thead><tr><th>Desde (m)</th><th>Hasta (m)</th><th>Material</th><th>Descripción</th><th>Color</th><th>Fuente</th><th></th></tr></thead>
          <tbody id="capas-editor">${(actual?.capas?.length ? actual.capas : [{}]).map(filaEditor)}</tbody></table></div>
        <div class="fila"><button type="button" class="btn btn-sec btn-chico" id="agregar-capa">Agregar capa</button><button class="btn" type="submit">Guardar versión</button></div>
      </form></details>` : !puede ? html`<p class="chico suave" style="margin-top:10px">Solo el Administrador o quien creó el pozo puede editar la estratigrafía; su rol la ve en modo lectura.</p>` : ''}
  </section>`;
}

export default function puntoDetalle(ctx) {
  const { store } = ctx;
  const p = store.puntoPorId(ctx.params.id);
  if (!p) return { titulo: 'No encontrado', contenido: html`<div class="aviso aviso-amarillo">${icono('alerta')}<div>El registro ${ctx.params.id} no existe. <a href="#/puntos">Volver a Puntos y pozos</a></div></div>` };
  const muestras = store.muestrasDePunto(p.id);
  const elegida = muestras.find((m) => m.folio === ctx.consulta.get('muestra')) ?? muestras[0] ?? null;
  const escribe = can(store.usuario, 'registrar_puntos_muestras');

  const contenido = html`
    <section class="tarjeta"><div class="cabecera-punto"><div>
      <span class="id-chip">${p.id}</span> <span class="badge b-gris">${p.tipo}</span>
      <h2 style="margin-top:8px">${p.nombre}</h2>
      <p class="suave">${coordTexto(p.lat, p.lng)} · Comunidad: ${p.comunidad}${p.tipo === 'Pozo' ? html` · Profundidad: ${profundidadTexto(p.profundidad)} · Caudal: ${p.caudal === null || p.caudal === undefined ? 'Sin dato' : `${num(p.caudal)} L/s`}` : ''}</p>
      <p class="chico suave">ID permanente · distinto del folio de muestra</p></div>
      <div class="fila">${escribe ? html`<a class="btn" href="#/muestras/nueva?punto=${p.id}">Registrar muestra</a>${muestras[0] ? html`<a class="btn btn-sec" href="#/muestras/nueva?punto=${p.id}&amp;duplicar=${muestras[0].folio}">Duplicar última muestra</a>` : ''}<a class="btn btn-sec" href="#/puntos/${p.id}/editar">Editar ${p.tipo === 'Pozo' ? 'pozo' : 'punto'}</a>` : ''}<a class="btn btn-neutro" href="#/puntos">← Puntos y pozos</a></div></div></section>
    <section class="tarjeta"><h2>Muestras del ${p.tipo === 'Pozo' ? 'pozo' : 'punto'}</h2>
      ${muestras.length === 0 ? html`<p class="suave" style="margin-top:8px">Este registro todavía no tiene muestras.</p>` : html`<div class="apilado" style="margin-top:12px">${muestras.map((m) => html`
        <a class="sel-muestra" href="#/puntos/${p.id}?muestra=${m.folio}" aria-current="${elegida && m.folio === elegida.folio ? 'true' : 'false'}">
          <div class="fila fila-entre"><strong>${m.folio}</strong><span class="fila">${insigniaClase(m)} ${insigniaMuestra(store, m)}</span></div>
          <div class="chico suave">${fmtDate(m.fechaHora)} · ${m.clasificacion === 'referencia' ? 'Referencia' : 'Seguimiento'}${m.referenciaFolio ? ` · Enlazado a referencia ${m.referenciaFolio}` : ''}</div></a>`)}</div>
        <p class="chico suave" style="margin-top:10px">Referencia y seguimiento conservan folios independientes, vinculados al mismo ID ${p.id}.</p>`}</section>
    ${tarjetaAquarius(store, p)}
    ${tarjetaEstratigrafia(store, p)}
    ${p.tipo === 'Pozo' ? tarjetaComparacion(store.comparacionesDePunto(p.id)) : ''}
    ${elegida ? html`
      <div class="rejilla rejilla-2" style="margin-top:16px">
        <section class="tarjeta" style="margin:0"><h2>Cronología · ${elegida.folio}</h2><p class="chico suave" style="margin-bottom:10px">${elegida.referenciaFolio ? `Seguimiento enlazado a ${elegida.referenciaFolio}` : 'Muestra de referencia'}</p>${lineaTiempo(store.cronologia(elegida))}</section>
        <section class="tarjeta" style="margin:0"><h2>Lluvia asociada</h2><p class="chico suave" style="margin-bottom:10px">Lluvia registrada para ${elegida.folio}</p>${bloqueLluvia(elegida)}
          <h2 style="margin-top:20px">Mediciones de campo</h2><div style="margin-top:10px">${bloqueCampo(elegida)}</div></section></div>
      <section class="tarjeta"><div class="tarjeta-titulo"><h2>Resultados de laboratorio · ${elegida.folio} · ${fmtDate(elegida.fechaHora)}</h2><a class="btn btn-sec btn-chico" href="#/muestras/${elegida.folio}">Ver detalle de la muestra</a></div>${bloqueResultados(elegida)}</section>` : ''}
    ${tarjetaHistorico(store, p, { forma: ctx.consulta.get('forma'), escribe, folioActual: elegida?.folio ?? '' })}`;
  return {
    titulo: `${p.id} · ${p.nombre}`, subtitulo: 'Identidad, muestras enlazadas, trazabilidad, estratigrafía e histórico con lluvia.', contenido,
    montar(raiz) {
      montarAquarius(raiz, ctx, p);
      montarImportacion(raiz, ctx, p.id);
      raiz.querySelector('[data-pdf-pozo]')?.addEventListener('click', () => exportarPdfPozo(store, p));
      const form = raiz.querySelector('#form-estratigrafia');
      if (!form) return;
      const tbody = form.querySelector('#capas-editor');
      const leerCapas = () => [...tbody.querySelectorAll('[data-capa]')].map((tr) => ({
        desde: tr.querySelector('[name=desde]').value, hasta: tr.querySelector('[name=hasta]').value,
        material: tr.querySelector('[name=material]').value, descripcion: tr.querySelector('[name=descripcion]').value,
        color: tr.querySelector('[name=color]').value, fuente: tr.querySelector('[name=fuente]').value,
      }));
      form.querySelector('#agregar-capa')?.addEventListener('click', () => {
        tbody.insertAdjacentHTML('beforeend', aTexto(filaEditor({})));
        tbody.lastElementChild?.querySelector('input')?.focus();
      });
      tbody.addEventListener('click', (e) => {
        const boton = e.target.closest('[data-quitar]');
        if (!boton) return;
        if (tbody.querySelectorAll('[data-capa]').length > 1) boton.closest('[data-capa]').remove();
        else ctx.aviso('Debe quedar al menos una capa en el formulario.', 'mal');
      });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (form.dataset.enviando) return;
        const r = await store.guardarEstratigrafia(p.id, { capas: leerCapas() });
        if (!r.ok) { mostrarErrores(form, r.errores); return; }
        form.dataset.enviando = '1';
        ctx.aviso(`Estratigrafía guardada como versión ${r.datos.numero}.`);
        ctx.rerender();
      });
    },
  };
}
