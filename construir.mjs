/* Genera las páginas a partir de sus fuentes *.src.html (arquitectura de ../la-escanda-proaza-web/construir.mjs):
   1. <!--parte:partes/archivo--> → el contenido de ese archivo.
   2. Una sola fuente de datos del negocio: data/estacion.json (de ref/DATOS-ESTACION.md).
   3. La vía y la casa: data/lugar-via.json (Lugar 3D); si aún no existe, data/via-provisional.json (mismo esquema).
      De ahí salen los metros de la casa al tope, el respaldo de #lugar, el mapa y el tren de «Cómo llegar».
   4. La portada «Cada estación»: data/escena.json (calcos de sus ilustraciones, scripts/estaciones.py). Cada forma va
      una vez en <defs> y cada estación la usa con su paleta (variables CSS).
   5. El logo (data/marca.json) y los iconos de actividades (data/iconos.json), calcados.
   6. «Qué hacer»: data/distancias.json (OSRM desde la misma casa que el 3D, scripts/distancias.mjs).
   7. <img data-foto="nombre" ...> → <picture> WebP + JPG en los anchos de img/fotos/fotos.json (nunca se amplía).
   8. Los <link>/<script> propios que no existen se quitan con un aviso, SALVO los de Lugar 3D (css/lugar.css,
      js/lugar.js): se dejan siempre.
   9. Ejecuta versionar.mjs (?v=<huella> en CSS y JS).
   Se edita SIEMPRE el *.src.html (o la parte); el .html generado se sobrescribe. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const existe = (f) => fs.existsSync(path.join(RAIZ, f));
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const leerJson = (f) => JSON.parse(leer(f));
const leerSi = (f) => (existe(f) ? leerJson(f) : null);
const D = leerJson('data/estacion.json');
const S = leerJson('data/escena.json');
const M = leerJson('data/marca.json');
const IC = leerJson('data/iconos.json');
const V = leerSi('data/lugar-via.json') || leerJson('data/via-provisional.json');
const VIA_DEF = !!leerSi('data/lugar-via.json');
if (!VIA_DEF) console.warn('  (aún no está data/lugar-via.json: se usa data/via-provisional.json)');
const DIST = leerSi('data/distancias.json');
const GAL = leerJson('data/fotos.json');
const FOTOS = new Map(leerJson('img/fotos/fotos.json').map((f) => [f.nombre, f]));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = (n) => String(n).replace('.', ',');
const kmTxt = (v) => num((Math.round(v * 10) / 10).toFixed(1)).replace(/,0$/, '');
const miles = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const minTxt = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`);
const ico = (n, t = 24, cls = 'ico') => `<svg class="${cls}" width="${t}" height="${t}" aria-hidden="true" focusable="false"><use href="#i-${n}" width="${t}" height="${t}"/></svg>`;
const C = D.contacto;
const TEL = `<a class="cifra" href="tel:${C.reservas.tel}">${C.reservas.texto}</a>`;
const TEL2 = `<a class="cifra" href="tel:${C.otro.tel}">${C.otro.texto}</a>`;
const CORREO = `<a href="mailto:${C.correo}">${C.correo}</a>`;
const EST = D.estaciones;
const ORDEN = EST.orden;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const fechaTxt = (iso) => { const [a, m, d] = iso.split('-').map(Number); return `${d} de ${MESES[m - 1]} de ${a}`; };
const METROS = V.metrosCasaTope;
const desdeMin = Math.min(...D.tipos.map((t) => t.desde));

/* ---------- la estación del año y la temporada de Turismo (lo mismo que js/ahora.js, para el HTML sin JS) ---------- */
const md = (d) => (d.getMonth() + 1) * 100 + d.getDate();
const mdTxt = (s) => +s.replace('-', '');
function estacionDe(d) {
  const x = md(d);
  for (const id of ORDEN) { const a = mdTxt(EST[id].desde), b = mdTxt(EST[id].hasta); if (a <= b ? x >= a && x <= b : x >= a || x <= b) return id; }
  return 'invierno';
}
const HOY = new Date();
const EST_CONSTRUIDA = estacionDe(HOY);
// texto corto de la temporada de Turismo dentro de cada estación (alta 01/11–23/04 y 15/06–15/09)
const TEMP = {
  invierno: { clase: 'alta', txt: 'Temporada alta' },
  primavera: { clase: 'mixta', txt: 'Temporada alta hasta el 23 de abril y desde el 15 de junio' },
  verano: { clase: 'mixta', txt: 'Temporada alta hasta el 15 de septiembre' },
  otono: { clase: 'mixta', txt: 'Temporada baja hasta el 31 de octubre; alta desde el 1 de noviembre' },
};

/* ---------- el logo calcado: montaña (dos menta) + letras; el entero lleva el arco y «Apartamentos rurales» ---------- */
const [lvx, lvy, lvw, lvh] = M.viewBox;
const mc = M.montanaCaja, lc = M.letrasCaja;
const logoDefs = (entero) => `<g id="l-montana"><path style="fill:var(--logo-menta,#BEE1DF)" d="${M.montana.claro}"/><path style="fill:var(--logo-menta-2,#BADFDD)" d="${M.montana.sombra}"/></g>
<g id="l-letras"><path style="fill:var(--logo-tinta,#1D1E1C)" d="${M.letras}"/></g>${entero ? `
<g id="l-arco"><path style="fill:var(--logo-tinta,#1D1E1C)" d="${M.arco}"/></g>
<g id="l-sub"><path style="fill:var(--logo-tinta,#1D1E1C)" d="${M.sub}"/></g>` : ''}`;
// la marca de la cabecera: montaña y «La estación» (sin el arco ni la línea de abajo, que a 150 px no se leen)
const MCX0 = Math.min(mc[0], lc[0]) - 2, MCY0 = mc[1] - 2, MCX1 = Math.max(mc[2], lc[2]) + 2, MCY1 = lc[3] + 2;
const marcaCab = () => `<svg class="marca__svg" viewBox="${MCX0} ${MCY0} ${MCX1 - MCX0} ${MCY1 - MCY0}" role="img" aria-label="La Estación, apartamentos rurales" focusable="false"><use href="#l-montana"/><use href="#l-letras"/></svg>`;
const logoEntero = (clase) => `<svg class="${clase}" viewBox="${lvx} ${lvy} ${lvw} ${lvh}" role="img" aria-label="La Estación, apartamentos rurales. Collanzo, Asturias" focusable="false"><use href="#l-arco"/><use href="#l-montana"/><use href="#l-letras"/><use href="#l-sub"/></svg>`;

/* ---------- la escena: cada forma una vez; cada estación, su paleta ---------- */
const g = (id, d, extra = '') => `<g id="${id}"${extra}><path d="${d}" style="fill:var(--r)"/></g>`;
const E = S.edificio;
const escenaDefs = () => [
  g('e-nieve', S.invierno.nieve), g('e-monte', S.invierno.monte), g('e-rocas', S.invierno.rocas), g('e-arboles', S.invierno.arboles),
  g('e-esquiadores', S.invierno.esquiadores), `<g id="e-huellas" style="fill:none;stroke:var(--c-huella);stroke-width:1.6;stroke-linecap:round">${S.invierno.huellas.map((d) => `<path d="${d}"/>`).join('')}</g>`,
  g('e-ladera-i', S.ladera.invierno), g('e-ladera-p', S.ladera.primavera),
  ...S.primavera.bandas.map((d, i) => g(`e-banda${i + 1}`, d)),
  `<g id="e-casita"><path d="${S.primavera.casita.pared}" style="fill:var(--c-pared)"/><path d="${S.primavera.casita.tejado}" style="fill:var(--c-tejado)"/></g>`,
  g('e-vacas', S.primavera.vacas),
  `<g id="e-edificio"><path d="${E.hastial}" style="fill:#B1D8D9"/><path d="${E.fachada}" style="fill:#70ADB0"/><path d="${E.rendijas}" style="fill:#DDEFEF"/><path d="${E.ventanas}" style="fill:#FFFFFF"/><path d="${E.tejado}" style="fill:#D04F54"/></g>`,
  `<g id="e-senda" style="fill:none;stroke:var(--c-senda);stroke-width:2;stroke-dasharray:5 6;stroke-linecap:round">${S.verano.senda.map((d) => `<path d="${d}"/>`).join('')}</g>`,
  `<g id="e-senderistas"><path d="${S.verano.senderistas.cuerpo}" style="fill:var(--c-sender)"/><path d="${S.verano.senderistas.mochila}" style="fill:var(--c-mochila)"/></g>`,
  `<g id="e-ciervo"><path d="${S.otono.ciervo.cuernas}" style="fill:var(--c-cuernas)"/><path d="${S.otono.ciervo.cuerpo}" style="fill:var(--c-ciervo)"/></g>`,
].join('\n');
const DY_P = +(S.edificioBase.primavera - S.edificioBase.invierno).toFixed(1);
// una capa = un <svg> propio (se mueve en la GPU sin repintar): p = profundidad (0 lejos, 1 cerca)
const VB = `0 0 ${S.w} ${S.h}`;
const capa = (p, i, cuerpo, cls = '') => `        <div class="capa${cls ? ' ' + cls : ''}" style="--p:${p};--i:${i}"><svg viewBox="${VB}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">${cuerpo}</svg></div>`;
const u = (id, r, extra = '') => `<use href="#${id}" style="--r:${r}"${extra}/>`;
const grano = (id, cual = 'claro', extra = '') => `<use href="#${id}" style="--r:url(#grano-${cual})"${extra}/>`;
const ESCENAS = {
  invierno: () => [
    capa(0.2, 0, u('e-nieve', 'var(--c-nieve)') + grano('e-nieve', 'oscuro')),
    capa(0.45, 1, u('e-monte', 'var(--c-monte)') + grano('e-monte') + u('e-rocas', 'var(--c-rocas)') + grano('e-rocas') + '<use href="#e-huellas"/>' + u('e-esquiadores', 'var(--c-rocas)')),
    capa(0.8, 2, u('e-ladera-i', 'var(--c-ladera)') + grano('e-ladera-i', 'oscuro') + u('e-arboles', 'var(--c-arbol)') + grano('e-arboles') + '<use href="#e-edificio"/>', 'capa--suelo'),
  ],
  verano: () => [
    capa(0.2, 0, u('e-nieve', 'var(--c-nieve)') + grano('e-nieve', 'oscuro')),
    capa(0.45, 1, u('e-monte', 'var(--c-monte)') + grano('e-monte') + u('e-rocas', 'var(--c-rocas)') + grano('e-rocas') + '<use href="#e-senda"/><use href="#e-senderistas"/>'),
    capa(0.8, 2, u('e-ladera-i', 'var(--c-ladera)') + grano('e-ladera-i', 'oscuro') + u('e-arboles', 'var(--c-arbol)') + grano('e-arboles') + '<use href="#e-edificio"/>', 'capa--suelo'),
  ],
  primavera: () => [
    capa(0.15, 0, u('e-banda1', 'var(--c-b1)') + grano('e-banda1')),
    capa(0.3, 1, u('e-banda2', 'var(--c-b2)') + grano('e-banda2')),
    capa(0.45, 2, u('e-banda3', 'var(--c-b3)') + grano('e-banda3')),
    capa(0.6, 3, u('e-banda4', 'var(--c-b4)') + grano('e-banda4') + '<use href="#e-casita"/>'),
    capa(0.85, 4, u('e-ladera-p', 'var(--c-ladera)') + grano('e-ladera-p', 'oscuro') + u('e-vacas', 'var(--c-vaca)') + `<use href="#e-edificio" y="${DY_P}"/>`, 'capa--suelo'),
  ],
  otono: () => [
    capa(0.15, 0, u('e-banda1', 'var(--c-b1)') + grano('e-banda1')),
    capa(0.3, 1, u('e-banda2', 'var(--c-niebla)', ' y="-34"') + u('e-banda2', 'var(--c-b2)') + grano('e-banda2')),
    capa(0.45, 2, u('e-banda3', 'var(--c-niebla)', ' y="-30"') + u('e-banda3', 'var(--c-b3)') + grano('e-banda3')),
    capa(0.6, 3, u('e-banda4', 'var(--c-b4)') + grano('e-banda4') + '<use href="#e-casita"/>'),
    capa(0.85, 4, u('e-ladera-p', 'var(--c-ladera)') + grano('e-ladera-p', 'oscuro') + '<use href="#e-ciervo"/>' + `<use href="#e-edificio" y="${DY_P}"/>`, 'capa--suelo'),
  ],
};
const ALT_EST = {
  invierno: 'Invierno: montes menta con caras de roca negra y nieve en las cumbres, esquiadores bajando, abetos en la ladera nevada y el edificio azul de tejado rojo arriba a la derecha.',
  primavera: 'Primavera: cuatro bandas de bosque verde, de claro a oscuro, una casita de tejado rojo, dos vacas en el prado y el edificio azul a la derecha.',
  verano: 'Verano: los mismos montes en verde de prado alto, dos senderistas con mochila roja subiendo por un sendero, abetos y el edificio azul a la derecha.',
  otono: 'Otoño: las bandas de bosque en ocres y pardos con niebla entre ellas, un ciervo rojo en el prado, la casita y el edificio azul a la derecha.',
};
const escena = () => ORDEN.map((id) => `      <div class="estacion estacion--${id}${id === EST_CONSTRUIDA ? ' es-activa' : ''}" data-est="${id}" role="img" aria-label="${esc(ALT_EST[id])}">
${ESCENAS[id]().join('\n')}
      </div>`).join('\n');

/* ---------- iconos de actividades (los suyos) y el de esquí (su esquiador y su cumbre) ---------- */
const actDefs = () => Object.entries(IC).map(([id, v]) => `<symbol id="a-${id}" viewBox="0 0 100 100">${v.capas.map((c) => `<path d="${c.d}" fill="${c.color}"/>`).join('')}</symbol>`).join('\n')
  + `\n<symbol id="a-esqui" viewBox="1046 176 210 210"><g class="estacion--invierno"><use href="#e-nieve" style="--r:var(--c-nieve)"/><use href="#e-monte" style="--r:var(--c-monte)"/><use href="#e-rocas" style="--r:var(--c-rocas)"/><use href="#e-huellas"/><use href="#e-esquiadores" style="--r:var(--c-rocas)"/></g></symbol>`;
const act = (id, t = 56, cls = 'act-ico') => `<svg class="${cls}" width="${t}" height="${t}" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><use href="#a-${id}" width="100" height="100"/></svg>`;

/* ---------- fotos ---------- */
function picture(atrs) {
  const nombre = /data-foto="([^"]+)"/.exec(atrs)[1];
  const f = FOTOS.get(nombre);
  if (!f) throw new Error('Foto desconocida: ' + nombre);
  const hasta = +((/\bdata-hasta="(\d+)"/.exec(atrs) || [, 0])[1]) || Infinity;
  const anchos = f.anchos.filter((w) => w <= hasta);
  const set = (ext) => anchos.map((w) => `img/fotos/${nombre}-${w}.${ext} ${w}w`).join(', ');
  const sizes = (/\bsizes="([^"]+)"/.exec(atrs) || [, '100vw'])[1];
  let resto = atrs.replace(/\s*data-foto="[^"]+"/, '').replace(/\s*\bsizes="[^"]+"/, '').replace(/\s*data-hasta="\d+"/, '');
  if (!/\bloading=/.test(resto)) resto += ' loading="lazy"';
  if (!/\bdecoding=/.test(resto)) resto += ' decoding="async"';
  const mx = Math.max(...anchos);
  return `<picture data-foto="${nombre}"><source type="image/webp" srcset="${set('webp')}" sizes="${sizes}"><img src="img/fotos/${nombre}-${anchos[anchos.length > 1 ? 1 : 0]}.jpg" srcset="${set('jpg')}" sizes="${sizes}" width="${mx}" height="${Math.round(f.alto * mx / f.ancho)}"${resto}></picture>`;
}

/* ---------- 1. portada: selector y suelo ---------- */
const selector = () => ORDEN.map((id) => `          <a class="sel__op" href="#${id}" data-est="${id}"><span class="sel__papel sel__papel--${id}" aria-hidden="true"></span><span class="sel__nombre">${EST[id].nombre}</span><span class="sel__hoy" hidden>hoy</span></a>`).join('\n');
const suelo = () => ORDEN.map((id) => {
  const e = EST[id];
  return `        <div class="suelo__est${id === EST_CONSTRUIDA ? ' es-activa' : ''}" data-est="${id}">
          <p class="suelo__que"><span class="suelo__icos">${e.act.map((a) => act(a, 34, 'act-ico act-ico--mini')).join('')}</span><span>${esc(e.frase)}<span class="vh"> (según su web)</span></span></p>
          <p class="suelo__temp" data-temp="${TEMP[id].clase}">${TEMP[id].txt}</p>
          <p class="suelo__precio">Desde <b class="cifra">${desdeMin} €</b> la noche</p>
          <a class="btn btn--principal" href="#reservar" data-fechas="${id}">Ver fechas<span class="vh"> de ${e.nombre.toLowerCase()}</span></a>
        </div>`;
}).join('\n');
const anclas = () => ORDEN.map((id) => `<i class="ancla-est" id="${id}"></i>`).join('');

/* ---------- el año de un vistazo (versión sobria: dato en lugar de dibujo) ---------- */
const ddmm = (s) => { const [m, d] = s.split('-').map(Number); return `${d} de ${MESES[m - 1]}`; };
const anio = () => `      <div class="anio" id="anio">
        <h2 class="sub-tit">El año, de un vistazo</h2>
        <div class="tabla-caja" role="group" aria-label="Tabla: las cuatro estaciones en Collanzo">
          <table class="tabla">
            <caption class="vh">Las cuatro estaciones: fechas, temporada de Turismo y qué se hace</caption>
            <thead><tr><th scope="col">Estación</th><th scope="col">Fechas</th><th scope="col">Temporada (Turismo)</th><th scope="col">Qué se hace (su web)</th><th scope="col">Desde</th></tr></thead>
            <tbody>
${ORDEN.map((id) => `              <tr data-est="${id}"><th scope="row">${EST[id].nombre}</th><td>Del ${ddmm(EST[id].desde)} al ${ddmm(EST[id].hasta)}</td><td>${TEMP[id].txt}</td><td>${EST[id].act.map((a) => D.actividades[a].nombre).join(', ')}</td><td class="cifra">${desdeMin} €</td></tr>`).join('\n')}
            </tbody>
          </table>
        </div>
      </div>`;

/* ---------- 2. la casa ---------- */
const casaCifras = () => `        <dl class="casa__cifras">
          <div><dt>Apartamentos</dt><dd class="cifra">${D.cifras.apartamentos}</dd></div>
          <div><dt>Plazas</dt><dd class="cifra">${D.cifras.plazas}</dd></div>
          <div><dt>Abierto</dt><dd class="cifra cifra--txt">todo el año</dd></div>
          <div><dt>En la casa</dt><dd class="casa__serv">${ico('aparcamiento', 26)}Aparcamiento<br>${ico('jardin', 26)}Jardín</dd></div>
        </dl>`;

/* ---------- 3. los apartamentos ---------- */
const tipos = () => `        <div class="tipos__lista" role="tablist" aria-label="Los tres tipos de apartamento">
${D.tipos.map((t, i) => `          <button type="button" class="tipo" role="tab" id="tab-${t.id}" aria-controls="ficha-${t.id}" aria-selected="${i === 1}" tabindex="${i === 1 ? 0 : -1}" data-tipo="${t.id}"><span class="tipo__num cifra">${t.personasMin < t.personas && t.personas === 2 ? '1-2' : t.personas}</span><span class="tipo__txt"><b>personas</b><small>desde <span class="cifra">${t.desde} €</span> la noche</small></span></button>`).join('\n')}
        </div>`;
const fichas = () => D.tipos.map((t, i) => `          <article class="ficha" id="ficha-${t.id}" data-tipo="${t.id}" aria-labelledby="t-ficha-${t.id}">
            <h3 class="ficha__tit" id="t-ficha-${t.id}">${esc(t.nombre)}</h3>
            <dl class="ficha__cifras">
              <div><dt>Personas</dt><dd class="cifra">${t.personas === 2 ? '1-2' : t.personas}</dd></div>
              <div><dt>Desde</dt><dd class="cifra">${t.desde}<small> € la noche</small></dd></div>
              <div><dt>Mínimo</dt><dd class="cifra">${D.minNoches}<small> noches</small></dd></div>
              <div><dt>De este tipo</dt><dd class="cifra">${t.cuantos}<small> por confirmar</small></dd></div>
            </dl>
            <p class="ficha__nota">Precio «desde» de su web, orientativo y por confirmar. ${esc(D.larga)}</p>
            <p class="ficha__acc"><a class="btn btn--principal" href="#reservar" data-reservar="${t.id}">Ver fechas<span class="vh"> del ${esc(t.nombre.toLowerCase())}</span></a></p>
          </article>`).join('\n');
const equipamiento = () => `        <ul class="equipo__lista">
${D.equipamiento.map((e) => `          <li>${ico(e.icono, 30)}<b>${esc(e.nombre)}</b><span>${esc(e.detalle)}</span></li>`).join('\n')}
        </ul>`;
function galeria() {
  const indice = GAL.estancias.map((e, i) => `<a href="#g-${e.id}" data-estancia="${e.id}"${i === 0 ? ' aria-current="true"' : ''}>${esc(e.nombre)} <span class="cifra">${e.fotos.length}</span></a>`).join('');
  const grupos = GAL.estancias.map((e) => `          <section class="galeria__grupo" id="g-${e.id}" data-estancia="${e.id}" aria-labelledby="t-g-${e.id}">
            <h4 class="galeria__h" id="t-g-${e.id}">${esc(e.nombre)}</h4>
            <ul class="galeria__fotos">
${e.fotos.map((f) => { const F = FOTOS.get(f.foto), mx = Math.max(...F.anchos), r = (F.ancho / F.alto).toFixed(3); return `              <li style="--r:${r}"><a class="galeria__ampliar" href="img/fotos/${f.foto}-${mx}.jpg" data-foto="${f.foto}" aria-label="Ver más grande: ${esc(f.alt)}">${picture(`data-foto="${f.foto}" alt="${esc(f.alt)}" sizes="(max-width: 899px) 92vw, 34vw" data-hasta="1200"`)}</a></li>`; }).join('\n')}
            </ul>
          </section>`).join('\n');
  return `      <div class="galeria" id="galeria">
        <nav class="galeria__indice" aria-label="Estancias">${indice}</nav>
        <div class="galeria__grupos">
${grupos}
          <p class="galeria__nota">Fotos de su web, por estancias: qué foto es de qué apartamento está por confirmar.</p>
        </div>
      </div>`;
}

/* ---------- 4. #lugar: el respaldo de la Web (sin JS, sin WebGL o con movimiento reducido): perfil de la vía ---------- */
function lugarRespaldo() {
  const R = V.ruta;
  const paradas = V.hitos.filter((h) => /estacion|apeadero|tope/.test(h.tipo));
  const lista = paradas.map((h) => `            <li class="${h.tipo === 'tope' ? 'es-tope' : ''}"><span class="cifra">km ${kmTxt(h.km)}</span><b>${esc(h.nombre)}</b><small>${h.tipo === 'estacion' ? 'Estación' : h.tipo === 'apeadero' ? 'Apeadero' : 'Fin de la vía'}${h.cota ? ` · <span class="cifra">${h.cota}</span> m` : ''}</small></li>`).join('\n');
  if (!R || R.length < 10) {
    return `      <div class="lugar__respaldo env">
        <p class="lugar__frase">La vía del tren acaba en Collanzo, a <span class="cifra">${METROS}</span> metros de la puerta.</p>
        <ol class="lugar__hitos">
${lista}
        </ol>
      </div>`;
  }
  const W = 1200, H = 300, mi = 40, md2 = 40, ar = 70, ab = 240;
  const T = V.tramo || {};
  const cotas = R.map((p) => p[2]), cmin = Math.floor(Math.min(...cotas) / 10) * 10 - 10, cmax = Math.ceil(Math.max(...cotas) / 10) * 10 + 10;
  const X = (km) => mi + (km / V.kmTotal) * (W - mi - md2), Y = (c) => ab - ((c - cmin) / (cmax - cmin)) * (ab - ar);
  const linea = 'M' + R.map((p) => `${X(p[3]).toFixed(1)} ${Y(p[2]).toFixed(1)}`).join('L');
  let ultimo = -1e9;
  const marcas = paradas.map((h, i) => {
    const x = X(h.km), y = Y(h.cota || cmin), fin = i === 0 || i === paradas.length - 1;
    const rot = h.tipo !== 'tope' && (fin || x - ultimo > 120); if (rot) ultimo = x;
    const ancla = i === 0 ? 'start' : x > W - 160 ? 'end' : 'middle';
    return `<g class="perfil__hito${rot ? '' : ' perfil__hito--mudo'}${h.tipo === 'tope' ? ' perfil__hito--tope' : ''}"><path d="M${x.toFixed(1)} ${(y - 6).toFixed(1)}V${(rot ? y - 30 : y - 14).toFixed(1)}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${fin ? 6 : 4}"/>${rot ? `<text x="${x.toFixed(1)}" y="${(y - 52).toFixed(1)}" text-anchor="${ancla}" class="perfil__km">km ${kmTxt(h.km)}</text><text x="${x.toFixed(1)}" y="${(y - 36).toFixed(1)}" text-anchor="${ancla}">${esc(h.nombre)}</text>` : ''}</g>`;
  }).join('');
  return `      <div class="lugar__respaldo env">
        <figure class="perfil">
          <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Perfil de la vía de ${esc(T.desde || 'Moreda')} a Collanzo: ${kmTxt(V.kmTotal)} km, de ${T.cotaMin || cmin} a ${T.cotaMax || cmax} metros de altura" focusable="false">
            <path class="perfil__area" d="${linea}L${X(V.kmTotal).toFixed(1)} ${ab + 40}L${mi} ${ab + 40}Z"/>
            <path class="perfil__linea" d="${linea}"/>
            ${marcas}
          </svg>
          <figcaption>Sube de <span class="cifra">${T.cotaMin || cmin}</span> a <span class="cifra">${T.cotaMax || cmax}</span> metros en <span class="cifra">${kmTxt(V.kmTotal)}</span> km, por el valle del Aller. La vía acaba en un tope a <span class="cifra">${METROS}</span> metros de la casa.</figcaption>
        </figure>
        <ol class="lugar__hitos">
${lista}
        </ol>
      </div>`;
}

/* ---------- 5. qué hacer: actividades (las suyas) y salidas desde la puerta (OSRM) ---------- */
const ACTS = ['esqui', 'pesca', 'senderismo', 'escalada', 'btt', 'caza'];
const actividades = () => `      <ul class="acts" id="acts">
${ACTS.map((a) => { const A = D.actividades[a], cuando = ORDEN.filter((e) => EST[e].act.includes(a)); return `        <li class="act" data-act="${a}" data-cuando="${cuando.join(' ')}">
          <button type="button" class="act__btn" aria-pressed="false" data-act="${a}">${act(a, 64)}<span class="act__nombre">${A.nombre}</span><span class="act__cuando">${cuando.map((e) => EST[e].nombre).join(', ')}</span></button>
          <p class="act__txt">${esc(A.texto)}</p>
        </li>`; }).join('\n')}
      </ul>`;
function salidas() {
  if (!DIST) return '<p class="fino">Las distancias están por confirmar.</p>';
  const ok = DIST.orden.filter((id) => !DIST.sitios[id].error);
  const maxMin = Math.max(...ok.map((id) => DIST.sitios[id].min || 0));
  const fila = (id) => {
    const s = DIST.sitios[id];
    const como = s.modo === 'recta' ? '' : `<a class="salida__ir" href="https://www.google.com/maps/dir/?api=1&amp;origin=${DIST.casa.lat},${DIST.casa.lon}&amp;destination=${s.lat},${s.lon}&amp;travelmode=${s.modo === 'pie' ? 'walking' : 'driving'}" target="_blank" rel="noopener">Cómo ir<span class="vh"> a ${esc(s.nombre)} (Google Maps, se abre en otra pestaña)</span>${ico('fuera', 16)}</a>`;
    const cifra = s.modo === 'recta'
      ? `<td class="salida__min"><span class="cifra">${miles(s.ele)}</span><small> m de altura</small></td><td class="salida__km"><span class="cifra">${kmTxt(s.recta)} km</span><small> en línea recta</small></td>`
      : `<td class="salida__min"><span class="cifra">${minTxt(s.min)}</span><small> ${s.modo === 'pie' ? 'a pie' : 'en coche'}</small></td><td class="salida__km"><span class="cifra">${s.km < 1 ? s.metros + ' m' : kmTxt(s.km) + ' km'}</span>${s.carreteras && s.carreteras.length ? `<small> por ${s.carreteras.slice(0, 2).join(' y ')}</small>` : ''}</td>`;
    const barra = s.modo === 'recta' ? '' : `<i class="salida__barra" style="--m:${(s.min / maxMin).toFixed(3)}" aria-hidden="true"></i>`;
    return `            <tr class="salida" data-sitio="${id}" data-act="${s.act.join(' ')}"><th scope="row"><span class="salida__nombre">${esc(s.nombre)}</span><small>${esc(s.tipo)}</small>${barra}</th>${cifra}<td class="salida__como">${como}</td></tr>`;
  };
  const fecha = fechaTxt(DIST.fecha);
  return `      <div class="salidas" data-modulo="salidas">
        <div class="tabla-caja" role="group" aria-label="Tabla: a cuánto queda cada sitio desde la puerta de la casa">
          <table class="tabla salidas__tabla">
            <caption class="vh">Desde la puerta de la casa: tiempo y distancia a cada sitio</caption>
            <thead><tr><th scope="col">Destino</th><th scope="col">Tiempo</th><th scope="col">Distancia</th><th scope="col"><span class="vh">Cómo ir</span></th></tr></thead>
            <tbody>
${ok.map(fila).join('\n')}
            </tbody>
          </table>
        </div>
        <p class="fino">Desde la puerta de la casa. En coche y a pie: rutas de OSRM sobre OpenStreetMap, calculadas el ${fecha}; tiempos sin tráfico ni paradas, orientativos. Los picos no tienen carretera: su altura es la de OpenStreetMap y el inicio de cada ruta está por confirmar.</p>
      </div>`;
}

/* ---------- 6. reservar: el simulador (el respaldo sin JS: llamar y escribir) ---------- */
const mensaje = 'Hola, quería consultar disponibilidad en Apartamentos La Estación.';
const MAILTO = `mailto:${C.correo}?subject=${encodeURIComponent('Consulta de fechas')}&body=${encodeURIComponent(mensaje)}`;
function reserva() {
  return `      <div class="reservar__in">
        <div class="sim" data-modulo="reserva">
          <div class="sim__respaldo">
            <p>Reservan por teléfono y por correo. Llama o escribe con el tipo de apartamento, las fechas y cuántos sois.</p>
            <p class="sim__botones"><a class="btn btn--principal" href="tel:${C.reservas.tel}">${ico('tel', 20)}Llamar</a><a class="btn btn--linea" href="${esc(MAILTO)}">${ico('correo', 20)}Escribir</a></p>
          </div>
        </div>
        <aside class="condiciones" aria-labelledby="t-cond">
          <h3 class="sub-tit" id="t-cond">Antes de pedirlo</h3>
          <dl class="condiciones__clave">
            <div><dt>Mínimo</dt><dd><b class="cifra">${D.minNoches} noches</b></dd></div>
            <div><dt>Precios</dt><dd>Desde <b class="cifra">${D.tipos.map((t) => t.desde).join(', ').replace(/, (\d+)$/, ' y $1')} €</b> la noche, según el tipo</dd></div>
            <div><dt>Por meses</dt><dd>Consultar</dd></div>
          </dl>
          <p class="condiciones__temp"><b>Temporada alta</b> (Turismo): del 1 de noviembre al 23 de abril y del 15 de junio al 15 de septiembre. El resto del año, baja.</p>
          <p class="condiciones__h">Por confirmar con la casa</p>
          <ul class="condiciones__pc">
            <li>Horas de entrada y de salida</li>
            <li>Si se admiten mascotas</li>
            <li>Si se cobran las camas supletorias</li>
            <li>El precio de cada temporada (su web da dos cifras distintas)</li>
          </ul>
        </aside>
      </div>`;
}

/* ---------- 7. cómo llegar ---------- */
function comoLlegar() {
  const ov = DIST && DIST.sitios.oviedo, est = DIST && DIST.sitios.estacion;
  const sv = V.servicio || {};
  const dir = D.direccion;
  const carretera = ov && ov.carreteras ? ov.carreteras.filter((r) => /^(A|AS)-/.test(r)).reverse().join(' y la ') : '';
  const tren = sv.hayTren === true
    ? `<p><b>En tren.</b> Collanzo es el final de la línea ${esc((sv.linea || 'C8').split(' (')[0].replace(/[—–]/g, '-'))} de Cercanías Asturias. La estación queda a <span class="cifra">${est ? minTxt(est.min) : '?'}</span> a pie de la puerta. Según el horario de Renfe, el ${fechaTxt(sv.comprobado)} había <span class="cifra">${(/(\d+) trenes/.exec(sv.nota || '') || [, '?'])[1]}</span> trenes programados en Collanzo; mira el horario en <a href="https://www.renfe.com/es/es/cercanias/cercanias-asturias" target="_blank" rel="noopener">renfe.com<span class="vh"> (se abre en otra pestaña)</span></a> antes de viajar.</p>`
    : sv.hayTren === false
      ? `<p><b>En tren.</b> ${esc(sv.nota || 'Hoy no hay servicio de tren hasta Collanzo.')}</p>`
      : `<p><b>En tren.</b> Si hoy hay servicio hasta Collanzo está por comprobar.</p>`;
  return `    <div class="env contacto__in">
      <div class="contacto__texto">
        <h2 class="sec-tit" id="t-contacto">Cómo llegar</h2>
        <p class="contacto__dir">${esc(dir.calle)} · <span class="cifra">${dir.cp}</span> ${esc(dir.pueblo)} (${esc(dir.concejo)}), ${esc(dir.region)}</p>
        <div class="contacto__modos">
          <p><b>En coche.</b> Desde Oviedo, <span class="cifra">${ov ? kmTxt(ov.km) : '?'} km</span> y <span class="cifra">${ov ? minTxt(ov.min) : '?'}</span>${carretera ? ` por la ${carretera}` : ''}, valle del Aller arriba. Aparcamiento en la casa.</p>
          ${tren}
        </div>
        <ul class="contacto__medios">
          <li>${ico('tel', 24)}${TEL}<small>Para reservar</small></li>
          <li>${ico('tel', 24)}${TEL2}<small>También</small></li>
          <li>${ico('correo', 24)}${CORREO}<small>Correo</small></li>
          <li>${ico('instagram', 24)}<a href="${C.instagram}" target="_blank" rel="noopener">Instagram<span class="vh"> (se abre en otra pestaña)</span></a><small>@apartamentoslaestacion</small></li>
          <li>${ico('facebook', 24)}<a href="${C.facebook}" target="_blank" rel="noopener">Facebook<span class="vh"> (se abre en otra pestaña)</span></a><small>/apartamentoslaestacion</small></li>
        </ul>
      </div>
      <div class="mapa" id="mapa" data-q="${esc(`${D.nombre}, ${dir.calle}, ${dir.cp} ${dir.pueblo}, ${dir.region}`)}" data-ll="${V.casa.lat},${V.casa.lon}">
        <button class="mapa__btn" type="button" id="mapa-btn">${ico('mapa', 34)}<b>Ver el mapa</b><small>Se carga Google Maps, que puede poner sus cookies.</small></button>
        <p class="mapa__enlaces"><a href="https://www.google.com/maps/search/?api=1&amp;query=${V.casa.lat},${V.casa.lon}" target="_blank" rel="noopener">Abrir en Google Maps<span class="vh"> (se abre en otra pestaña)</span></a></p>
      </div>
    </div>`;
}

/* ---------- el pie: el año entero en un solo paisaje (las cuatro, una al lado de otra) ---------- */
const pieEscena = () => `      <svg class="anio-dib" viewBox="${VB}" preserveAspectRatio="xMidYMax slice" role="img" aria-label="El mismo paisaje con el edificio azul, partido en cuatro: invierno, primavera, verano y otoño" focusable="false">
        <defs>${ORDEN.map((id, i) => `<clipPath id="cuarto-${i}"><rect x="${(S.w / 4) * i}" y="0" width="${S.w / 4 + (i < 3 ? 1 : 0)}" height="${S.h}"/></clipPath>`).join('')}</defs>
${ORDEN.map((id, i) => {
  const capas = { invierno: '<use href="#e-nieve" style="--r:var(--c-nieve)"/><use href="#e-monte" style="--r:var(--c-monte)"/><use href="#e-rocas" style="--r:var(--c-rocas)"/><use href="#e-ladera-i" style="--r:var(--c-ladera)"/><use href="#e-arboles" style="--r:var(--c-arbol)"/>',
    verano: '<use href="#e-nieve" style="--r:var(--c-nieve)"/><use href="#e-monte" style="--r:var(--c-monte)"/><use href="#e-rocas" style="--r:var(--c-rocas)"/><use href="#e-ladera-i" style="--r:var(--c-ladera)"/><use href="#e-arboles" style="--r:var(--c-arbol)"/>',
    primavera: '<use href="#e-banda1" style="--r:var(--c-b1)"/><use href="#e-banda2" style="--r:var(--c-b2)"/><use href="#e-banda3" style="--r:var(--c-b3)"/><use href="#e-banda4" style="--r:var(--c-b4)"/><use href="#e-ladera-p" style="--r:var(--c-ladera)"/>',
    otono: '<use href="#e-banda1" style="--r:var(--c-b1)"/><use href="#e-banda2" style="--r:var(--c-b2)"/><use href="#e-banda3" style="--r:var(--c-b3)"/><use href="#e-banda4" style="--r:var(--c-b4)"/><use href="#e-ladera-p" style="--r:var(--c-ladera)"/><use href="#e-ciervo"/>' }[id];
  return `        <g class="anio-dib__cuarto estacion--${id}" clip-path="url(#cuarto-${i})" style="--i:${i}">${capas}</g>`;
}).join('\n')}
        <use href="#e-edificio" y="${DY_P}"/>
${ORDEN.map((id, i) => `        <text class="anio-dib__nombre" x="${(S.w / 4) * i + 28}" y="${S.h - 30}">${EST[id].nombre}</text>`).join('\n')}
      </svg>`;
function creditos() {
  return `    <div class="pie__creditos">
      <h2 class="pie__h">Fotos y datos</h2>
      <p>Fotos, logotipo, ilustraciones de temporada e iconos de actividades: los de la propia casa en su web (el logo, las ilustraciones y los iconos, calcados en vector; el verano y el otoño, dibujados a partir de ellas). Registro y temporadas: Turismo Asturias. La vía, los sitios y las rutas: © colaboradores de OpenStreetMap (ODbL), rutas con OSRM. Relieve, alturas y foto aérea del 3D: © Instituto Geográfico Nacional (CC BY 4.0). La casa, situada con la Dirección General del Catastro. Horarios del tren: Renfe (datos abiertos). Iconos de la interfaz: Phosphor (MIT). Letras: Source Serif 4 y Host Grotesk (SIL OFL).</p>
    </div>`;
}

/* ---------- datos que leen los módulos ---------- */
function datos() {
  const json = (id, o) => `<script type="application/json" id="${id}">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
  const est = { orden: ORDEN, estaciones: Object.fromEntries(ORDEN.map((id) => [id, { nombre: EST[id].nombre, desde: EST[id].desde, hasta: EST[id].hasta, act: EST[id].act }])), temporadas: D.temporadas.alta, construida: EST_CONSTRUIDA };
  const res = { contacto: { tel: C.reservas.tel, telTxt: C.reservas.texto, correo: C.correo }, minNoches: D.minNoches, tipos: D.tipos, alta: D.temporadas.alta, nombre: D.nombre };
  const sal = DIST ? { act: Object.fromEntries(ACTS.map((a) => [a, D.actividades[a].nombre])) } : null;
  return [json('datos-estaciones', est), json('datos-reserva', res), sal ? json('datos-salidas', sal) : ''].join('\n');
}

/* ---------- partes y ausentes ---------- */
const partes = (html, prof = 0) => html.replace(/<!--parte:([^\s>]+)\s*-->/g, (m, ruta) => {
  const f = path.join(RAIZ, ruta);
  if (!fs.existsSync(f)) { console.warn('  (falta ' + ruta + ')'); return `<!-- sin ${ruta} -->`; }
  if (prof > 3) throw new Error('Partes anidadas de más: ' + ruta);
  return partes(fs.readFileSync(f, 'utf8').trim(), prof + 1);
});
const DE_LUGAR = new Set(['css/lugar.css', 'js/lugar.js']);
const quitarAusentes = (html) => html
  .replace(/[ \t]*<link rel="stylesheet" href="(css\/[^"?]+)"[^>]*>\r?\n?/g, (m, r) => (DE_LUGAR.has(r) || existe(r) ? m : (console.warn('  (sin ' + r + ': se quita su <link>)'), '')))
  .replace(/[ \t]*<script src="(js\/[^"?]+)"[^>]*><\/script>\r?\n?/g, (m, r) => (DE_LUGAR.has(r) || existe(r) ? m : (console.warn('  (sin ' + r + ': se quita su <script>)'), '')));
for (const r of DE_LUGAR) if (!existe(r)) console.warn(`  (aún no está ${r}, de Lugar 3D: la etiqueta se queda y la página usa el respaldo)`);

const sprite = (conEscena) => `<svg class="sprite" width="0" height="0" aria-hidden="true" focusable="false"><defs>
<pattern id="grano-claro" patternUnits="userSpaceOnUse" width="384" height="384"><image href="img/grano-claro.png" width="384" height="384"/></pattern>
<pattern id="grano-oscuro" patternUnits="userSpaceOnUse" width="384" height="384"><image href="img/grano-oscuro.png" width="384" height="384"/></pattern>
${logoDefs(conEscena === 'index')}
${conEscena ? escenaDefs() : ''}
</defs>${conEscena === 'index' ? actDefs() : ''}</svg>`;

const fuentes = fs.readdirSync(RAIZ).filter((f) => f.endsWith('.src.html'));
for (const src of fuentes) {
  let html = quitarAusentes(partes(leer(src)));
  const rep = (marca, fn) => { if (html.includes(marca)) html = html.split(marca).join(fn()); };
  html = html.replace(/\{\{METROS\}\}/g, String(METROS)).replace(/\{\{METROS_PIE\}\}/g, String(V.metrosCasaTopeAPie || '?')).replace(/\{\{DESDE\}\}/g, String(desdeMin)).replace(/\{\{EST\}\}/g, EST_CONSTRUIDA)
    .replace(/\{\{KM_VIA\}\}/g, V.kmTotal ? kmTxt(V.kmTotal) : '?').replace(/\{\{DESDE_VIA\}\}/g, esc((V.tramo && V.tramo.desde) || '')).replace(/\{\{PARADAS\}\}/g, String((V.tramo && V.tramo.paradas) || V.hitos.filter((h) => /estacion|apeadero/.test(h.tipo)).length));
  rep('<!--sprite-->', () => sprite(src === 'index.src.html' ? 'index' : src === '404.src.html' ? '404' : ''));
  rep('<!--marca-->', marcaCab);
  rep('<!--logo-pie-->', () => logoEntero('pie__logo'));
  rep('<!--anclas-->', anclas);
  rep('<!--escena-->', escena);
  rep('<!--selector-->', selector);
  rep('<!--suelo-->', suelo);
  rep('<!--anio-->', anio);
  rep('<!--casa-cifras-->', casaCifras);
  rep('<!--tipos-->', tipos);
  rep('<!--fichas-->', fichas);
  rep('<!--equipamiento-->', equipamiento);
  rep('<!--galeria-->', galeria);
  rep('<!--lugar-respaldo-->', lugarRespaldo);
  rep('<!--actividades-->', actividades);
  rep('<!--salidas-->', salidas);
  rep('<!--reserva-->', reserva);
  rep('<!--contacto-->', comoLlegar);
  rep('<!--pie-escena-->', pieEscena);
  rep('<!--creditos-->', creditos);
  rep('<!--menu-contacto-->', () => `${TEL}<a href="mailto:${C.correo}">${C.correo}</a>`);
  rep('<!--pie-donde-->', () => `${esc(D.direccion.calle)}<br><span class="cifra">${D.direccion.cp}</span> ${esc(D.direccion.pueblo)} (${esc(D.direccion.concejo)}), Asturias`);
  rep('<!--pie-contacto-->', () => `${TEL}<br>${TEL2}<br>${CORREO}`);
  rep('<!--pie-redes-->', () => `<a href="${C.instagram}" target="_blank" rel="noopener">Instagram</a><br><a href="${C.facebook}" target="_blank" rel="noopener">Facebook</a><br><a href="${C.web}" target="_blank" rel="noopener">Su web actual</a>`);
  rep('<!--pie-titular-->', () => `© <span id="anno">${new Date().getFullYear()}</span> ${esc(D.nombre)} · Registro de turismo <span class="cifra">${D.registro}</span> · ${esc(D.categoria)}`);
  rep('<!--datos-->', datos);
  html = html.replace(/<img\b([^>]*\bdata-foto="[^"]+"[^>]*)>/g, (m, a) => picture(a.replace(/\s*\/$/, '')));
  const destino = src.replace('.src.html', '.html');
  fs.writeFileSync(path.join(RAIZ, destino), html);
  console.log(`${src} → ${destino} (${(html.length / 1024).toFixed(0)} KB)`);
}
execFileSync(process.execPath, [path.join(RAIZ, 'versionar.mjs')], { stdio: 'inherit' });
