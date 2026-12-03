# Informe de entrega — 30 de noviembre de 2026

> Actualiza el informe anterior del grupo (que cerraba en 168 pruebas y dejaba pendiente la lluvia por
> ubicación). Este documento resume **qué se entregó, cómo se verificó y qué límites quedan**.

## 1. Resumen

Se completaron las tres especificaciones aprobadas después de la revisión general:

| Spec | Contenido | Estado |
|---|---|---|
| **006** | Notas de bitácora por muestra, estratigrafía versionada por pozo y correcciones B1–B7 | Completa |
| **007** | Lluvia medida de AQUARIUS ACP: estación por pozo, descarga del CSV, importación y jerarquía de fuentes | Completa |
| **008** | Calidad de vida C1–C4 y C6–C10 | Completa (C5/PWA queda fuera por decisión del grupo) |

No se borró ninguna función existente. La app sigue funcionando en **GitHub Pages (modo demostración)** y con
**`npm start` (servidor local con SQLite)**.

## 2. Qué puede hacer ahora la app

### Muestras
- **Notas append-only**: texto, autor y fecha; máximo 1000 caracteres; Técnico y Administrador agregan,
  Laboratorio lee; visibles en detalle, historial, PDF y Excel.
- **Borrador automático** por usuario en la pestaña, con aviso de recuperación y opción de descartarlo.
- **Duplicar última muestra**: copia punto, tipo, objetivo y parámetros; no copia folio, fecha ni resultados.
- **Foto de campo** con cámara trasera en el celular.
- **Lluvia sugerida** desde AQUARIUS para ventanas completas de 24, 48 y 72 horas y 7 días, sin pisar valores manuales.
- **Secciones plegables** y acciones fijas en móvil para el formulario largo.

### Pozos
- **Estratigrafía versionada** (`desde`, `hasta`, `material`, `descripción`, `color`, `fuente`), sin solapes y
  dentro de la profundidad; editor para Administrador o creador; columna visual, tabla accesible y PDF.
- **Estación ACP por pozo** con distancia, advertencia desde 20 km y «Sin cobertura ACP» cuando no aplica.
- **Descarga del CSV diario** desde el portal público de AQUARIUS y **carga verificada** (estación, unidad mm, fechas).
- **Serie mensual** con fuente por mes; los meses parciales no entran en totales anuales ni en la correlación.

### Uso diario
- **Historial**: búsqueda sin tildes, orden por fecha/folio/pozo, paginación, selección múltiple y exportación
  PDF/Excel solo de lo seleccionado.
- **Panel**: rango de fechas inclusivo, indicadores clicables que abren el historial filtrado y aviso de filtro activo.
- **Buscador global** de puntos y muestras desde cualquier pantalla.
- **Mapa**: agrupación de puntos a menos de 5 km, con conteo y enlaces en el globo.
- **Accesibilidad**: enlace «Saltar al contenido principal», resumen de errores con enlaces a cada campo,
  foco visible, `main` en pantallas públicas y privadas.

## 3. Lluvia ACP: alcance y límites

- Estaciones verificadas: **ALA, BUA, FAA, GAT y ARC**. No se ofrece BURA porque no es ACP; CHM, GAM y CUL
  quedaron fuera hasta confirmar coordenadas.
- La app **no llama a AQUARIUS**: abre el portal público en otra pestaña y el usuario sube el CSV. No hay
  credenciales, proxy ni cambio de CSP.
- Jerarquía: **ACP (medido) > IMHPA (medido) > NASA POWER (estimado) > manual**. La fuente se muestra por mes.
- Un mes ACP **parcial** se marca «Parcial» y queda fuera de los totales y de la correlación.
- Fuera del área del Canal (por ejemplo, Chiriquí) la app dice **«Sin cobertura ACP»** y propone el histórico manual.
- La importación **nunca sobrescribe** días ya guardados ni la lluvia manual.

## 4. Verificación

- **231 pruebas automáticas** (`node --test`): 231 pasan, 0 fallan.
  - `tests/spec006-007.test.js`: 30 pruebas de notas, estratigrafía, fechas, AQUARIUS y exportaciones.
  - `tests/spec008.test.js`: 9 pruebas de borradores, duplicado, búsqueda/orden/paginación, selección y rango del panel.
- **Lighthouse** en `#/acceso` (30-nov-2026, escritorio): **accesibilidad 100, buenas prácticas 100, SEO 100**.
- **Recorrido en navegador**:
  - Nota agregada y visible con autor/fecha.
  - Estratigrafía: solape rechazado y versión 2 guardada conservando la 1.
  - CSV ACP de FAA (julio completo) importado; el mes muestra «AQUARIUS ACP · FAA».
  - Borrador recuperado tras recargar y descartado correctamente.
  - Duplicar muestra sin folio, fecha ni resultados.
  - Historial con búsqueda, orden, selección y exportación; panel con rango; buscador global; mapa agrupado.
  - Mismos flujos en **modo demostración estático** (`python -m http.server` sobre `docs/`) y en **servidor** (`node server/index.js`).
- Sin errores de consola en las pantallas recorridas.

## 5. Decisiones que se mantienen

- **Nada se borra**: notas, estratigrafía, lluvia e histórico son append-only.
- **Revisión humana antes de Cumple/No cumple**; no hay potabilidad automática.
- **Sin límites inventados**: aguas residuales (35-2019) y reutilización (24-99) siguen en «Límite no cargado».
- **B6** fue un cambio visual: se agregaron IDAAN y MINSA al formulario; no se tocó la lógica ni se inventaron instituciones.
- **C5 (PWA/offline)** no se implementó, según lo acordado.
- Los datos de ejemplo siguen marcados como ficticios; la lluvia ACP real se marca aparte.

## 6. Cómo probarlo

- Demostración: <https://brown0909.github.io/utp-ambiental-aquagest-pozos/app/> (datos en la pestaña).
- Servidor local: `npm start` y abrir <http://localhost:3000/app/>.
- Guía paso a paso: [`GUIA-PARA-ALEX.md`](./GUIA-PARA-ALEX.md) (incluye el Paso 7 con las novedades).
- Prueba entre dos computadoras: [`GUIA-PRUEBA-EN-PAREJA.md`](./GUIA-PRUEBA-EN-PAREJA.md).
- Fuentes de datos y alcance ACP: [`FUENTES-DE-DATOS.md`](./FUENTES-DE-DATOS.md).
- Explicación para clase: [`COMO-FUNCIONA.md`](./COMO-FUNCIONA.md), sección del 30-nov-2026.

## 7. Limitaciones

- Sigue siendo una **demostración universitaria con datos ficticios**, no un sistema en producción.
- El servidor local es **solo para la red local**: sin HTTPS, sin límite de ritmo por IP y sin revisión de
  seguridad independiente.
- La cobertura ACP es del área del Canal; el resto del país depende de IMHPA, NASA POWER o registro manual.
- No hay correo real: la bandeja es simulada.
- No hay migraciones de base de datos: los campos nuevos viajan dentro del JSON de cada registro.
