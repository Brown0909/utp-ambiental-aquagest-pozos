// RF-158 y RF-159 — Borrador de la muestra en sessionStorage y prellenado por duplicación.
// Sin reglas de negocio nuevas: solo se guardan los valores que la persona ya escribió.
import { fmtDate, parseDateText } from './dates.js';

export const VERSION_BORRADOR = 1;
export const PREFIJO_BORRADOR = 'aquagest:borrador-muestra:';

/** La clave incluye a la persona: un borrador nunca se comparte entre usuarios de la misma pestaña. */
export const claveBorrador = (usuarioId) => `${PREFIJO_BORRADOR}${usuarioId || 'anonimo'}`;

const vacio = (v) => v === '' || v === null || v === undefined || (Array.isArray(v) && v.length === 0);

/** Quita lo que no debe persistir (folio calculado, campos vacíos) y devuelve una copia plana. */
export function limpiarDatos(datos = {}) {
  const salida = {};
  for (const [k, v] of Object.entries(datos)) {
    if (k === 'folio' || vacio(v)) continue;
    if (Array.isArray(v)) salida[k] = [...v];
    else if (typeof v === 'string') salida[k] = v.trim() ? v : '';
    else salida[k] = v;
    if (salida[k] === '') delete salida[k];
  }
  return salida;
}

export function guardarBorrador(usuarioId, datos, storage = globalThis.sessionStorage) {
  if (!storage) return null;
  try {
    const limpio = limpiarDatos(datos);
    if (!Object.keys(limpio).length) { storage.removeItem(claveBorrador(usuarioId)); return null; }
    storage.setItem(claveBorrador(usuarioId), JSON.stringify({ version: VERSION_BORRADOR, guardadoEn: new Date().toISOString(), datos: limpio }));
    return limpio;
  } catch {
    return null;   // sin espacio o sessionStorage bloqueado: el formulario sigue funcionando
  }
}

export function leerBorrador(usuarioId, storage = globalThis.sessionStorage) {
  if (!storage) return null;
  try {
    const crudo = storage.getItem(claveBorrador(usuarioId));
    if (!crudo) return null;
    const obj = JSON.parse(crudo);
    if (!obj || obj.version !== VERSION_BORRADOR || !obj.datos || typeof obj.datos !== 'object') return null;
    const datos = limpiarDatos(obj.datos);
    return Object.keys(datos).length ? { guardadoEn: obj.guardadoEn ?? '', datos } : null;
  } catch {
    return null;
  }
}

export function borrarBorrador(usuarioId, storage = globalThis.sessionStorage) {
  if (!storage) return;
  try { storage.removeItem(claveBorrador(usuarioId)); } catch { /* nada que hacer */ }
}

/** RF-159: solo lo que se repite de una muestra a otra; nunca folio, fecha, hora, GPS ni resultados. */
export function datosDesdeMuestra(muestra) {
  if (!muestra) return {};
  const datos = {
    puntoId: muestra.puntoId,
    tipoAgua: muestra.tipoAgua,
    objetivo: muestra.objetivo,
    clasificacion: 'referencia',
    solicitados: Array.isArray(muestra.solicitados) ? [...muestra.solicitados] : [],
  };
  for (const [k, v] of Object.entries(muestra.campo ?? {})) {
    if (v !== null && v !== undefined && v !== '') datos[k] = String(v).replace('.', ',');
  }
  return datos;
}

/** Vuelca datos planos en un formulario ya dibujado (radios, casillas y fechas incluidas). */
export function aplicarDatos(form, datos = {}) {
  for (const [nombre, valor] of Object.entries(datos)) {
    if (nombre === 'folio' || !nombre) continue;
    const campos = form.querySelectorAll(`[name="${CSS.escape(nombre)}"]`);
    if (!campos.length) continue;
    const primero = campos[0];
    if (primero.type === 'radio') {
      campos.forEach((c) => { c.checked = String(c.value) === String(valor); });
    } else if (primero.type === 'checkbox') {
      const marcados = Array.isArray(valor) ? valor.map(String) : [String(valor)];
      campos.forEach((c) => { c.checked = marcados.includes(String(c.value)); });
    } else if (primero.dataset?.fecha === 'dd/mm/aaaa') {
      primero.value = valor ? fmtDate(parseDateText(String(valor)) ?? String(valor)) : '';
    } else {
      primero.value = valor ?? '';
    }
  }
}

/** Texto corto y legible para el aviso de borrador recuperado. */
export function fechaBorrador(guardadoEn) {
  if (!guardadoEn) return '';
  const d = new Date(guardadoEn);
  if (Number.isNaN(d.getTime())) return '';
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `${fmtDate(iso)} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
