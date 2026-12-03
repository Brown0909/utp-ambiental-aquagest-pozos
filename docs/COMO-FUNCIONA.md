# Cómo funciona AquaGest MiAMBIENTE por dentro (cuaderno de clases)

> Se agrega al final, con fecha. Lo anterior no se reescribe: si algo cambia se anota «antes era así, ahora es así».

## 02-oct-2026 — La app usable (Spec 002)

### 🧒 Cómo funciona por dentro

1. **Qué problema resuelve.** El prototipo de Figma eran dibujos. Ahora cada dibujo es una pantalla que se puede tocar:
   se escribe, se valida, se guarda y se ve el resultado en las demás pantallas.
2. **No hay base de datos: hay una "libreta" en la pestaña.** Al abrir la página se copia una libreta con datos de
   ejemplo (en programación se llama *store*, un almacén en memoria). Todo lo que haces se anota ahí. Si recargas la
   página, se tira la libreta y se empieza otra limpia. Por eso no hace falta crear cuentas ni pagar nada.
3. **El portero tiene dos candados.** El menú esconde lo que tu rol no puede hacer, pero además cada acción vuelve a
   preguntar "¿esta persona tiene permiso?" (se llama *doble candado*, y la tabla de permisos es la *matriz de
   permisos*). Así, aunque alguien abra la dirección a mano, el sistema lo detiene.
4. **El formulario es un revisor estricto.** Antes de guardar, cada campo pasa por una regla (se llama *validación*):
   fecha no futura, coordenadas dentro de Panamá, pH entre 0 y 14, correo `@miambiente.gob.pa`. Si falla, el error
   aparece pegado al campo, en español.
5. **Lo que escribes nunca se ejecuta.** Todo texto se "desinfecta" antes de mostrarse (*escape*, protege contra *XSS*)
   y los archivos se abren por dentro para ver qué son: un texto renombrado como `.pdf` se rechaza (*magic bytes*).
6. **El programa propone; la persona decide.** El sistema compara cada resultado con el límite de la norma, pero el
   "Cumple / No cumple" solo aparece cuando un Administrador confirma la revisión técnica. Si no hay un límite
   verificado, dice "Límite no cargado" en vez de inventarlo. El nitrato como NO₃ y como NO₃-N son "monedas
   distintas": no se comparan sin una conversión documentada (factor 4,43).
7. **Hash en la dirección.** Las pantallas se cambian con `#/ruta` (*hash routing*), porque GitHub Pages es un
   archivador de páginas y no sabe inventar direcciones nuevas.
8. **Qué pasaría si falla y qué lo vigila.** Hay 110 pruebas automáticas (`npm test`) que ensayan la lógica sin abrir
   el navegador, y un recorrido a mano en escritorio y celular. Si una regla se rompe, la prueba se pone en rojo.

### Glosario (crece con cada entrega)

| Palabra técnica | Comparación |
|---|---|
| *store* | La libreta donde se anota todo mientras la pestaña está abierta |
| *validación* | El revisor que no deja pasar un formulario mal llenado |
| *doble candado* | El menú esconde la puerta y la cerradura igual pregunta quién eres |
| *matriz de permisos* | La tabla que dice qué puede hacer cada rol |
| *escape / XSS* | Lavar el texto de los usuarios para que nunca se convierta en una orden |
| *magic bytes* | Mirar la cédula del archivo, no el nombre que trae escrito |
| *hash routing* | Direcciones con `#` para moverse entre pantallas sin recargar |
| *CSP* | Lista de invitados: el navegador solo carga lo que la página autorizó |
| *SDD* | Escribir primero qué debe hacer el sistema (spec) y después construirlo |

## 28-oct-2026 — El servidor y la base de datos (Spec 004)

> Antes era así: todo vivía en la libreta de la pestaña (*store*) y se perdía al recargar. Ahora, si la app se abre desde el
> servidor, la libreta vive en el servidor y se guarda en un archivo. En GitHub Pages sigue siendo como antes.

### 🧒 Cómo funciona por dentro

1. **Qué problema resuelve.** Lo que registraba una persona se perdía al recargar y nadie más lo veía. Ahora queda guardado y lo ven
   todas las computadoras que entren al mismo servidor.
2. **La lógica: una oficina con un solo archivador.** Antes cada visitante traía su propia libreta. Ahora hay una oficina (el
   *servidor*) con **un archivador compartido** (la *base de datos*, en un archivo `data/aquagest.db`, de tipo SQLite). Quien entra
   le pide a la oficina que anote o busque algo; la oficina decide y archiva.
3. **Las mismas reglas, un solo reglamento.** La oficina usa **exactamente el mismo reglamento** (validaciones, permisos, normativa)
   que ya tenía el navegador. No hay dos versiones que puedan contradecirse. Por eso el navegador casi no cambió: solo espera la
   respuesta de la oficina antes de seguir (en el código se ve como `await`).
4. **El portero ahora es de verdad.** Al entrar, la oficina te da un **gafete** (una *cookie de sesión*) que el navegador no puede
   leer ni copiar (*HttpOnly*). Las contraseñas no se guardan: se guarda su **huella** mezclada con sal (*hash scrypt*), como una
   cerradura que se puede comprobar pero no abrir al revés. Y los permisos se vuelven a revisar en la oficina (*doble candado*),
   aunque la pantalla ya haya escondido el botón.
5. **El libro de visitas que nadie puede tachar.** Cada entrada, salida y contraseña equivocada se anota en un libro (tabla
   `accesos`) con un candado: ni con SQL se puede editar ni borrar (*disparadores* o *triggers*). Nada se guarda de las contraseñas.
6. **Nada se borra.** El archivador solo agrega o cambia el estado; no tiene ninguna orden de borrar.
7. **Qué pasaría si falla y qué lo vigila.** Si el servidor se cae, la pantalla avisa y no pierde lo escrito en el formulario. 167
   pruebas automáticas ensayan el servidor y cada una se verificó rompiendo el código a propósito para ver que se pone en rojo.
8. **Lo que NO tiene (honesto).** No tuvo revisión de seguridad independiente (decisión de José: proyecto universitario), no se
   protege con HTTPS y las claves de ejemplo son conocidas (`Aqua2026!`). **Por eso es solo para la red del grupo, nunca para
   internet abierto.** Además, una revisión automática señaló que la «bandeja de correo simulada» regalaba enlaces de recuperación a
   cualquiera de la red: se corrigió (ahora solo la ve el computador del servidor o un Administrador).

### Glosario (continuación)

| Palabra técnica | Comparación |
|---|---|
| *servidor* | La oficina que atiende a todos y guarda los papeles |
| *base de datos / SQLite* | El archivador compartido, en un solo archivo |
| *cookie de sesión / HttpOnly* | El gafete que te dan al entrar y que el navegador no puede leer |
| *hash scrypt con sal* | La huella de la contraseña: se puede comprobar, no se puede deshacer |
| *trigger (disparador)* | Un candado automático: «si alguien intenta tachar el libro, se prohíbe» |
| *consulta preparada* | Rellenar un formulario con huecos, para que lo escrito nunca se confunda con una orden |
| *CSRF / Origin* | Revisar de dónde viene el pedido, para que otra página no lo mande a tu nombre |
| *await / async* | «Espera la respuesta de la oficina antes de seguir» |

## 28-oct-2026 — Los límites de la norma ya salen del reglamento vigente

> Antes era así: la app comparaba contra los límites del reglamento viejo (23-395-99): coliformes «≤ 3 o ≤ 10» y conductividad sin
> límite. Ahora compara contra el vigente (21-2019).

### 🧒 Cómo funciona por dentro

1. **Qué problema resuelve.** Una regla desactualizada da un veredicto equivocado: una muestra con 2 coliformes salía «Cumple» cuando hoy
   la norma exige ausencia.
2. **La lógica: la regla de la cancha.** El sistema es el árbitro y la norma es el reglamento del partido. Si el árbitro lleva el
   reglamento del año pasado, pita mal. Alguien tuvo que **ir a leer el reglamento oficial** (la Gaceta Oficial) y copiar los números
   exactos: nitrato 10 mg/L «como Nitrógeno», pH 6,5–8,5, conductividad 850, coliformes y E. coli en cero.
3. **Una sola tabla de límites** (en el código está en `normativa.js`): cambiar un número ahí cambia el veredicto en toda la app.
4. **Qué pasa si falla y qué lo vigila.** 168 pruebas, y las de los límites se verificaron cambiando cada número a propósito para ver
   que se pone en rojo (incluido el pH, que antes nadie vigilaba). La evidencia (fotos de las tablas oficiales) está en
   `docs/assets/normativa/`.
5. **Lo que sigue pendiente:** confirmar que ninguna resolución posterior modificó el reglamento, y cargar los reglamentos de descarga
   y reutilización (hoy dicen «Límite no cargado», a propósito).

## 28-oct-2026 (noche) — Una norma puede tener «parches»: la Resolución 122 de 2021

> Antes era así: yo había dicho «no encontré ninguna modificación del reglamento». Ahora sabemos que sí existe una, y que Alex la había encontrado.

### 🧒 Cómo funciona por dentro

1. **Qué problema resuelve.** Una ley o norma no es un papel que se escribe una vez: se le pegan **parches** (modificaciones). Si solo lees la
   versión original, puedes estar usando un número que ya cambió.
2. **La lógica: el reglamento con enmiendas.** Es como un reglamento de edificio al que la junta le cambió 6 tablas en 2021. Para saber qué
   vale hoy hay que leer el original **y** la enmienda. Alex encontró la enmienda; yo la leí en el PDF oficial de la ASEP.
3. **El resultado.** Para los parámetros que usa la app (nitrato, coliformes, E. coli, pH, conductividad) **los números son los mismos** en 2019 y
   en 2021: solo cambió que ahora se escribe «≤» (el valor permitido es el *máximo*). Por eso el código no cambió, pero sí su **cita**: ahora
   dice «RT 21-2019 con la Res. 122/2021».
4. **Qué pasaría si fallara y qué lo vigila.** Si un número hubiera cambiado, el árbitro (la app) habría dado un veredicto viejo. Lo vigilan las
   168 pruebas de los límites y la evidencia guardada (imágenes de las tablas oficiales) en `docs/assets/normativa/`.
5. **Lo que sigue pendiente:** confirmar si hubo otra modificación después de 2021 (la Gaceta bloquea las descargas automáticas).

## 10-nov-2026 — Los certificados y las fotos ya se guardan de verdad (Spec 005)

> Antes era así: del archivo solo se guardaba su nombre, su tamaño y los primeros 16 bytes (el archivo se tiraba). Ahora el archivo queda guardado y se puede volver a abrir.

### 🧒 Cómo funciona por dentro

1. **Qué problema resuelve.** Un laboratorio sube su certificado en PDF y, si el sistema solo apunta «subió un PDF», después no hay nada que mostrar. Ahora el archivo queda guardado.
2. **La lógica: el archivador con casilleros.** La base de datos es la ficha («esta muestra tiene un certificado»); los archivos van en una **carpeta aparte** (`data\archivos\`), cada uno en un casillero con un **número secreto al azar** (32 letras y números). Nunca se usa el nombre que trae el archivo para ponerle nombre en el disco: así nadie puede esconder una ruta rara en el nombre.
3. **Primero se sube, después se anota.** El navegador manda el archivo a la oficina (el servidor) por una puerta aparte y recibe el número del casillero; luego manda el formulario con **solo ese número**. Es como entregar el sobre en ventanilla y recibir un ticket.
4. **El portero mira por dentro** (*verificación por contenido*): un PDF de verdad empieza con `%PDF`; una foto PNG o JPG tiene su propia «firma» al inicio. Un archivo de texto con nombre `.pdf` se rechaza. Y solo se acepta hasta 5 MB (foto) o 10 MB (certificado).
5. **Quién puede qué.** Subir exige sesión y el permiso correcto (el técnico sube fotos, el laboratorio sube certificados); abrir exige sesión. El ticket solo sirve para **quien lo recibió** y **una vez** (*un archivo no se puede pegar a dos muestras*).
6. **Nada se borra:** si alguien sube un archivo y no termina el formulario, el archivo queda en la carpeta sin usar. No hay orden de borrar.
7. **Qué pasa si falla y qué lo vigila.** 191 pruebas, 23 son de archivos y cada una se verificó rompiendo el código a propósito. La sesión además lo recorrió en el navegador: foto visible, certificado descargable y todo siguió ahí tras reiniciar el servidor.
8. **Para respaldar o mover la base** hay que copiar **dos cosas**: `data\aquagest.db` y la carpeta `data\archivos\`.

### Glosario (continuación)

| Palabra técnica | Comparación |
|---|---|
| *subida de archivo (upload)* | Entregar un sobre en ventanilla y recibir un ticket |
| *identificador aleatorio* | El número de casillero que nadie puede adivinar |
| *verificación por contenido / firma de archivo* | Mirar la «cédula» del archivo por dentro, no el nombre que trae |
| *path traversal (`../`)* | Intentar escaparse de la carpeta con una ruta trucada; aquí se bloquea |
| *nosniff* | Orden al navegador: «trata esto como lo que el servidor dice, no adivines» |

## 30-nov-2026 — Notas, estratigrafía y lluvia ACP (Specs 006, 007 y 008)

### 🧒 Cómo funciona por dentro

1. **Qué problema resuelve.** La entrega anterior ya registraba muestras y las evaluaba, pero faltaba guardar lo que el técnico ve en campo (una nota, el perfil del pozo) y faltaba una lluvia medida en tierra para el área del Canal. Ahora la app tiene una **bitácora por muestra**, un **perfil de capas por pozo** y puede **importar la lluvia diaria de AQUARIUS ACP**. También se pulió el uso diario: borradores, duplicar, buscar, ordenar, exportar lo seleccionado y filtrar el panel por fechas.
2. **Las notas son una libreta que solo crece.** Cada nota guarda su texto, quién la escribió y cuándo. No hay botón de editar ni de borrar: si hay que corregir algo, se agrega otra nota que lo aclare. El Técnico y el Administrador escriben; el Laboratorio las lee. La nota se ve en el detalle, en el historial y en el PDF/Excel de la muestra.
3. **La estratigrafía es un archivo de versiones.** Cada guardado del perfil crea una **versión nueva** con sus capas (`desde`, `hasta`, `material`, `descripción`, color y fuente) y conserva las anteriores. El portero revisa que las capas no se solapen y que no pasen la profundidad del pozo; si algo falla, no guarda nada y explica dónde está el choque. Solo el Administrador o quien creó el pozo puede editarla; los demás la ven como una columna de colores y una tabla accesible.
4. **AQUARIUS se usa como un portal, no como una API.** La app **abre el portal público en otra pestaña** para que usted descargue el CSV; no hace `fetch` a AQUARIUS, no pide credenciales y no cambia el CSP. Luego usted sube ese CSV y la app verifica la estación, la unidad (mm) y las fechas. Los días que ya existían **se conservan**: una importación nunca pisa lo que ya estaba guardado.
5. **La lluvia tiene jerarquía y etiqueta.** Para un mes, la app prefiere la medición ACP; si no hay, IMHPA; si no, NASA POWER; y si no, el registro manual. La tabla mensual muestra **la fuente de cada mes**. Un mes ACP **parcial** (el mes en curso) se marca «Parcial» y queda fuera de los totales anuales y de la correlación, para no comparar un mes a medias con meses completos.
6. **La cobertura se dice de frente.** Solo se ofrecen cinco estaciones ACP verificadas: ALA, BUA, FAA, GAT y ARC. Si la más cercana está a **20 km o más**, sale una advertencia; si está demasiado lejos, la app dice **«Sin cobertura ACP»** y propone el histórico manual (IMHPA, NASA POWER u otra fuente). No se asigna una estación lejana como si representara al pozo. BURA no se ofrece porque no es ACP.
7. **La lluvia de la muestra se puede prellenar.** En «Registrar muestra», el botón «Usar lluvia AQUARIUS» propone los totales de las ventanas completas de 24, 48 y 72 horas y 7 días. Solo llena ventanas completas y **nunca sobrescribe un valor escrito a mano**: si ya hay un número, pide confirmación.
8. **El borrador evita perder el trabajo.** Mientras se llena una muestra, la app guarda un borrador en la pestaña, separado por usuario. Si se recarga o se cierra sin querer, al volver aparece «Borrador recuperado» con la opción de descartarlo. Al guardar la muestra, el borrador se limpia. Si además se pidió «Duplicar última muestra», los datos copiados mandan sobre el borrador viejo.
9. **Buscar, ordenar y exportar lo justo.** El historial permite buscar por folio, pozo, comunidad, tipo u objetivo (sin importar tildes), ordenar por fecha, folio o pozo, y elegir varias muestras con casillas para descargar **solo esas** en PDF o Excel. El panel tiene un rango de fechas y cada indicador lleva a la lista ya filtrada. El buscador del encabezado encuentra pozos y muestras desde cualquier pantalla.
10. **Detalles de accesibilidad y campo.** Hay un enlace «Saltar al contenido principal», los errores de un formulario se resumen arriba con enlaces a cada campo, las secciones largas de «Registrar muestra» se pueden plegar, las acciones quedan fijas en el celular, la foto se puede tomar con la cámara trasera y el mapa agrupa los puntos que están a menos de 5 km para que no se tapen.
11. **Qué pasa si falla y qué lo vigila.** **231 pruebas automáticas** (`npm test`) pasan. Las nuevas cubren notas, estratigrafía, fechas `dd/mm/aaaa`, CSV de AQUARIUS, borradores, duplicar, búsqueda/orden/paginación, selección y rango del panel. Además se recorrió en el navegador: nota agregada, versión de estratigrafía guardada, CSV ACP importado, borrador recuperado y descartado, búsqueda global y mapa agrupado.
12. **Antes era así, ahora es así.** Antes la lluvia solo se podía escribir a mano o estimar con NASA POWER, y el informe decía que «no pudimos resolver la lluvia por ubicación». Ahora, para el área del Canal, hay una fuente medida en tierra (ACP) integrada sin romper el modo demostración de GitHub Pages ni el servidor local.

### Glosario (continuación)

| Palabra técnica | Comparación |
|---|---|
| *append-only* | Una libreta donde solo se escribe al final; no se arrancan hojas |
| *estratigrafía* | Las capas de un pastel visto de lado: arena, arcilla, grava |
| *versión* | Una foto del perfil en un momento; las fotos viejas se guardan |
| *CSV* | Una tabla sencilla en texto, con filas separadas por punto y coma |
| *mes parcial* | Un mes que todavía no termina; no se compara con meses completos |
| *borrador* | Un papel de borrador que se guarda solo y se tira al pasar en limpio |
