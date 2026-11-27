# La Estación · «Cada estación»

Propuesta de web para **Apartamentos Rurales La Estación**: seis apartamentos (29 plazas) en un edificio azul a la
orilla del río Aller, en **Collanzo** (Aller, Asturias), donde acaba la vía del tren. No la han encargado. Una sola página
(`index.html`) más legales y 404. **En local, sin publicar y sin commits.** `noindex, nofollow` en todas las páginas.
Solo castellano.

Encargo: `ENCARGO.md`. Datos: `ref/DATOS-ESTACION.md` → `data/estacion.json` (lo que no está ahí, en
[`PENDIENTES.md`](PENDIENTES.md)). El 3D («Última parada») y `data/lugar-via.json` son del agente Lugar 3D: sus notas, en
[`LUGAR.md`](LUGAR.md).

## El concepto

**Cada estación.** «La estación» de su nombre es también la temporada, y en 2015 la casa hizo ilustraciones de papel
recortado por temporada. La portada las hace **un solo paisaje con su edificio que cambia de estación**:

- **Invierno y primavera, calcados** de sus dos ilustraciones (`scripts/estaciones.py`): cumbres pálidas, montes menta
  con sus caras de roca negra, esquiadores con sus huellas y abetos (invierno); cuatro bandas de bosque, la casita de
  tejado rojo y las dos vacas (primavera). Comprobación lado a lado en `ref/raw/escena-comprobacion.png`.
- **Verano y otoño, dibujados en su estilo con sus mismas formas**: el verano usa los montes del invierno en verde de
  prado alto, con dos senderistas de mochila roja (la de su icono) subiendo por un sendero; el otoño usa las bandas de
  la primavera en ocres y pardos, con niebla entre ellas y un ciervo rojo de cuernas menta (los colores de su icono de
  caza). El año alterna: montes, bosque, montes, bosque.
- **El edificio es el de su ilustración de invierno** (dos caras en perspectiva, tejado rojo, ventanas), medido en el
  dibujo ampliado, y va en las cuatro: en invierno y verano sobre la ladera del invierno; en primavera y otoño, sobre la
  de la primavera. Es el ancla: el sitio no cambia, cambia la estación.
- **Al cargar sale la estación de hoy** (el script del `<head>` la pone antes de pintar; `?fecha=` la cambia), marcada
  «hoy» en el selector. Debajo, en una línea sobre el mismo suelo de la estación: lo que se hace entonces según su web,
  la temporada de Turismo (en la de hoy, «Hoy, temporada alta/baja»), «desde 58 €» y «Ver fechas», que abre el simulador
  con dos noches de esa estación.
- **El cambio es de papel**: cada estación es una pila de capas (un `<svg>` por capa, que se mueve en la GPU sin
  repintar); las de la que se va caen por delante primero y las de la que llega suben por detrás primero, con un giro
  leve de papel. Con el ratón, cada capa se desplaza según su profundidad; al bajar, las del fondo se quedan atrás.
- **Una textura de papel propia** (`scripts/grano.py`: motas y rayitas, semilla fija), por encima de cada forma.
- **El pie cierra el objeto**: el mismo paisaje partido en cuatro, invierno, primavera, verano y otoño, que suben uno a
  uno al llegar: el año entero con su edificio.

Lectura de diseño (`design-taste-frontend`): página de alojamiento real para quien decide y reserva, con el lenguaje de
papel recortado de su propia marca, en CSS y SVG sin framework. Diales **7 / 6 / 4**. Página clara (papel) con una sola
sección oscura, la del 3D. **Una sola esquina**: 3 px en todo.

### Las letras (autoalojadas en `fuentes/`, SIL OFL; `scripts/fuentes.py`)

- **Source Serif 4** (variable, con tamaño óptico): la serif de transición, de remates en cuña y poco contraste, más
  cercana a la del logo. Titulares y cifras (lining y tabulares). La usan ya otras 2 webs de la cartera: se elige por
  parecido al logo, que es lo que pide el encargo.
- **Host Grotesk**: texto. Palo seco abierta, nueva en la cartera (0 webs).
- Dos letras. Las dos tienen €, ñ, tildes, ¡ ¿, « » y ·.

### Los colores (`css/base.css`; `node scripts/paleta.mjs`: todas las parejas llegan a su mínimo)

| Uso | Color |
|---|---|
| Papel (el blanco frío de sus dibujos) / tramo alterno / cajas | `#F4F5F2` · `#E8ECE8` · `#FBFCFA` |
| Tinta (el negro de su logo) / secundario | `#1D1E1C` (15,3:1) · `#4A514E` (7,4:1) |
| Menta de la montaña del logo (superficie, filetes) / como texto | `#BEE1DF` (1,28:1: nunca texto) · `--menta-texto` `#2B6762` (6,0:1) |
| Acento de cada estación (texto y botones, letra clara) | invierno `#2D6670` · primavera `#2A6550` · verano `#4B6A22` · otoño `#9A4426` (5,7 a 6,3:1; APCA Lc −84 a −86 con letra clara) |
| Rojo (tejados, mochila, ciervo) / el azul del edificio de su dibujo | `#C3505A` · `#70ADB0` |
| Sección oscura (#lugar) | fondo `#1D1E1C`, texto `#EEF0EC`, secundario `#B7BEBA`, menta `#BEE1DF` |

El acento sale de la paleta de cada estación y va en una variable (`html[data-estacion]`): botones, «hoy», filetes,
barras y foco cambian con la estación sin perder contraste. Ningún texto se apaga con opacidad.

## Las secciones

1. **Portada «Cada estación»** (`js/portada.js`, `Estacion.portada`). Titular «Apartamentos rurales en Collanzo, para cada
   estación», una frase y el **selector**: grupo de cuatro radios (flechas, Inicio y Fin; una sola parada de tabulación).
   **Gesto táctil**: arrastrar el paisaje en horizontal pasa a la estación de al lado (`touch-action: pan-y`: el scroll
   vertical sigue siendo de la página). **Sin JS**: los cuatro botones son enlaces a `#invierno`… y `:target` cambia la
   estación y su línea; sale la de la fecha de construcción. **Con movimiento reducido**: quieta y el cambio, al momento.
2. **La casa**: la foto del edificio junto al río (`DSC_0073`; en invierno, la nevada desde la misma orilla,
   `image3-peq`), cifras grandes (6 apartamentos, 29 plazas, todo el año, aparcamiento y jardín) y «la vía del tren acaba
   a 187 metros de la puerta (271 andando)», de `lugar-via.json`.
3. **Los apartamentos**: los tres tipos como pestañas con su número grande (1-2, 4, 6) y su **ficha** (personas, desde,
   mínimo 2 noches, cuántos hay «por confirmar», «Ver fechas»); «Lo que tienen todos» con icono y detalle; y la
   **galería por estancias** (salón y cocina, dormitorios, baños): índice fijo que marca la que se ve, fotos sin marco
   con la misma altura en cada fila y **visor que abre por nombre de foto**.
4. **Última parada** (`#lugar`, oscura): el 3D de Lugar. El respaldo de la Web: el perfil de la vía de Moreda a Collanzo
   (cotas del MDT de `lugar-via.json`) con sus nueve paradas y el tope.
5. **Qué hacer, según la estación** (`js/salidas.js`, `Estacion.salidas`): las seis actividades de su web con **sus
   iconos calcados** (`scripts/iconos_papel.py`; el de esquí, con su esquiador y su cumbre); las de la estación elegida
   arriba, encendidas, y las demás en papel discontinuo. Debajo, **«Desde la puerta»**: tiempo y distancia de OSRM desde
   la casa del Catastro (`scripts/distancias.mjs`), con «Cómo ir» a Google Maps. Al pulsar una actividad, sus sitios; los
   de llegar (Cabañaquinta, Mieres, Oviedo, Gijón, el aeropuerto y la estación, a pie) siempre. Los picos, con su altura
   y la línea recta (sin carretera). Sin JS, la tabla entera.
6. **Elige fechas** (`js/reserva.js`, `Estacion.reserva`): el **simulador**. Ocupación **simulada y marcada como tal**
   (semilla por fecha, tipo y apartamento: siempre la misma), temporadas de Turismo pintadas, tipo, personas y fechas con
   mínimo de 2 noches → precio con los «desde» y «orientativo, por confirmar»; **«Llamar»** y **«Escribir»** (correo con
   el mensaje escrito). Nada se envía, ningún campo de datos personales, ningún pago. Al lado, las condiciones y lo que
   falta por confirmar.
7. **Cómo llegar**: en coche desde Oviedo (47 km, 41 min, A-66 y AS-112, OSRM) y en tren (C8 de Cercanías hasta Collanzo,
   con el horario previsto de Renfe y su fecha, de `lugar-via.json`), teléfonos, correo, Instagram y Facebook, y el mapa
   de Google solo al pulsar.
8. **Pie**: el año entero (las cuatro estaciones en el mismo paisaje), el logo entero calcado, registro **AR0461**,
   créditos y legales.

Legales (`scripts/legales.mjs`) con el titular «por confirmar». 404: «Fin de la vía: esta página no existe», con el
edificio en su ladera de invierno.

## Datos (cómo se rehacen)

```
python -I -X utf8 scripts/estaciones.py   # la portada: capas calcadas de sus dos ilustraciones → data/escena.json (+ comprobación)
python -I -X utf8 scripts/marca.py        # el logo calcado → data/marca.json; favicons y manifest (+ comprobación)
python -I -X utf8 scripts/iconos_papel.py # sus iconos de actividades calcados → data/iconos.json (+ comprobación)
python -I -X utf8 scripts/grano.py        # la textura de papel → img/grano-*.png
python -I -X utf8 scripts/nitidez.py      # nitidez de sus fotos → ref/raw/nitidez.json
python -I -X utf8 scripts/fotos.py        # img/fotos/ (WebP y JPG, nunca amplía) + img/og.jpg
python -I -X utf8 scripts/fuentes.py      # fuentes/ + css/fuentes.css
node scripts/iconos.mjs                   # Phosphor «light» (MIT) para la interfaz → partes/iconos.html
node scripts/distancias.mjs               # sitios (OSM por id) y rutas OSRM desde la casa de lugar-via.json → data/distancias.json
node scripts/legales.mjs                  # *.src.html de las legales y el 404
node scripts/paleta.mjs                   # contraste (sale con 1 si algo no llega)
node construir.mjs                        # partes + datos → *.html; versionar.mjs pone ?v=<huella>
node verificar.mjs                        # Playwright, puerto 8987 (o PUERTO=…)
```

- **La casa**: la del Catastro (lugar-via.json). El GPS de Turismo cae 382 m al suroeste: no se usa (PENDIENTES).
- **Distancias: solo OSRM**. Sitios fijados por su id de OSM (2026-11-27). Si OSRM contradice a su web, manda OSRM y se
  anota en PENDIENTES (Fuentes de Invierno 19,6 km frente a «17»; Pelúgano 6,3 frente a «8»; Entrepeñas 2,4 frente a
  «1,5»).
- **Fotos**: solo suyas. Nitidez medida: a 1200 px o más, solo las de cociente ≥ 0,7; las de Instagram, nunca por encima
  de 1134 px. Ninguna con menores (la única con personas, dos adultos de espaldas). Sin Wikimedia.

## Módulos y contrato

| Módulo | Agente | Hueco | Ficheros |
|---|---|---|---|
| `portada` | Web | `#escena` (al cargar) | `js/portada.js` |
| `lugar` | Lugar 3D | `#lugar [data-modulo="lugar"]` (respaldo: perfil de la vía) | `js/lugar.js`, `js/lugar/`, `css/lugar.css`, `img/lugar/`, `data/lugar*.json`, `vendor/` |
| `salidas` | Web | `[data-modulo="salidas"]` (respaldo: la tabla) | `js/salidas.js` |
| `reserva` | Web | `[data-modulo="reserva"]` (respaldo: Llamar y Escribir) | `js/reserva.js` |

`Estacion.<mod>.montar(el, { movimiento, densidad, webgl, estacion })` → `{ destruir(), cambiarEstacion?() }`.
`main.js` monta la portada al cargar y el resto al acercarse (900 px); si un módulo falla (o su `listo` rechaza), vuelve
su respaldo. `js/ahora.js` va el primero: `Estacion.ahora()` con `?fecha=` y `?hora=`, más `estacionDe`, `esAlta`,
`hoyISO` e `inicioDe`. **Estado común**: `Estacion.estacion` y el evento `document` → `estacion:cambio`
(`detail.estacion`), que emite la portada y escuchan «Qué hacer» y el 3D. Variables comunes en `css/base.css`,
redefinidas para fondo oscuro en `#lugar`. La Web no carga Three.js.

## Mando de densidades (solo con `?revision`)

`index.html?revision` enseña «Versión: **Cada estación** / **Sobria**» abajo a la izquierda (se aparta mientras está el
aviso de cookies). Sin `?revision` no existe.

- **Cada estación** (cargada): el paisaje con capas que se mueven, el cambio de papel y el año completo en el pie.
- **Sobria**: el paisaje quieto y el cambio al momento; el dibujo del pie se cambia por el dato y **añade** «El año, de
  un vistazo» (tabla: fechas de cada estación, temporada de Turismo, qué se hace y desde cuánto).

### Receta de borrado (antes de enseñársela a la casa como web suya)

1. `partes/cabeza.html`: borrar desde `// MANDO DE MAQUETA` hasta `// fin del MANDO DE MAQUETA`.
2. `partes/pie.html`: borrar desde `<!-- MANDO DE MAQUETA` hasta `<!-- fin del MANDO DE MAQUETA -->`.
3. `js/main.js`: borrar el bloque `/* ============ 12. MANDO DE MAQUETA` … `/* fin del MANDO DE MAQUETA */`.
4. `css/estilos.css`: borrar desde `/* MANDO DE MAQUETA` hasta `/* fin del MANDO DE MAQUETA */`.
5. `node construir.mjs && node verificar.mjs` (el bloque 1 comprueba esta receta sobre copias en memoria).

## Nivel (§5 bis) y «no repetir» (§3 bis)

- **Fórmula rota**: sin cortina, sin pila sticky, sin marquesina, sin cursor propio, sin letra a letra, sin botones
  magnéticos y sin GSAP ni Lenis. **Pieza propia**: el paisaje de papel de su marca que cambia de estación por capas.
- **Gesto táctil del hero**: arrastrar el paisaje para pasar de estación.
- **El objeto se completa en el pie**: el mismo paisaje con las cuatro estaciones a la vez.
- **Foco con forma propia**: un marco con la cumbre de la montaña del logo encima.
- **Menú §5 bis**: dato real en vivo (la estación y la temporada de Turismo de hoy; el tren de hoy, de Lugar).

`node ../plantillas-negocios-web/scripts/repeticion.mjs ../apartamentos-la-estacion-collanzo-web` (2026-11-27): en las
últimas diez webs no domina ninguna pieza (serif editorial 2/10). Esta usa «serif editorial» (Source Serif 4, la del
logo) → **Repite 0 de las dominantes (tope 2)**.

## Rendimiento

Medido el 2026-11-27 en `verificar.mjs` (bloque 13: 412×915, escala 1, CPU ×4, 4G lenta 1,6 Mb/s y 150 ms, movimiento
reducido, 3D servido vacío): **LCP 2,38 s** (el elemento es la textura de papel de la escena, una `<image>` de patrón
SVG), **dos tareas largas al cargar (89 y 112 ms)** y **572 KB** transferidos (el HTML, 234 KB: el paisaje, el logo y los
iconos van en vector dentro). En escritorio sin estrangular, LCP 0,34 s. **INP sin medir.** La portada no tiene canvas
ni WebGL: son 16 `<svg>` apilados que mueve la GPU (transform); el rAF del puntero se para solo cuando las capas llegan y
fuera de pantalla. El 3D tiene su presupuesto en `LUGAR.md`.

## Verificación

`node verificar.mjs` (2026-11-27, puerto 8987): **195 bien, 0 mal** en la pasada final. Antes, una primera pasada
completa dio 185 bien y 10 mal: cuatro eran esperas de la propia prueba (con movimiento reducido las transiciones duran
1 ms y la prueba leía en el mismo fotograma), uno una expresión mal escrita y cinco de la web, arreglados: un correo
largo del pie ensanchaba la página a 360 px, el titular ocupaba tres líneas a 1920 px, el visor devolvía el foco a la
foto con la que se abrió y no a la última vista.

Catorce bloques: archivos, textos, fotos, datos y contrato; portada a cinco tamaños (la estación del día, el edificio
dentro, titular, selector y línea); selector (cuatro `?fecha=`, teclado, acento, evento, «Ver fechas» de una estación);
la casa y los apartamentos (fichas, galería, las 15 miniaturas del visor por nombre); el hueco del 3D sin pintar WebGL;
«Qué hacer»; el simulador (semilla, temporadas, mínimo, precio, correo, teclado, nada se envía); cómo llegar, mapa y
cookies; móvil (menú, desbordes, gesto con toques reales por CDP, barra del móvil); sin JS, legales y 404; foco y
contraste medido en la página en las cuatro estaciones; el mando; rendimiento; y, con movimiento, el cambio de papel a
mitad de camino, las capas con el ratón y el pie.

## Qué mirar en Chrome

**Nadie ha visto la web pintada**: las pruebas miden comportamiento, no aspecto (sin capturas, por las reglas del PC). Que
pasen no dice que se vea bien. Lo único mirado a ojo son los calcos frente a sus originales (`ref/raw/*-comprobacion.png`)
y un render de las cuatro estaciones hecho con Python (sin la textura).

1. **La portada en las cuatro estaciones** (`?fecha=2027-01-15`, `2027-05-10`, `2027-07-20`, `2026-10-12`): que el
   paisaje se lea como papel recortado y no como dibujo plano, que la textura de papel no ensucie, y que el titular no
   toque los montes de la izquierda (el paisaje sube por detrás del texto).
2. **El cambio de estación**: que «caen por delante y suben por detrás» se vea como papel y no como un salto. Y arrastrar
   el paisaje con el dedo en el móvil.
3. **Verano y otoño**, que son dibujo nuevo: los senderistas y el ciervo son pequeños, a la escala de sus esquiadores; la
   niebla del otoño.
4. **En el móvil**, la portada recortada a la derecha (el edificio y los montes de ese lado).
5. **La galería**: alturas por fila y el índice fijo.
6. **El simulador**: elegir tipo, personas y noches y ver el correo que sale.
7. `?revision` → **Sobria**. Y el **foco** con Tab (la cumbre sobre lo enfocado).

## Las pruebas y el PC

Antes de cada pasada se comprobó que no hubiera otro `chrome-headless-shell` en marcha. Un navegador por script, cerrado
en `finally`, escala 1, el 3D servido vacío y `--disable-3d-apis`. Además de la pasada final, dos pasadas parciales de
los bloques que fallaban y tres scripts pequeños de depuración (en el scratchpad, no en el repo), uno a la vez.

## Decisiones tomadas (y por qué)

- **Las capas de la portada siguen por debajo de las de delante** (perfil columna a columna), como papel de verdad: así el
  cambio de estación puede mover cada una por su lado sin huecos.
- **El edificio de la portada es el de su dibujo**, no el real: el real (azul `#4c6590`, cinco alturas) es el del 3D.
- **El paisaje sube por detrás del texto** en escritorio (los montes de la izquierda empiezan más abajo que los de la
  derecha): así no se recorta nunca por arriba y la portada cabe en 1280×800.
- **«Ver fechas» de una estación**: el primer viernes desde que empieza (o desde mañana) con dos noches libres.
- **Sin WhatsApp, sin opiniones, sin Wikimedia, sin modo oscuro del sistema y sin control de paleta**: ver PENDIENTES.
