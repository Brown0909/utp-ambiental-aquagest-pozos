# AquaGest + Módulo de Pozos — Proyecto UTP, Ingeniería Ambiental

> ⚠️ **Este repositorio es un trabajo universitario (UTP, Ingeniería Ambiental).**
> No es un proyecto de BEC Technologies ni de ningún cliente.

## Qué es esto

Prototipo de interfaz para **AquaGest**, un sistema de gestión de muestreo ambiental, ampliado con
un módulo de **pozos rurales y monitoreo de nitratos** (contaminación de agua subterránea en
comunidades con Juntas Administradoras de Acueductos Rurales, JAAR).

El módulo de pozos se integró a las pantallas existentes de AquaGest sin crear una segunda
plataforma: se ampliaron los formularios de registro de muestra, resultados de laboratorio, mapa/
dashboard y el historial del pozo, agregando clasificación de muestra, ubicación por Comunidad/JAAR,
contexto de lluvia (pronóstico vs. precipitación observada) y trazabilidad del análisis de nitrato.

## Grupo

- Alex Aguilar
- José Brown
- Andry Sánchez
- Anabely Abrego
- Melanie Martinez

## ▶ Probar la aplicación (sin cuentas ni instalación)

🔗 **https://brown0909.github.io/utp-ambiental-aquagest-pozos/app/**

Las 27 láminas del prototipo son **17 pantallas** (escritorio + celular) y todas se pueden usar: entrar con un rol,
registrar pozos y muestras, enviar y recibir en laboratorio, cargar resultados con certificado, evaluar contra la
norma, confirmar la revisión técnica, ver el mapa, filtrar el historial y descargar PDF/Excel.
La entrega del **30-nov-2026** agregó: **notas de bitácora** por muestra, **estratigrafía versionada** por pozo,
**lluvia medida de AQUARIUS ACP** por importación de CSV, **borradores y duplicado** de muestras, **búsqueda, orden,
paginación y exportación de lo seleccionado** en el historial, **rango de fechas en el panel**, **buscador global**,
**mapa con puntos agrupados** y mejoras de accesibilidad (saltar al contenido, resumen de errores, secciones plegables).
Usuarios de demostración (clave `Aqua2026!`): `carlos.chen@` (Técnico), `ana.rodriguez@` (Laboratorio),
`maria.castillo@` (Administrador), todos `@miambiente.gob.pa`. **En ese enlace la app corre en modo demostración:** lo que
se escribe vive en la pestaña y se reinicia al recargar (para guardar datos, vea «Servidor con base de datos» más abajo).
Pruebas: `npm test` (**231 pruebas automáticas** del núcleo de reglas, la lluvia ACP y el servidor).

## Servidor con base de datos

Además del link de demostración, el proyecto trae un **servidor** que guarda todo en una base de datos (SQLite) y deja
que **varias personas compartan los mismos datos** (Spec 004, carpeta `spec/004-backend-base-de-datos/`).

```
npm start
```

- Necesita **Node 22.13 o más nuevo** (`node -v`). No hay que instalar nada más: no usa paquetes de npm.
- Imprime la dirección para este computador (`http://localhost:3000/app/`) y la de **otros computadores de la misma red**.
- La base queda en `data/aquagest.db` y los **certificados PDF y las fotos de campo** en la carpeta `data/archivos/` (nada de `data/` se sube a GitHub).
  Cada archivo se guarda con un nombre aleatorio y se abre desde la muestra. **Para hacer un respaldo o llevar los datos a otra computadora hay que copiar las dos cosas:** `data/aquagest.db` **y** la carpeta `data/archivos/`; con solo la base, las muestras quedarían sin sus archivos.
  Los topes son los de siempre: foto hasta 5 MB (JPG o PNG) y certificado hasta 10 MB (PDF); el tipo se comprueba por el contenido. Otra carpeta: variable `AQUAGEST_ARCHIVOS`.
- Variables opcionales: `PUERTO` (por defecto 3000), `AQUAGEST_DB` (otra ruta de base) y `AQUAGEST_DEMO=0` (apaga la
  bandeja de correo simulada pública; con `npm start` está encendida).
- **Probarlo en tu propia computadora en 15 minutos (para Alex y el resto del grupo):** [`docs/GUIA-PARA-ALEX.md`](./docs/GUIA-PARA-ALEX.md).
- Cómo probarlo entre dos computadoras en 10 minutos: [`docs/GUIA-PRUEBA-EN-PAREJA.md`](./docs/GUIA-PRUEBA-EN-PAREJA.md).

> ⚠️ **Solo para la red local, nunca para el internet abierto.** Esta versión no tiene límite de ritmo por IP, no usa
> HTTPS, no tiene respaldo automático y no pasó por una revisión de seguridad independiente. Las claves de los usuarios
> de ejemplo (`Aqua2026!`) son de demostración. Desde GitHub Pages la app sigue en modo demostración, sin guardar nada.

## Contenido de este repositorio

| Archivo | Qué contiene |
|---|---|
| [`AquaGest_Pozos_Prototipo_Figma.pdf`](./AquaGest_Pozos_Prototipo_Figma.pdf) | Exportación de las 27 pantallas del prototipo de Figma (AquaGest + Pozos), incluyendo roles institucionales, cadena de custodia y evaluación normativa |
| [`Integracion_AquaGest_Pozos.pdf`](./Integracion_AquaGest_Pozos.pdf) | Propuesta conceptual de la integración: flujo de información (técnico → registro → laboratorio → historial), fuente del contexto de lluvia, y cómo se ven las pantallas. Es la base que se usó para instruir al agente de diseño en Figma. |
| [`docs/INFORME-ENTREGA-2026-11-30.md`](./docs/INFORME-ENTREGA-2026-11-30.md) | Informe de la entrega del 30-nov-2026: qué se agregó, cómo se verificó, límites de AQUARIUS ACP y conteo real de pruebas. |

## Archivo de Figma (fuente editable)

🔗 *Pendiente: agregar aquí el link del archivo de Figma (el de edición, no el de presentación).*

## Contexto normativo (Panamá)

- **Reglamento Técnico DGNTI-COPANIT 21-2019** (agua potable, **modificado por la Resolución 122 de 2021**) — nitrato ≤ 10 mg/L **como Nitrógeno**, verificado el 28-oct-2026 contra el texto oficial. La DGNTI-COPANIT 35-2000 no es de agua potable y ya no rige. Qué límites usa la aplicación y de dónde salen: [`docs/ACTUALIZACION-NORMATIVA.md`](docs/ACTUALIZACION-NORMATIVA.md) y [`docs/VERIFICACION-NORMATIVA.md`](docs/VERIFICACION-NORMATIVA.md) (con imágenes de las tablas oficiales).
- **DGNTI-COPANIT 35-2019** (descargas) y **24-99** (reutilización): sus límites siguen **sin cargarse** («Límite no cargado»).
  Aplica a cualquier sistema de abastecimiento, incluidos los pozos rurales.
- **Decreto Ejecutivo N.º 1839 (2014)** — marco regulatorio de las Juntas Administradoras de
  Acueductos Rurales (JAAR).

## Alcance y limitaciones

Es una **demostración universitaria con datos ficticios**: no hay datos de campo reales; en GitHub Pages la
aplicación (`docs/app/`) simula el flujo completo en el navegador, y con `npm start` lo guarda en un servidor local (ver arriba). El dictamen Cumple/No cumple solo aparece
tras una revisión técnica humana confirmada, y los límites normativos sin verificar se muestran como
«Límite no cargado». La lluvia ACP se importa de un CSV público y solo cubre el área del Canal; fuera de esa
cobertura la app lo dice y deja el registro manual. Metodología: SDD — ver `spec/` (constitución y specs 001, 002,
004, 005, 006, 007 y 008).
