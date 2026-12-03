// Comportamiento del formulario «Registrar muestra»: punto elegido, normativa en vivo, referencia, GPS, foto y guardado.
import { html, montar } from '../ui/dom.js';
import { leer, mostrarErrores } from '../ui/forms.js';
import { enlazarArchivo } from '../ui/archivos.js';
import { icono } from '../ui/icons.js';
import { capturarUbicacion } from '../ui/gps.js';
import { coordTexto, profundidadTexto } from '../ui/formato.js';
import { normativaAplicable, combinacionValida, tipoAguaParaRegistro, REGLAMENTOS } from '../core/normativa.js';
import { coordinates } from '../core/validators.js';
import { combine, fmtDate } from '../core/dates.js';
import { guardarBorrador, leerBorrador, borrarBorrador, aplicarDatos } from '../core/borrador.js';

export function enlazarFormularioMuestra(raiz, ctx) {
  const { store } = ctx;
  const form = raiz.querySelector('#form-muestra');
  const foto = enlazarArchivo(raiz, 'foto', { vista: true });
  const borrador = form.querySelector('#aviso-borrador')?.hidden === false ? leerBorrador(store.usuario.id) : null;
  let referenciaPendiente = borrador?.datos?.referenciaFolio ?? '';
  if (borrador) aplicarDatos(form, borrador.datos);
  const tarjeta = raiz.querySelector('#tarjeta-punto');
  const normativa = raiz.querySelector('#normativa');
  const bloqueRef = raiz.querySelector('#bloque-referencia');
  const marcar = (nombre, valor) => form.querySelectorAll(`input[name="${nombre}"]`).forEach((i) => { i.checked = i.value === valor; });
  const puntoActual = () => store.puntoPorId(form.puntoId.value);

  function llenarReferencias() {
    const refs = form.puntoId.value ? store.referenciasDe(form.puntoId.value) : [];
    const previa = form.referenciaFolio.value || referenciaPendiente;
    referenciaPendiente = '';
    montar(form.referenciaFolio, html`<option value="">${refs.length ? 'Seleccione…' : 'Este punto no tiene muestras de referencia'}</option>${refs.map((m) => html`<option value="${m.folio}"${m.folio === previa ? ' selected' : ''}>${m.folio} (${fmtDate(m.fechaHora)})</option>`)}`);
  }

  function actualizarNormativa() {
    const { tipoAgua, objetivo } = leer(form);
    let clase = 'aviso-gris';
    let cuerpo = html`Elija el tipo de agua y el objetivo.`;
    if (tipoAgua && objetivo) {
      const err = combinacionValida(tipoAgua, objetivo);
      const n = normativaAplicable(tipoAgua, objetivo);
      if (err) { clase = 'aviso-mal'; cuerpo = html`<strong>Combinación no prevista</strong>${err}`; }
      else if (n.estado === 'definida') { clase = 'aviso-info'; cuerpo = html`<strong>${REGLAMENTOS[n.reglamentoId].nombre}</strong>${REGLAMENTOS[n.reglamentoId].verificacion}`; }
      else if (n.estado === 'sin_criterio') cuerpo = html`<strong>Sin criterio aplicable</strong>Solo monitoreo no aplica un límite de cumplimiento.`;
      else cuerpo = html`<strong>${n.texto}</strong>El analista debe definir el criterio.`;
    }
    normativa.className = `aviso ${clase}`;
    montar(normativa, html`${icono('check')}<div>${cuerpo}<span class="chico" style="display:block;margin-top:4px">COPANIT 35-2019: descargas · COPANIT 24-99: reutilización. Criterios sujetos a verificación técnica.</span></div>`);
  }

  function actualizarPunto(porUsuario) {
    const p = puntoActual();
    tarjeta.hidden = !p;
    if (p) montar(tarjeta, html`${icono('pin')}<div><strong>${p.id} · ${p.nombre}</strong><br>${coordTexto(p.lat, p.lng)} · Comunidad ${p.comunidad}${p.tipo === 'Pozo' ? html` · Profundidad: ${profundidadTexto(p.profundidad)}` : ''}<br><span class="chico">ID permanente · distinto del folio de muestra</span></div>`);
    form.comunidad.value = p ? p.comunidad : '';
    form.profundidad.value = p ? (p.tipo === 'Pozo' ? profundidadTexto(p.profundidad) : 'No aplica (es un punto)') : '';
    if (p && porUsuario) {
      const actual = leer(form).tipoAgua;
      if (!actual || tipoAguaParaRegistro(p.tipo, actual)) marcar('tipoAgua', p.tipo === 'Pozo' ? 'Subterránea/Pozo' : 'Agua superficial');
    }
    llenarReferencias();
    actualizarNormativa();
  }

  const alternarReferencia = () => { bloqueRef.hidden = leer(form).clasificacion !== 'seguimiento'; };
  form.puntoId.addEventListener('change', () => actualizarPunto(true));
  form.addEventListener('change', (e) => {
    if (e.target.name === 'tipoAgua' || e.target.name === 'objetivo') actualizarNormativa();
    if (e.target.name === 'clasificacion') alternarReferencia();
    if (['puntoId', 'fecha', 'hora', 'lluviaPeriodo'].includes(e.target.name)) actualizarAquarius();
  });

  // RF-151 a RF-154: prellenado desde AQUARIUS ACP. Nunca pisa un valor manual sin confirmación.
  const botonAquarius = raiz.querySelector('#usar-aquarius');
  const estadoAquarius = raiz.querySelector('#estado-aquarius');
  function actualizarAquarius() {
    const p = puntoActual();
    const periodo = form.lluviaPeriodo.value;
    let motivo = '';
    if (!p || p.tipo !== 'Pozo') motivo = 'Elija un pozo con estación ACP.';
    else if (!p.estacionAcp) motivo = 'El pozo no tiene estación ACP; use el histórico manual.';
    else if (!p.lluviaAcp || p.lluviaAcp.estacion !== p.estacionAcp.codigo) motivo = 'Importe el CSV diario en la ficha del pozo.';
    else if (!periodo) motivo = 'Elija un período (24 h, 48 h, 72 h o 7 días).';
    botonAquarius.disabled = Boolean(motivo);
    estadoAquarius.textContent = motivo || `Disponible: ${p.estacionAcp.codigo} · ${p.lluviaAcp.dias.length} día(s) importados.`;
  }
  botonAquarius.addEventListener('click', () => {
    const p = puntoActual();
    const v = leer(form);
    if (!p || !v.fecha || !v.hora || !v.lluviaPeriodo) { actualizarAquarius(); return; }
    const r = store.lluviaSugerida(p.id, combine(v.fecha, v.hora), v.lluviaPeriodo);
    if (!r.ok) {
      estadoAquarius.textContent = r.errores ? r.errores.join(' ') : (r.motivo ?? 'No hay lluvia AQUARIUS para esta ventana.');
      return;
    }
    const yaHay = [v.lluviaMm, v.lluviaFuente].some((x) => String(x ?? '').trim() !== '');
    if (yaHay) {
      const actual = `${v.lluviaMm || 'sin cantidad'} mm · ${v.lluviaPeriodo || 'sin período'} · ${v.lluviaFuente || 'sin fuente'}`;
      const ok = window.confirm(`Ya escribió lluvia manual (${actual}).\n\n¿Reemplazarla por ${r.mm} mm de ${r.fuente} para ${v.lluviaPeriodo}?`);
      if (!ok) return;
    }
    form.lluviaMm.value = String(r.mm).replace('.', ',');
    form.lluviaFuente.value = r.fuente;
    estadoAquarius.textContent = `Se usará ${r.mm} mm de ${r.fuente} (${r.dias} día(s) completos).`;
  });

  raiz.querySelector('#capturar').addEventListener('click', (e) => capturarUbicacion({
    boton: e.currentTarget, estadoEl: raiz.querySelector('#estado-gps'),
    alExito: (lat, lng) => { form.lat.value = lat; form.lng.value = lng; mostrarErrores(form, coordinates(lat, lng).errors); },
    alError: (msg) => mostrarErrores(form, { lat: msg }),
  }));

  // RF-158: el borrador se guarda mientras se escribe y se recupera al volver; nunca sale del navegador.
  let temporizador = null;
  const guardar = () => {
    if (form.dataset.enviando || form.dataset.descartado) return;
    clearTimeout(temporizador);
    temporizador = setTimeout(() => guardarBorrador(store.usuario.id, leer(form)), 350);
  };
  form.addEventListener('input', guardar);
  form.addEventListener('change', guardar);
  raiz.querySelector('#descartar-borrador')?.addEventListener('click', () => {
    borrarBorrador(store.usuario.id);
    form.dataset.descartado = '1';
    clearTimeout(temporizador);
    const aviso = raiz.querySelector('#aviso-borrador');
    if (aviso) aviso.hidden = true;
    ctx.navegar('muestras/nueva');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (form.dataset.enviando) return;
    const r = await store.crearMuestra({ ...leer(form), foto: foto.obtener() });
    if (!r.ok) { mostrarErrores(form, r.errores); return; }
    form.dataset.enviando = '1';
    clearTimeout(temporizador);
    borrarBorrador(store.usuario.id);
    (r.advertencias ?? []).forEach((a) => ctx.aviso(a, 'mal'));
    ctx.navegar(`muestras/${r.datos.folio}/guardada`);
  });
  actualizarPunto(false);
  alternarReferencia();
  actualizarAquarius();
  form.puntoId.focus();
}
