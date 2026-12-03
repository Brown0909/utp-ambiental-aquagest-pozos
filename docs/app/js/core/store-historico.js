// Histórico mensual de pozos y comparación con la lluvia (spec 003). Datos reales o de ejemplo, siempre con su fuente.
import { fallo, exito } from './result.js';
import { parsearCsv, validarFilaHistorica, serieMensual, compararReferenciaSeguimiento, MAX_FILAS_CSV } from './historico.js';
import { parsearCsvAquarius, agregarMensualAcp, fusionarLluviaAcp, ventanaLluvia, contarFaltantes, MAX_BYTES_AQUARIUS } from './aquarius.js';

const MAX_ERRORES_MOSTRADOS = 10;

export default {
  historicoDePunto(id) {
    return this.data.historico.filter((h) => h.puntoId === id).sort((a, b) => a.periodo.localeCompare(b.periodo));
  },

  serieDePunto(id, forma = null) {
    const serie = serieMensual({ registros: this.historicoDePunto(id), muestras: this.muestrasDePunto(id), forma });
    const p = this.puntoPorId(id);
    // Solo se usa la serie ACP si pertenece a la estación vigente del pozo (RF-143).
    if (p?.lluviaAcp?.dias?.length && p.estacionAcp && p.lluviaAcp.estacion === p.estacionAcp.codigo) {
      const mensual = agregarMensualAcp(p.lluviaAcp, { ahoraIso: this.ahoraIso(), estacion: p.lluviaAcp.estacion });
      serie.meses = fusionarLluviaAcp(serie.meses, mensual);
    }
    return serie;
  },

  /**
   * RF-141 a RF-146: importa el CSV diario de AQUARIUS para el pozo. No borra días ya guardados
   * y rechaza el archivo completo si la estación, la unidad o algún valor no coinciden.
   */
  importarLluviaAcp(puntoId, texto) {
    const sinPermiso = this.exigir('registrar_puntos_muestras');
    if (sinPermiso) return sinPermiso;
    const p = this.puntoPorId(puntoId);
    if (!p) return fallo({ _form: 'El pozo no existe.' });
    if (p.tipo !== 'Pozo') return fallo({ _form: 'La lluvia diaria de AQUARIUS se asigna a pozos.' });
    if (!p.estacionAcp) return fallo({ _form: 'Asigne primero una estación ACP al pozo.' });
    if (typeof texto !== 'string' || texto.length > MAX_BYTES_AQUARIUS) return fallo({ _form: 'El archivo supera 1 MB.' });
    const r = parsearCsvAquarius(texto, { codigo: p.estacionAcp.codigo, ahoraIso: this.ahoraIso() });
    if (!r.ok) return fallo({ _form: r.errores.join(' ') }, { detalle: r.errores });
    const previa = p.lluviaAcp && p.lluviaAcp.estacion === p.estacionAcp.codigo ? p.lluviaAcp : null;
    const mapa = new Map((previa?.dias ?? []).map((d) => [d.fecha, d]));
    let conservados = 0;
    for (const d of r.dias) {
      if (mapa.has(d.fecha)) { conservados += 1; continue; }
      mapa.set(d.fecha, d);
    }
    const dias = [...mapa.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
    p.lluviaAcp = {
      estacion: p.estacionAcp.codigo, dataset: r.dataset, unidad: r.unidad,
      importadoEn: this.ahoraIso(), importadoPorId: this.usuario.id,
      desde: dias[0].fecha, hasta: dias[dias.length - 1].fecha, dias, faltantes: contarFaltantes(dias),
    };
    this.notificar();
    return exito({ importados: r.dias.length - conservados, conservados, total: dias.length, desde: p.lluviaAcp.desde, hasta: p.lluviaAcp.hasta, faltantes: p.lluviaAcp.faltantes });
  },

  /** RF-151 a RF-154: ventana de lluvia para prellenar la muestra; no escribe nada por sí sola. */
  lluviaSugerida(puntoId, fechaHora, periodo) {
    const p = this.puntoPorId(puntoId);
    if (!p) return { ok: false, motivo: 'El pozo no existe.' };
    if (!p.estacionAcp) return { ok: false, motivo: 'El pozo no tiene una estación ACP asignada.' };
    if (!p.lluviaAcp || p.lluviaAcp.estacion !== p.estacionAcp.codigo) return { ok: false, motivo: 'Todavía no se importó el CSV diario de AQUARIUS para esta estación.' };
    return ventanaLluvia(p.lluviaAcp, fechaHora, periodo);
  },

  comparacionesDePunto(id) {
    return compararReferenciaSeguimiento(this.muestrasDePunto(id));
  },

  /**
   * Importa filas de un CSV al histórico de UN punto/pozo. Todo o nada: si una fila falla, no se guarda ninguna.
   * El permiso es el mismo de registrar puntos y muestras (no se amplía la matriz de permisos).
   */
  importarHistorico(puntoId, texto) {
    const sinPermiso = this.exigir('registrar_puntos_muestras');
    if (sinPermiso) return sinPermiso;
    if (!this.puntoPorId(puntoId)) return fallo({ _form: 'El pozo o punto no existe.' });
    const { filas, errores: erroresCsv } = parsearCsv(texto);
    if (erroresCsv.length) return fallo({ _form: erroresCsv.join(' ') }, { detalle: erroresCsv });
    if (filas.length === 0) return fallo({ _form: 'El archivo no tiene filas de datos.' });
    if (filas.length > MAX_FILAS_CSV) return fallo({ _form: `El archivo tiene ${filas.length} filas; el máximo es ${MAX_FILAS_CSV}.` });
    const detalle = [];
    const nuevas = [];
    const vistos = new Set(this.historicoDePunto(puntoId).map((h) => h.periodo));
    for (const { n, v } of filas) {
      if (v.punto_id && v.punto_id.toUpperCase() !== puntoId) { detalle.push(`Fila ${n}: el punto_id ${v.punto_id} no coincide con ${puntoId}.`); continue; }
      const { errores, fila } = validarFilaHistorica(v, { ahoraIso: this.ahoraIso() });
      if (!fila) { detalle.push(`Fila ${n}: ${Object.values(errores)[0]}`); continue; }
      if (vistos.has(fila.periodo)) { detalle.push(`Fila ${n}: ya existe un registro de ${fila.periodo} para ${puntoId}.`); continue; }
      vistos.add(fila.periodo);
      nuevas.push(fila);
    }
    if (detalle.length) {
      const extra = detalle.length > MAX_ERRORES_MOSTRADOS ? ` (y ${detalle.length - MAX_ERRORES_MOSTRADOS} más)` : '';
      return fallo({ _form: `No se importó nada: ${detalle.length} fila(s) con error${extra}.` }, { detalle: detalle.slice(0, MAX_ERRORES_MOSTRADOS) });
    }
    for (const f of nuevas) {
      this.data.contador.historico += 1;
      this.data.historico.push({ id: `H-${String(this.data.contador.historico).padStart(4, '0')}`, puntoId, ...f, origen: 'importado', creadoEn: this.ahoraIso(), creadoPorId: this.usuario.id });
    }
    this.notificar();
    return exito({ importadas: nuevas.length });
  },
};
