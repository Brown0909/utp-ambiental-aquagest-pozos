// Specs 006 y 007: notas, estratigrafía, fechas dd/mm/aaaa y lluvia AQUARIUS ACP.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crear, como, muestraValida, CLAVE_DEMO } from './helpers.js';
import { parseDateText } from '../docs/app/js/core/dates.js';
import {
  ESTACIONES_ACP, estacionPorCodigo, estacionesParaPunto, estacionSugerida, urlAquarius,
  parsearCsvAquarius, agregarMensualAcp, fusionarLluviaAcp, ventanaLluvia, clasificarFuente, SIN_COBERTURA,
} from '../docs/app/js/core/aquarius.js';
import { filasNotas, filasEstratigrafia, filasMuestras } from '../docs/app/js/core/exports.js';

const AHORA = '2026-10-02T12:00';

/** CSV con el formato del portal: cinco líneas de cabecera y filas «fecha;fin;valor». */
function csvAquarius({ codigo = 'FAA', dias = [], sep = ';', en = false, unidad = 'mm' } = {}) {
  const cab = en
    ? `Start of interval (UTC-05:00)${sep}End of interval (UTC-05:00)${sep}Value at end of interval (${unidad})`
    : `Inicio de intervalo (UTC-05:00)${sep}Fin del intervalo (UTC-05:00)${sep}Valor al final del intervalo (${unidad})`;
  const filas = dias.map(([fecha, mm]) => `${fecha} 00:00:00${sep}${fecha} 00:00:00${sep}${mm}`).join('\n');
  return `;;${codigo}\n;;Station\n;;Precipitation.Daily Telemetria\n;;${unidad}\n${cab}\n${filas}\n`;
}

function diasDe(periodo, mm = 5, hasta = null) {
  const total = new Date(Date.UTC(Number(periodo.slice(0, 4)), Number(periodo.slice(5, 7)), 0)).getUTCDate();
  const out = [];
  for (let d = 1; d <= (hasta ?? total); d++) out.push([`${periodo}-${String(d).padStart(2, '0')}`, mm]);
  return out;
}

// ---------------------------------------------------------------- Notas (RF-112 a RF-116)

test('RF-112 y RF-115 una nota se agrega con autor y fecha y se ve en la bitácora', () => {
  const s = crear('tecnico');
  const r = s.agregarNota('AG-2026-080', { texto: '  Se midió el nivel estático antes de purgar.  ' });
  assert.equal(r.ok, true);
  assert.equal(r.datos.texto, 'Se midió el nivel estático antes de purgar.');
  assert.equal(r.datos.autorId, 'U1');
  assert.equal(r.datos.fecha, '2026-10-02T12:00');
  const notas = s.notasDe(s.muestraPorFolio('AG-2026-080'));
  assert.equal(notas.length, 2);
  assert.equal(notas[0].id, 'N-1');
  assert.equal(notas[1].id, 'N-2');
});

test('RF-113 la bitácora solo agrega: no hay acciones para editar ni borrar', () => {
  const s = crear('tecnico');
  const m = s.muestraPorFolio('AG-2026-080');
  const antes = s.notasDe(m).map((n) => ({ ...n }));
  s.agregarNota(m.folio, { texto: 'Nota nueva' });
  assert.deepEqual(s.notasDe(m).slice(0, antes.length), antes);
  assert.equal(typeof s.editarNota, 'undefined');
  assert.equal(typeof s.borrarNota, 'undefined');
});

test('RF-114 el Laboratorio lee pero no agrega; el Administrador sí', () => {
  const s = crear('laboratorio');
  const r = s.agregarNota('AG-2026-080', { texto: 'Intento del laboratorio' });
  assert.equal(r.ok, false);
  assert.equal(r.sinPermiso, true);
  assert.ok(s.notasDe(s.muestraPorFolio('AG-2026-080')).length >= 1);
  como(s, 'admin');
  assert.equal(s.agregarNota('AG-2026-080', { texto: 'Revisado por administración' }).ok, true);
});

test('RF-116 rechaza nota vacía, solo espacios o de más de 1000 caracteres', () => {
  const s = crear('tecnico');
  assert.ok(s.agregarNota('AG-2026-080', { texto: '' }).errores.texto);
  assert.ok(s.agregarNota('AG-2026-080', { texto: '   ' }).errores.texto);
  assert.match(s.agregarNota('AG-2026-080', { texto: 'x'.repeat(1001) }).errores.texto, /1000/);
  assert.equal(s.agregarNota('AG-2026-080', { texto: 'x'.repeat(1000) }).ok, true);
});

test('RF-112 la nota inicial de una muestra nueva es opcional y queda en la bitácora', () => {
  const s = crear('tecnico');
  const r = s.crearMuestra(muestraValida({ nota: 'Primera observación de campo' }));
  assert.equal(r.ok, true);
  assert.equal(r.datos.notas.length, 1);
  assert.equal(r.datos.notas[0].texto, 'Primera observación de campo');
  assert.equal(r.datos.notas[0].autorId, 'U1');
  assert.equal(s.crearMuestra(muestraValida({ hora: '10:00', nota: '' })).datos.notas.length, 0);
  assert.match(s.crearMuestra(muestraValida({ hora: '11:00', nota: 'x'.repeat(1001) })).errores.nota, /1000/);
});

// ---------------------------------------------------------- Estratigrafía (RF-117 a RF-124)

const capa = (extra = {}) => ({ desde: '0', hasta: '2', material: 'Arena limosa', descripcion: 'Arena con limo, húmeda', ...extra });

test('RF-117 y RF-119 guardar una capa crea una versión nueva y conserva la anterior', () => {
  const s = crear('tecnico');
  const p = s.puntoPorId('PZ-018');
  const antes = s.versionesEstratigrafia(p).length;
  const r = s.guardarEstratigrafia('PZ-018', { capas: [capa(), capa({ desde: '2', hasta: '9', material: 'Grava', descripcion: 'Grava gruesa' })] });
  assert.equal(r.ok, true);
  assert.equal(r.datos.numero, antes + 1);
  assert.equal(s.versionesEstratigrafia(p).length, antes + 1);
  assert.equal(s.estratigrafiaActual(p).capas.length, 2);
});

test('RF-118 rechaza solapes, desde ≥ hasta, fuera de profundidad y datos no numéricos', () => {
  const s = crear('tecnico');
  const malo = (capas) => s.guardarEstratigrafia('PZ-018', { capas }).errores.capas;
  assert.match(malo([capa(), capa({ desde: '1', hasta: '3' })]), /solapan/);
  assert.match(malo([capa({ desde: '2', hasta: '2' })]), /menor que/);
  assert.match(malo([capa({ desde: '0', hasta: '9,5' })]), /profundidad/);
  assert.match(malo([capa({ desde: 'abc' })]), /número/);
  assert.match(malo([capa({ material: '' })]), /material/);
  assert.match(malo([capa({ descripcion: '' })]), /descripción/);
});

test('RF-124 rechaza colores que no sean #RRGGBB y acepta el formato correcto', () => {
  const s = crear('tecnico');
  assert.match(s.guardarEstratigrafia('PZ-018', { capas: [capa({ color: 'rojo' })] }).errores.capas, /#RRGGBB/);
  assert.equal(s.guardarEstratigrafia('PZ-018', { capas: [capa({ color: '#A1b2C3' })] }).ok, true);
});

test('RF-120 solo el Administrador o quien creó el pozo edita la estratigrafía', () => {
  const s = crear('admin');
  s.invitarUsuario({ nombre: 'Otro Técnico', correo: 'otro.tecnico@miambiente.gob.pa', rol: 'Técnico', estado: 'Activo' });
  s.logout();
  assert.equal(s.login('otro.tecnico@miambiente.gob.pa', CLAVE_DEMO).ok, true);
  const r = s.guardarEstratigrafia('PZ-018', { capas: [capa()] });
  assert.equal(r.ok, false);
  assert.equal(r.sinPermiso, true);
  como(s, 'admin');
  assert.equal(s.guardarEstratigrafia('PZ-018', { capas: [capa()] }).ok, true);
});

test('RF-121 sin profundidad no se puede cargar estratigrafía', () => {
  const s = crear('tecnico');
  const p = s.puntoPorId('PZ-018');
  p.profundidad = null;
  const r = s.guardarEstratigrafia('PZ-018', { capas: [capa()] });
  assert.equal(r.ok, false);
  assert.match(r.errores.capas, /profundidad/i);
});

test('RF-119 y RF-123 las exportaciones incluyen notas y todas las capas', () => {
  const s = crear('tecnico');
  s.guardarEstratigrafia('PZ-018', { capas: [capa()] });
  const notas = filasNotas(s, [s.muestraPorFolio('AG-2026-080')]);
  assert.ok(notas.length >= 1);
  assert.equal(notas[0]['Folio'], 'AG-2026-080');
  assert.ok(notas[0]['Autor']);
  const capas = filasEstratigrafia(s, [s.puntoPorId('PZ-018')]);
  assert.ok(capas.length >= 4, 'tres capas de ejemplo más la nueva');
  assert.equal(capas[0]['Pozo'], 'Pozo Alajuela Norte');
  assert.ok(capas.some((c) => c['Material'] === 'Arena limosa'));
});

// -------------------------------------------------------------- Fechas (RF-127)

test('RF-127 dd/mm/aaaa se convierte a ISO y una fecha imposible se rechaza', () => {
  assert.equal(parseDateText('02/10/2026'), '2026-10-02');
  assert.equal(parseDateText('2/1/2026'), '2026-01-02');
  assert.equal(parseDateText('2026-10-02'), '2026-10-02');
  assert.equal(parseDateText('31/02/2026'), null);
  assert.equal(parseDateText('29/02/2024'), '2024-02-29');
  assert.equal(parseDateText(''), '');
});

// --------------------------------------------------------- Catálogo y cobertura (RF-134 a RF-139)

test('RF-135 el catálogo solo tiene estaciones ACP verificadas y no incluye BURA', () => {
  assert.deepEqual(ESTACIONES_ACP.map((e) => e.codigo).sort(), ['ALA', 'ARC', 'BUA', 'FAA', 'GAT']);
  assert.equal(estacionPorCodigo('BURA'), null);
  assert.equal(estacionPorCodigo('faa').codigo, 'FAA');
});

test('RF-136 y RF-137 la más cercana se sugiere y a 20 km o más hay advertencia', () => {
  const pz = { lat: 9.0333, lng: -79.5333 };
  const lista = estacionesParaPunto(pz);
  assert.equal(lista[0].codigo, 'FAA');
  assert.ok(lista[0].distanciaKm < 20);
  assert.equal(estacionSugerida(pz).codigo, 'FAA');
  const chiriqui = { lat: 8.7799, lng: -82.4418 };
  const lejos = estacionesParaPunto(chiriqui);
  assert.ok(lejos.every((e) => e.advertencia));
  assert.equal(SIN_COBERTURA, 'Sin cobertura ACP');
  assert.ok(lejos[0].advertencia);
  assert.ok(ESTACIONES_ACP.some((e) => e.codigo === lejos[0].codigo));
});

test('RF-138 y RF-139 asignar estación valida el catálogo, las coordenadas y el permiso', () => {
  const s = crear('tecnico');
  const r = s.asignarEstacionAcp('PZ-018', 'BURA');
  assert.equal(r.ok, false);
  assert.match(r.errores.estacionAcp, /catálogo/);
  assert.equal(s.asignarEstacionAcp('PZ-018', 'ALA').ok, true);
  assert.equal(s.puntoPorId('PZ-018').estacionAcp.codigo, 'ALA');
  assert.equal(s.puntoPorId('PZ-018').estacionAcp.asignadoPorId, 'U1');
  assert.equal(s.asignarEstacionAcp('PT-001', 'ALA').ok, false, 'solo pozos');
  como(s, 'laboratorio');
  assert.equal(s.asignarEstacionAcp('PZ-018', 'FAA').sinPermiso, true);
});

test('RF-141 el enlace de descarga apunta al BulkExport con estación y fechas', () => {
  const url = urlAquarius('FAA', '2026-01-01', '2026-03-31');
  assert.match(url, /panama\.aquaticinformatics\.net\/Export\/BulkExport/);
  assert.match(url, /FAA/);
  assert.match(url, /2026-01-01/);
  assert.match(url, /2026-03-31/);
  assert.match(url, /UnitId=75/);
  assert.equal(urlAquarius('BURA', '2026-01-01', '2026-01-31'), null);
});

// --------------------------------------------------------------- Parser (RF-142 a RF-146)

test('RF-142 lee el CSV en español con punto y coma y BOM', () => {
  const r = parsearCsvAquarius('\uFEFF' + csvAquarius({ dias: [['2026-08-01', 4], ['2026-08-02', 6]] }), { codigo: 'FAA', ahoraIso: AHORA });
  assert.equal(r.ok, true);
  assert.equal(r.estacion, 'FAA');
  assert.equal(r.unidad, 'mm');
  assert.equal(r.dias.length, 2);
  assert.equal(r.dias[0].mm, 4);
});

test('RF-142 también acepta inglés con coma y valor decimal', () => {
  const r = parsearCsvAquarius(csvAquarius({ sep: ',', en: true, dias: [['2026-08-01', '4.5'], ['2026-08-02', '0']] }), { codigo: 'FAA', ahoraIso: AHORA });
  assert.equal(r.ok, true);
  assert.equal(r.dias[0].mm, 4.5);
});

test('RF-143 rechaza el archivo de otra estación o sin código', () => {
  const r = parsearCsvAquarius(csvAquarius({ codigo: 'ALA', dias: [['2026-08-01', 4]] }), { codigo: 'FAA', ahoraIso: AHORA });
  assert.equal(r.ok, false);
  assert.match(r.errores[0], /ALA/);
  const sin = csvAquarius({ dias: [['2026-08-01', 4]] }).replace(';;FAA\n', '');
  assert.equal(parsearCsvAquarius(sin, { codigo: 'FAA', ahoraIso: AHORA }).ok, false);
});

test('RF-146 rechaza vacío, futuro, fuera de rango y pulgadas', () => {
  assert.equal(parsearCsvAquarius('', { codigo: 'FAA', ahoraIso: AHORA }).ok, false);
  assert.match(parsearCsvAquarius(csvAquarius({ dias: [['2026-10-03', 4]] }), { codigo: 'FAA', ahoraIso: AHORA }).errores[0], /futuro/);
  assert.match(parsearCsvAquarius(csvAquarius({ dias: [['2026-08-01', 3001]] }), { codigo: 'FAA', ahoraIso: AHORA }).errores[0], /rango/);
  assert.match(parsearCsvAquarius(csvAquarius({ unidad: 'in', dias: [['2026-08-01', 1]] }), { codigo: 'FAA', ahoraIso: AHORA }).errores[0], /pulgadas/);
});

test('RF-144 y RF-145 importar no duplica días y conserva el valor ya guardado', () => {
  const s = crear('tecnico');
  s.asignarEstacionAcp('PZ-018', 'FAA');
  const agosto = csvAquarius({ dias: diasDe('2026-08') });
  const r1 = s.importarLluviaAcp('PZ-018', agosto);
  assert.equal(r1.ok, true);
  assert.equal(r1.datos.importados, 31);
  assert.equal(r1.datos.conservados, 0);
  const p = s.puntoPorId('PZ-018');
  const antes = p.lluviaAcp.dias.length;
  const r2 = s.importarLluviaAcp('PZ-018', agosto);
  assert.equal(r2.ok, true);
  assert.equal(r2.datos.conservados, 31);
  assert.equal(p.lluviaAcp.dias.length, antes);
  assert.equal(p.lluviaAcp.faltantes, 0);
});

test('RF-145 un día ya importado conserva su valor si el archivo trae otro', () => {
  const s = crear('tecnico');
  s.asignarEstacionAcp('PZ-018', 'FAA');
  s.importarLluviaAcp('PZ-018', csvAquarius({ dias: [['2026-08-01', 4], ['2026-08-02', 6]] }));
  s.importarLluviaAcp('PZ-018', csvAquarius({ dias: [['2026-08-01', 99], ['2026-08-03', 7]] }));
  const dias = s.puntoPorId('PZ-018').lluviaAcp.dias;
  assert.equal(dias.find((d) => d.fecha === '2026-08-01').mm, 4);
  assert.equal(dias.find((d) => d.fecha === '2026-08-03').mm, 7);
});

test('RF-139 importar exige estación y permiso', () => {
  const s = crear('tecnico');
  assert.match(s.importarLluviaAcp('PZ-019', csvAquarius({ dias: [['2026-08-01', 4]] })).errores._form, /estación ACP/);
  como(s, 'laboratorio');
  assert.equal(s.importarLluviaAcp('PZ-018', csvAquarius({ dias: [['2026-08-01', 4]] })).sinPermiso, true);
});

// ------------------------------------------------- Agregación mensual y prellenado (RF-147 a RF-154)

test('RF-147 solo un mes completo se suma; el mes en curso queda Parcial', () => {
  const sep = diasDe('2026-09');
  const oct = diasDe('2026-10', 8, 2);
  const r = parsearCsvAquarius(csvAquarius({ dias: [...sep, ...oct] }), { codigo: 'FAA', ahoraIso: AHORA });
  assert.equal(r.ok, true);
  const meses = agregarMensualAcp(r, { ahoraIso: AHORA, estacion: 'FAA' });
  const septiembre = meses.find((m) => m.periodo === '2026-09');
  const octubre = meses.find((m) => m.periodo === '2026-10');
  assert.equal(septiembre.completo, true);
  assert.equal(septiembre.mm, 150);
  assert.equal(octubre.completo, false);
  assert.equal(octubre.parcial, true);
  assert.equal(octubre.mm, 16);
});

test('RF-147 un mes con un día faltante no se marca completo', () => {
  const dias = diasDe('2026-08').filter(([f]) => f !== '2026-08-15');
  const r = parsearCsvAquarius(csvAquarius({ dias }), { codigo: 'FAA', ahoraIso: AHORA });
  const agosto = agregarMensualAcp(r, { ahoraIso: AHORA, estacion: 'FAA' })[0];
  assert.equal(agosto.completo, false);
  assert.equal(agosto.parcial, false);
  assert.equal(agosto.faltantes, 1);
});

test('RF-149 ACP completa manda; si está incompleta se conserva la lluvia manual', () => {
  const manual = [{ periodo: '2026-08', nNitrato: 0, nitrato: null, lluviaMm: 999, lluviaFuente: 'IMHPA', lluviaOrigen: 'imhpa', caudalLs: null, ejemplo: false }];
  const completa = agregarMensualAcp(parsearCsvAquarius(csvAquarius({ dias: diasDe('2026-08') }), { codigo: 'FAA', ahoraIso: AHORA }), { ahoraIso: AHORA, estacion: 'FAA' });
  const mezcla = fusionarLluviaAcp(manual, completa);
  assert.equal(mezcla[0].lluviaMm, 155);
  assert.equal(mezcla[0].lluviaOrigen, 'acp');
  assert.match(mezcla[0].lluviaFuente, /AQUARIUS ACP/);

  const incompleta = agregarMensualAcp(parsearCsvAquarius(csvAquarius({ dias: diasDe('2026-08', 5, 10) }), { codigo: 'FAA', ahoraIso: AHORA }), { ahoraIso: AHORA, estacion: 'FAA' });
  const conserva = fusionarLluviaAcp(manual, incompleta);
  assert.equal(conserva[0].lluviaMm, 999);
  assert.equal(conserva[0].lluviaOrigen, 'imhpa');
  assert.equal(conserva[0].lluviaAcpIncompleto, 21);
});

test('RF-150 la correlación excluye el mes Parcial y avisa si mezcla fuentes', () => {
  const s = crear('tecnico');
  s.asignarEstacionAcp('PZ-018', 'FAA');
  const sep = diasDe('2026-09');
  const oct = diasDe('2026-10', 8, 2);
  s.importarLluviaAcp('PZ-018', csvAquarius({ dias: [...sep, ...oct] }));
  const serie = s.serieDePunto('PZ-018');
  const octubre = serie.meses.find((m) => m.periodo === '2026-10');
  assert.equal(octubre.lluviaParcial, true);
  assert.equal(octubre.lluviaMm, 16);
  const septiembre = serie.meses.find((m) => m.periodo === '2026-09');
  assert.equal(septiembre.lluviaParcial, false);
  assert.equal(septiembre.lluviaOrigen, 'acp');
});

test('RF-151 y RF-152 la ventana usa días completos anteriores y no llena si falta uno', () => {
  const dias = [1, 2, 3, 4, 5, 6, 7].map((d) => ({ fecha: `2026-10-0${d}`, mm: 10 }));
  const serie = { estacion: 'FAA', dias };
  assert.deepEqual(ventanaLluvia(serie, '2026-10-08T09:00', '24 h'), { ok: true, mm: 10, dias: 1, fuente: 'AQUARIUS ACP · FAA', estacion: 'FAA' });
  assert.equal(ventanaLluvia(serie, '2026-10-08T09:00', '72 h').mm, 30);
  assert.equal(ventanaLluvia(serie, '2026-10-08T09:00', '7 días').mm, 70);
  const rota = { estacion: 'FAA', dias: dias.filter((d) => d.fecha !== '2026-10-03') };
  const r = ventanaLluvia(rota, '2026-10-08T09:00', '7 días');
  assert.equal(r.ok, false);
  assert.deepEqual(r.faltantes, ['2026-10-03']);
});

test('RF-153 y RF-154 el prellenado no escribe nada y explica por qué no está disponible', () => {
  const s = crear('tecnico');
  assert.match(s.lluviaSugerida('PZ-018', '2026-10-02T09:00', '24 h').motivo, /Todavía no se importó/);
  s.asignarEstacionAcp('PZ-018', 'FAA');
  s.importarLluviaAcp('PZ-018', csvAquarius({ dias: diasDe('2026-09') }));
  const r = s.lluviaSugerida('PZ-018', '2026-10-01T09:00', '24 h');
  assert.equal(r.ok, true);
  assert.equal(r.mm, 5);
  assert.equal(s.muestraPorFolio('AG-2026-080').lluvia, null, 'no modifica la muestra');
});

test('RF-155 la exportación incluye estación, distancia y serie ACP', () => {
  const s = crear('tecnico');
  s.asignarEstacionAcp('PZ-018', 'FAA');
  const filas = filasMuestras(s, [s.muestraPorFolio('AG-2026-080')]);
  assert.equal(filas[0]['Estación ACP'], 'FAA');
  assert.equal(filas[0]['Distancia estación (km)'], 6.3);
  assert.equal(clasificarFuente('AQUARIUS ACP · FAA'), 'acp');
  assert.equal(clasificarFuente('IMHPA certificado'), 'imhpa');
  assert.equal(clasificarFuente('NASA POWER'), 'nasa');
  assert.equal(clasificarFuente('ETESA'), 'manual');
});
