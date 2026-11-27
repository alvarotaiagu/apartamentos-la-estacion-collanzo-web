/* Comprobación del módulo lugar de La Estación, «Última parada» (agente Lugar 3D). NO pinta el 3D.
   1. Node: las funciones puras de js/lugar.js (sol, interpolación, el horario del tren con sus paradas, la sombra del relieve).
   2. Datos: data/lugar-via.json (el contrato del ENCARGO), data/lugar-escena.json, img/lugar/ y pesos.
   3. Plan B en Chromium SIN WebGL (--disable-3d-apis + navigator.webdriver): monta, el mapa con la vía, sus paradas,
      la casa y el tope, cifras, la regla, el perfil, el cielo de ?fecha&hora, la ventana del mapa en el móvil, sin
      scroll horizontal, destruir(); las cotas leídas de los PNG que usa el 3D; y sin datos, el respaldo.
   4. La escena 3D con Three.js de verdad y un WebGLRenderer FALSO que no pinta: monta, sin NaN, el tren parando en
      las estaciones, el cartel, el tren sobre la vía y escondido en los túneles, el final en el tope y el giro a la
      casa, la sombra del relieve (de día, al atardecer, de noche), el tinte de la estación (evento estacion:cambio),
      el relieve fino al acercarse, pausa fuera de pantalla, «Saltar el viaje», «Ver el mapa», destruir(), el móvil y
      el modo ligero.
   5. Three.js de verdad contra un contexto WebGL DE PEGA (un objeto que imita la API y no hace nada): que el
      WebGLRenderer auténtico recorra la escena sin errores, y el texto final de cada shader en
      ref/raw/lugar-cache/shaders/. Sigue sin GPU y sin pintar.
   Uso: node scripts/lugar-prueba.mjs                 (puerto 8988; un solo Chromium, 1280×800 y 390×844, escala 1)
        node scripts/lugar-prueba.mjs --sin-navegador (solo 1 y 2)
   Antes de lanzarlo, mirar que no haya otra prueba en marcha (CLAUDE.md de WEBS NEGOCIOS); si la hay, el script se
   niega (salvo --aunque-haya-otra). */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUERTO = 8988;
let fallos = 0, bien = 0;
const ok = (c, txt) => { if (c) { bien++; console.log('  ok  ', txt); } else { fallos++; console.log('  MAL ', txt); } };
const lee = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const json = (f) => JSON.parse(lee(f));
const coma = (v, d = 1) => v.toFixed(d).replace('.', ',');
const hav = (a, b) => { const R = Math.PI / 180, p1 = a[1] * R, p2 = b[1] * R, x = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((b[0] - a[0]) * R / 2) ** 2; return 2 * 6371008.8 * Math.asin(Math.sqrt(x)); };

/* ---------- 1. funciones puras ---------- */
console.log('1. funciones puras de js/lugar.js');
const ctxVm = { URL, URLSearchParams, Intl, Math, Date, console, document: { currentScript: null }, location: { href: 'http://localhost/', search: '' } };
ctxVm.window = ctxVm; vm.createContext(ctxVm);
vm.runInContext(lee('js/lugar.js'), ctxVm, { filename: 'lugar.js' });
const L = ctxVm.Estacion.lugar;
const VIA = json('data/lugar-via.json'), ESC = json('data/lugar-escena.json');
const CASA = VIA.casa, TOPE = VIA.tope;
ok(typeof L.montar === 'function' && typeof L.sol === 'function', 'Estacion.lugar expone montar() y sol()');
const pj = L.sol(new Date('2026-06-21T12:22:00Z'), CASA.lat, CASA.lon);
ok(pj.altura > 70.2 && pj.altura < 70.6 && pj.azimut > 170 && pj.azimut < 190, `sol el 21-jun a mediodía solar en Collanzo: ${pj.altura.toFixed(2)}° al ${pj.azimut.toFixed(0)}° (90 − 43,13 + 23,44 = 70,31, más la refracción)`);
const pn = L.sol(new Date('2026-12-21T00:30:00Z'), CASA.lat, CASA.lon);
ok(pn.altura < -60, `de madrugada en diciembre el sol está a ${pn.altura.toFixed(0)}°`);
ok(/suroeste|sur|oeste/.test(L.fraseCielo(new Date('2026-11-27T14:30:00Z'), CASA.lat, CASA.lon, true)) && /de noche en el valle del Aller/.test(L.fraseCielo(new Date('2026-11-27T22:00:00Z'), CASA.lat, CASA.lon, true)),
  'frase del cielo: «' + L.fraseCielo(new Date('2026-11-27T14:30:00Z'), CASA.lat, CASA.lon, true) + '» / «' + L.fraseCielo(new Date('2026-11-27T22:00:00Z'), CASA.lat, CASA.lon, false) + '»');
const mono = L.monotona([0, 1, 2, 3], [0, 10, 10, 30]);
ok(mono(0.5) > 0 && mono(0.5) < 10 && Math.abs(mono(1.5) - 10) < 1e-9 && mono(2.5) > 10 && mono(2.5) < 30, 'la interpolación de la cámara no se pasa de sus claves');
{
  let crece = true, a = -1; for (let t = 0; t <= 1.0001; t += 0.01) { const v = L.trapecio(t); if (v < a - 1e-12) crece = false; a = v; }
  ok(Math.abs(L.trapecio(0)) < 1e-12 && Math.abs(L.trapecio(1) - 1) < 1e-12 && crece && Math.abs(L.trapecio(0.5) - 0.5) < 1e-9, 'el tren arranca, va y frena (perfil trapezoidal de 0 a 1, sin volver atrás)');
}
const FIN = 0.86, HOR = L.horario(VIA.hitos, ESC.kmFinal, FIN);
const PARADAS = ['Moreda', "L'Oyanco", 'San Antonio', 'Piñeres', 'Corigos', 'Santa Ana', 'Cabañaquinta', 'Levinco', 'Collanzo'];
ok(HOR.paradas.map((p) => p.h.nombre).join('|') === PARADAS.join('|'), 'el horario para en las nueve paradas, en orden: ' + HOR.paradas.map((p) => p.h.nombre).join(', '));
{
  let crece = true, a = -1, maxSalto = 0;
  for (let p = 0; p <= 1.00001; p += 0.0005) { const r = HOR.en(p); if (r.km < a - 1e-9) crece = false; if (a >= 0) maxSalto = Math.max(maxSalto, r.km - a); a = r.km; }
  const ultima = HOR.en(0.999);
  const paradaMed = HOR.tramos.filter((t) => t.tipo === 'parada').map((t) => HOR.en((t.p0 + t.p1) / 2));
  const ida = [3.2, 8.0, 15.5].map((km) => Math.abs(HOR.en(HOR.pDe(km)).km - km));
  ok(crece && HOR.en(0).km === 0 && HOR.en(0).parada === 0 && Math.abs(ultima.km - (ESC.kmFinal - 0.006)) < 1e-9 && ultima.final > 0.9 && maxSalto < 0.06,
    `el scroll lleva el tren de km 0 a ${coma(ultima.km, 3)} (la cabeza a 6 m del tope) sin retroceder; salto máximo en un paso de 0,0005: ${(maxSalto * 1000).toFixed(0)} m`);
  ok(paradaMed.every((r, i) => r.parada === i && r.marcha === 0) && ida.every((d) => d < 0.002), 'en cada parada el tren está quieto y pDe(km) es la inversa del horario (km 3,2 · 8,0 · 15,5)');
}
const he = L.hitoEn(VIA.hitos, 9.0);
ok(he.actual.nombre === 'Santa Ana' && he.siguiente.nombre === 'Cabañaquinta', `hitoEn(9,0) = ${he.actual.nombre} → siguiente parada ${he.siguiente.nombre}`);
{
  const muro = (x) => (x > 400 && x < 500 ? 300 : 0), caja = { x0: -1000, z0: -1000, x1: 1000, z1: 1000 }, o = new Uint8Array(20 * 20 * 4);
  L.sombraRelieve(muro, caja, 20, 20, 90, 20, o, 0, 20, 330);
  const en = (x, z) => o[(Math.floor((z + 1000) / 100) * 20 + Math.floor((x + 1000) / 100)) * 4];
  const a = en(-200, 0), b = en(250, 0), c = en(700, 0);
  L.sombraRelieve(muro, caja, 20, 20, 90, 80, o, 0, 20, 330); const d = en(250, 0);
  L.sombraRelieve(muro, caja, 20, 20, 270, 20, o, 0, 20, 330); const e = en(250, 0), f = en(700, 0);
  L.sombraRelieve(muro, caja, 20, 20, 90, -5, o, 0, 20, 330); const g = en(-200, 0);
  ok(a === 0 && b === 0 && c === 255 && d === 255 && e === 255 && f === 0 && g === 0, `sombra del relieve (muro de 300 m): sol bajo al este → sombra al oeste (${a}, ${b}) y luz al este (${c}); sol alto → luz (${d}); al oeste → al revés (${e}, ${f}); bajo el horizonte → oscuro (${g})`);
}

/* ---------- 2. datos ---------- */
console.log('2. datos');
const R_ = VIA.ruta, H_ = VIA.hitos;
ok(['casa', 'tope', 'estacionCollanzo', 'kmTotal', 'metrosCasaTope', 'ruta', 'hitos', 'servicio'].every((k) => k in VIA) && [CASA, TOPE].every((c) => ['lat', 'lon', 'cota'].every((k) => typeof c[k] === 'number') && typeof c.fuente === 'string' && c.fuente.length > 40)
  && ['lat', 'lon'].every((k) => typeof VIA.estacionCollanzo[k] === 'number') && ['hayTren', 'comprobado', 'fuente', 'nota'].every((k) => k in VIA.servicio),
  'lugar-via.json cumple el contrato: casa y tope {lat, lon, cota, fuente}, estacionCollanzo, kmTotal, metrosCasaTope, ruta, hitos, servicio {hayTren, comprobado, fuente, nota}');
const CTRA2 = [-5.565091, 43.125199];             // Catastro, dirección «CR GENERAL 2» de Collanzo (portal)
ok(CASA.catastro === '1481401TN9718S' && hav([CASA.lon, CASA.lat], CTRA2) < 15 && hav([CASA.lon, CASA.lat], [-5.5681448, 43.1225019]) > 300,
  `la casa: ${CASA.lat}, ${CASA.lon} (${CASA.cota} m), Catastro ${CASA.catastro}, a ${hav([CASA.lon, CASA.lat], CTRA2).toFixed(0)} m del portal de «CR GENERAL 2»; el GPS de Turismo queda a ${hav([CASA.lon, CASA.lat], [-5.5681448, 43.1225019]).toFixed(0)} m (no vale)`);
const dCT = hav([CASA.lon, CASA.lat], [TOPE.lon, TOPE.lat]);
ok(Math.abs(dCT - VIA.metrosCasaTope) <= 1 && VIA.metrosCasaTope > 150 && VIA.metrosCasaTope < 250 && VIA.metrosCasaTopeAPie > VIA.metrosCasaTope, `metrosCasaTope medido: ${VIA.metrosCasaTope} m en línea recta (comprobado: ${dCT.toFixed(1)}); a pie por las calles, ${VIA.metrosCasaTopeAPie} m`);
ok(hav([TOPE.lon, TOPE.lat], [-5.5662452, 43.1236792]) < 0.5 && hav([VIA.estacionCollanzo.lon, VIA.estacionCollanzo.lat], [-5.5663237, 43.1240772]) < 0.5, 'el tope es el nodo 4263225193 de OSM y la estación, el 30550675');
ok(R_.length >= 300 && R_.length <= 600 && R_.every((p) => p.length === 4 && p.every(Number.isFinite)), `ruta: ${R_.length} puntos [lon, lat, cota, km]`);
let suma = 0, crece = true, saltoMax = 0, pend = 0;
for (let i = 1; i < R_.length; i++) { const d = hav(R_[i - 1], R_[i]); suma += d; saltoMax = Math.max(saltoMax, d); if (R_[i][3] <= R_[i - 1][3]) crece = false; if (d > 30) pend = Math.max(pend, Math.abs(R_[i][2] - R_[i - 1][2]) / d * 1000); }
ok(crece && R_[0][3] === 0 && Math.abs(R_[R_.length - 1][3] - VIA.kmTotal) < 0.006, `km crecientes de 0 a ${R_[R_.length - 1][3]} (kmTotal ${VIA.kmTotal})`);
ok(Math.abs(suma / 1000 - VIA.kmTotal) / VIA.kmTotal < 0.003 && saltoMax < 81, `la suma de la ruta adelgazada da ${(suma / 1000).toFixed(3)} km; tramo más largo ${saltoMax.toFixed(1)} m`);
ok(hav(R_[0], [-5.7419088, 43.1706329]) < 3 && hav(R_[R_.length - 1], [TOPE.lon, TOPE.lat]) < 2, 'la ruta va de la parada de Moreda (nodo 30550977) al tope de vía');
ok(pend < 30 && VIA.tramo.cotaSalida < 300 && VIA.tramo.cotaLlegada > 510, `perfil de vía de tren: de ${VIA.tramo.cotaSalida} a ${VIA.tramo.cotaLlegada} m, pendiente máxima ${pend.toFixed(0)} ‰ entre puntos`);
const TIPOS = ['estacion', 'apeadero', 'tunel', 'puente', 'pueblo', 'tope'];
const par = H_.filter((h) => h.tipo === 'estacion' || h.tipo === 'apeadero');
ok(H_.every((h, i) => !i || h.km >= H_[i - 1].km) && H_.every((h) => h.nombre && TIPOS.includes(h.tipo) && [h.km, h.lat, h.lon, h.cota].every(Number.isFinite) && /^(node|way)\/\d+/.test(h.osm || '')),
  `${H_.length} hitos en orden, cada uno con su elemento de OSM: ` + H_.map((h) => `${h.nombre} ${coma(h.km, 1)}`).join(' · '));
ok(par.map((h) => h.nombre).join('|') === PARADAS.join('|') && par.filter((h) => h.tipo === 'estacion').map((h) => h.nombre).join('|') === 'Moreda|Piñeres|Cabañaquinta|Collanzo',
  'las paradas son las de la línea C8 entre Moreda y Collanzo (Wikipedia «Línea C-8 (Cercanías Asturias)» da las mismas); estaciones: Moreda, Piñeres, Cabañaquinta, Collanzo');
ok(H_.filter((h) => h.tipo === 'tunel').length === 3 && H_.some((h) => h.tipo === 'puente' && /río Aller/.test(h.nombre)) && H_[H_.length - 1].tipo === 'tope' && H_.filter((h) => h.tipo === 'pueblo').length >= 6,
  `obras y pueblos: ${H_.filter((h) => h.tipo === 'tunel').map((h) => h.nombre).join(', ')}; ${H_.find((h) => h.tipo === 'puente').nombre}; ${H_.filter((h) => h.tipo === 'pueblo').length} pueblos junto a la vía; el último hito, el tope`);
const cotaR = L.lineal(R_.map((p) => p[3]), R_.map((p) => p[2]));
ok(H_.filter((h) => h.tipo !== 'pueblo').every((h) => Math.abs(cotaR(h.km) - h.cota) < 1.5), 'la cota de cada parada y obra es la de la vía en su km');
ok(VIA.servicio.hayTren === true && /^\d{4}-\d\d-\d\d$/.test(VIA.servicio.comprobado) && /Renfe/.test(VIA.servicio.fuente) && /05389/.test(VIA.servicio.fuente), `servicio: hay tren (${VIA.servicio.linea}), comprobado el ${VIA.servicio.comprobado} en el horario oficial de Renfe (GTFS)`);
ok(Math.abs(ESC.kmFinal - R_[R_.length - 1][3]) < 1e-3 && ESC.hitos.length === H_.length && ESC.hitos.every((h, i) => h.km === H_[i].km && h.nombre === H_[i].nombre), 'la escena lleva los mismos hitos y km que lugar-via.json');
const CAMJ = ESC.camara;
ok(CAMJ.pos.length === CAMJ.mira.length && CAMJ.pos.length > 1500 && CAMJ.pos.concat(CAMJ.mira).every((v) => v.every(Number.isFinite)) && ESC.final.length >= 3 && ESC.final.every((k) => k.pos.concat(k.mira).every(Number.isFinite)),
  `cámara: ${CAMJ.pos.length} muestras (cada ${CAMJ.paso * 1000} m) detrás del tren y ${ESC.final.length} claves para el final`);
ok(ESC.casa.catastro === CASA.catastro && ESC.casa.pisos >= 4 && Math.abs(((ESC.casa.rumboCara - 225 + 540) % 360) - 180) < 30 && ESC.casa.ancho < ESC.casa.fondo, `el edificio en la escena: ${ESC.casa.ancho.toFixed(1)} × ${ESC.casa.fondo.toFixed(1)} m, la cara de las tres columnas de ventanas (la corta) mira al suroeste, al río (rumbo ${ESC.casa.rumboCara}°); el hastial, al noroeste`);
const dir = path.join(RAIZ, 'img/lugar'), hay = new Set(fs.readdirSync(dir)), pide = new Set();
Object.values(ESC.rasters).forEach((r) => pide.add(r.archivo));
[ESC.atlas.via5.archivo, ESC.atlas.via10.archivo, ESC.orto.lejos.archivo].forEach((a) => pide.add(a));
[ESC.orto.base, ESC.orto.casa, ESC.mapa, ...ESC.orto.bloques.filter((b) => b.archivos)].forEach((o) => Object.values(o.archivos).forEach((a) => pide.add(a)));
ok([...pide].every((a) => hay.has(a)) && [...hay].every((a) => pide.has(a)), `img/lugar: ${hay.size} ficheros, todos usados y ninguno de más` + ([...hay].filter((a) => !pide.has(a)).length ? ' · SOBRAN ' + [...hay].filter((a) => !pide.has(a)).join(', ') : '') + ([...pide].filter((a) => !hay.has(a)).length ? ' · FALTAN ' + [...pide].filter((a) => !hay.has(a)).join(', ') : ''));
const dimPng = (f) => { const b = fs.readFileSync(path.join(dir, f)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
ok(Object.values(ESC.rasters).every((r) => { const d = dimPng(r.archivo); return d[0] === r.w && d[1] === r.h; }) && ['via5', 'via10'].every((k) => { const d = dimPng(ESC.atlas[k].archivo); return d[0] === ESC.atlas[k].w && d[1] === ESC.atlas[k].h; }), 'tamaño de los PNG de alturas y de los atlas = el del JSON');
const mb = (fs_) => fs_.reduce((s, f) => s + fs.statSync(path.join(RAIZ, f)).size, 0) / 1048576;
const R3 = ESC.rasters, img = (a) => 'img/lugar/' + a, bl = ESC.orto.bloques.filter((b) => b.archivos);
const comun = ['data/lugar-via.json', 'data/lugar-escena.json', 'vendor/three-0.160.0.module.min.js', 'js/lugar/escena.js', img(R3.lejos.archivo), img(ESC.orto.lejos.archivo)];
const todo = (cal, extra) => comun.concat(extra.map(img), [img(ESC.orto.base.archivos[cal]), img(ESC.orto.casa.archivos[cal])], bl.map((b) => img(b.archivos[cal])));
const pAlta = mb(todo('alta', [R3.valle.archivo, ESC.atlas.via5.archivo])), pBaja = mb(todo('baja', [R3.valle40.archivo, ESC.atlas.via10.archivo]));
const pIni = mb(comun.concat([img(R3.valle.archivo), img(ESC.atlas.via5.archivo), img(ESC.orto.base.archivos.alta)]));
const pB = mb(['data/lugar-via.json', 'data/lugar-escena.json', img(ESC.mapa.archivos.alta), 'js/lugar.js', 'css/lugar.css']);
ok(pAlta < 9 && pBaja < 4 && pB < 1.3, `pesos: 3D escritorio ${pAlta.toFixed(2)} MB si se recorre entero (${pIni.toFixed(2)} MB antes de enseñarse; el resto, según avanza), 3D móvil ${pBaja.toFixed(2)} MB, plan B ${(pB * 1024).toFixed(0)} KB (con js y css) · img/lugar ${mb([...hay].map(img)).toFixed(2)} MB`);

if (process.argv.includes('--sin-navegador')) { console.log(`\n${bien} bien, ${fallos} mal (sin navegador)`); process.exit(fallos ? 1 : 0); }

/* ---------- 3. plan B en el navegador, sin WebGL ---------- */
console.log('3. plan B en Chromium sin WebGL');
if (process.platform === 'win32' && !process.argv.includes('--aunque-haya-otra')) {
  const t = execSync('tasklist /FI "IMAGENAME eq chrome-headless-shell.exe" /NH', { encoding: 'utf8' });
  if (/chrome-headless-shell/i.test(t)) { console.log('  Hay otra prueba de Playwright en marcha (chrome-headless-shell.exe). Espera a que acabe y vuelve a lanzar.'); process.exit(2); }
}
const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const { chromium } = require('playwright');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise((z) => srv.listen(PUERTO, z));
const URLP = `http://localhost:${PUERTO}/scripts/lugar-prueba.html`;
const browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-webgl', '--disable-gpu'] });
const errDe = (page, lista) => {
  page.on('pageerror', (e) => lista.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /Lugar/.test(m.text()))) lista.push(m.text()); });
  page.on('requestfailed', (q) => lista.push('falla ' + q.url()));
};
try {
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    const ctxB = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await ctxB.newPage();
    const errores = []; errDe(page, errores);
    let pidioThree = false; page.on('request', (q) => { if (/three-0\.160|lugar\/escena\.js/.test(q.url())) pidioThree = true; });
    await page.goto(URLP + '?hora=10:30&fecha=2026-11-27');
    await page.waitForFunction(() => document.querySelector('[data-modulo="lugar"]').dataset.montado === '1');
    await page.locator('#lugar').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelectorAll('.lugar__mapa-parada').length > 3 && document.querySelector('[data-l="lectura"]').textContent.length > 5, null, { timeout: 8000 });
    await page.waitForFunction(() => new Promise((z) => { const im = new Image(); im.onload = () => z(true); im.onerror = () => z(false); im.src = document.querySelector('.lugar__mapa-svg image').getAttribute('href'); }));
    const r = await page.evaluate(() => {
      const el = document.querySelector('[data-modulo="lugar"]'), marco = el.querySelector('.lugar__mapa-marco'), sv = marco.querySelector('svg');
      return {
        modo: el.dataset.modo, pista: getComputedStyle(el.querySelector('.lugar__pista')).display !== 'none', lienzo: !!el.querySelector('canvas.lugar__lienzo'),
        paradas: [...el.querySelectorAll('.lugar__mapa-parada text')].map((t) => t.textContent), casa: el.querySelector('.lugar__mapa-casa text').textContent, tope: !!el.querySelector('.lugar__mapa-tope'),
        via: el.querySelector('.lugar__mapa-via').getTotalLength(), vb: sv.getAttribute('viewBox').split(' ').map(Number), marcoW: marco.clientWidth, marcoH: marco.clientHeight,
        cifras: [...el.querySelectorAll('.lugar__cifras p')].map((p) => p.textContent), lista: [...el.querySelectorAll('.lugar__lista li b')].map((x) => x.textContent),
        lectura: el.querySelector('[data-l="lectura"]').textContent, pie: el.querySelector('[data-l="perfilPie"]').textContent, cielo: el.querySelector('[data-l="cielo2d"]').textContent,
        servicio: el.querySelector('[data-l="servicio"]').textContent, obras: el.querySelectorAll('.lugar__perfil-obra').length,
        boton: !el.querySelector('[data-l="a3d"]').hidden, anchoDoc: document.documentElement.scrollWidth, anchoVista: innerWidth,
        fuente: el.querySelector('.lugar__fuente').textContent,
      };
    });
    console.log(`   ${w}×${h}`);
    ok(r.modo === 'plano' && !r.pista && !r.lienzo && !pidioThree, 'plan B, sin pista, sin lienzo y sin pedir Three.js ni la escena (no se pinta WebGL)');
    ok(r.paradas.join('|') === PARADAS.join('|') && r.casa === 'La Estación' && r.tope && r.via > 1000, `el mapa (foto aérea con relieve, ${r.marcoW}×${r.marcoH} px) lleva la vía, las ${r.paradas.length} paradas, la casa y el tope`);
    if (w === 1280) ok(r.vb[2] === ESC.mapa.w && Math.abs(r.marcoW / r.marcoH - ESC.mapa.w / ESC.mapa.h) < 0.02, `en escritorio se ve el valle entero (viewBox ${r.vb.map(Math.round).join(' ')})`);
    else ok(r.vb[2] < ESC.mapa.w * 0.5 && r.vb[0] === 0 && Math.abs(r.vb[2] / r.vb[3] - r.marcoW / r.marcoH) < 0.02, `en el móvil el mapa es una ventana de ${Math.round(r.vb[2])} de ${ESC.mapa.w} px que sigue al tren (empieza en Moreda)`);
    ok(r.cifras[0].startsWith(coma(VIA.kmTotal)) && r.cifras[1].startsWith('9') && r.cifras[2].includes(VIA.tramo.cotaSalida + ' → ' + VIA.tramo.cotaLlegada) && r.cifras[3].startsWith(String(VIA.metrosCasaTope)), 'cifras: ' + r.cifras.join(' | '));
    ok(r.lista.join('|') === PARADAS.join('|') && r.obras === 4, 'la lista de paradas en su orden; el perfil marca los 3 túneles y el puente');
    ok(r.lectura === 'km 0,00 · 291 m · en Moreda (estación)' && /exageradas ×\d+/.test(r.pie), `lectura inicial: «${r.lectura}»; pie del perfil: «${r.pie}»`);
    ok(/^A las 10:30: el sol está al sureste/.test(r.cielo), 'el cielo de ?fecha=2026-11-27&hora=10:30: ' + r.cielo.slice(0, 70));
    ok(/C8 de Cercanías llega hasta Collanzo/.test(r.servicio), 'servicio: ' + r.servicio);
    ok(/Instituto Geográfico Nacional \(CC BY 4\.0\)/.test(r.fuente) && /OpenStreetMap/.test(r.fuente) && /Catastro/.test(r.fuente), 'créditos a la vista: IGN (CC BY 4.0), OpenStreetMap y Catastro');
    ok(!r.boton, 'sin botón 3D (navegador automatizado y movimiento reducido)');
    ok(r.anchoDoc <= r.anchoVista, `sin scroll horizontal de página (${r.anchoDoc} ≤ ${r.anchoVista})`);
    const r2 = await page.evaluate(() => {
      const rg = document.querySelector('[data-l="regla"]'), lee = () => document.querySelector('[data-l="lectura"]').textContent, vb = () => document.querySelector('.lugar__mapa-svg').getAttribute('viewBox');
      rg.value = '2.3'; rg.dispatchEvent(new Event('input', { bubbles: true })); const a = lee();
      rg.value = '9.5'; rg.dispatchEvent(new Event('input', { bubbles: true })); const b = lee(), vb1 = vb();
      rg.value = '14.15'; rg.dispatchEvent(new Event('input', { bubbles: true })); const pu = lee();
      rg.value = rg.max; rg.dispatchEvent(new Event('input', { bubbles: true })); const fin = lee(), vb2 = vb();
      document.querySelector('.lugar__lista li:nth-child(7) button').click();
      const act = document.querySelector('.lugar__lista li.es-actual b').textContent;
      return { a, b, pu, fin, c: lee(), act, max: rg.max, valor: rg.value, vb1, vb2 };
    });
    ok(/^km 2,30 · 31\d m · dentro del túnel de 110 m, entre L'Oyanco y San Antonio, a 2,0 km de San Antonio$/.test(r2.a) && /^km 9,50 · 4\d\d m · entre Santa Ana y Cabañaquinta, a 1,0 km de Cabañaquinta$/.test(r2.b) && /en el puente sobre el río Aller/.test(r2.pu) && /^km 17,36 · 51\d m · en el tope de vía de Collanzo, a \d+ m de la casa$/.test(r2.fin),
      `la regla: «${r2.a}» · «${r2.b}» · «${r2.pu}» · «${r2.fin}»`);
    ok(r2.act === 'Cabañaquinta' && /en Cabañaquinta \(estación\)$/.test(r2.c) && Math.abs(+r2.max - VIA.kmTotal) < 0.01 && (w === 1280 ? r2.vb1 === r2.vb2 : r2.vb1 !== r2.vb2), `pulsar una parada de la lista lleva la regla a su km: «${r2.c}»` + (w < 800 ? '; la ventana del mapa se mueve con el tren' : ''));
    if (w === 1280) {
      const co = await page.evaluate(async () => {
        const m = await (await fetch('../data/lugar-escena.json')).json(), v = await (await fetch('../data/lugar-via.json')).json();
        const dec = async (archivo) => {
          const b = await (await fetch('../img/lugar/' + archivo)).blob();
          const bmp = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
          const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
          const g = c.getContext('2d'); g.drawImage(bmp, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
          return { w: c.width, h: c.height, data: Float32Array.from({ length: c.width * c.height }, (_, i) => (d[i * 4] * 256 + d[i * 4 + 1]) / 10 - 100), b: Uint8Array.from({ length: c.width * c.height }, (_, i) => d[i * 4 + 2]) };
        };
        const U = window.Estacion.lugar, rv = Object.assign({}, m.rasters.valle, await dec(m.rasters.valle.archivo)), hv = U.muestreador(rv), dv = U.muestreador(rv, rv.b);
        const at = await dec(m.atlas.via5.archivo), A = m.atlas.via5, CJ = m.caja, NTX = Math.round((CJ.x1 - CJ.x0) / m.tesela);
        const slot = {}; m.atlas.teselas.forEach((t, k) => { slot[t[1] * NTX + t[0]] = k; });
        const fino = (x, z) => { const i = Math.floor((x - CJ.x0) / 250), j = Math.floor((z - CJ.z0) / 250), k = slot[j * NTX + i]; if (k === undefined) return NaN;
          const u = Math.round((x - CJ.x0 - i * 250) / A.paso), w = Math.round((z - CJ.z0 - j * 250) / A.paso); return at.data[(Math.floor(k / A.cols) * A.n + w) * at.w + (k % A.cols) * A.n + u]; };
        const loc = (lat, lon) => [(lon - m.lon) * m.kx, (m.lat - lat) * m.kz];
        let peor = 0, distMax = 0;
        v.hitos.filter((h) => h.tipo !== 'pueblo').forEach((h) => { const [x, z] = loc(h.lat, h.lon); peor = Math.max(peor, Math.abs(fino(x, z) - h.cota)); distMax = Math.max(distMax, dv(x, z) * 4); });
        const [cx, cz] = loc(v.casa.lat, v.casa.lon);
        return { casa5: fino(cx, cz), casa20: hv(cx, cz), peor, distMax };
      });
      ok(Math.abs(co.casa5 - CASA.cota) < 4 && Math.abs(co.casa20 - CASA.cota) < 8, `la casa en los PNG del 3D: ${co.casa5.toFixed(1)} m (atlas a 5 m) / ${co.casa20.toFixed(1)} m (valle a 20 m); JSON ${CASA.cota} m`);
      ok(co.peor < 8 && co.distMax < 30, `las paradas y obras caen junto a la vía en el relieve fino (peor diferencia con la cota de la vía ${co.peor.toFixed(1)} m: taludes y puentes) y la distancia a la vía guardada en el PNG es < 30 m (${co.distMax.toFixed(0)})`);
      const rep = await page.evaluate(() => { window.__lugar.destruir(); const el = document.querySelector('[data-modulo="lugar"]'); return { resp: !!el.querySelector('.respaldo'), clase: el.classList.contains('lugar-mod'), modo: el.dataset.modo }; });
      ok(rep.resp && !rep.clase && rep.modo === undefined, 'destruir() repone el HTML de respaldo');
    }
    ok(errores.length === 0, 'sin errores en consola' + (errores.length ? ': ' + errores.join(' | ') : ''));
    await ctxB.close();
  }
  // sin datos (el JSON no llega): se queda el respaldo de Web
  {
    const ctxN = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    await ctxN.route('**/data/lugar-via.json*', (q) => q.abort());
    const pg = await ctxN.newPage();
    await pg.goto(URLP); await pg.waitForFunction(() => document.querySelector('[data-modulo="lugar"]').dataset.montado === '1');
    await pg.waitForFunction(() => document.querySelector('.lugar--sin-datos'), null, { timeout: 5000 }).catch(() => {});
    const sn = await pg.evaluate(() => ({ cls: !!document.querySelector('.lugar--sin-datos'), resp: !!document.querySelector('[data-modulo="lugar"] .respaldo'), mapa: !!document.querySelector('.lugar__mapa') }));
    ok(sn.cls && sn.resp && !sn.mapa, 'si no llegan los datos, se queda el respaldo de Web (no se pinta un mapa vacío)');
    await pg.evaluate(() => window.__lugar.destruir());
    await ctxN.close();
  }

  /* ---------- 4. la escena 3D se construye y se recorre, SIN WebGL ----------
     Three.js real, con un WebGLRenderer falso que no pinta (solo cuenta triángulos y mira que no haya NaN).
     Los shaders (GLSL) NO se compilan aquí: eso solo se ve en el Chrome de Álvaro. */
  console.log('4. escena 3D con renderizador falso (no pinta)');
  const ENVOLTORIO = `import * as T from '/vendor/three-0.160.0.module.min.js?real';
export * from '/vendor/three-0.160.0.module.min.js?real';
export class WebGLRenderer {
  constructor(o) { this.domElement = o.canvas; this.shadowMap = { enabled: false, type: 0, autoUpdate: true, needsUpdate: false };
    this.capabilities = { getMaxAnisotropy: () => 8 }; this.info = { render: { triangles: 0, calls: 0 } }; this._pr = 1; window.__pintadas = 0; }
  setPixelRatio(v) { this._pr = v; } getPixelRatio() { return this._pr; } setSize() {} compile() {}
  render(esc, cam) {
    window.__pintadas++; let tri = 0, calls = 0;
    esc.updateMatrixWorld();
    const fr = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    esc.traverse((o) => { if ((o.isMesh || o.isPoints || o.isSprite) && o.visible && o.geometry) {
      let vis = true; for (let p = o.parent; p; p = p.parent) if (!p.visible) vis = false; if (!vis) return;
      const g = o.geometry; if (o.frustumCulled && g.boundingSphere && !o.isSprite) { const s = g.boundingSphere.clone().applyMatrix4(o.matrixWorld); if (!fr.intersectsSphere(s)) return; }
      calls++; let n = g.index ? g.index.count : g.attributes.position.count;
      if (g.drawRange && Number.isFinite(g.drawRange.count)) n = Math.min(n, g.drawRange.count); tri += n / 3;
      for (const k of ['position', 'normal', 'uv']) { const pa = g.attributes[k] && g.attributes[k].array; if (pa && !window.__nan) { for (let i = 0; i < pa.length; i += 53) if (!Number.isFinite(pa[i])) { window.__nan = (o.name || o.type) + ' ' + k + ' ' + i; break; } } }
      if (g.index && !window.__nan) { const ia = g.index.array, np = g.attributes.position.count; for (let i = 0; i < ia.length; i += 31) if (!(ia[i] < np)) { window.__nan = (o.name || o.type) + ' índice fuera ' + i; break; } } } });
    this.info.render.triangles = tri; this.info.render.calls = calls;
    if (![cam.position.x, cam.position.y, cam.position.z, cam.quaternion.x, cam.quaternion.w].every(Number.isFinite)) throw new Error('cámara con NaN');
  }
  dispose() {} forceContextLoss() {}
}`;
  const fuerza3d = async (ctxB) => {
    await ctxB.route((u) => u.pathname.endsWith('/vendor/three-0.160.0.module.min.js') && !u.search.includes('real'),
      (q) => q.fulfill({ status: 200, contentType: 'text/javascript', body: ENVOLTORIO }));
  };
  const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  await fuerza3d(ctx3);
  const page = await ctx3.newPage();
  const errores = []; errDe(page, errores);
  const pedidas3 = []; page.on('request', (q) => { if (/img\/lugar\//.test(q.url())) pedidas3.push(q.url().split('/').pop().split('?')[0]); });
  await page.goto(URLP + '?lugar=3d&hora=13:30&fecha=2026-06-21');
  await page.locator('#lugar').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => window.__lugar && window.__lugar.estado().t3 && window.__pintadas > 0 && window.__lugar.estado().cargado, null, { timeout: 90000 });
  const irP = async (pp) => {
    await page.evaluate((pp) => { const pista = document.querySelector('.lugar__pista'), e = document.querySelector('.lugar__escenario'); const y0 = pista.getBoundingClientRect().top + scrollY; scrollTo(0, y0 + pp * (pista.offsetHeight - e.offsetHeight)); }, pp);
    await page.waitForFunction((pp) => { const t = window.__lugar.estado().t3; return t && Math.abs(t.pVis - pp) < 0.0008; }, pp, { timeout: 30000 });
    await page.waitForFunction(() => new Promise((z) => requestAnimationFrame(() => requestAnimationFrame(() => z(true)))));
  };
  const lee3 = () => page.evaluate(() => ({ tipo: document.querySelector('[data-l="cartel"]').dataset.tipo, cTipo: document.querySelector('[data-l="cartelTipo"]').textContent, cNom: document.querySelector('[data-l="cartelNombre"]').textContent,
    km: document.querySelector('[data-l="km"]').textContent, sig: document.querySelector('[data-l="sig"]').textContent, rot: [...document.querySelectorAll('.lugar__rotulo.es-visible b')].map((b) => b.textContent),
    t: window.__lugar.estado().t3, tren: document.querySelector('[data-l="tren"]').style.left, actual: [...document.querySelectorAll('.lugar__tira-paradas li.es-actual .lugar__tira-n')].map((x) => x.textContent) }));
  await irP(0);
  const e0 = await page.evaluate(() => ({ est: window.__lugar.estado(), modo: document.querySelector('[data-modulo="lugar"]').dataset.modo, nan: window.__nan || null,
    listo: document.querySelector('.lugar__escenario').classList.contains('lugar--listo'), cielo: document.querySelector('[data-l="cielo3d"]').textContent,
    sticky: getComputedStyle(document.querySelector('.lugar__escenario')).position, pista: document.querySelector('.lugar__pista').offsetHeight / innerHeight, tira: document.querySelectorAll('.lugar__tira-paradas button').length }));
  ok(e0.modo === '3d' && e0.listo && e0.sticky === 'sticky' && e0.pista > 6, `modo 3D montado; el escenario se queda pegado en una pista de ${e0.pista.toFixed(1)} pantallas y se enseña al llegar las texturas y la sombra`);
  ok(!e0.nan, 'ninguna geometría ni índice con NaN o fuera de rango' + (e0.nan ? ': ' + e0.nan : ''));
  const t0 = e0.est.t3;
  console.log('       triángulos a la vista', Math.round(t0.triangulos), '(en la escena', Math.round(t0.trianglesEscena) + ') · llamadas', t0.llamadas, '· piezas de la casa', t0.piezasCasa, '· vecinos', t0.vecinos, '· relieves finos', t0.finas);
  const des = await page.evaluate(() => window.__lugar._t3().desglose());
  console.log('       a la vista, por piezas (miles de triángulos):', Object.entries(des).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => k + ' ' + Math.round(v / 1000)).join(' · '));
  ok(t0.triangulos > 60000 && t0.triangulos < 500000 && t0.llamadas < 140, 'triángulos y llamadas de dibujo a la vista en un rango razonable');
  ok(t0.piezasCasa > 120 && t0.vecinos > 60, `el edificio azul lleva sus piezas (${t0.piezasCasa}) y Collanzo sus vecinos del Catastro y de OSM (${t0.vecinos})`);
  ok(/^A las 13:30: el sol está al (sureste|sur|suroeste), a 6\d°/.test(e0.cielo) && t0.sombras >= 1 && t0.sombraMedia > 0.7, `21-jun 13:30: ${e0.cielo} Relieve al sol: ${(t0.sombraMedia * 100).toFixed(0)} %`);
  const q0 = await lee3();
  ok(q0.tipo === 'estacion' && q0.cNom === 'Moreda' && q0.km === '0,0' && e0.tira === 9 && /Próxima: L'Oyanco, a 2,1 km/.test(q0.sig) && q0.actual[0] === 'Moreda', `p = 0: el tren espera en «${q0.cNom}» (${q0.cTipo}); ${q0.sig}; la tira lleva ${e0.tira} paradas`);
  const sh = await page.evaluate(() => window.__lugar._t3().shaders().map((s) => {
    const cuenta = (t, a, b) => t.split(a).length - t.split(b).length;
    return { clave: s.clave, uniformes: s.uniformes, inc: /#include/.test(s.v + s.f), llaves: cuenta(s.v, '{', '}') + cuenta(s.f, '{', '}'), parentesis: cuenta(s.v, '(', ')') + cuenta(s.f, '(', ')'),
      vMundoV: /varying vec3 vMundo;/.test(s.v) && /vMundo = \( modelMatrix \* mw_ \)\.xyz;/.test(s.v), relieve: /float factorRelieve = texture2D\( sRelieve, uvRelieve \)\.r;/.test(s.f) && /directLight\.color \*= factorRelieve;/.test(s.f),
      veces: s.f.split('directLight.color *= factorRelieve;').length - 1, cerca: /texelSuelo = mix\( texelSuelo, texelCerca, wCerca \);/.test(s.f), nieve: /nieveFuerza \* smoothstep/.test(s.f), dup: (s.f.match(/uniform sampler2D sRelieve;/g) || []).length };
  }));
  ok(sh.every((s) => !s.inc && s.llaves === 0 && s.parentesis === 0 && s.vMundoV && s.relieve && s.veces === 1 && s.dup === 1) && sh[0].cerca && sh[0].nieve && !sh[1].cerca && sh[1].nieve && !sh[2].nieve && sh[0].uniformes.includes('mapCerca') && sh.every((s) => s.uniformes.includes('sRelieve')),
    `shaders parcheados (${sh.map((s) => s.clave).join(', ')}): la sombra del relieve entra una vez en la luz direccional; el suelo funde la ortofoto de la casa y lleva el tinte y la nieve; las piezas, no; llaves y paréntesis cuadran (SIN compilar)`);
  const via3 = await page.evaluate(async () => {
    const t = window.__lugar._t3(), m = await (await fetch('../data/lugar-escena.json')).json(); let peor = 0, mal = 0;
    for (let i = 0; i < m.via.length; i += 5) { const c = m.via[i]; const tun = m.tramos.some((tr) => c[3] > tr.k0 - 0.02 && c[3] < tr.k1 + 0.02); if (tun) continue; const d = t.alturaMalla(c[0], c[1]) - t.altura(c[0], c[1]); peor = Math.max(peor, Math.abs(d)); if (!Number.isFinite(d)) mal++; }
    return { peor, mal };
  });
  ok(via3.mal === 0 && via3.peor < 2, `la malla fina sigue al MDT bajo la vía (peor diferencia ${via3.peor.toFixed(2)} m; la vía va 0,3 m por encima de la malla)`);
  // por el camino: en marcha, en las paradas, en un túnel, en el puente
  const pPar = (i) => { const t = HOR.tramos.filter((x) => x.tipo === 'parada')[i]; return (t.p0 + t.p1) / 2; };
  let hMin = 1e9, hMaxV = 0, finasMax = 0;
  for (const i of [2, 4, 6, 7]) {
    await irP(pPar(i));
    const q = await lee3();
    hMin = Math.min(hMin, q.t.hCam); hMaxV = Math.max(hMaxV, q.t.hCam); finasMax = Math.max(finasMax, q.t.finas);
    const kmP = HOR.paradas[i].km, d0 = ESC.via.reduce((b, c) => Math.min(b, Math.hypot(c[0] - q.t.tren[0].x, c[1] - q.t.tren[0].z)), 1e9);
    ok(q.tipo === (i === 3 || i === 6 ? 'estacion' : 'apeadero') && q.cNom === PARADAS[i] && q.km === coma(kmP) && q.actual[0] === PARADAS[i] && q.t.tren.every((c) => c.visible) && d0 < 3 && Math.abs(parseFloat(q.tren) - kmP / ESC.kmFinal * 100) < 0.4,
      `parada ${i + 1}: «${q.cNom}» (${q.cTipo}) km ${q.km} · ${q.sig} · el tren sobre la vía (${d0.toFixed(1)} m) · cámara a ${q.t.hCam.toFixed(0)} m del suelo · rótulos: ${q.rot.join(' · ') || '(ninguno)'}`);
  }
  {
    const t = HOR.tramos.find((x) => x.tipo === 'marcha' && x.km0 < 9.6 && x.km1 > 9.6);
    await irP(t.p0 + (t.p1 - t.p0) * 0.5);
    const q = await lee3();
    hMin = Math.min(hMin, q.t.hCam); hMaxV = Math.max(hMaxV, q.t.hCam);
    ok(q.tipo === 'marcha' && q.cNom === 'Hacia Cabañaquinta' && /Saliendo de Santa Ana/.test(q.cTipo) && /faltan/.test(q.sig), `en marcha: «${q.cTipo} · ${q.cNom}» · ${q.sig} · km ${q.km}`);
  }
  {
    const tun = ESC.tramos.find((x) => x.tipo === 'tunel' && x.k1 - x.k0 > 0.1);
    await irP(HOR.pDe(tun.k0 + 0.07));
    const q = await lee3();
    hMin = Math.min(hMin, q.t.hCam);
    ok(!q.t.tren[0].visible && q.t.hCam > 10, `en el túnel (km ${coma(tun.k0, 2)}–${coma(tun.k1, 2)}) el coche de cabeza no se ve y la cámara pasa por encima del monte (${q.t.hCam.toFixed(0)} m sobre el suelo)`);
    const pu = ESC.tramos.find((x) => x.tipo === 'puente');
    await irP(HOR.pDe((pu.k0 + pu.k1) / 2 + 0.02));
    const qp = await lee3();
    const yv = await page.evaluate((k) => window.__lugar._t3().yVia(k), (pu.k0 + pu.k1) / 2);
    await irP(HOR.pDe(pu.k0 - 0.08));
    const qa = await lee3();
    ok(qp.t.tren[0].visible && Math.abs(qp.t.tren[0].y - yv) < 2 && qa.rot.some((r) => /Puente sobre el río Aller/.test(r)), `en el puente el tren va a la cota de la vía (${qp.t.tren[0].y.toFixed(1)} m; vía ${yv.toFixed(1)}); al acercarse se rotula: ${qa.rot.join(' · ')}`);
  }
  ok(hMin > 8 && hMaxV < 140 && finasMax >= 2, `detrás del tren la cámara va entre ${hMin.toFixed(0)} y ${hMaxV.toFixed(0)} m del suelo; el relieve fino se construye al acercarse (${finasMax} bloques)`);
  // el final: el tren en el tope, la cámara gira y baja a la orilla delante del edificio azul
  await irP(FIN - 0.004);
  const qc = await lee3();
  ok(qc.tipo === 'estacion' && qc.cNom === 'Collanzo' && qc.cTipo === 'Estación término' && /se acaba la vía/.test(qc.sig) && qc.rot.includes('Tope de vía'), `en Collanzo: «${qc.cNom}» (${qc.cTipo}) · ${qc.sig} · rótulos: ${qc.rot.join(' · ')}`);
  await irP(0.96);
  const qm = await lee3();
  ok(qm.rot.includes('La Estación') && qm.tipo === 'casa', 'girando hacia la casa: el rótulo «La Estación» y el cartel «' + qm.cTipo + ' · ' + qm.cNom + '»');
  await irP(1);
  const qf = await lee3();
  const vf = await page.evaluate(() => { const t = window.__lugar._t3(), c = t.camara, cs = t.casa, v = c.getWorldDirection(new c.position.constructor()), d = cs.position.clone().sub(c.position); d.y += 8; return { ang: v.angleTo(d.normalize()) * 180 / Math.PI, dist: Math.hypot(cs.position.x - c.position.x, cs.position.z - c.position.z) }; });
  ok(qf.t.final && qf.t.hCam > 1 && qf.t.hCam < 6 && vf.dist > 30 && vf.dist < 70 && vf.ang < 12 && qf.km === coma(ESC.kmFinal - 0.006),
    `p = 1: la cámara en la orilla del Aller a ${vf.dist.toFixed(0)} m del edificio azul, a ${qf.t.hCam.toFixed(1)} m del suelo, mirándolo (desvío ${vf.ang.toFixed(1)}°); el tren se queda en el tope; ${qf.t.bloques} bloques de ortofoto cargados por el camino`);
  // la luz
  const luz = async (iso) => page.evaluate(async (iso) => {
    const t = window.__lugar._t3(), antes = window.__lugar.estado().t3.sombras; t.luces(new Date(iso));
    await new Promise((z) => { const f = () => (window.__lugar.estado().t3.sombras > antes ? z() : setTimeout(f, 50)); f(); });
    const e = window.__lugar.estado().t3; return { media: e.sombraMedia, sol: e.sol, noche: e.noche };
  }, iso);
  const tarde = await luz('2026-12-21T15:20:00Z'), nocheL = await luz('2026-12-21T23:00:00Z');
  ok(tarde.media < 0.75 && tarde.media > 0.02 && tarde.sol.altura > 2 && tarde.sol.altura < 12 && tarde.media < t0.sombraMedia, `21-dic 16:20: sol a ${tarde.sol.altura.toFixed(1)}° al ${tarde.sol.azimut.toFixed(0)}°; el relieve deja al sol el ${(tarde.media * 100).toFixed(0)} % de la escena (el 21-jun a las 13:30, ${(t0.sombraMedia * 100).toFixed(0)} %)`);
  ok(nocheL.noche === 1 && nocheL.sol.altura < -40, `21-dic 00:00: noche (${nocheL.noche}); la sombra del relieve pasa a ser la de la luna (${(nocheL.media * 100).toFixed(0)} % alumbrado)`);
  // la estación del año que elige la portada (evento de Web): ilustrativo
  const tin = await page.evaluate(async () => {
    const r = {};
    for (const e of ['invierno', 'otono', 'verano']) {
      document.dispatchEvent(new CustomEvent('estacion:cambio', { detail: { estacion: e } }));
      const s = window.__lugar.estado(); r[e] = { tinte: s.t3.tinte, nieve: s.t3.nieve, niebla: s.t3.niebla, dataset: document.querySelector('[data-modulo="lugar"]').dataset.estacion };
    }
    return r;
  });
  ok(tin.invierno.tinte === 'invierno' && tin.invierno.nieve > 0.5 && tin.otono.niebla > tin.verano.niebla && tin.verano.nieve === 0 && tin.otono.dataset === 'otono',
    `estacion:cambio tiñe la escena: invierno con nieve en las cumbres (${tin.invierno.nieve}), otoño con más niebla (${(tin.otono.niebla * 1e5).toFixed(2)} frente a ${(tin.verano.niebla * 1e5).toFixed(2)} en verano)`);
  await irP(0.3);
  const salto = await page.evaluate(() => { const b = document.querySelector('[data-l="saltar"]'); b.focus(); const enfocable = document.activeElement === b; b.click(); const r = document.querySelector('.lugar__pista').getBoundingClientRect(); return { enfocable, abajo: r.bottom, vh: innerHeight, foco: document.activeElement.className }; });
  ok(salto.enfocable && salto.abajo < salto.vh * 0.3 && /lugar__fuente/.test(salto.foco), `«Saltar el viaje» (con teclado) deja el final de la pista a ${Math.round(salto.abajo)} px del borde de arriba y lleva el foco a lo que sigue`);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await page.waitForFunction(() => new Promise((z) => setTimeout(() => z(true), 400)));
  const fuera = await page.evaluate(() => { const a = window.__pintadas; return new Promise((z) => setTimeout(() => z(window.__pintadas - a), 700)); });
  ok(fuera === 0, `fuera de pantalla no pinta (${fuera} fotogramas en 0,7 s)`);
  ok(pedidas3.includes('alturas-valle.png') && pedidas3.includes('alturas-via5.png') && !pedidas3.includes('alturas-valle40.png') && pedidas3.some((a) => /-768\.webp$/.test(a)), 'el escritorio pide el relieve a 20 m, el fino a 5 m y las ortofotos grandes');
  await page.evaluate(() => document.querySelector('[data-l="aplano"]').click());
  const pl = await page.evaluate(() => ({ modo: document.querySelector('[data-modulo="lugar"]').dataset.modo, boton: !document.querySelector('[data-l="a3d"]').hidden, paradas: document.querySelectorAll('.lugar__mapa-parada').length }));
  ok(pl.modo === 'plano' && pl.boton && pl.paradas === 9, '«Ver el mapa» vuelve al plan B y ofrece volver al 3D');
  const rep = await page.evaluate(() => { window.__lugar.destruir(); return !!document.querySelector('[data-modulo="lugar"] .respaldo') && !document.querySelector('canvas.lugar__lienzo'); });
  ok(rep, 'destruir() con el 3D montado repone el respaldo y quita el lienzo');
  ok(errores.length === 0, 'sin errores en consola' + (errores.length ? ': ' + errores.join(' | ') : ''));
  await ctx3.close();

  // el móvil: plan B con botón y sin Three.js; al pulsar, monta el 3D con el relieve grueso
  const ctxM = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'no-preference' });
  await fuerza3d(ctxM);
  let pidioThree = false; const pedidas = [];
  const pm = await ctxM.newPage();
  pm.on('request', (q) => { if (/three-0\.160|lugar\/escena\.js/.test(q.url())) pidioThree = true; if (/img\/lugar\//.test(q.url())) pedidas.push(q.url().split('/').pop().split('?')[0]); });
  const erroresM = []; errDe(pm, erroresM);
  await pm.goto(URLP + '?lugar=3d');
  await pm.locator('#lugar').scrollIntoViewIfNeeded();
  await pm.waitForFunction(() => window.__lugar && document.querySelector('[data-modulo="lugar"]').dataset.montado === '1' && document.querySelectorAll('.lugar__lista li').length > 5);
  const m0 = await pm.evaluate(() => ({ modo: document.querySelector('[data-modulo="lugar"]').dataset.modo, boton: !document.querySelector('[data-l="a3d"]').hidden, texto: document.querySelector('[data-l="a3d"]').textContent, t3: !!window.__lugar.estado().t3, ancho: document.documentElement.scrollWidth }));
  ok(m0 && m0.modo === 'plano' && m0.boton && m0.texto === 'Ver el viaje en 3D' && !m0.t3 && !pidioThree && pedidas.every((a) => a === ESC.mapa.archivos.baja) && m0.ancho <= 390, `móvil: plan B con el botón «${m0 && m0.texto}», sin pedir Three.js ni el relieve (solo el mapa pequeño), sin scroll horizontal`);
  await pm.evaluate(() => document.querySelector('[data-l="a3d"]').click());
  await pm.waitForFunction(() => window.__lugar.estado().t3 && window.__pintadas > 0 && window.__lugar.estado().cargado, null, { timeout: 90000 });
  const m1 = await pm.evaluate(() => ({ modo: document.querySelector('[data-modulo="lugar"]').dataset.modo, est: window.__lugar.estado(), ancho: document.documentElement.scrollWidth, nan: window.__nan || null }));
  ok(m1.modo === '3d' && m1.ancho <= 390 && !m1.nan && m1.est.t3.trianglesEscena < t0.trianglesEscena * 0.7, `al pulsar monta el 3D (móvil: ${Math.round(m1.est.t3.trianglesEscena)} triángulos en la escena frente a ${Math.round(t0.trianglesEscena)}), sin scroll horizontal`);
  ok(pedidas.includes('alturas-valle40.png') && pedidas.includes('alturas-via10.png') && !pedidas.includes('alturas-valle.png') && !pedidas.includes('alturas-via5.png') && !pedidas.some((a) => /-768\.webp$|^orto-base\.webp$|orto-casa-1024/.test(a)), 'el móvil pide el relieve a 40 m, el fino a 10 m y las ortofotos pequeñas: ' + [...new Set(pedidas)].length + ' ficheros');
  ok(erroresM.length === 0, 'móvil sin errores' + (erroresM.length ? ': ' + erroresM.join(' | ') : ''));
  await ctxM.close();

  // el modo ligero (?ligera) en escritorio: el relieve grueso, sin mapa de sombras, DPR 1
  const ctxL = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  await fuerza3d(ctxL);
  const pL = await ctxL.newPage(); const pedL = []; const errL = []; errDe(pL, errL);
  pL.on('request', (q) => { if (/img\/lugar\//.test(q.url())) pedL.push(q.url().split('/').pop().split('?')[0]); });
  await pL.goto(URLP + '?lugar=3d&ligera');
  await pL.locator('#lugar').scrollIntoViewIfNeeded();
  await pL.waitForFunction(() => window.__lugar && window.__lugar.estado().t3 && window.__pintadas > 0, null, { timeout: 90000 });
  const l1 = await pL.evaluate(() => { const e = window.__lugar.estado(); return { ligera: e.ligera, tri: e.t3.trianglesEscena }; });
  ok(l1.ligera && pedL.includes('alturas-valle40.png') && pedL.includes('alturas-via10.png') && l1.tri < t0.trianglesEscena * 0.7 && errL.length === 0, `?ligera: el relieve grueso (${Math.round(l1.tri)} triángulos en la escena), sin mapa de sombras y DPR 1, sin errores`);
  await pL.evaluate(() => window.__lugar.destruir());
  await ctxL.close();

  /* ---------- 5. Three.js de verdad contra un contexto WebGL DE PEGA (sin GPU, no pinta) ---------- */
  console.log('5. Three.js real contra un contexto WebGL de pega (sin GPU, no pinta)');
  const ENVOLTORIO2 = `import * as T from '/vendor/three-0.160.0.module.min.js?real';
export * from '/vendor/three-0.160.0.module.min.js?real';
function pega(canvas) {
  if (typeof window.WebGL2RenderingContext === 'undefined') window.WebGL2RenderingContext = class WebGL2RenderingContext {};
  const C = window.WebGL2RenderingContext.prototype;
  window.__fuentes = []; window.__gl = { dibujos: 0, programas: 0, texturas: 0 };
  const num = { 34930: 16, 35660: 16, 35661: 32, 3379: 8192, 34076: 8192, 34921: 16, 36347: 4096, 36348: 30, 36349: 1024, 36183: 4, 34024: 8192, 32883: 2048, 35071: 2048, 34852: 8, 36063: 8 };
  const f = {
    getContextAttributes: () => ({ alpha: false, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false }),
    getParameter: (p) => p === 7938 ? 'WebGL 2.0 (de pega)' : p === 35724 ? 'WebGL GLSL ES 3.00 (de pega)' : (p === 3088 || p === 2978) ? new Int32Array([0, 0, 300, 150]) : p === 3386 ? new Int32Array([8192, 8192]) : (num[p] || 0),
    getExtension: () => null, getSupportedExtensions: () => [], getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    createShader: (t) => ({ tipo: t }), shaderSource: (sh, src) => { sh.src = src; window.__fuentes.push({ tipo: sh.tipo === 35633 ? 'vert' : 'frag', src }); },
    createProgram: () => { window.__gl.programas++; return {}; }, createTexture: () => { window.__gl.texturas++; return {}; },
    getShaderParameter: () => true, getProgramParameter: (pr, p) => (p === 35714 || p === 35715 ? true : 0), getShaderInfoLog: () => '', getProgramInfoLog: () => '',
    getUniformLocation: () => null, getAttribLocation: () => -1, getActiveUniform: () => null, getActiveAttrib: () => null,
    checkFramebufferStatus: () => 36053, getError: () => 0, isContextLost: () => false,
    drawArrays: () => { window.__gl.dibujos++; }, drawElements: () => { window.__gl.dibujos++; }, drawArraysInstanced: () => { window.__gl.dibujos++; }, drawElementsInstanced: () => { window.__gl.dibujos++; },
  };
  const propios = { constructor: { name: 'WebGL2RenderingContext' }, canvas, drawingBufferWidth: 300, drawingBufferHeight: 150, drawingBufferColorSpace: 'srgb', unpackColorSpace: 'srgb' };
  return new Proxy(propios, {
    get(t, k) { if (Object.hasOwn(t, k)) return t[k]; if (Object.hasOwn(f, k)) return f[k]; if (typeof k === 'string' && typeof C[k] === 'number') return C[k];
      if (typeof k !== 'string') return undefined; return /^create/.test(k) ? () => ({}) : () => undefined; },
    set(t, k, v) { t[k] = v; return true; },
  });
}
export class WebGLRenderer extends T.WebGLRenderer {
  constructor(o) { super(Object.assign({}, o, { context: pega(o.canvas) })); window.__pintadas = 0; const r = this.render.bind(this); this.render = (e, c) => { window.__pintadas++; return r(e, c); }; }
  forceContextLoss() {}
}`;
  const ctx5 = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  await ctx5.route((u) => u.pathname.endsWith('/vendor/three-0.160.0.module.min.js') && !u.search.includes('real'), (q) => q.fulfill({ status: 200, contentType: 'text/javascript', body: ENVOLTORIO2 }));
  const p5 = await ctx5.newPage();
  const err5 = []; errDe(p5, err5);
  const avisos5 = []; p5.on('console', (m) => { if (/THREE\./.test(m.text())) avisos5.push(m.text().slice(0, 300)); });
  await p5.goto(URLP + '?lugar=3d&hora=19:00&fecha=2026-11-27&estacion=invierno');
  await p5.locator('#lugar').scrollIntoViewIfNeeded();
  await p5.waitForFunction(() => window.__lugar && window.__lugar.estado().t3 && window.__pintadas > 2 && window.__lugar.estado().cargado, null, { timeout: 90000 });
  await p5.evaluate(() => { const pista = document.querySelector('.lugar__pista'), e = document.querySelector('.lugar__escenario'); scrollTo(0, pista.getBoundingClientRect().top + scrollY + 0.5 * (pista.offsetHeight - e.offsetHeight)); });
  await p5.waitForFunction(() => Math.abs(window.__lugar.estado().t3.pVis - 0.5) < 0.002, null, { timeout: 30000 });
  const g5 = await p5.evaluate(() => ({ gl: window.__gl, fuentes: window.__fuentes, tri: window.__lugar.estado().t3.triangulos, tinte: window.__lugar.estado().t3.tinte }));
  const dirSh = path.join(RAIZ, 'ref/raw/lugar-cache/shaders'); fs.rmSync(dirSh, { recursive: true, force: true }); fs.mkdirSync(dirSh, { recursive: true });
  const unicos = [...new Map(g5.fuentes.map((x) => [x.tipo + x.src, x])).values()];
  unicos.forEach((x, i) => fs.writeFileSync(path.join(dirSh, String(i).padStart(2, '0') + '-' + ((/#define SHADER_NAME (\w+)/.exec(x.src) || [])[1] || 'x') + '.' + x.tipo), x.src));
  ok(g5.gl.programas >= 5 && g5.gl.dibujos > 50 && unicos.length >= 8 && g5.tinte === 'invierno', `el WebGLRenderer de verdad recorre la escena (de noche, en invierno) sin errores: ${g5.gl.programas} programas, ${unicos.length} shaders distintos, ${g5.gl.dibujos} llamadas de dibujo (a la nada), ${Math.round(g5.tri)} triángulos a mitad de camino`);
  const mios = unicos.filter((x) => /sRelieve/.test(x.src));
  const lint = (src) => {
    const sinCom = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    const c = (a, b) => sinCom.split(a).length - sinCom.split(b).length, mal = [];
    if (c('{', '}')) mal.push('llaves'); if (c('(', ')')) mal.push('paréntesis'); if (c('[', ']')) mal.push('corchetes');
    if (/#include/.test(sinCom)) mal.push('#include sin resolver');
    if (!/^#version 300 es/.test(src)) mal.push('sin #version 300 es');
    const ifs = (sinCom.match(/^\s*#\s*if(def|ndef)?\b/gm) || []).length, endifs = (sinCom.match(/^\s*#\s*endif\b/gm) || []).length; if (ifs !== endifs) mal.push('#if/#endif');
    return mal;
  };
  const malos = unicos.map((x) => lint(x.src)).filter((m) => m.length);
  const fragSuelo = mios.find((x) => x.tipo === 'frag' && /mapCerca/.test(x.src) && /#define USE_MAP/.test(x.src));
  const dosLuces = fragSuelo && fragSuelo.src.split('directLight.color *= factorRelieve;').length - 1;
  ok(malos.length === 0 && mios.length >= 3 && !!fragSuelo && dosLuces === 2 && /nieveFuerza/.test(fragSuelo.src),
    `texto final de los shaders: ${mios.length} de fragmentos llevan la sombra del relieve (en las ${dosLuces} luces direccionales: sol y luna); el del suelo funde la ortofoto de la casa y lleva la nieve; cabecera #version 300 es, sin #include, llaves, paréntesis y #if cuadran (en ref/raw/lugar-cache/shaders/)` + (malos.length ? ' · MAL: ' + JSON.stringify(malos) : ''));
  ok(avisos5.length === 0 && err5.length === 0, 'Three.js no avisa de nada (texturas, materiales, uniformes)' + (avisos5.length + err5.length ? ': ' + avisos5.concat(err5).slice(0, 4).join(' | ') : ''));
  await p5.evaluate(() => window.__lugar.destruir());
  await ctx5.close();
} finally {
  await browser.close();
  srv.close();
}
console.log(`\n${bien} bien, ${fallos} mal`);
process.exit(fallos ? 1 : 0);
