# Spec 008 — Calidad de vida para el trabajo de campo y la revisión

> **Estado:** APROBADA (27-nov-2026, GO de Alex) · **Modo SDD:** actualización.
> **Origen:** revisión general del 26-nov-2026 (C1–C10). C5 (PWA/offline) queda **fuera** por decisión del grupo: no hay app móvil prevista y el problema real es el servidor, no el modo offline.
> Solo el QUÉ y el POR QUÉ. El cómo vive en `plan.md`; el radio de impacto, en `impacto.md`.

## Objetivo y porqué

El flujo funciona, pero en campo se pierden borradores al recargar, el historial se vuelve difícil de recorrer, los formularios largos esconden errores y el mapa se satura con muchos puntos. Esta spec agrega mejoras de uso **sin cambiar las reglas de negocio**: borradores, búsqueda y orden, cámara directa, accesibilidad, secciones plegables, exportación selectiva, filtros del panel, buscador global y agrupación de marcadores. Se implementan por prioridad; si el tiempo aprieta, se recorta por el final de la lista.

## Requisitos funcionales (EARS) — continúan desde RF-157

### Prioridad 1 — imprescindible

- **RF-158 (C1):** EL SISTEMA guarda un **borrador** del formulario de muestra mientras se escribe y lo recupera al volver a la pantalla; el borrador se descarta al guardar la muestra o cuando la persona lo pide.
- **RF-159 (C1):** EL SISTEMA permite **duplicar la última muestra** del mismo pozo para prellenar punto, tipo de agua, objetivo y parámetros, dejando fecha, folio y resultados nuevos.
- **RF-160 (C2):** EL HISTORIAL permite **buscar por texto** (folio, pozo, comunidad, tipo de agua), **ordenar** por fecha, folio o pozo, y **paginar** los resultados.
- **RF-161 (C4):** EL CAMPO de foto usa `capture="environment"` para abrir la cámara trasera en el celular, sin impedir el selector de archivos en escritorio.
- **RF-162 (C9):** 🔴 TODOS los controles tienen **foco visible**, etiqueta accesible y navegación por teclado; los formularios muestran un **enlace de salto** al contenido y los errores se anuncian con `role="alert"`.

### Prioridad 2 — deseable

- **RF-163 (C3):** LOS FORMULARIOS largos se organizan en **secciones plegables**, con una **barra de acciones fija** en móvil y un **resumen de errores** al inicio que enlaza al campo correspondiente.
- **RF-164 (C8):** EL HISTORIAL permite **seleccionar muestras** y exportar solo las seleccionadas a PDF o Excel, con «seleccionar todo» y «limpiar selección».

### Prioridad 3 — si sobra tiempo

- **RF-165 (C6):** EL PANEL permite **filtrar por rango de fechas** y hacer **clic en un KPI** para ir a la lista filtrada correspondiente.
- **RF-166 (C10):** EL SISTEMA ofrece un **buscador global** de puntos y muestras desde el encabezado, con resultados enlazados y estado vacío claro.
- **RF-167 (C7):** EL MAPA **agrupa marcadores** cuando hay muchos puntos y muestra **popups accesibles** con el estado y el enlace a la ficha; si la agrupación no es estable, se deja fuera antes que romper el mapa.

### Pruebas y documentación

- **RF-168:** EL SISTEMA trae pruebas automáticas de borradores, búsqueda/orden/paginación, selección de exportación y filtros; **ninguna prueba existente se modifica**.
- **RF-169:** LA DOCUMENTACIÓN y la guía de uso se actualizan con las mejoras implementadas y con lo que quede fuera.

## Qué partes del sistema toca (resumen; detalle en `impacto.md`)

| Pieza | Cambio | Riesgo |
|---|---|---|
| `screens/muestraNueva.js`, `muestraNuevaLogica.js` | Borrador, duplicar, secciones, cámara | Medio |
| `screens/historial.js` | Búsqueda, orden, paginación, selección | Medio |
| `ui/forms.js`, CSS | Foco, resumen de errores, barra fija | Medio |
| `screens/panel.js` | Filtros de fecha y KPIs clicables | Bajo |
| `ui/layout.js` | Buscador global | Medio |
| `screens/mapaLogica.js` | Agrupación y popups | Medio |
| `core/` | **Sin cambios de reglas**; solo selectores y helpers | Bajo |
| Matriz de permisos | **No cambia** | — |

## 🔴 Datos y seguridad

- El borrador vive en `sessionStorage` (no en el servidor) y se borra al guardar o descartar; no se comparte entre usuarios.
- La búsqueda y la paginación se hacen en memoria sobre los datos ya autorizados; no amplían lo que cada rol puede ver.
- La exportación selectiva respeta los mismos filtros y permisos que la exportación actual.
- El buscador global no indexa datos fuera de la sesión ni envía texto a servicios externos.
- C5 (service worker/PWA) **no se implementa**: no hay caché offline ni instalación.

## Fuera de alcance

- **C5 — PWA/offline**: excluida por decisión del grupo.
- Cambiar la matriz de permisos, las reglas de negocio o los límites normativos.
- Edición o borrado de muestras, notas o estratigrafía.
- Nuevas dependencias npm, mapas de pago o servicios externos.
- Rehacer el diseño visual completo; solo los ajustes de accesibilidad y contraste de la spec 006.

## Orden de implementación y línea de corte

1. C1 (borrador/duplicar), C2 (historial), C4 (cámara), C9 (foco/accesibilidad).
2. C3 (formulario), C8 (exportar seleccionadas).
3. C6 (panel), C10 (buscador global), C7 (mapa).

Si el domingo no alcanza, se cae primero **C7**, después **C10** y después **C6**. C1, C2, C4 y C9 no se negocian.

## Criterios de aceptación

1. Recargar el formulario de muestra recupera el borrador; guardar o descartar lo elimina; duplicar la última muestra prellena sin copiar folio ni resultados.
2. El historial busca, ordena y pagina sin perder filtros; la exportación selectiva produce solo las muestras marcadas.
3. La foto abre la cámara trasera en móvil; el teclado recorre todos los controles con foco visible; los errores se anuncian.
4. Las secciones plegables y la barra fija no rompen el formulario en escritorio ni en móvil.
5. `node --test` pasa completo y no hay regresiones en 006/007.

## Dudas abiertas

- Confirmar al cierre qué quedó fuera de la prioridad 3; se anota en el informe y en la guía.
