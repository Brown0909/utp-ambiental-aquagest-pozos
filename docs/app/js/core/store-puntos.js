// Puntos y pozos (RF-17 a RF-26).
import { fallo, exito, hayErrores } from './result.js';
import { validate, required, textLength, number, coordinates, clean, isBlank, parseNumber } from './validators.js';
import { siguienteIdPunto } from './ids.js';
import { distanciaMetros } from './geo.js';
import { estacionPorCodigo, DISTANCIA_ADVERTENCIA_KM } from './aquarius.js';

export const TIPOS_REGISTRO = ['Punto', 'Pozo'];
export const POR_PAGINA = 10;
export const MAX_CAPAS = 100;
const COLOR_HEX = /^#[0-9a-fA-F]{6}$/;
const norm = (s) => clean(s).toLowerCase();

/** Caudal en L/s: solo los pozos lo tienen y es opcional (vacío = sin dato). */
const caudalDe = (v, tipo) => (tipo === 'Pozo' && !isBlank(v.caudal) ? parseNumber(v.caudal) : null);

/** RF-117, RF-118 y RF-124: capas dentro de la profundidad, sin solapes y con textos válidos. */
function validarCapas(capas, profundidad) {
  if (!Array.isArray(capas) || capas.length === 0) return { errores: { capas: 'Agregue al menos una capa.' }, capas: [] };
  if (capas.length > MAX_CAPAS) return { errores: { capas: `Un perfil puede tener como máximo ${MAX_CAPAS} capas.` }, capas: [] };
  const mensajes = [];
  const limpias = [];
  capas.forEach((c, i) => {
    const n = i + 1;
    const desde = parseNumber(c?.desde);
    const hasta = parseNumber(c?.hasta);
    const material = clean(c?.material);
    const descripcion = clean(c?.descripcion);
    const color = isBlank(c?.color) ? null : clean(c.color);
    const fuente = isBlank(c?.fuente) ? null : clean(c.fuente);
    if (Number.isNaN(desde)) mensajes.push(`Capa ${n}: «desde» debe ser un número.`);
    if (Number.isNaN(hasta)) mensajes.push(`Capa ${n}: «hasta» debe ser un número.`);
    if (material.length < 2) mensajes.push(`Capa ${n}: escriba el material (2 a 80 caracteres).`);
    else if (material.length > 80) mensajes.push(`Capa ${n}: el material admite hasta 80 caracteres.`);
    if (descripcion.length < 2) mensajes.push(`Capa ${n}: escriba la descripción (2 a 500 caracteres).`);
    else if (descripcion.length > 500) mensajes.push(`Capa ${n}: la descripción admite hasta 500 caracteres.`);
    if (color && !COLOR_HEX.test(color)) mensajes.push(`Capa ${n}: el color debe tener formato #RRGGBB.`);
    if (fuente && fuente.length > 120) mensajes.push(`Capa ${n}: la fuente admite hasta 120 caracteres.`);
    if (!Number.isNaN(desde) && !Number.isNaN(hasta)) {
      if (desde < 0) mensajes.push(`Capa ${n}: «desde» no puede ser negativo.`);
      if (desde >= hasta) mensajes.push(`Capa ${n}: «desde» debe ser menor que «hasta».`);
      if (hasta > profundidad) mensajes.push(`Capa ${n}: «hasta» supera la profundidad del pozo (${profundidad} m).`);
    }
    limpias.push({ desde, hasta, material, descripcion, color, fuente });
  });
  // Solapes: se comparan las capas ordenadas por «desde»; tocarse (8–9 y 9–10) es válido.
  const ordenadas = limpias.filter((c) => Number.isFinite(c.desde) && Number.isFinite(c.hasta)).sort((a, b) => a.desde - b.desde);
  for (let i = 1; i < ordenadas.length; i++) {
    if (ordenadas[i].desde < ordenadas[i - 1].hasta) {
      mensajes.push(`Las capas se solapan entre ${ordenadas[i].desde} m y ${Math.min(ordenadas[i - 1].hasta, ordenadas[i].hasta)} m.`);
    }
  }
  return { errores: mensajes.length ? { capas: mensajes.join(' ') } : {}, capas: limpias.sort((a, b) => a.desde - b.desde) };
}

/** Valida los datos de un punto o pozo. La profundidad solo se pide a los pozos (RF-20). */
function validarPunto(v, tipo) {
  const errores = validate(v, {
    nombre: [required, (x) => textLength(x, { min: 3, max: 80 })],
    comunidad: [required, (x) => textLength(x, { min: 2, max: 60 })],
  });
  if (tipo === 'Pozo') {
    if (isBlank(v.profundidad)) errores.profundidad = 'La profundidad es obligatoria para un pozo.';
    else { const e = number(v.profundidad, { min: 0.5, max: 500, unit: 'm' }); if (e) errores.profundidad = e; }
    const ec = number(v.caudal, { min: 0, max: 500, unit: 'L/s' });   // caudal opcional (spec 003)
    if (ec) errores.caudal = ec;
  }
  const c = coordinates(v.lat, v.lng);
  Object.assign(errores, c.errors);
  return { errores, lat: c.lat, lng: c.lng };
}

export default {
  puntoPorId(id) {
    return this.data.puntos.find((p) => p.id === id) ?? null;
  },

  muestrasDePunto(id) {
    return this.data.muestras.filter((m) => m.puntoId === id).sort((a, b) => b.fechaHora.localeCompare(a.fechaHora));
  },

  crearPunto(v) {
    const sinPermiso = this.exigir('registrar_puntos_muestras');
    if (sinPermiso) return sinPermiso;
    if (!TIPOS_REGISTRO.includes(v.tipo)) return fallo({ tipo: 'Elija Punto o Pozo.' });
    const { errores, lat, lng } = validarPunto(v, v.tipo);
    if (!errores.nombre && !errores.comunidad && this.data.puntos.some((p) => norm(p.nombre) === norm(v.nombre) && norm(p.comunidad) === norm(v.comunidad))) {
      errores.nombre = 'Ya existe un registro con este nombre en esa comunidad.';
    }
    if (hayErrores(errores)) return fallo(errores);
    const punto = {
      id: siguienteIdPunto(this.data.puntos, v.tipo), tipo: v.tipo, nombre: clean(v.nombre), comunidad: clean(v.comunidad),
      profundidad: v.tipo === 'Pozo' ? parseNumber(v.profundidad) : null, caudal: caudalDe(v, v.tipo), lat, lng,
      creadoEn: this.ahoraIso(), creadoPorId: this.usuario.id, estratigrafia: { versiones: [] },
    };
    this.data.puntos.push(punto);
    this.notificar();
    return exito(punto);
  },

  /** RF-24: edita nombre, comunidad, profundidad, caudal y coordenadas. El ID y el tipo no cambian. */
  editarPunto(id, v) {
    const sinPermiso = this.exigir('registrar_puntos_muestras');
    if (sinPermiso) return sinPermiso;
    const punto = this.puntoPorId(id);
    if (!punto) return fallo({ _form: 'El registro no existe.' });
    const { errores, lat, lng } = validarPunto(v, punto.tipo);
    if (!errores.nombre && !errores.comunidad && this.data.puntos.some((p) => p.id !== id && norm(p.nombre) === norm(v.nombre) && norm(p.comunidad) === norm(v.comunidad))) {
      errores.nombre = 'Ya existe un registro con este nombre en esa comunidad.';
    }
    if (hayErrores(errores)) return fallo(errores);
    Object.assign(punto, { nombre: clean(v.nombre), comunidad: clean(v.comunidad), profundidad: punto.tipo === 'Pozo' ? parseNumber(v.profundidad) : null, caudal: caudalDe(v, punto.tipo), lat, lng });
    this.notificar();
    return exito(punto);
  },

  /** RF-120: Administrador o quien creó el pozo. Los demás roles solo leen. */
  puedeEditarEstratigrafia(punto) {
    const u = this.usuario;
    if (!punto || !u || u.estado !== 'Activo') return false;
    return u.rol === 'Administrador' || (u.rol === 'Técnico' && punto.creadoPorId === u.id);
  },

  /** Versiones guardadas, de la más vieja a la más nueva (nada se borra, RF-119). */
  versionesEstratigrafia(punto) {
    return Array.isArray(punto?.estratigrafia?.versiones) ? punto.estratigrafia.versiones : [];
  },

  /** La versión vigente es la última; las anteriores se conservan para consulta. */
  estratigrafiaActual(punto) {
    const versiones = this.versionesEstratigrafia(punto);
    return versiones[versiones.length - 1] ?? null;
  },

  /** RF-117 a RF-124: guarda una versión nueva; nunca reemplaza las anteriores. */
  guardarEstratigrafia(puntoId, v) {
    const sinPermiso = this.exigir('registrar_puntos_muestras');
    if (sinPermiso) return sinPermiso;
    const punto = this.puntoPorId(puntoId);
    if (!punto) return fallo({ _form: 'El registro no existe.' });
    if (punto.tipo !== 'Pozo') return fallo({ _form: 'La estratigrafía solo aplica a pozos.' });
    if (!this.puedeEditarEstratigrafia(punto)) return fallo({ _form: 'Solo el Administrador o quien creó el pozo puede editar la estratigrafía.' }, { sinPermiso: true });
    if (punto.profundidad === null || punto.profundidad === undefined) return fallo({ capas: 'Registre primero la profundidad del pozo.' });
    const { errores, capas } = validarCapas(v?.capas, punto.profundidad);
    if (hayErrores(errores)) return fallo(errores);
    if (!punto.estratigrafia || !Array.isArray(punto.estratigrafia.versiones)) punto.estratigrafia = { versiones: [] };
    const numero = punto.estratigrafia.versiones.length + 1;
    const version = { id: `E-${numero}`, numero, fecha: this.ahoraIso(), autorId: this.usuario.id, capas };
    punto.estratigrafia.versiones.push(version);
    this.notificar();
    return exito(version);
  },

  /**
   * RF-136 a RF-139: asigna (o quita) la estación ACP de un pozo. La más cercana solo se sugiere;
   * guardar es una decisión explícita y queda con distancia, fecha y autor.
   */
  asignarEstacionAcp(puntoId, codigo) {
    const sinPermiso = this.exigir('registrar_puntos_muestras');
    if (sinPermiso) return sinPermiso;
    const punto = this.puntoPorId(puntoId);
    if (!punto) return fallo({ _form: 'El pozo no existe.' });
    if (punto.tipo !== 'Pozo') return fallo({ _form: 'La estación ACP se asigna únicamente a pozos.' });
    if (isBlank(codigo)) {
      punto.estacionAcp = null;
      this.notificar();
      return exito({ estacionAcp: null });
    }
    const est = estacionPorCodigo(codigo);
    if (!est) return fallo({ estacionAcp: 'Elija una estación del catálogo ACP; no se aceptan códigos inventados.' });
    const lat = Number(punto.lat);
    const lng = Number(punto.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return fallo({ estacionAcp: 'El pozo necesita coordenadas para calcular la distancia.' });
    const distanciaKm = Math.round((distanciaMetros({ lat, lng }, est) / 1000) * 10) / 10;
    punto.estacionAcp = {
      codigo: est.codigo, nombre: est.nombre, lat: est.lat, lng: est.lng, distanciaKm,
      advertencia: distanciaKm >= DISTANCIA_ADVERTENCIA_KM, asignadoEn: this.ahoraIso(), asignadoPorId: this.usuario.id,
    };
    this.notificar();
    return exito(punto.estacionAcp, {
      advertencias: distanciaKm >= DISTANCIA_ADVERTENCIA_KM ? [`La estación ${est.codigo} está a ${distanciaKm} km: revise si representa al pozo.`] : [],
    });
  },

  /** RF-17: búsqueda por nombre, ID o comunidad; filtros por tipo y comunidad; páginas de 10. */
  listarPuntos({ texto = '', tipo = '', comunidad = '', pagina = 1 } = {}) {
    const q = norm(texto);
    const filtrados = this.data.puntos.filter((p) => (!tipo || p.tipo === tipo) && (!comunidad || p.comunidad === comunidad)
      && (!q || norm(p.nombre).includes(q) || p.id.toLowerCase().includes(q) || norm(p.comunidad).includes(q)));
    const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
    const actual = Math.min(Math.max(1, Number(pagina) || 1), paginas);
    return {
      total: filtrados.length, pozos: filtrados.filter((p) => p.tipo === 'Pozo').length, puntos: filtrados.filter((p) => p.tipo === 'Punto').length,
      pagina: actual, paginas, items: filtrados.slice((actual - 1) * POR_PAGINA, actual * POR_PAGINA),
    };
  },

  comunidades() {
    return [...new Set(this.data.puntos.map((p) => p.comunidad))].sort((a, b) => a.localeCompare(b, 'es'));
  },

  /** RF-26: pozos con una muestra de seguimiento sin revisión confirmada. */
  pozosConSeguimientoPendiente() {
    return this.data.puntos.filter((p) => p.tipo === 'Pozo').map((p) => ({ punto: p, muestras: this.data.muestras.filter((m) => m.puntoId === p.id && m.clasificacion === 'seguimiento' && !m.revision) })).filter((x) => x.muestras.length > 0);
  },
};
