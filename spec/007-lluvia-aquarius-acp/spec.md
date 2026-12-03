# Spec 007 — Lluvia por pozo desde AQUARIUS ACP (enlace + CSV)

> **Estado:** APROBADA (27-nov-2026, GO de Alex) · **Modo SDD:** actualización.
> **Origen:** el informe del grupo identifica la lluvia por ubicación como el obstáculo principal del módulo de pozos. AQUARIUS ACP es una fuente pública, gratuita y medida en tierra para el área del Canal; NASA POWER e IMHPA quedan como alternativas para el resto del país.
> Solo el QUÉ y el POR QUÉ. El cómo vive en `plan.md`; el radio de impacto, en `impacto.md`.

## Objetivo y porqué

El sistema ya acepta lluvia mensual por CSV, pero el técnico tiene que buscarla y sumarla a mano. Esta spec conecta el pozo con una **estación ACP de AQUARIUS**, permite **descargar el CSV diario** desde el portal y **subirlo** a la app, guarda la serie diaria con su fuente y estación, y usa esos datos para la gráfica mensual y para prellenar la lluvia de una muestra. **No hay llamada automática a AQUARIUS**: el navegador solo abre un enlace y el usuario sube el archivo, así que el CSP no cambia y no hacen falta credenciales.

## Requisitos funcionales (EARS) — continúan desde RF-133

### Catálogo y cobertura

- **RF-134:** EL SISTEMA incluye un **catálogo de estaciones ACP** con código, nombre, latitud, longitud, nombre del dataset y unidad (mm).
- **RF-135:** 🔴 EL CATÁLOGO incluye solo estaciones ACP verificadas (ALA, BUA, GAT, FAA, ARC y las que se confirmen de CHM, GAM y CUL). **BURA no es ACP** y no se ofrece como cobertura del Canal.
- **RF-136:** EL SISTEMA calcula la **distancia en línea recta** entre el pozo y cada estación y sugiere la más cercana, pero **no la asigna sin confirmación**.
- **RF-137:** 🔴 SI la estación elegida está a **20 km o más** del pozo, ENTONCES el sistema muestra una advertencia de representatividad; si no hay estación ACP cercana, dice **«Sin cobertura ACP»** y remite al CSV manual con fuente.

### Estación por pozo

- **RF-138:** EL SISTEMA permite guardar **una estación ACP por pozo** (o «Sin estación ACP»), con código, distancia, fecha y autor de la asignación.
- **RF-139:** 🔴 EL SISTEMA valida que la estación exista en el catálogo y que el pozo tenga coordenadas; no acepta códigos inventados.
- **RF-140:** EL SISTEMA muestra la estación, la distancia y la última importación en la ficha del pozo.

### Descarga y carga del CSV

- **RF-141:** EL SISTEMA ofrece un botón **«Descargar CSV de AQUARIUS»** que abre el `BulkExport` del portal con la estación y el rango de fechas elegidos; la descarga la hace el navegador, no la app.
- **RF-142:** 🔴 EL SISTEMA acepta el CSV diario de AQUARIUS en **inglés o español**, con coma o punto y coma, BOM y las cinco líneas de cabecera del portal; valida unidad mm, fechas y valores numéricos.
- **RF-143:** 🔴 EL SISTEMA verifica que el código de estación del archivo coincida con la estación del pozo; si no coincide, rechaza la importación completa.
- **RF-144:** EL SISTEMA guarda la serie diaria en el pozo con `estacion`, `dataset`, `unidad`, `importadoEn`, `importadoPorId`, `desde`, `hasta`, `dias` y `faltantes`.
- **RF-145:** 🔴 LA IMPORTACIÓN **no sobrescribe** la lluvia manual del histórico; si un día ya existe, lo conserva y lo informa. Reimportar el mismo archivo no duplica días.
- **RF-146:** EL SISTEMA rechaza archivos vacíos, con más de 1 MB, con fechas futuras o con valores fuera de rango (0–3000 mm/día).

### Integración con el histórico mensual

- **RF-147:** 🔴 EL SISTEMA deriva la lluvia mensual de la serie diaria **solo cuando el mes está completo**; si falta un día, ese mes queda «Sin dato» o «Parcial» y **no se suma** lo que hay.
- **RF-148:** EL MES en curso se marca **«Parcial»** y no entra en totales anuales ni en la correlación lluvia–nitrato.
- **RF-149:** SI no hay dato ACP para un mes, EL SISTEMA usa el histórico manual si existe; la gráfica y la tabla muestran la **fuente de cada mes**.
- **RF-150:** 🔴 LA CORRELACIÓN usa solo meses completos y avisa si mezcla fuentes (ACP y manual); no se presenta como una serie única.

### Prellenado de la muestra

- **RF-151:** EL SISTEMA ofrece **«Usar lluvia AQUARIUS»** en el formulario de muestra para los períodos 24 h, 48 h, 72 h y 7 días.
- **RF-152:** 🔴 EL CÁLCULO suma los **días completos anteriores** a la fecha de muestreo (UTC-5); si falta un día de la ventana, no llena el campo y muestra cuáles faltan.
- **RF-153:** 🔴 EL BOTÓN **no pisa** valores de lluvia escritos a mano; si ya hay datos, pide confirmación y muestra qué va a reemplazar.
- **RF-154:** SI el pozo no tiene estación ACP o no hay cobertura, EL SISTEMA deshabilita el botón y explica por qué.

### Exportaciones, pruebas y documentación

- **RF-155:** EL PDF y el Excel incluyen fuente, estación, distancia, fecha de importación y completitud de la lluvia.
- **RF-156:** EL SISTEMA trae pruebas automáticas del catálogo, la distancia, el parser, la completitud, la agregación mensual, el prellenado y los permisos; **ninguna prueba existente se modifica**.
- **RF-157:** LA DOCUMENTACIÓN (`docs/FUENTES-DE-DATOS.md`, `docs/COMO-FUNCIONA.md`, `README.md`, guía e informe final) explica AQUARIUS ACP, la jerarquía de fuentes y los límites de cobertura.

## Jerarquía de fuentes de lluvia

1. **AQUARIUS ACP** — medición en tierra, área del Canal; importación diaria por CSV.
2. **IMHPA** — medición en tierra, cobertura nacional; datos crudos o certificados por solicitud académica; CSV manual.
3. **NASA POWER** — estimado satelital (cuadro de 55–70 km); CSV manual con la cita de NASA Langley; **no se presenta como medición**.
4. **Otra fuente manual** — CSV mensual con la fuente anotada; si falta, «Sin dato».

## Qué partes del sistema toca (resumen; detalle en `impacto.md`)

| Pieza | Cambio | Riesgo |
|---|---|---|
| `core/aquarius.js` (nuevo) | Catálogo, distancia, parser, completitud, ventanas | Medio: lógica pura con pruebas |
| `core/store-puntos.js`, `core/seed.js` | `estacionAcp` y `lluviaAcp` en el pozo | Medio |
| `core/historico.js`, `core/store-historico.js` | Agregación mensual y fuente por mes | Medio |
| `screens/puntoForm.js`, `screens/puntoDetalle.js` | Selector de estación y tarjeta AQUARIUS | Medio |
| `screens/muestraNueva.js`, `screens/muestraNuevaLogica.js` | Prellenado de lluvia | Medio |
| `core/exports.js` | Fuente y estación en PDF/Excel | Bajo |
| `server/almacen.js` | Acción de importación en la lista blanca | Medio |
| `docs/app/index.html` (CSP) | **No cambia** | — |

## 🔴 Datos y seguridad

- No se guardan credenciales de AQUARIUS: el portal es público y la descarga la hace el navegador.
- El CSV se lee en el navegador (`file.text()`); el servidor vuelve a validar estación, fechas, unidad y permisos.
- Todo texto del CSV se escapa; no se interpreta como HTML ni se ejecuta.
- No se borra lluvia manual ni se sobrescriben días existentes.
- El CSP `connect-src 'self'` se mantiene: la app no hace `fetch` al portal.
- La lluvia real de ACP se etiqueta aparte de los datos ficticios de pozos y muestras.

## Fuera de alcance

- API automática o proxy de AQUARIUS (A4): solo si la ACP lo autoriza y hay servidor proxy; no entra en esta entrega.
- Parser o API de NASA POWER: se usa CSV manual con la suma mensual y la cita.
- Certificados del IMHPA: se explican en la guía; no se solicitan ni se automatizan.
- Cobertura ACP para Chiriquí: no existe estación cercana; se dice «Sin cobertura ACP».
- Cambiar el CSP o llamar al portal desde JavaScript.

## Criterios de aceptación

1. Un pozo del Canal puede elegir estación ACP, descargar el CSV y subirlo; la app guarda la serie diaria con fuente y estación.
2. Un pozo de Chiriquí muestra «Sin cobertura ACP» y no permite asignar una estación a 250 km como si fuera cercana.
3. Un mes con un día faltante no se suma; el mes en curso queda «Parcial» y no entra en la correlación.
4. La muestra puede prellenar 24/48/72 h o 7 días solo si están todos los días; no pisa valores manuales.
5. La lluvia manual no se sobrescribe; la gráfica y el PDF muestran la fuente de cada mes.
6. `node --test` pasa completo y el CSP no cambió.

## Dudas abiertas

- Confirmar coordenadas de CHM, GAM y CUL al inicio de la implementación; si no se confirman, se incluyen solo las estaciones verificadas y se anota.
- Confirmar si el mes en curso debe mostrarse como «Parcial» con el acumulado o como «Sin dato» hasta que termine. Se implementa «Parcial» con el acumulado, fuera de totales y correlación.
