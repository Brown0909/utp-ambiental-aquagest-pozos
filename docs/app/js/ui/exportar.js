// Descarga de PDF y Excel (RF-62), 100 % en el navegador con las librerías de /vendor. Exporta SOLO las muestras filtradas.
import { filasMuestras, filasResultados, filasCustodia, filasNotas, filasEstratigrafia, textoFiltros, nombreArchivo, lineasPdfMuestra, aTextoPdf, numTexto } from '../core/exports.js';
import { fmtDateTime, toIso } from '../core/dates.js';

function hoja(XLSX, wb, nombre, filas, vacio) {
  const ws = filas.length ? XLSX.utils.json_to_sheet(filas) : XLSX.utils.aoa_to_sheet([[vacio]]);
  if (filas.length) {
    ws['!cols'] = Object.keys(filas[0]).map((k) => ({ wch: Math.min(48, Math.max(k.length + 2, ...filas.map((f) => String(f[k] ?? '').length + 2))) }));
  }
  XLSX.utils.book_append_sheet(wb, ws, nombre);
}

export function exportarExcel(store, muestras, filtros) {
  const XLSX = window.XLSX;
  const wb = XLSX.utils.book_new();
  const meta = [
    ['AquaGest MiAMBIENTE — Historial y reportes'], ['Generado', fmtDateTime(toIso(store.ahora()))], ['Usuario', `${store.usuario.nombre} (${store.usuario.rol})`],
    ['Filtros', textoFiltros(store, filtros)], ['Muestras exportadas', muestras.length],
    ['Nota', 'Datos ficticios de una demostración. Cumple / No cumple solo aparece tras la revisión técnica confirmada.'],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(meta), 'Resumen');
  hoja(XLSX, wb, 'Muestras', filasMuestras(store, muestras), 'No hay muestras con estos filtros.');
  hoja(XLSX, wb, 'Resultados', filasResultados(store, muestras), 'Sin resultados de laboratorio en estas muestras.');
  hoja(XLSX, wb, 'Cadena de custodia', filasCustodia(store, muestras), 'Sin envíos registrados en estas muestras.');
  hoja(XLSX, wb, 'Notas', filasNotas(store, muestras), 'Sin notas registradas en estas muestras.');
  const puntos = [...new Map(muestras.map((m) => [m.puntoId, store.puntoPorId(m.puntoId)])).values()].filter(Boolean);
  hoja(XLSX, wb, 'Estratigrafía', filasEstratigrafia(store, puntos), 'Sin estratigrafía registrada en estos pozos.');
  XLSX.writeFile(wb, nombreArchivo('AquaGest_Historial', store.ahora(), 'xlsx'));
}

export function exportarPdf(store, muestras, filtros) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const M = 14;
  const ancho = 210 - 2 * M;
  let y = M;
  const asegurar = (alto) => { if (y + alto > 284) { doc.addPage(); y = M; } };
  const escribir = (texto, { tam = 9, negrita = false, sangria = 0, alto = 4.3 } = {}) => {
    doc.setFont('helvetica', negrita ? 'bold' : 'normal');
    doc.setFontSize(tam);
    for (const linea of doc.splitTextToSize(aTextoPdf(texto), ancho - sangria)) { asegurar(alto); doc.text(linea, M + sangria, y); y += alto; }
  };
  escribir('AquaGest MiAMBIENTE - Historial y reportes', { tam: 15, negrita: true, alto: 7 });
  escribir(`Generado: ${fmtDateTime(toIso(store.ahora()))} por ${store.usuario.nombre} (${store.usuario.rol})`);
  escribir(`Filtros: ${textoFiltros(store, filtros)}`);
  escribir(`${muestras.length} muestra${muestras.length === 1 ? '' : 's'} · Demostración con datos ficticios. Cumple / No cumple solo tras la revisión técnica confirmada.`);
  y += 3;
  if (muestras.length === 0) escribir('No hay muestras con estos filtros.', { tam: 11 });
  for (const m of muestras) {
    const { titulo, lineas } = lineasPdfMuestra(store, m);
    asegurar(16);
    doc.setDrawColor(200, 210, 222); doc.line(M, y, M + ancho, y); y += 5;
    escribir(titulo, { tam: 11, negrita: true, alto: 5.5 });
    lineas.forEach((l) => escribir(l, { sangria: l.startsWith('  ') ? 4 : 0 }));
    y += 2;
  }
  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text(`Página ${i} de ${paginas}`, 210 - M, 291, { align: 'right' }); }
  doc.save(nombreArchivo('AquaGest_Historial', store.ahora(), 'pdf'));
}

/** RF-123: perfil estratigráfico del pozo en PDF (columna visual + detalle de capas y versiones). */
export function exportarPdfPozo(store, p) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const M = 14;
  const ancho = 210 - 2 * M;
  let y = M;
  const nuevaPagina = () => { doc.addPage(); y = M; };
  const asegurar = (alto) => { if (y + alto > 284) nuevaPagina(); };
  const escribir = (texto, { tam = 9, negrita = false, sangria = 0, alto = 4.3 } = {}) => {
    doc.setFont('helvetica', negrita ? 'bold' : 'normal');
    doc.setFontSize(tam);
    for (const linea of doc.splitTextToSize(aTextoPdf(texto), ancho - sangria)) { asegurar(alto); doc.text(linea, M + sangria, y); y += alto; }
  };
  const rgb = (hex) => {
    const h = String(hex ?? '');
    return /^#[0-9a-fA-F]{6}$/.test(h) ? [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)] : null;
  };
  const versiones = store.versionesEstratigrafia(p);
  const actual = store.estratigrafiaActual(p);
  escribir(`Estratigrafía · ${p.id} ${p.nombre}`, { tam: 15, negrita: true, alto: 7 });
  escribir(`Comunidad: ${p.comunidad} · ${p.tipo}${p.profundidad !== null && p.profundidad !== undefined ? ` · Profundidad: ${numTexto(p.profundidad)} m` : ''}`);
  escribir(`Generado: ${fmtDateTime(toIso(store.ahora()))} por ${store.usuario.nombre} (${store.usuario.rol}) · Demostración con datos ficticios.`);
  y += 2;
  if (p.profundidad === null || p.profundidad === undefined) {
    escribir('Falta la profundidad del pozo: no se puede dibujar el perfil ni validar las capas.', { tam: 11, negrita: true });
  } else if (!actual) {
    escribir('Sin estratigrafía registrada para este pozo.', { tam: 11 });
  } else {
    escribir(`Versión vigente ${actual.numero} · ${fmtDateTime(actual.fecha)} · ${store.nombreDe(actual.autorId)}`, { negrita: true });
    const y0 = y + 3;
    const alto = Math.min(165, 284 - y0 - 24);
    const escala = alto / Number(p.profundidad);
    let cy = y0;
    doc.setDrawColor(120, 130, 145);
    for (const c of actual.capas) {
      const h = Math.max(0.4, (Number(c.hasta) - Number(c.desde)) * escala);
      const col = rgb(c.color) ?? [203, 213, 225];
      doc.setFillColor(col[0], col[1], col[2]);
      doc.rect(M, cy, 26, h, 'FD');
      cy += h;
    }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(60);
    doc.text('0 m', M, y0 - 1.5);
    doc.text(`${numTexto(p.profundidad)} m`, M, y0 + alto + 4);
    doc.setTextColor(20);
    let ty = y0;
    for (const c of actual.capas) {
      const texto = `${numTexto(c.desde)}-${numTexto(c.hasta)} m · ${c.material}${c.color ? ` · ${c.color}` : ''}${c.fuente ? ` · ${c.fuente}` : ''}${c.descripcion ? ` — ${c.descripcion}` : ''}`;
      const lineas = doc.splitTextToSize(aTextoPdf(texto), ancho - 34);
      for (const l of lineas) {
        if (ty + 4 > 284) { nuevaPagina(); ty = M; }
        doc.text(l, M + 32, ty); ty += 4;
      }
      ty += 1.5;
    }
    y = Math.max(cy, ty) + 6;
  }
  const anteriores = versiones.slice(0, -1).reverse();
  if (anteriores.length) {
    asegurar(14);
    escribir(`Versiones anteriores (${anteriores.length})`, { tam: 12, negrita: true, alto: 6 });
    for (const v of anteriores) {
      escribir(`Versión ${v.numero} · ${fmtDateTime(v.fecha)} · ${store.nombreDe(v.autorId)}`, { negrita: true });
      for (const c of v.capas ?? []) escribir(`  ${numTexto(c.desde)}-${numTexto(c.hasta)} m · ${c.material}${c.fuente ? ` · ${c.fuente}` : ''}${c.descripcion ? ` — ${c.descripcion}` : ''}`, { sangria: 4 });
      y += 2;
    }
  }
  escribir('Las versiones anteriores se conservan; cada guardado crea una versión nueva.', { tam: 8 });
  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text(`Página ${i} de ${paginas}`, 210 - M, 291, { align: 'right' }); }
  doc.save(nombreArchivo(`AquaGest_Estratigrafia_${p.id}`, store.ahora(), 'pdf'));
}
