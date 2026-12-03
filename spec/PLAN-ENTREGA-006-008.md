# Plan de entrega — specs 006, 007 y 008 (27–30 nov 2026)

> Tablero de control para que cualquier sesión sepa qué debe haber y qué no debe haber en cada momento.
> Fuente de verdad: `spec/006.../spec.md`, `spec/007.../spec.md` y `spec/008.../spec.md`.

## Reglas invariables

**Siempre debe haber:**
- Nada se borra: notas, estratigrafía, lluvia e histórico son append-only.
- Revisión humana antes de «Cumple / No cumple».
- «Límite no cargado» para aguas residuales (35-2019) y reutilización (24-99).
- Español, accesible, funcional en GitHub Pages y con `npm start`.
- Pruebas para cada regla nueva; documentación para cada función nueva.
- Datos de ejemplo marcados «Ejemplo (ficticio)»; lluvia real ACP marcada aparte.

**Nunca debe haber:**
- Potabilidad automática ni dictamen sin revisión humana.
- Límites normativos inventados.
- `fetch` del navegador a AQUARIUS; el CSP no se toca.
- Dependencias npm nuevas, migraciones de base de datos o secretos.
- Borrado o sobrescritura silenciosa de lluvia manual.
- ACP presentada como cobertura de Chiriquí.
- Funciones nuevas después del domingo en la noche.

## Fases

| Fase | Cuándo | Foco | Cierre |
|---|---|---|---|
| 0 | Vie 27, temprano | Specs, línea base, respaldo | 192 pruebas verdes; specs escritas |
| 1 | Vie 27 | Spec 006: notas, estratigrafía, B1–B7 | Pruebas verdes; PDF/Excel; Lighthouse |
| 2 | Sáb 28 | Spec 007: AQUARIUS ACP | Enlace + CSV; ambos modos; pruebas |
| 3 | Dom 29 | Spec 008 por prioridad | C1, C2, C4, C9; luego C3/C8; congelar |
| 4 | Dom noche / Lun 30 | Documentación y verificación | Informe, guía, defensa; sin código nuevo |

## Spec 006 — pasos

- [x] Notas append-only con autor y fecha; máximo 1000 caracteres; Técnico/Administrador agregan, Laboratorio lee.
- [x] Notas en detalle, historial, PDF y Excel.
- [x] Estratigrafía versionada: `desde`, `hasta`, `material`, `descripcion`, `color?`, `fuente?`; sin solapes y dentro de la profundidad.
- [x] Editor para Administrador o creador del pozo; columna visual + tabla accesible + PDF.
- [x] Si falta profundidad, bloquear con «Registre primero la profundidad».
- [x] B1 contraste de `h2` en modo oscuro; B2 texto de presentación; B3 fechas `dd/mm/aaaa`; B4 azul ≥ 4,5:1; B5 una sola insignia; B6 IDAAN/MINSA; B7 sin 404 en consola.
- [x] Pruebas y documentación.

**No debe haber:** notas editables/borrables; perfiles solapados; fechas ambiguas; doble insignia; 404 en consola.

## Spec 007 — pasos

- [x] Catálogo ACP (ALA, BUA, GAT, FAA, ARC verificadas; CHM/GAM/CUL quedan fuera hasta confirmar coordenadas); BURA no es ACP.
- [x] Estación por pozo con distancia; aviso desde 20 km; «Sin cobertura ACP» para Chiriquí.
- [x] Botón de descarga `BulkExport` y carga del CSV diario.
- [x] Parser inglés/español, coma/punto y coma, 5 cabeceras, unidad mm, estación coincidente.
- [x] Serie diaria en `punto.lluviaAcp` con metadatos y faltantes; no sobrescribe lluvia manual.
- [x] Mes completo solamente; mes en curso «Parcial» fuera de totales y correlación; fuente por mes.
- [x] Prellenado 24/48/72 h/7 días; no pisa valores manuales; avisa días faltantes.
- [x] PDF/Excel con fuente, estación, distancia y completitud.
- [x] Pruebas y documentación (`FUENTES-DE-DATOS.md`, `COMO-FUNCIONA.md`, README, guía, informe).

**No debe haber:** `fetch` a AQUARIUS; cambio de CSP; meses incompletos sumados; ACP para Chiriquí; lluvia manual borrada.

## Spec 008 — pasos y corte

1. C1 borrador/duplicar, C2 historial, C4 cámara, C9 foco/accesibilidad.
2. C3 formulario, C8 exportar seleccionadas.
3. C6 panel, C10 buscador global, C7 mapa.

Si no alcanza: se cae C7, luego C10, luego C6. C1, C2, C4 y C9 no se negocian.

**No debe haber:** C5/PWA/service worker; controles inaccesibles; regresiones en 006/007.

## Verificación final

- [x] `node --test` verde (**231 pruebas**, 0 fallos).
- [x] App estática y servidor con los mismos flujos.
- [x] Sin errores de consola; B7 corregido.
- [x] Sin borrados; `server/db.js` solo INSERT/UPDATE.
- [x] «Límite no cargado» sigue para aguas residuales/reutilización.
- [x] Notas, estratigrafía y lluvia ACP en detalle, historial, PDF y Excel.
- [x] Etiquetas «Ejemplo (ficticio)» vs «Lluvia real AQUARIUS ACP».
- [x] Fechas `dd/mm/aaaa`; B6 con IDAAN/MINSA.
- [x] Lighthouse: accesibilidad 100, buenas prácticas 100 y SEO 100 (medido el 30-nov-2026 en `#/acceso`).
- [x] Informe final, guía, README y conteo real de pruebas actualizados.
- [x] Respaldo final del repo (`aquagest-backup-2026-11-27.zip`, previo a la entrega).

## Cierre — 30-nov-2026

- Specs 006, 007 y 008 implementadas completas; **no se recortó ninguna función** (C1–C4, C6–C10).
- Pruebas nuevas: `tests/spec006-007.test.js` (30) y `tests/spec008.test.js` (9); total **231**.
- Verificado en navegador: notas, estratigrafía (versión 2), importación ACP (FAA, julio completo), borrador
  recuperado/descartado, duplicar, búsqueda global, historial con filtros/orden/selección, panel por fechas y mapa agrupado.
- C5 (PWA/offline) quedó fuera por decisión del grupo.
- B6 se mantiene como cambio visual (IDAAN y MINSA en el formulario); no se inventaron instituciones ni se tocó la lógica.

## Handoff para una sesión nueva

```
Proyecto: AquaGest + Pozos (UTP).
Spec aprobada: spec/006.../spec.md (o 007/008).
Decisiones: las de spec/PLAN-ENTREGA-006-008.md.
Restricciones: nada se borra; revisión humana; sin API AQUARIUS; sin C5; ambos modos.
Estado: [qué está hecho y qué falta].
Siguiente paso: [el primero de la spec].
```
