// Lluvia diaria de AQUARIUS ACP (spec 007). Funciones PURAS: catálogo, enlace de descarga,
// parser del CSV del portal, completitud, agregación mensual y ventanas de prellenado.
// No hay llamada automática al portal: el navegador abre un enlace y el usuario sube el archivo.
import { parseNumber } from './validators.js';
import { distanciaMetros } from './geo.js';

export const DISTANCIA_ADVERTENCIA_KM = 20;
export const MAX_BYTES_AQUARIUS = 1048576;
export const MAX_DIAS_AQUARIUS = 5000;
export const MAX_MM_DIA = 3000;
export const SIN_COBERTURA = 'Sin cobertura ACP';
export const DATASET_ACP = 'Precipitation.Daily Telemetria';
export const UNIDAD_ACP = 'mm';

/** Catálogo verificado: solo estaciones ACP. BURA no es ACP y no se ofrece. */
export const ESTACIONES_ACP = [
  { codigo: 'ALA', nombre: 'Estación ACP ALA', lat: 9.2065, lng: -79.620519, dataset: DATASET_ACP, unidad: UNIDAD_ACP },
  { codigo: 'BUA', nombre: 'Estación ACP BUA', lat: 9.162691, lng: -79.607524, dataset: DATASET_ACP, unidad: UNIDAD_ACP },
  { codigo: 'FAA', nombre: 'Estación ACP FAA', lat: 8.978435, lng: -79.547244, dataset: DATASET_ACP, unidad: UNIDAD_ACP },
  { codigo: 'GAT', nombre: 'Estación ACP GAT', lat: 9.268773, lng: -79.920846, dataset: DATASET_ACP, unidad: UNIDAD_ACP },
  { codigo: 'ARC', nombre: 'Estación ACP ARC', lat: 9.201443, lng: -79.500507, dataset: DATASET_ACP, unidad: UNIDAD_ACP },
];

export const estacionPorCodigo = (codigo) => ESTACIONES_ACP.find((e) => e.codigo === String(codigo ?? '').toUpperCase()) ?? null;

const redondear = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const fechaValida = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s ?? ''));

/** Días entre dos fechas ISO (UTC), ambos inclusive. */
function diasEntre(desde, hasta) {
  const a = Date.UTC(Number(desde.slice(0, 4)), Number(desde.slice(5, 7)) - 1, Number(desde.slice(8, 10)));
  const b = Date.UTC(Number(hasta.slice(0, 4)), Number(hasta.slice(5, 7)) - 1, Number(hasta.slice(8, 10)));
  return Math.round((b - a) / 86400000) + 1;
}

function sumarDias(fecha, dias) {
  const d = new Date(Date.UTC(Number(fecha.slice(0, 4)), Number(fecha.slice(5, 7)) - 1, Number(fecha.slice(8, 10)) + dias));
  return d.toISOString().slice(0, 10);
}

const diasDelMes = (periodo) => new Date(Date.UTC(Number(periodo.slice(0, 4)), Number(periodo.slice(5, 7)), 0)).getUTCDate();
const mesDe = (fecha) => fecha.slice(0, 7);

/** Estaciones con su distancia al punto, ordenadas de la más cercana a la más lejana. */
export function estacionesParaPunto(punto) {
  if (!punto || !Number.isFinite(Number(punto.lat)) || !Number.isFinite(Number(punto.lng))) return [];
  return ESTACIONES_ACP.map((e) => {
    const km = redondear(distanciaMetros({ lat: Number(punto.lat), lng: Number(punto.lng) }, e) / 1000);
    return { ...e, distanciaKm: km, advertencia: km >= DISTANCIA_ADVERTENCIA_KM };
  }).sort((a, b) => a.distanciaKm - b.distanciaKm);
}

/** La más cercana se sugiere, nunca se asigna sola (RF-136). */
export function estacionSugerida(punto) {
  const lista = estacionesParaPunto(punto);
  return lista[0] ?? null;
}

export function hayCobertura(punto) {
  const s = estacionSugerida(punto);
  return Boolean(s && !s.advertencia);
}

/** Enlace público de descarga del portal. No se llama desde la app (el CSP no cambia). */
export function urlAquarius(codigo, desde, hasta) {
  const est = estacionPorCodigo(codigo);
  if (!est) return null;
  const q = (s) => encodeURIComponent(s);
  const dataset = q(`${est.dataset}@${est.codigo}`);
  const rango = (f) => q(`${f} 00:00`);
  return `https://panama.aquaticinformatics.net/Export/BulkExport?DateRange=Custom&StartTime=${rango(desde)}&EndTime=${rango(hasta)}&TimeZone=-5&Calendar=CALENDARYEAR&Interval=Daily&Step=1&ExportFormat=csv&TimeAligned=True&RoundData=True&IncludeGradeCodes=undefined&IncludeApprovalLevels=undefined&IncludeQualifiers=undefined&IncludeInterpolationTypes=False&IncludeNotes=undefined&Datasets[0].DatasetName=${dataset}&Datasets[0].Calculation=Instantaneous&Datasets[0].UnitId=75`;
}

/** Separa una línea CSV respetando comillas dobles. */
function celdas(linea, sep) {
  const out = [];
  let campo = '';
  let comillas = false;
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i];
    if (comillas) {
      if (c === '"' && linea[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') comillas = false; else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) { out.push(campo); campo = ''; } else campo += c;
  }
  out.push(campo);
  return out.map((x) => x.trim());
}

/**
 * Lee el CSV diario del portal AQUARIUS (español o inglés, coma o punto y coma, BOM).
 * Devuelve {ok, estacion, dataset, unidad, dias:[{fecha, mm}], desde, hasta, faltantes} o {ok:false, errores}.
 */
export function parsearCsvAquarius(texto, { codigo = null, ahoraIso = new Date().toISOString().slice(0, 16) } = {}) {
  const limpio = String(texto ?? '').replace(/^\uFEFF/, '');
  if (!limpio.trim()) return { ok: false, errores: ['El archivo está vacío.'] };
  if (limpio.includes('\u0000')) return { ok: false, errores: ['El archivo no es un CSV de texto.'] };
  const lineas = limpio.split(/\r?\n/);
  const iCab = lineas.findIndex((l) => /inicio de intervalo|start.*interval|intervalo/i.test(l) && /valor|value/i.test(l));
  if (iCab < 0) return { ok: false, errores: ['No se encontró la fila de encabezado de AQUARIUS (Inicio de intervalo / Valor).'] };
  const cabecera = lineas[iCab];
  const sep = (cabecera.match(/;/g) ?? []).length >= (cabecera.match(/,/g) ?? []).length ? ';' : ',';
  const columnas = celdas(cabecera, sep).map((c) => c.toLowerCase());
  if (columnas.length < 3) return { ok: false, errores: ['El encabezado no tiene las tres columnas esperadas (inicio, fin, valor).'] };
  if (!/valor|value/.test(columnas[columnas.length - 1])) return { ok: false, errores: ['La última columna no es el valor de precipitación.'] };
  const unidadTexto = columnas.join(' ');
  const unidad = /\(mm\)|\bmm\b/.test(unidadTexto) ? 'mm' : /\(in\)|\bin\b|pulgada/.test(unidadTexto) ? 'in' : null;
  if (unidad === 'in') return { ok: false, errores: ['El archivo está en pulgadas; descárguelo en milímetros (mm).'] };

  const meta = lineas.slice(0, iCab);
  let estacion = null;
  let dataset = null;
  for (const l of meta) {
    const m = /^;*([A-Z]{2,5});*$/.exec(l.trim());
    if (m && !estacion) estacion = m[1];
    if (/precipitation/i.test(l)) dataset = l.replace(/^;+/, '').trim();
  }
  if (!unidad) {
    const lineaUnidad = meta.find((l) => /^;*\s*(mm|in|pulgadas?)\s*;*$/i.test(l));
    if (lineaUnidad) {
      if (/in|pulga/i.test(lineaUnidad)) return { ok: false, errores: ['El archivo está en pulgadas; descárguelo en milímetros (mm).'] };
    }
  }
  if (codigo && estacion && estacion.toUpperCase() !== String(codigo).toUpperCase()) {
    return { ok: false, errores: [`El archivo es de la estación ${estacion}, no de ${codigo}.`] };
  }
  if (codigo && !estacion) return { ok: false, errores: ['El archivo no indica el código de estación; no se puede verificar.'] };

  const hoy = String(ahoraIso).slice(0, 10);
  const porFecha = new Map();
  const errores = [];
  const filas = lineas.slice(iCab + 1).filter((l) => l.trim() !== '');
  if (filas.length === 0) return { ok: false, errores: ['El archivo no tiene filas de datos.'] };
  if (filas.length > MAX_DIAS_AQUARIUS) return { ok: false, errores: [`El archivo tiene ${filas.length} filas; el máximo es ${MAX_DIAS_AQUARIUS}.`] };
  for (let i = 0; i < filas.length; i++) {
    const n = iCab + 2 + i;
    const c = celdas(filas[i], sep);
    const fecha = String(c[0] ?? '').slice(0, 10);
    if (!fechaValida(fecha)) { errores.push(`Fila ${n}: la fecha «${c[0] ?? ''}» no tiene formato AAAA-MM-DD.`); continue; }
    if (fecha > hoy) { errores.push(`Fila ${n}: la fecha ${fecha} está en el futuro.`); continue; }
    const bruto = c[c.length - 1];
    if (bruto === '' || bruto === null || bruto === undefined) continue;
    const mm = parseNumber(bruto);
    if (!Number.isFinite(mm)) { errores.push(`Fila ${n}: el valor «${bruto}» no es un número.`); continue; }
    if (mm < 0 || mm > MAX_MM_DIA) { errores.push(`Fila ${n}: el valor ${bruto} mm está fuera del rango 0–${MAX_MM_DIA} mm/día.`); continue; }
    porFecha.set(fecha, { fecha, mm: redondear(mm, 2) });
  }
  if (errores.length) return { ok: false, errores: errores.slice(0, 10) };
  const dias = [...porFecha.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (dias.length === 0) return { ok: false, errores: ['El archivo no tiene días con valor de lluvia.'] };
  const desde = dias[0].fecha;
  const hasta = dias[dias.length - 1].fecha;
  const faltantes = Math.max(0, diasEntre(desde, hasta) - dias.length);
  return { ok: true, estacion: estacion ?? codigo ?? null, dataset: dataset ?? DATASET_ACP, unidad: 'mm', dias, desde, hasta, faltantes };
}

/**
 * Agrega la serie diaria por mes. Solo un mes completo se puede sumar (RF-147).
 * El mes en curso queda «Parcial» con su acumulado, fuera de totales y correlación (RF-148).
 */
export function agregarMensualAcp(serie, { ahoraIso = new Date().toISOString().slice(0, 16), estacion = '' } = {}) {
  const dias = Array.isArray(serie?.dias) ? serie.dias : [];
  if (dias.length === 0) return [];
  const mapa = new Map(dias.map((d) => [d.fecha, d.mm]));
  const desde = serie.desde ?? dias[0].fecha;
  const hasta = serie.hasta ?? dias[dias.length - 1].fecha;
  const actual = String(ahoraIso).slice(0, 7);
  const meses = new Map();
  for (const d of dias) {
    const p = mesDe(d.fecha);
    if (!meses.has(p)) meses.set(p, { periodo: p, mm: 0, dias: 0 });
    const m = meses.get(p);
    m.mm += d.mm;
    m.dias += 1;
  }
  return [...meses.values()].map((m) => {
    const total = diasDelMes(m.periodo);
    const inicio = `${m.periodo}-01`;
    const fin = `${m.periodo}-${String(total).padStart(2, '0')}`;
    const enRango = desde <= inicio && hasta >= fin;
    const faltantes = total - m.dias;
    const completo = enRango && faltantes === 0 && m.periodo !== actual;
    const parcial = m.periodo === actual;
    return {
      periodo: m.periodo, mm: redondear(m.mm, 1), dias: m.dias, faltantes: Math.max(0, faltantes),
      completo, parcial, enRango, fuente: 'AQUARIUS ACP', estacion: estacion || serie.estacion || '',
    };
  }).sort((a, b) => a.periodo.localeCompare(b.periodo));
}

/** Jerarquía: ACP medida > IMHPA medida/certificada > NASA POWER estimada > manual. */
export function clasificarFuente(fuente) {
  const s = String(fuente ?? '').toLowerCase();
  if (/aquarius|\bacp\b/.test(s)) return 'acp';
  if (/imhpa/.test(s)) return 'imhpa';
  if (/nasa/.test(s)) return 'nasa';
  return 'manual';
}

/**
 * Mezcla la lluvia ACP en la serie mensual existente. ACP completa manda sobre el histórico manual;
 * si ACP está incompleta se conserva el dato manual y se informa cuántos días faltan.
 */
export function fusionarLluviaAcp(meses, acpMensual) {
  const porMes = new Map(meses.map((m) => [m.periodo, { ...m }]));
  for (const a of acpMensual) {
    const m = porMes.get(a.periodo) ?? { periodo: a.periodo, nNitrato: 0, nitrato: null, lluviaMm: null, caudalLs: null, ejemplo: false };
    m.lluviaEstacion = a.estacion;
    m.lluviaAcpDias = a.dias;
    m.lluviaAcpFaltantes = a.faltantes;
    if (a.completo) {
      m.lluviaMm = a.mm;
      m.lluviaFuente = `AQUARIUS ACP · ${a.estacion}`;
      m.lluviaOrigen = 'acp';
      m.lluviaParcial = false;
      m.lluviaEstado = 'completo';
    } else if (a.parcial) {
      m.lluviaMm = a.mm;
      m.lluviaFuente = `AQUARIUS ACP · ${a.estacion}`;
      m.lluviaOrigen = 'acp';
      m.lluviaParcial = true;
      m.lluviaEstado = 'parcial';
    } else if (m.lluviaMm === null || m.lluviaMm === undefined) {
      m.lluviaMm = null;
      m.lluviaFuente = `AQUARIUS ACP · ${a.estacion}`;
      m.lluviaOrigen = 'acp';
      m.lluviaParcial = false;
      m.lluviaEstado = 'incompleto';
    } else {
      // Hay dato manual: no se pisa. Solo se informa que ACP está incompleta (RF-145 y RF-149).
      m.lluviaAcpIncompleto = a.faltantes;
      m.lluviaOrigen = m.lluviaOrigen ?? clasificarFuente(m.lluviaFuente);
    }
    porMes.set(a.periodo, m);
  }
  return [...porMes.values()].sort((a, b) => a.periodo.localeCompare(b.periodo));
}

/**
 * Suma los días completos anteriores a la fecha de muestreo (UTC-5) para 24/48/72 h o 7 días.
 * Si falta un día de la ventana no llena el campo y dice cuáles faltan (RF-152).
 */
export function ventanaLluvia(serie, fechaHora, periodo) {
  const n = { '24 h': 1, '48 h': 2, '72 h': 3, '7 días': 7 }[periodo];
  if (!n) return { ok: false, errores: ['Elija un período de 24 h, 48 h, 72 h o 7 días.'] };
  const dias = Array.isArray(serie?.dias) ? serie.dias : [];
  if (dias.length === 0) return { ok: false, errores: ['El pozo no tiene una serie diaria de AQUARIUS importada.'] };
  const mapa = new Map(dias.map((d) => [d.fecha, d.mm]));
  const fecha = String(fechaHora ?? '').slice(0, 10);
  if (!fechaValida(fecha)) return { ok: false, errores: ['La fecha de muestreo no es válida.'] };
  const faltantes = [];
  let total = 0;
  for (let i = 1; i <= n; i++) {
    const d = sumarDias(fecha, -i);
    if (!mapa.has(d)) { faltantes.push(d); continue; }
    total += mapa.get(d);
  }
  if (faltantes.length) return { ok: false, faltantes, errores: [`Faltan ${faltantes.length} día(s) en la ventana: ${faltantes.join(', ')}.`] };
  return { ok: true, mm: redondear(total, 1), dias: n, fuente: `AQUARIUS ACP · ${serie.estacion ?? ''}`.trim(), estacion: serie.estacion ?? '' };
}

/** Días faltantes dentro del rango cubierto por una serie diaria (para reimportaciones). */
export function contarFaltantes(dias) {
  if (!Array.isArray(dias) || dias.length === 0) return 0;
  const desde = dias[0].fecha;
  const hasta = dias[dias.length - 1].fecha;
  return Math.max(0, diasEntre(desde, hasta) - dias.length);
}

/** Texto corto de una estación para el selector. */
export const etiquetaEstacion = (e) => `${e.codigo} · ${e.nombre} · ${String(e.distanciaKm).replace('.', ',')} km${e.advertencia ? ' (advertencia de representatividad)' : ''}`;
