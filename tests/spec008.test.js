// Spec 008: borradores, duplicar, búsqueda/orden/paginación, selección y rango del panel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crear } from './helpers.js';
import { guardarBorrador, leerBorrador, borrarBorrador, datosDesdeMuestra, limpiarDatos } from '../docs/app/js/core/borrador.js';
import { paginar, seleccionar, resumenSeleccion } from '../docs/app/js/core/historial-utils.js';
import { etapaDe } from '../docs/app/js/core/store-flujo.js';

class Memoria {
  constructor() { this.mapa = new Map(); }
  getItem(k) { return this.mapa.has(k) ? this.mapa.get(k) : null; }
  setItem(k, v) { this.mapa.set(k, String(v)); }
  removeItem(k) { this.mapa.delete(k); }
}

// ---------------------------------------------------------------- Borrador y duplicar (RF-158, RF-159)

test('RF-158 el borrador se guarda por usuario, se recupera y se descarta', () => {
  const almacen = new Memoria();
  guardarBorrador('U1', { folio: 'AG-2026-999', puntoId: 'PZ-018', nota: '', solicitados: [], ph: '7,2' }, almacen);
  const leido = leerBorrador('U1', almacen);
  assert.equal(leido.datos.puntoId, 'PZ-018');
  assert.equal(leido.datos.ph, '7,2');
  assert.equal('folio' in leido.datos, false, 'el folio calculado no se guarda');
  assert.equal('nota' in leido.datos, false, 'los campos vacíos no se guardan');
  assert.equal(leerBorrador('U2', almacen), null, 'no se comparte entre usuarios');
  borrarBorrador('U1', almacen);
  assert.equal(leerBorrador('U1', almacen), null);
});

test('RF-158 guardar un borrador vacío elimina el anterior y no falla sin almacenamiento', () => {
  const almacen = new Memoria();
  guardarBorrador('U1', { puntoId: 'PZ-018' }, almacen);
  assert.equal(guardarBorrador('U1', { nota: '   ' }, almacen), null);
  assert.equal(leerBorrador('U1', almacen), null);
  assert.equal(guardarBorrador('U1', { puntoId: 'PZ-018' }, null), null);
  assert.equal(leerBorrador('U1', null), null);
});

test('RF-159 duplicar copia punto, tipo, objetivo y parámetros, sin folio, fecha ni resultados', () => {
  const s = crear('tecnico');
  const original = s.muestraPorFolio('AG-2026-003');
  const copia = datosDesdeMuestra(original);
  assert.equal(copia.puntoId, original.puntoId);
  assert.equal(copia.tipoAgua, original.tipoAgua);
  assert.equal(copia.objetivo, original.objetivo);
  assert.deepEqual(copia.solicitados, original.solicitados);
  assert.equal(copia.ph, '7,2');
  assert.equal('folio' in copia, false);
  assert.equal('fechaHora' in copia, false);
  assert.equal('resultados' in copia, false);
  assert.equal('revision' in copia, false);
  assert.deepEqual(datosDesdeMuestra(null), {});
  assert.deepEqual(limpiarDatos({ a: '', b: [], c: 'x' }), { c: 'x' });
});

// ---------------------------------------------------------------- Historial (RF-160)

test('RF-160 busca por folio, pozo, comunidad y tipo de agua sin distinguir tildes', () => {
  const s = crear('tecnico');
  const porFolio = s.historial({ texto: 'AG-2026-003' }).muestras;
  assert.deepEqual(porFolio.map((m) => m.folio), ['AG-2026-003']);
  assert.ok(s.historial({ texto: 'alajuela' }).muestras.length >= 2);
  assert.ok(s.historial({ texto: 'colon' }).muestras.some((m) => m.puntoId === 'PT-003'), 'Colón sin tilde');
  assert.ok(s.historial({ texto: 'agua potable' }).muestras.every((m) => m.tipoAgua === 'Agua potable'));
  assert.equal(s.historial({ texto: 'no-existe-xyz' }).muestras.length, 0);
});

test('RF-160 ordena por fecha, folio y pozo', () => {
  const s = crear('tecnico');
  const fechas = s.historial({ orden: 'fecha_asc' }).muestras.map((m) => m.fechaHora);
  assert.deepEqual(fechas, [...fechas].sort());
  const folios = s.historial({ orden: 'folio_asc' }).muestras.map((m) => m.folio);
  assert.deepEqual(folios, [...folios].sort());
  const pozos = s.historial({ orden: 'pozo_asc' }).muestras.map((m) => m.puntoId);
  assert.deepEqual(pozos, [...pozos].sort());
});

test('RF-160 y RF-165 aceptan dictamen y pendientes de laboratorio sin alterar los filtros existentes', () => {
  const s = crear('tecnico');
  assert.ok(s.historial({ dictamen: 'Cumple' }).muestras.every((m) => m.revision?.dictamen === 'Cumple'));
  assert.ok(s.historial({ grupo: 'laboratorio' }).muestras.every((m) => ['Registrada', 'Enviada', 'Recibida en laboratorio'].includes(etapaDe(m))));
  const inv = s.historial({ desde: '2026-10-02', hasta: '2026-10-01' });
  assert.ok(inv.errores.hasta);
  assert.equal(inv.muestras.length, 0);
});

// ---------------------------------------------------------------- Paginación y selección (RF-160, RF-164)

test('RF-160 pagina y corrige páginas fuera de rango', () => {
  const items = Array.from({ length: 13 }, (_, i) => i + 1);
  const p1 = paginar(items, 1, 6);
  assert.deepEqual(p1.visibles, [1, 2, 3, 4, 5, 6]);
  assert.equal(p1.totalPaginas, 3);
  const p3 = paginar(items, 3, 6);
  assert.deepEqual(p3.visibles, [13]);
  assert.equal(paginar(items, 99, 6).pagina, 3);
  assert.equal(paginar(items, 0, 6).pagina, 1);
  assert.deepEqual(paginar([], 2, 6).visibles, []);
});

test('RF-164 exportar seleccionadas conserva el orden filtrado y resume el conteo', () => {
  const s = crear('tecnico');
  const todas = s.historial().muestras;
  const marcadas = new Set([todas[0].folio, todas[2].folio]);
  const solo = seleccionar(todas, marcadas);
  assert.deepEqual(solo.map((m) => m.folio), [todas[0].folio, todas[2].folio]);
  assert.deepEqual(seleccionar(todas, []), []);
  assert.equal(resumenSeleccion(1), '1 seleccionada');
  assert.equal(resumenSeleccion(3), '3 seleccionadas');
});

// ---------------------------------------------------------------- Panel con rango (RF-165)

test('RF-165 el panel cuenta solo el rango de fechas elegido y rechaza un rango invertido', () => {
  const s = crear('tecnico');
  const esperado = s.data.muestras.filter((m) => m.fechaHora.slice(0, 10) >= '2026-10-01' && m.fechaHora.slice(0, 10) <= '2026-10-02').length;
  const k = s.kpis({ desde: '2026-10-01', hasta: '2026-10-02' });
  assert.equal(k.total, esperado);
  assert.equal(k.errores && Object.keys(k.errores).length, 0);
  const mal = s.kpis({ desde: '2026-10-02', hasta: '2026-10-01' });
  assert.ok(mal.errores.hasta);
  assert.equal(mal.total, 0);
  assert.deepEqual(mal.distribucion, []);
  assert.equal(s.kpis().errores && Object.keys(s.kpis().errores).length, 0, 'sin rango sigue usando los últimos 30 días');
});
