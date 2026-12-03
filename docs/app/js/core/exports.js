// Filas para exportar a Excel y PDF (RF-62). Puro: no usa el DOM ni las librerías de exportación.
// RF-59 también rige aquí: antes de la revisión confirmada NO se exporta Cumple ni No cumple.
import { evaluar, normativaAplicable, PARAMETROS_LAB, ORDEN_PARAMETROS } from './normativa.js';
import { etapaDe } from './store-flujo.js';
import { fmtDateTime, fmtDate } from './dates.js';
import { numTexto, etiquetaFormaCorta } from './units.js';
import { clasificarFuente } from './aquarius.js';

/** Un texto que empiece con = + @ (o - que no sea número) podría leerse como fórmula: se neutraliza. */
export function celdaSegura(v) {
  if (typeof v !== 'string') return v;
  return /^[=+@]/.test(v) || /^-(?![0-9.,]+$)/.test(v) ? `'${v}` : v;
}
const seguro = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, celdaSegura(v)]));

export function nombreArchivo(base, ahora, extension) {
  const p = (n) => String(n).padStart(2, '0');
  return `${base}_${ahora.getFullYear()}-${p(ahora.getMonth() + 1)}-${p(ahora.getDate())}_${p(ahora.getHours())}${p(ahora.getMinutes())}.${extension}`;
}

export function filasMuestras(store, muestras) {
  return muestras.map((m) => {
    const p = store.puntoPorId(m.puntoId);
    const c = m.campo ?? {};
    return seguro({
      'Folio': m.folio, 'ID punto/pozo': p.id, 'Punto/pozo': p.nombre, 'Comunidad': p.comunidad, 'Tipo de registro': p.tipo,
      'Fecha y hora': fmtDateTime(m.fechaHora), 'Tipo de agua': m.tipoAgua, 'Objetivo': m.objetivo, 'Normativa aplicable': normativaAplicable(m.tipoAgua, m.objetivo).texto,
      'Clasificación': m.clasificacion === 'referencia' ? 'Referencia' : 'Seguimiento', 'Referencia enlazada': m.referenciaFolio ?? '',
      'Técnico responsable': store.nombreDe(m.tecnicoId), 'Estado': etapaDe(m), 'Dictamen (revisión confirmada)': m.revision ? m.revision.dictamen : '',
      'Lluvia (mm)': m.lluvia ? m.lluvia.mm : 'Sin dato', 'Lluvia período': m.lluvia ? m.lluvia.periodo : 'Sin dato', 'Lluvia fuente': m.lluvia ? m.lluvia.fuente : 'Sin dato',
      'Lluvia origen': m.lluvia ? clasificarFuente(m.lluvia.fuente) : 'Sin dato',
      'Estación ACP': p.estacionAcp?.codigo ?? '', 'Distancia estación (km)': p.estacionAcp?.distanciaKm ?? '',
      'Serie ACP importada': p.lluviaAcp?.importadoEn ? fmtDateTime(p.lluviaAcp.importadoEn) : '',
      'Serie ACP días': p.lluviaAcp?.dias?.length ?? '', 'Serie ACP faltantes': p.lluviaAcp?.faltantes ?? '',
      'pH (campo)': c.ph ?? '', 'Temperatura (°C)': c.temperatura ?? '', 'Oxígeno disuelto (mg/L)': c.oxigeno ?? '', 'Turbidez (NTU)': c.turbidez ?? '', 'Conductividad campo (µS/cm)': c.conductividad ?? '',
    });
  });
}

/** Una fila por parámetro de laboratorio. Con revisión confirmada usa la copia guardada; si no, «Pendiente». */
export function filasResultados(store, muestras) {
  const filas = [];
  for (const m of muestras) {
    if (!m.resultados) continue;
    const confirmadas = m.revision ? m.revision.filas : null;
    const en = (confirmadas ?? evaluar(m, m.resultados, m.conversion).filas);
    for (const key of ORDEN_PARAMETROS) {
      const d = m.resultados.valores[key];
      if (!d) continue;
      const f = en.find((x) => x.key === key);
      filas.push(seguro({
        'Folio': m.folio, 'Parámetro': PARAMETROS_LAB[key].nombre, 'Resultado': d.valor, 'Unidad': PARAMETROS_LAB[key].unidad,
        'Forma reportada': d.forma ? etiquetaFormaCorta(d.forma) : '', 'Fecha del análisis': fmtDate(m.resultados.fechaAnalisis), 'Laboratorio': m.resultados.laboratorio,
        'Límite aplicado': f ? f.limiteTexto : '—',
        'Evaluación': m.revision ? ({ cumple: 'Cumple', no_cumple: 'No cumple', sin_criterio: 'Sin criterio', sin_limite: 'Límite no cargado', requiere_conversion: 'Requiere conversión' }[f?.estado] ?? '—') : 'Pendiente de revisión técnica',
        'Certificado': m.resultados.certificado.nombre,
      }));
    }
  }
  return filas;
}

/** RF-115: una fila por nota, con folio, autor y fecha. */
export function filasNotas(store, muestras) {
  const filas = [];
  for (const m of muestras) {
    for (const n of m.notas ?? []) {
      filas.push(seguro({ 'Folio': m.folio, 'Fecha y hora': fmtDateTime(n.fecha), 'Autor': store.nombreDe(n.autorId), 'Nota': n.texto }));
    }
  }
  return filas;
}

/** RF-123 y RF-119: todas las versiones de estratigrafía, una fila por capa. */
export function filasEstratigrafia(store, puntos) {
  const filas = [];
  for (const p of puntos) {
    if (!p || p.tipo !== 'Pozo') continue;
    for (const v of p.estratigrafia?.versiones ?? []) {
      for (const c of v.capas ?? []) {
        filas.push(seguro({
          'ID pozo': p.id, 'Pozo': p.nombre, 'Comunidad': p.comunidad, 'Profundidad (m)': p.profundidad ?? '',
          'Versión': v.numero, 'Fecha de la versión': fmtDateTime(v.fecha), 'Autor': store.nombreDe(v.autorId),
          'Desde (m)': c.desde, 'Hasta (m)': c.hasta, 'Material': c.material, 'Descripción': c.descripcion,
          'Color': c.color ?? '', 'Fuente': c.fuente ?? '',
        }));
      }
    }
  }
  return filas;
}

export function filasCustodia(store, muestras) {
  return muestras.filter((m) => m.custodia.envio).map((m) => {
    const e = m.custodia.envio;
    const r = m.custodia.recepcion;
    return seguro({
      'Folio': m.folio, 'Origen': e.origen, 'Destino': e.destino, 'Enviada': fmtDateTime(e.fechaHora), 'Responsable del envío': store.nombreDe(e.responsableId),
      'Recibida': r ? fmtDateTime(r.fechaHora) : '', 'Responsable de recepción': r ? store.nombreDe(r.responsableId) : '', 'Condición': r ? r.condicion : '', 'Incidencias': r ? r.incidencias : '',
    });
  });
}

export function textoFiltros(store, f = {}) {
  const partes = [];
  if (f.puntoId) partes.push(`Punto/pozo: ${f.puntoId} · ${store.puntoPorId(f.puntoId)?.nombre ?? ''}`);
  if (f.tipoAgua) partes.push(`Tipo de agua: ${f.tipoAgua}`);
  if (f.desde || f.hasta) partes.push(`Fechas: ${f.desde ? fmtDate(f.desde) : '…'} a ${f.hasta ? fmtDate(f.hasta) : '…'}`);
  if (f.estado) partes.push(`Estado: ${f.estado}`);
  if (f.texto) partes.push(`Búsqueda: ${f.texto}`);
  if (f.orden && f.orden !== 'fecha_desc') partes.push(`Orden: ${f.orden}`);
  return partes.length ? partes.join(' · ') : 'Sin filtros (todas las muestras)';
}

export { numTexto };

/** Los PDF con fuentes estándar solo admiten Latin-1: se reemplazan subíndices y símbolos que no existen allí. */
export function aTextoPdf(s) {
  return String(s ?? '')
    .replace(/₃/g, '3').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/[–−]/g, '-').replace(/→/g, '->')
    .replace(/[^ -ÿ—•…]/g, '?');
}

/** Bloque de texto de una muestra para el PDF: título + líneas (ya compatibles con el PDF). */
export function lineasPdfMuestra(store, m) {
  const p = store.puntoPorId(m.puntoId);
  const L = [];
  L.push(`${fmtDateTime(m.fechaHora)} · ${m.tipoAgua} · ${m.objetivo} · Normativa: ${normativaAplicable(m.tipoAgua, m.objetivo).texto}`);
  L.push(`Estado: ${etapaDe(m)}${m.revision ? ` · Dictamen confirmado: ${m.revision.dictamen}` : ' · Sin dictamen (revisión técnica pendiente)'} · Técnico: ${store.nombreDe(m.tecnicoId)}`);
  if (m.referenciaFolio) L.push(`Seguimiento enlazado a la referencia ${m.referenciaFolio}`);
  L.push(m.lluvia ? `Lluvia: ${numTexto(m.lluvia.mm)} mm · ${m.lluvia.periodo} · ${m.lluvia.fuente}` : 'Lluvia: Sin dato');
  if (p.estacionAcp) L.push(`Estación ACP: ${p.estacionAcp.codigo} · ${numTexto(p.estacionAcp.distanciaKm)} km del pozo${p.estacionAcp.advertencia ? ' (advertencia de representatividad)' : ''}`);
  if (p.lluviaAcp) L.push(`Serie ACP: importada ${fmtDateTime(p.lluviaAcp.importadoEn)} · ${p.lluviaAcp.dias?.length ?? 0} día(s) · ${p.lluviaAcp.faltantes ?? 0} faltante(s) en el rango`);
  const c = m.campo ?? {};
  const campo = [['pH', c.ph, ''], ['Temp.', c.temperatura, ' °C'], ['O. disuelto', c.oxigeno, ' mg/L'], ['Turbidez', c.turbidez, ' NTU'], ['Cond. campo', c.conductividad, ' µS/cm']].filter(([, v]) => v !== null && v !== undefined);
  if (campo.length) L.push(`Campo: ${campo.map(([n, v, u]) => `${n} ${numTexto(v)}${u}`).join(' · ')}`);
  for (const f of filasResultados(store, [m])) {
    L.push(`  ${f['Parámetro']}: ${numTexto(f['Resultado'])} ${f['Unidad']}${f['Forma reportada'] ? ` (como ${f['Forma reportada']})` : ''} · Límite: ${f['Límite aplicado']} · ${f['Evaluación']}`);
  }
  if (!m.resultados) L.push('  Sin resultados de laboratorio todavía.');
  if (m.custodia.envio) L.push(`Envío: ${fmtDateTime(m.custodia.envio.fechaHora)} (${store.nombreDe(m.custodia.envio.responsableId)})${m.custodia.recepcion ? ` · Recepción: ${fmtDateTime(m.custodia.recepcion.fechaHora)} (${store.nombreDe(m.custodia.recepcion.responsableId)})` : ' · Recepción pendiente'}`);
  const notas = m.notas ?? [];
  if (notas.length) {
    L.push(`Notas de campo (${notas.length}):`);
    for (const n of notas) L.push(`  ${fmtDateTime(n.fecha)} · ${store.nombreDe(n.autorId)}: ${n.texto}`);
  }
  return { titulo: `${m.folio} · ${p.id} ${p.nombre}`, lineas: L.map(aTextoPdf) };
}
