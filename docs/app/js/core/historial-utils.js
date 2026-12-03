// Helpers puros de RF-160 y RF-164: paginación y exportación selectiva sobre listas ya autorizadas.
export const POR_PAGINA_HISTORIAL = 6;

/** Devuelve la página válida (1..total) y sus elementos. Nunca lanza si la página quedó fuera de rango. */
export function paginar(items, pagina = 1, porPagina = POR_PAGINA_HISTORIAL) {
  const total = items.length;
  const totalPaginas = Math.max(1, Math.ceil(total / Math.max(1, porPagina)));
  const actual = Math.min(Math.max(1, Number(pagina) || 1), totalPaginas);
  const inicio = (actual - 1) * porPagina;
  return { visibles: items.slice(inicio, inicio + porPagina), pagina: actual, totalPaginas, total };
}

/** Solo las muestras marcadas, conservando el orden de la lista filtrada. */
export function seleccionar(muestras, folios) {
  const marcados = folios instanceof Set ? folios : new Set(folios ?? []);
  return muestras.filter((m) => marcados.has(m.folio));
}

export function resumenSeleccion(n) {
  return `${n} seleccionada${n === 1 ? '' : 's'}`;
}
