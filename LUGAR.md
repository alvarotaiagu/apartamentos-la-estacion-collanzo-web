# Lugar 3D · «Última parada»

La vía (`data/lugar-via.json`) y el módulo `lugar` de la sección `#lugar` (agente Lugar 3D, 2026-11-27).
Ficheros: `js/lugar.js` (plan B, datos y arranque; con `defer`), `js/lugar/escena.js` (la escena, módulo ES que se pide
con `import()`), `css/lugar.css`, `data/lugar-via.json`, `data/lugar-escena.json`, `img/lugar/`,
`vendor/three-0.160.0.module.min.js` (Three.js r160, MIT, copia propia), `scripts/lugar-*` y `ref/raw/lugar-*`
(caché de descargas, **209 MB**; no viaja: `ref/` fuera del repo o en `.gitignore`).

**Nadie ha visto la escena pintada.** No se prueba con Playwright (reglas del PC): la tiene que mirar Álvaro en su Chrome
(ver «Qué mirar»). Lo comprobado, en «Pruebas».

## La vía (`data/lugar-via.json`) · la usan «La casa», el mapa, las distancias y el 3D

| Dato | Valor | De dónde sale |
|---|---|---|
| Tramo | **Moreda → tope de vía de Collanzo, 17,36 km**, 9 paradas | OSM: vía de ancho métrico Ujo–Collanzo (`railway=narrow_gauge`, `gauge=1000`, ref 764 de ADIF), camino más corto por la vía general (sin apartaderos) del nodo 30550977 (parada de Moreda) al 4263225193 (`buffer_stop`) |
| Por qué desde Moreda | De Cabañaquinta solo hay 6,8 km y una parada en medio (Levinco); desde Moreda el tren para en las nueve estaciones y apeaderos del valle del Aller | decisión de Lugar |
| `ruta` | 333 puntos `[lon, lat, cota, km]` | todos los nodos de OSM de la vía (238; Douglas-Peucker no quita ninguno) más puntos intermedios para que ningún tramo pase de 80 m; km sobre la geometría completa |
| Cotas | de **291 m** (Moreda) a **518 m** (tope), 13 ‰ de media, 19 ‰ como mucho | MDT05 del IGN cada 5 m; en los túneles y el puente, recta entre bocas/estribos; suavizado robusto (Whittaker con reponderación de Tukey) para quitar taludes y el fondo del río |
| Casa | **43,1251723, −5,5651793 · 519 m** | Catastro `1481401TN9718S` (ver abajo) |
| Tope | 43,1236792, −5,5662452 · 518 m | nodo 4263225193 de OSM |
| Estación de Collanzo | 43,1240772, −5,5663237 | parada (nodo 30550675); el edificio de viajeros es `way/604795134` |
| `metrosCasaTope` | **187 m** en línea recta; **271 m** andando por las calles (`metrosCasaTopeAPie`) | haversine del centro del edificio al tope; a pie, OSRM a pie (routing.openstreetmap.de) |

### La casa (el GPS de Turismo NO vale)

El GPS de la ficha de Turismo (43,1225019, −5,5681448) cae **382 m al suroeste**, en una ladera de roca sin edificios.
La casa se localizó por su dirección: el Catastro (INSPIRE `wfsAD`) tiene «CR GENERAL 2» en Collanzo, portal en
43,125199 −5,565091, y el edificio de esa parcela es **`1481401TN9718S`**: 108 m² en planta, 4 plantas sobre rasante y
2 bajo rasante hacia el río (5 alturas vistas desde el Aller), uso residencial, «1 vivienda» en el Catastro (los seis
apartamentos no constan como viviendas separadas). Lo confirman la ortofoto PNOA (bloque de tejado oscuro en la orilla
este del Aller, al norte del puente, con la sombra larga de un edificio alto) y la foto de Turismo
(`ref/origen/web/turismoasturias-AR0461_1.jpg`): el río delante, el monte detrás a la izquierda, la cara de tres
columnas de ventanas al sol (la del **suroeste**, la corta) y el hastial en sombra (la del **noroeste**, la larga),
con la cumbrera de noroeste a sureste. **Para Web: usar estas coordenadas, no las de Turismo** (también para las
distancias de OSRM).

### Hitos (todos con su elemento de OSM; los nombres, los de OSM)

| km | cota | tipo | nombre | OSM / nota |
|---|---|---|---|---|
| 0,00 | 291 | estación | Moreda | node/30550977; edificio «Estación de Moreda de Aller» (way/435704860; en asturiano, Morea) |
| 2,13 | 315 | apeadero | L'Oyanco | node/30550978 (Wikipedia lo llama «Oyanco») |
| 2,25 | 316 | túnel | Túnel de 110 m | way/83204317, sin nombre en OSM |
| 2,59 | 345 | pueblo | La Floría | a 80 m de la vía |
| 2,95 | 324 | túnel | Túnel de 40 m | way/83204314, sin nombre |
| 2,98 | 341 | pueblo | Misiegos | a 60 m |
| 3,79 | 342 | pueblo | Ḷḷagar | a 30 m (solo tiene nombre asturiano en OSM) |
| 3,88 | 362 | pueblo | Valdediós | a 100 m |
| 4,33 | 341 | apeadero | San Antonio | node/30550979 |
| 4,33 | 364 | pueblo | La Cortina | a 80 m |
| 5,42 | 354 | estación | Piñeres | node/30550728 (`railway=station`) |
| 5,66 | 361 | pueblo | El Escobio (L'Escuyu) | a 60 m |
| 6,06 | 359 | apeadero | Corigos | node/30550726 |
| 6,76 | 371 | pueblo | Los Estruḷḷones | a 50 m |
| 8,70 | 396 | apeadero | Santa Ana (Santana) | node/30550700 |
| 9,05 | 422 | pueblo | La Casa Baxo | a 110 m |
| 9,18 | 405 | pueblo | Los Cargaeros | a 40 m |
| 10,53 | 420 | estación | Cabañaquinta | node/30550980; edificio way/270122813 |
| 12,91 | 454 | apeadero | Levinco (Ḷḷevinco) | node/30550690 |
| 14,13 | 473 | puente | Puente sobre el río Aller | way/195001402 (88 m); el río, way/103147236 |
| 14,99 | 487 | pueblo | Entrepeñas (Entepenes) | a 70 m |
| 15,17 | 487 | túnel | Túnel de 120 m | way/1555094035, sin nombre |
| 17,32 | 518 | estación | Collanzo (Coḷḷanzo) | node/30550675, estación término |
| 17,36 | 518 | tope | Tope de vía | node/4263225193 |

- Las nueve paradas coinciden con las de la línea C8 entre Moreda y Collanzo de Wikipedia («Línea C-8 (Cercanías
  Asturias)»). Estación o apeadero: lo que dice OSM (`railway=station`/edificio de viajeros, o `railway=halt`).
- Pueblos: `place=village/town` a menos de 400 m de la vía o `hamlet` a menos de 120 m, sin los que ya son parada.
- Los túneles y el puente no tienen nombre propio en OSM: se rotulan por su largo (y el puente por su río).
- Los nombres van en `nombre` (castellano si OSM tiene `name:es`; si no, el de OSM) y las otras formas en `otrosNombres`.

### ¿Hay tren hoy hasta Collanzo? Sí (`servicio`)

Horario oficial de Renfe Cercanías en datos abiertos (GTFS `fomento_transit.zip` de data.renfe.com, fichero del
24-11-2026, válido hasta el 23-12-2026), parada **05389 Collanzo**, línea **C8 Baíña–Collanzo**: hoy, viernes 27-11-2026,
**30 trenes** paran en Collanzo (llegadas y salidas), de 06:25 a 22:46; sábados y domingos, 26, de 08:39 a 22:46. Los
avisos en tiempo real de Renfe (gtfsrt.renfe.com) no tenían nada para la C8 ni para Collanzo. **Es el horario previsto,
no el estado en vivo**; la ficha de la estación en adif.es no se pudo leer (bloquea la descarga automática). El resumen
del GTFS está en `ref/raw/lugar-gtfs/lugar-gtfs-collanzo.json` (el zip de 15 MB se borró).

## Qué hace el 3D

Un tren sube el valle con el scroll (escenario `position: sticky` en una pista de 760 vh, 640 en el móvil; sin GSAP ni
secuestro del scroll; botón **«Saltar el viaje»**, lo primero que encuentra el teclado, y «Ver el mapa»).

| Scroll | Qué pasa |
|---|---|
| 0 – 86 % | **El viaje**: el tren arranca, va y frena (perfil trapezoidal) entre las nueve paradas y **se queda quieto en cada una** un rato del scroll; la cámara va **70 m detrás de la cabeza del tren y ~25 m sobre la vía** (más alto donde el monte taparía el tren), mirando 110 m por delante. El cartel de arriba a la izquierda dice la parada (estilo letrero de andén) o «Saliendo de… · Hacia…», con km, cota y lo que falta |
| 86 – 100 % | **El final**: el tren se para con la cabeza a 6 m del tope; la cámara sube por encima del tope, gira hacia el edificio azul y baja a la orilla del Aller, a 46 m de la casa y 2,5 m del suelo, mirándolo como la foto de Turismo (la cara de las tres columnas a la derecha, el hastial a la izquierda) |

- **Relieve** a escala real: MDT05 a **5 m** en las 236 teselas de 250 m que están a menos de 260 m de la vía (10 m en el
  móvil y el modo ligero), que se construyen al acercarse la cámara (a menos de 820 m; 600 en el móvil) y se cambian por
  25 m al alejarse; el valle a 20 m (40 en el móvil) con la distancia a la vía guardada en el canal B del PNG para fundir
  el fino; lejos de la vía, 50 y 125 m; MDT25 a 250 m en un anillo de 50 km (las sierras).
- **Ortofoto PNOA**: una base (8,8 m/px; 17,6 en el móvil), 60 bloques de 750 m junto a la vía a ~1 m/px (2 en el
  móvil) que se piden según avanza la cámara, de dos en dos, y la de la casa a 0,33 m/px con los tejados borrados.
- **La vía**: una cinta con balasto, traviesas y los dos carriles de ancho métrico (textura dibujada), apoyada en la
  malla fina; en el puente, a la cota de la vía, con tablero, barandillas y pilas; en los túneles no se dibuja y hay
  bocas de piedra en las dos entradas. **Los andenes** son solo los 7 que hay en OSM (no se inventan andenes). El
  **tope**: una topera genérica (no se ha visto la real de cerca).
- **El tren**: tres coches de 15,2 m, blanco con banda de ventanas oscura y techo gris, **genérico, sin librea de
  ninguna empresa**; cada coche sigue la vía (rumbo y pendiente), se esconde en los túneles; de noche, ventanas y faros
  encendidos (halos dibujados).
- **El edificio azul** (planta y orientación del Catastro; alturas, huecos y colores **a ojo de la foto de Turismo**):
  cinco alturas de 2,9 m desde el río, revoco azul `#4c6590` (medido en la foto), zócalo de piedra oscura, recercados
  crema en las ventanas, la «cremallera» de sillares claros en la esquina, los puntos blancos de la fachada, tejado de
  teja oscura a dos aguas con la cumbrera de noroeste a sureste y el remate rojizo, chimenea, la puerta con tejadillo en
  el hastial; de noche, cuatro ventanas encendidas. (Ojo: Web usa `--azul: #70ADB0` sacado de la ilustración; el del 3D
  es el de la foto real.)
- **Collanzo**: 117 edificios del Catastro a menos de 330 m de la casa y 3 edificios de viajeros de OSM (Moreda,
  Cabañaquinta y Collanzo), como volúmenes con su altura y el color del tejado de la ortofoto.
- **Rótulos** HTML sobre el relieve (4 a la vez, 2 en el móvil, solo si el monte no los tapa): pueblos, túneles, puente,
  el tope y, al final, «La Estación». La **tira** de abajo es el esquema de la línea con las nueve paradas como botones
  (llevan el scroll a esa parada) y el tren.
- **El sol de ahora** (`Estacion.ahora()`, con `?fecha=` y `?hora=`): fórmulas de la NOAA (las de Camín de Muniellos y
  La Escanda), cielo según la altura del sol, sol y luna dibujados, estrellas de noche. **La sombra del relieve** se
  calcula en el navegador (rejilla de 512 × 256, 35 m; 256 × 128 en el móvil) solo cuando cambia el sol; el valle es
  hondo: el 21-dic a las 16:20 solo el 41 % está al sol. Mapa de sombras normal (±70 m) con el tren y, al final, en la
  casa.
- **La estación del año** (paso 3, hecho): escucha `estacion:cambio` (y lee `opciones.estacion` / `Estacion.estacion` al
  montar) y tiñe el suelo: invierno, menos color y **nieve en las cumbres por encima de ~1.150 m** (ilustrativa, no «la
  nieve de hoy»); primavera, más verde y nieve solo arriba del todo; verano, cálido; otoño, ocres y más niebla. También
  `cambiarEstacion(nombre)`.

### Plan B (en el mismo hueco)

Cifras (17,4 km · 9 paradas · 291 → 518 m · 187 m del tope a la casa); **el mapa del valle** (foto aérea PNOA con el
relieve sombreado, `img/lugar/mapa-via.webp`, 1600 × 723, norte arriba) con la vía, lo recorrido en menta, las nueve
paradas con su nombre, túneles y puente, la casa y el tope, escala de 1 km y el norte; la regla **«Recorre la línea»**
(con teclado: «km 2,30 · 317 m · dentro del túnel de 110 m, entre L'Oyanco y San Antonio, a 2,0 km de San Antonio»); el
**perfil de la línea** con las paradas, los túneles y el puente (alturas exageradas, y lo dice); la lista de paradas
(botones que llevan la regla); la frase del cielo de ahora y la del servicio («Según el horario de Renfe consultado el
27-11-2026, la C8 de Cercanías llega hasta Collanzo»). **En el móvil el mapa es una ventana** que sigue a la regla (el
valle es muy alargado: entero no se leería).

| Caso | Qué se ve |
|---|---|
| Escritorio con WebGL2 y tarjeta gráfica | la pista del 3D desde el principio; mientras carga, un aviso; se enseña cuando han llegado la base, el relieve y la primera sombra (o a los 9 s) |
| Móvil (≤ 820 px o puntero grueso) o ahorro de datos | plan B + botón **«Ver el viaje en 3D»** (Three.js, la escena y el relieve no se piden hasta pulsar) |
| Equipo que pinta con la CPU (SwiftShader, llvmpipe…) | plan B + botón **«Ver el viaje en 3D (versión ligera)»** |
| `?ligera` o `densidad: 'ligera'` | 3D ligero: relieve a 40/10 m, ortofotos pequeñas, sin mapa de sombras, DPR 1 |
| `prefers-reduced-motion`, `movimiento: false`, `densidad: 'sobria'`, sin WebGL2, `?sin-webgl` | plan B, sin botón |
| `navigator.webdriver` (Playwright) | plan B siempre; `?lugar=3d` lo fuerza (solo para pruebas, nunca con WebGL de verdad) |
| Si falla la carga o se pierde el contexto | vuelve solo al plan B |
| Si no llegan los JSON | se queda el respaldo de Web; `listo` rechaza (main.js lo trata) |

## Para Web

1. **Cargar**: ya está (`css/lugar.css` en `partes/cabeza.html`, `js/lugar.js` con `defer` en `index.src.html`).
   Three.js no lo cargas tú: `lugar.js` pide con `import()` `vendor/three-0.160.0.module.min.js` y `js/lugar/escena.js`
   solo cuando hace falta. Sin CDN, nada de fuera.
2. **Montar**: `Estacion.lugar.montar(el, { movimiento, densidad, webgl, estacion })` → `{ destruir(), cambiarEstacion(),
   listo, estado(), ver3d(), verPlano(), irA(km) }`. `listo` es una promesa que rechaza si no llegan los datos.
3. **Clases**: la raíz es `.lugar-mod`; todo lo mío lleva prefijo `lugar__` y no choca con tus `.lugar`, `.lugar__cab`,
   `.lugar__respaldo`, `.lugar__hitos`, `.lugar__frase`. El contenido del div (tu respaldo) se guarda y se repone al
   destruir.
4. **Sticky**: `top: var(--lugar-arriba)` (por defecto tu `var(--cabecera)`). Ningún antepasado de
   `[data-modulo="lugar"]` puede llevar `overflow` (salvo el `overflow-x: clip` de `html`) ni `transform`/`filter`.
5. **Variables que leo** (las de `#lugar`): `--fondo`, `--superficie`, `--texto`, `--texto-suave`, `--tinta`, `--menta`
   (el trazo de la vía, lo recorrido y los botones; se puede cambiar solo aquí con `--lugar-trazo`), `--acento`,
   `--linea`, `--foco`, `--gutter`, `--ancho`, `--cabecera`, `--letra-titular`, `--letra-texto`, `--letra-cifras`.
   Dentro del escenario del 3D el texto es claro con velos sobre la imagen.
6. **Las cifras**: de `data/lugar-via.json` (17,36 km, 9 paradas, 187 m casa–tope, la casa del Catastro). **La casa ya no
   es el GPS de Turismo**: hay que volver a pasar `scripts/distancias.mjs` (ya lee `lugar-via.json`). Puedes quitar
   `data/via-provisional.json`. Para «Cómo llegar», `servicio` dice que hoy hay tren (con fuente y fecha).
7. **Créditos**: el módulo los enseña en su pie (IGN CC BY 4.0, OpenStreetMap ODbL, Catastro, datos abiertos de Renfe);
   conviene repetirlos en el aviso legal / créditos del pie.
8. **Caché**: los `fetch` y el `import()` de la escena llevan la misma `?v=` que `versionar.mjs` ponga a `js/lugar.js`.
   Si se rehacen solo los JSON, las imágenes o `escena.js`, tocar `lugar.js` (o versionar también esos).

| Qué | Peso |
|---|---|
| Plan B (`lugar.js` 46 KB, `lugar.css` 15 KB, los dos JSON 282 KB, el mapa 157 KB) | **~500 KB** (solo al acercarse a la sección) |
| 3D escritorio, antes de enseñarse (Three.js, escena, valle, relieve fino, base) | **2,5 MB** |
| 3D escritorio, todo el viaje (más 60 bloques de ortofoto según avanza y la casa) | **8,6 MB** |
| 3D móvil / ligero, todo el viaje | **3,4 MB** |
| `img/lugar/` entero (132 ficheros: las dos calidades y el mapa) | 10,1 MB |

## Datos (cómo se rehacen)

```
python -I -X utf8 scripts/lugar-via.py      # la vía (OSM), cotas (MDT05), hitos, la casa (Catastro), OSRM → data/lugar-via.json
python -I -X utf8 scripts/lugar-datos.py    # alturas, atlas fino, ortofotos, Collanzo, la cámara, el mapa → img/lugar/, data/lugar-escena.json
node scripts/lugar-prueba.mjs               # pruebas (ver abajo); --sin-navegador: solo las de Node
```

`scripts/lugar-comun.py` es el utillaje (sale del de La Escanda y Camín de Muniellos). User-Agent genérico
`datos-mapa-script/1.0 (uso puntual)`, sin datos personales. Coordenadas locales en metros desde el centro de la caja de
la vía (43,14716, −5,65408): x al este, z al sur, y = cota. Alturas en PNG RGB: `(R·256 + G) / 10 − 100` m. La casa
elegida y el servicio están escritos a mano en `ref/raw/lugar-cache/lugar-casa-elegida.json` y `lugar-servicio.json`
(los lee `lugar-via.py`); para rehacer el servicio otro día, bajar el GTFS de data.renfe.com y contar la parada 05389.

| Fuente | Servicio | Uso |
|---|---|---|
| MDT05 / MDT25 IGN | WCS `servicios.idee.es/wcs-inspire/mdt` | cotas y relieve |
| PNOA | WMTS `www.ign.es/wmts/pnoa-ma` (z11, z15, z16, z18, z19) | suelo, mapa del plan B, localizar la casa |
| Catastro | INSPIRE `wfsBU` (edificios) y `wfsAD` (direcciones) | la casa y Collanzo |
| OSM | Overpass (`overpass-api.de`, con espejos) | la vía, paradas, túneles, puente, andenes, pueblos |
| OSRM a pie | `routing.openstreetmap.de` | metros a pie casa–tope |
| Renfe | GTFS de data.renfe.com y GTFS-RT | si hay tren hoy |
| Wikipedia | «Línea C-8 (Cercanías Asturias)» | contraste de la lista de paradas |

## Pruebas

`node scripts/lugar-prueba.mjs` (servidor propio en el **8988**, un solo Chromium **con WebGL desactivado**
(`--disable-3d-apis`), 1280×800 y 390×844, escala 1; se cierra en `finally`; se niega a arrancar si hay otra prueba de
Playwright en marcha). Página de prueba: `scripts/lugar-prueba.html` (con botones para lanzar `estacion:cambio`).

1. **Node**: el sol (21-jun a mediodía en Collanzo: 70,4°), la frase del cielo, la interpolación, el perfil del tren
   (arranca, va, frena), el horario (nueve paradas, sin retroceder, quieto en cada parada, `pDe` inversa), `hitoEn` y
   la sombra del relieve con un muro inventado.
2. **Datos**: el contrato de `lugar-via.json`; la casa (Catastro, junto al portal de «CR GENERAL 2», lejos del GPS de
   Turismo); `metrosCasaTope` recalculado; la ruta (puntos, km, suma = kmTotal, de la parada de Moreda al tope,
   pendiente ≤ 19 ‰); hitos (orden, tipos, OSM, las nueve paradas = las de Wikipedia, 3 túneles, el puente, el tope);
   `servicio`; la escena (mismos hitos, la cámara, el final, la orientación de la casa); `img/lugar` sin ficheros de
   más; tamaños de los PNG; pesos.
3. **Plan B** (escritorio y móvil): sin lienzo y sin pedir Three.js; el mapa con la vía, las paradas, la casa y el
   tope; la ventana del mapa en el móvil; cifras; lista; perfil con túneles y puente; la regla (túnel, entre paradas,
   puente, tope); `?fecha&hora`; servicio; créditos; sin scroll horizontal; sin errores; `destruir()`; las cotas de la
   casa y de las paradas leídas de los PNG que usa el 3D; y sin datos, el respaldo.
4. **Escena con un `WebGLRenderer` falso** (Three.js real, no pinta): sin NaN ni índices fuera de rango; triángulos y
   llamadas a la vista (con recorte por el frustum); las piezas de la casa y los vecinos; los shaders parcheados (texto);
   la malla fina bajo la vía; el tren parado en San Antonio, Corigos, Cabañaquinta y Levinco con su cartel y sobre la
   vía; en marcha; escondido en el túnel; a la cota del puente; Collanzo «Estación término» con el tope rotulado; el
   giro con el rótulo «La Estación»; el final en la orilla mirando la casa; la sombra del relieve (21-jun 13:30, 21-dic
   16:20, noche); `estacion:cambio` (nieve en invierno, niebla en otoño); «Saltar el viaje» con teclado; fuera de
   pantalla no pinta; qué ficheros pide; «Ver el mapa»; `destruir()`; el móvil (plan B con botón, sin pedir nada hasta
   pulsar; después, relieve a 40/10 m y ortofotos pequeñas); y `?ligera`.
5. **Three.js de verdad contra un contexto WebGL de pega** (sin GPU y sin pintar): el `WebGLRenderer` auténtico recorre
   la escena de noche y en invierno sin errores ni avisos; el texto final de cada shader se guarda en
   `ref/raw/lugar-cache/shaders/` y se revisa (cabecera, llaves, `#if`, la sombra del relieve en las dos luces, la nieve).

Última pasada (2026-11-27, con el código final): **99 bien, 0 mal**. Datos de esa pasada: al empezar en Moreda,
~423.000 triángulos y 125 llamadas a la vista en escritorio (1,06 millones en toda la escena; 298.000 en el móvil y en
ligero); 231 piezas en el edificio azul y 120 vecinos; detrás del tren la cámara va a 25-26 m del suelo; el 21-dic a las
16:20 (sol a 11,8°) el relieve deja al sol el 41 % de la escena; con el WebGLRenderer de verdad contra el contexto de
pega, 13 programas y 22 shaders distintos, sin avisos.

**No comprobado**: nada se ha pintado con WebGL. Los shaders están revisados como texto pero **no compilados**; ni el
tren, ni la casa vistos, ni las sombras, ni los colores, ni los fps.

## Rendimiento

Sin `transmission`, sin `RectAreaLight`, sin bloom (halos dibujados), colores en sRGB (`'#hex'`), **sin `ShaderMaterial`
propio** (el cielo es una cúpula con el degradado en los vértices; el único GLSL añadido son unas líneas en el Lambert
de Three.js: la sombra del relieve, el tinte de la estación y la nieve), DPR ≤ 1,5 (1,25 en el móvil, 1 en ligero) con
bajada automática (DPR 1; luego sin mapa de sombras y DPR 0,8 si los fotogramas pasan de 30 ms), **se pinta solo cuando
algo cambia** y nada fuera de pantalla. A la vista, al empezar en Moreda: ~420.000 triángulos y ~125 llamadas
(escritorio). Lo más caro: el relieve fino a 5 m (si va justo, bajar `LOD_D` en `js/lugar/escena.js`), construir cada
bloque fino (unos ms, uno por fotograma al acercarse: puede notarse un tirón pequeño) y la sombra del relieve, que ocupa
el hilo principal en tandas de 9 ms cada vez que cambia el minuto. El mapa de sombras se recalcula en cada fotograma
mientras el tren se mueve (solo ±70 m alrededor).

## Qué mirar (Álvaro, en su Chrome)

Servidor en la carpeta de la web (`python -m http.server 8988`) y abrir
**`http://localhost:8988/scripts/lugar-prueba.html?fps`** (solo el módulo, con botones de estación arriba a la derecha)
o la página de Web. Lo primero:

1. **Que se pinte** y la consola sin `Shader Error`. Con `?fps`: fps, calidad, DPR, altura de la cámara, triángulos,
   llamadas, bloques y el sol. Si la calidad baja sola a 1 o 2, va justo.
2. **El viaje**: que el tren vaya sobre la vía (ni flotando ni hundido), que se pare en cada parada con su cartel, que la
   cámara no se meta en el monte ni maree en las curvas, que el tren desaparezca en los túneles y pase el puente.
3. **El final**: el tren en el tope, el giro y **el edificio azul** desde el río (comparar con la foto de Turismo: la
   cara de tres columnas a la derecha, el hastial a la izquierda). Si algo no se parece, decirlo con una captura.
4. **La luz**: `?fecha=2026-12-21&hora=16:20` (el valle casi todo en sombra), `?hora=09:00`, `?hora=13:00` y de noche
   `?hora=23:00` (estrellas, luna, ventanas y faros).
5. **Las estaciones**: los botones de arriba (o la portada de Web): nieve en las cumbres en invierno, otoño con niebla.
6. **Móvil real**: el plan B (el mapa como ventana), el botón «Ver el viaje en 3D», que el scroll no se trabe.
7. `?ligera`, y si va a menos de 5 fps: Chrome sin aceleración por hardware (`chrome://settings/system`).

## Pendiente

- Que Álvaro lo vea pintado (nadie lo ha visto).
- Las alturas, huecos y colores del edificio son a ojo de una foto de 708 px; el tren y la topera son genéricos.
- El nombre «La Estación» no consta que venga del tren: el módulo no lo dice.
- `servicio` es el horario previsto a 27-11-2026; si la web se publica más tarde, volver a mirarlo.
- El Catastro da «1 vivienda» para el edificio (Turismo, 6 apartamentos): no cambia nada para la web.
