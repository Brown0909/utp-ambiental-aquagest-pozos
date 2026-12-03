# Spec 006 — Notas de muestra, estratigrafía del pozo y correcciones B1–B7

> **Estado:** APROBADA (27-nov-2026, GO de Alex) · **Modo SDD:** actualización.
> **Origen:** revisión general del 26-nov-2026 (B1–B7) y necesidad de dejar constancia escrita en campo (notas) y de describir el subsuelo del pozo (estratigrafía).
> Solo el QUÉ y el POR QUÉ. El cómo vive en `plan.md`; el radio de impacto, en `impacto.md`.

## Objetivo y porqué

La ficha del pozo hoy muestra datos, muestras e histórico, pero no permite anotar lo que el técnico observa en campo ni describir las capas del subsuelo. Esta spec agrega una **bitácora de notas** (solo agregar, nunca borrar) y un **perfil estratigráfico versionado** por pozo. Además corrige siete defectos detectados en la revisión: contraste en modo oscuro, texto desactualizado, fechas ambiguas, azul primario con contraste insuficiente, insignia duplicada, instituciones incompletas y un 404 de `/api/salud` en modo demostración.

## Requisitos funcionales (EARS) — continúan desde RF-111

### Notas de muestra

- **RF-112:** EL SISTEMA permite agregar **notas de texto libre** a una muestra, opcionales, de hasta **1000 caracteres**, con autor y fecha.
- **RF-113:** 🔴 LAS NOTAS son **solo de agregar**: una nota guardada no se edita ni se borra desde la interfaz ni desde el servidor (principio 4).
- **RF-114:** 🔴 PUEDEN agregar notas el **Técnico** y el **Administrador**; el **Laboratorio** las ve en modo lectura. La pantalla lo oculta y la acción lo vuelve a comprobar (principio 11).
- **RF-115:** LAS NOTAS se ven en el detalle de la muestra, en el historial, en el PDF y en el Excel, siempre con autor y fecha.
- **RF-116:** EL SISTEMA rechaza una nota vacía, con solo espacios o con más de 1000 caracteres, y muestra el error junto al campo.

### Estratigrafía del pozo

- **RF-117:** EL SISTEMA permite registrar **capas estratigráficas** por pozo con `desde` (m), `hasta` (m), `material`, `descripcion`, `color` (opcional) y `fuente` (opcional).
- **RF-118:** 🔴 EL SISTEMA valida que `0 ≤ desde < hasta ≤ profundidad del pozo` y que **ninguna capa se solape** con otra de la misma versión.
- **RF-119:** 🔴 LA ESTRATIGRAFÍA es **versionada**: cada edición crea una versión nueva y conserva las anteriores; nada se borra.
- **RF-120:** 🔴 PUEDEN editar la estratigrafía el **Administrador** y **quien creó el pozo**; los demás roles la ven en modo lectura.
- **RF-121:** SI el pozo no tiene `profundidad`, ENTONCES el sistema no permite cargar estratigrafía y pide registrarla primero.
- **RF-122:** EL SISTEMA muestra la estratigrafía como **columna visual** y como **tabla accesible** con las mismas cifras en texto.
- **RF-123:** EL PERFIL estratigráfico se incluye en el **PDF** del pozo, con material, profundidades y descripción.
- **RF-124:** EL SISTEMA rechaza materiales o descripciones vacíos, profundidades no numéricas y colores con formato distinto de `#RRGGBB`.

### Correcciones B1–B7

- **RF-125 (B1):** EL SISTEMA muestra los `h2` de la página de presentación con contraste **≥ 4,5:1** en modo oscuro.
- **RF-126 (B2):** EL TEXTO de presentación describe el estado real: servidor local con SQLite y modo demostración en GitHub Pages; no afirma que «no hay base de datos real».
- **RF-127 (B3):** 🔴 LAS FECHAS visibles y editables usan **`dd/mm/aaaa`**; el valor interno sigue en ISO (`AAAA-MM-DD`) y una fecha inválida se rechaza con mensaje.
- **RF-128 (B4):** EL AZUL primario de la interfaz tiene contraste **≥ 4,5:1** sobre fondo claro y se mantiene legible en modo oscuro.
- **RF-129 (B5):** LA INSIGNIA «Pendiente de revisión técnica» aparece **una sola vez** en el detalle de la muestra.
- **RF-130 (B6):** EL SELECTOR de Institución del historial incluye **MiAMBIENTE, IDAAN y MINSA**; su comportamiento no cambia en esta spec (es informativo).
- **RF-131 (B7):** CUANDO la app corre en modo demostración (sin `/api`), EL SISTEMA **no muestra error de consola** por `/api/salud`; en modo servidor la comprobación sigue funcionando.

### Pruebas y documentación

- **RF-132:** EL SISTEMA trae pruebas automáticas de notas, estratigrafía, fechas y permisos; **ninguna prueba existente se modifica** (regla 18).
- **RF-133:** LA DOCUMENTACIÓN (`README.md`, `docs/COMO-FUNCIONA.md`, guía de uso e informe final) se actualiza con estas funciones y con el conteo real de pruebas.

## Qué partes del sistema toca (resumen; detalle en `impacto.md`)

| Pieza | Cambio | Riesgo |
|---|---|---|
| `core/store-muestras.js`, `core/store.js` | Modelo y acciones de notas | Bajo |
| `core/store-puntos.js`, `core/seed.js` | Modelo de estratigrafía y versiones | Medio |
| `screens/muestraNueva.js`, `screens/muestraDetalle.js` | Alta y bitácora de notas | Bajo |
| `screens/puntoDetalle.js`, `screens/puntoForm.js` | Perfil, tabla y editor de estratigrafía | Medio |
| `core/exports.js`, `ui/exportar.js` | Notas y estratigrafía en PDF/Excel | Bajo |
| `ui/forms.js`, `ui/dom.js`, CSS | Fechas `dd/mm/aaaa`, contraste, insignia | Medio |
| `docs/index.html`, CSS de presentación | B1, B2, B4 | Bajo |
| `ui/api.js` | B7: detección silenciosa de `/api/salud` | Bajo |
| `screens/historial.js` | B6: opciones de institución | Bajo |
| `server/almacen.js` | Acciones nuevas en la lista blanca | Medio |
| Matriz de permisos | **No cambia**: se reutiliza `registrar_puntos_muestras` y la regla del creador | — |

## 🔴 Datos y seguridad

- Las notas y la estratigrafía viajan dentro del JSON de la muestra o del pozo; no hay migración de base de datos.
- Todo texto se escapa antes de mostrarse (principio 12); las notas no se interpretan como HTML.
- El servidor vuelve a validar longitud, solapes, profundidad y permisos; no confía en el navegador.
- No se borra ni se reemplaza ninguna nota ni versión de estratigrafía.
- Las fechas se validan con el calendario real (no se acepta `31/02/2026`).

## Fuera de alcance

- Notas con archivos adjuntos, menciones, edición o borrado.
- Estratigrafía con coordenadas, litología normalizada o correlación entre pozos.
- Cambiar la matriz de permisos o crear roles nuevos.
- C5 (PWA/offline), que sigue fuera por decisión del grupo.
- Límites de aguas residuales o reutilización: siguen «Límite no cargado».

## Criterios de aceptación

1. Una nota agregada por Técnico o Administrador queda visible con autor y fecha; el Laboratorio no puede agregar; nadie puede editarla ni borrarla.
2. Un perfil con solape, fuera de profundidad o con `desde ≥ hasta` se rechaza con mensaje claro; un perfil válido se guarda como versión nueva y las anteriores se conservan.
3. La estratigrafía se ve en columna, tabla y PDF; si el pozo no tiene profundidad, el editor queda bloqueado con explicación.
4. B1–B7 cumplen sus criterios y no introducen regresiones; Lighthouse de accesibilidad ≥ 96.
5. `node --test` pasa completo y la documentación refleja el conteo real.

## Dudas abiertas

- Ninguna bloqueante. Si el grupo prefiere que B6 filtre de verdad por institución, se anota como spec futura; en esta entrega queda informativo por decisión explícita.
