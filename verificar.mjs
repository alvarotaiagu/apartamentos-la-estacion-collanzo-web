/* Verificación de la web de La Estación (Playwright, UN navegador, ventanas pequeñas, escala 1).
   Uso: node verificar.mjs            (puerto 8987, o el de la variable PUERTO; todo)
        node verificar.mjs 3 7        (solo esos bloques, para depurar)
   Sin capturas: lo que hay que mirar a ojo va en el README. El 3D NO se pinta: el navegador arranca con
   --disable-3d-apis, la página se abre con ?sin-webgl y js/lugar.js, css/lugar.css, js/lugar/ y vendor/ se sirven VACÍOS
   (del 3D solo se comprueba que existe su contenedor y que el respaldo se ve). Google Maps se sirve falso y cualquier
   otra petición a terceros se corta y se apunta: ninguna petición de verdad fuera.
   Todo va con movimiento reducido salvo el bloque 14, una vez y al final. Mide comportamiento, no aspecto. */
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const { chromium } = require('playwright');

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const PUERTO = +process.env.PUERTO || 8987;
const SOLO = process.argv.slice(2).map(Number).filter(Boolean);
const toca = (n) => !SOLO.length || SOLO.includes(n);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const VACIOS = new Set(['/js/lugar.js', '/css/lugar.css']);
const servidor = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  if (VACIOS.has(p) || p.startsWith('/vendor/') || p.startsWith('/js/lugar/')) { res.writeHead(200, { 'Content-Type': TIPOS[path.extname(p)] || 'text/plain' }); res.end(''); return; }
  const f = path.join(RAIZ, p);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
servidor.on('error', (e) => { console.error(`El puerto ${PUERTO} está ocupado (¿otra sesión?): ${e.message}`); process.exit(2); });
await new Promise((r) => servidor.listen(PUERTO, r));
const BASE = `http://localhost:${PUERTO}/`;
const PAG = BASE + 'index.html?sin-webgl';

const fallos = [];
let nOk = 0;
const comprobar = (cond, m, detalle) => { if (cond) { nOk++; console.log('  ok     ' + m); } else { fallos.push(m); console.log('  FALLO  ' + m + (detalle !== undefined ? ' → ' + JSON.stringify(detalle).slice(0, 700) : '')); } };
const nota = (m) => console.log('  ·      ' + m);
const LLAVE = 'laestacion-cookies';
const sinCookies = `try { localStorage.setItem('${LLAVE}', 'si'); } catch (e) {}`;
const existe = (f) => fs.existsSync(path.join(RAIZ, f));
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const json = (f) => JSON.parse(leer(f));
const textoDe = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<svg class="sprite[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const D = json('data/estacion.json');
const V = json('data/lugar-via.json');
const DIST = json('data/distancias.json');
const kmTxt = (v) => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',').replace(/,0$/, '');
const minTxt = (m) => (m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min' : m + ' min');
const SITIOS_OK = DIST.orden.filter((id) => !DIST.sitios[id].error);
const ORDEN = ['invierno', 'primavera', 'verano', 'otono'];
// una fecha de prueba por estación (las temporadas de Turismo se comprueban aparte)
const FECHAS = { invierno: '2027-01-15', primavera: '2027-05-10', verano: '2027-07-20', otono: '2026-10-12' };

/* ================= 1. archivos (sin navegador) ================= */
if (toca(1)) {
  console.log('\n1. Archivos, textos, fotos, datos y contrato');
  const htmls = fs.readdirSync(RAIZ).filter((f) => f.endsWith('.html') && !f.endsWith('.src.html'));
  comprobar(['index.html', '404.html', 'aviso-legal.html', 'privacidad.html', 'cookies.html', 'accesibilidad.html'].every((f) => htmls.includes(f)), 'están la página, el 404 y las cuatro legales');
  for (const f of htmls) {
    const s = leer(f);
    comprobar(/^<!DOCTYPE html>\s*<html lang="es"[^>]*>\s*<head>\s*<meta charset="utf-8">\s*<meta name="robots" content="noindex, nofollow">/.test(s), `${f}: charset lo primero, noindex, nofollow y lang="es"`);
    const ids = [...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    const rep = ids.filter((x, i) => ids.indexOf(x) !== i);
    comprobar(rep.length === 0 && !/<!--parte:/.test(s) && !/\{\{[A-Z_]+\}\}/.test(s) && !/<!--[a-z-]+-->/.test(s), `${f}: sin ids repetidos y con todas las partes puestas`, [...new Set(rep)]);
    const usos = [...s.matchAll(/<use href="#([^"]+)"/g)].map((m) => m[1]).filter((x, i, a) => a.indexOf(x) === i);
    const sinDef = usos.filter((u) => !ids.includes(u));
    comprobar(sinDef.length === 0, `${f}: cada <use> apunta a algo que existe (${usos.length} distintos)`, sinDef);
  }
  comprobar(['.nojekyll', 'manifest.json', 'img/og.jpg', 'marca/favicon.svg', 'marca/favicon-32.png', 'marca/apple-touch-icon.png', 'marca/icono-512.png', 'css/fuentes.css', 'img/grano-claro.png', 'img/grano-oscuro.png'].every(existe), 'están .nojekyll, manifest, og, favicons, letras y la textura de papel');
  const html = leer('index.html');
  const rutas = new Set();
  for (const m of html.matchAll(/(src|srcset|href)="([^"]+)"/g)) for (const parte of (/srcset/.test(m[1]) ? m[2].split(',') : [m[2]])) {
    const r = parte.trim().split(/\s+/)[0].split('?')[0];
    if (r && r !== './' && !/^(https?:|mailto:|tel:|#|data:)/.test(r)) rutas.add(r);
  }
  const faltan = [...rutas].filter((r) => !existe(r));
  comprobar(faltan.length === 0, `index.html: existen los ${rutas.size} archivos que enlaza`, faltan);
  const fuentesCss = leer('css/fuentes.css');
  comprobar([...fuentesCss.matchAll(/url\(\.\.\/(fuentes\/[^)]+)\)/g)].every((m) => existe(m[1])) && !/fonts\.(googleapis|gstatic)\.com/.test(html + fuentesCss + leer('css/base.css')), 'las letras van autoalojadas y existen: ninguna llamada a Google Fonts');
  const familias = [...new Set([...fuentesCss.matchAll(/font-family: "([^"]+)"/g)].map((m) => m[1]).filter((f) => !/reserva/.test(f)))];
  comprobar(familias.length <= 3, `tres letras como máximo: ${familias.join(', ')}`);
  // FOTOS: la regla dura
  const fotos = json('img/fotos/fotos.json');
  const permitidas = new Set(fs.readdirSync(path.join(RAIZ, 'ref/origen/web')));
  comprobar(fotos.every((f) => permitidas.has(f.fuente)), 'img/fotos: todas salen de sus fotos (ref/origen/web), la de Turismo incluida');
  comprobar(fotos.filter((f) => Math.max(...f.anchos) >= 1200).every((f) => f.nitidez >= 0.7), 'las que se sirven a 1200 px o más tienen nitidez medida ≥ 0,7 (scripts/nitidez.py)', fotos.filter((f) => Math.max(...f.anchos) >= 1200).map((f) => [f.nombre, f.nitidez]));
  comprobar(fotos.filter((f) => /peq/.test(f.fuente)).every((f) => Math.max(...f.anchos) <= 1134), 'las de Instagram (1134²), nunca por encima de su tamaño');
  const faltanF = []; for (const f of fotos) for (const w of f.anchos) for (const e of ['webp', 'jpg']) if (!existe(`img/fotos/${f.nombre}-${w}.${e}`)) faltanF.push(`${f.nombre}-${w}.${e}`);
  comprobar(faltanF.length === 0, 'cada foto existe en sus anchos, en WebP y JPG', faltanF.slice(0, 5));
  const gal = json('data/fotos.json');
  comprobar(gal.estancias.map((e) => e.nombre).join('|') === 'Salón y cocina|Dormitorios|Baños' && gal.estancias.every((e) => e.fotos.every((f) => 'tipo' in f)), 'galería POR ESTANCIAS (salón y cocina, dormitorios, baños) y data/fotos.json listo para repartirlas por tipo');
  // TEXTOS
  const texto = textoDe(html);
  const alts = [...html.matchAll(/(?:alt|aria-label|title)="([^"]*)"/g)].map((m) => m[1]).join(' ');
  const cadenas = ['js/portada.js', 'js/salidas.js', 'js/reserva.js', 'js/main.js'].map((f) => leer(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')).join('');
  comprobar(!/[—–]/.test(texto + alts) && !/[—–]/.test(cadenas), 'ni una raya (— ni –) en el texto, los alt, las etiquetas ni los textos de los módulos');
  comprobar(!/TODO|\[PENDIENTE\]/.test(texto) && !/lorem ipsum/i.test(texto), 'sin TODO ni texto de relleno');
  comprobar(/653 807 442/.test(texto) && /629 455 022/.test(texto) && /alaestacion@gmail\.com/.test(texto) && /33680/.test(texto) && /AR0461/.test(texto) && /Ctra\. General, 2/.test(texto), 'teléfonos, correo, código postal, dirección y registro AR0461');
  comprobar(!/wa\.me|whatsapp/i.test(html), 'sin WhatsApp (no consta el número)');
  comprobar(!/\d+ reseñas|\d+ opiniones|estrellas|[0-9],[0-9] de 5|TripAdvisor|Booking/i.test(texto) && !/aggregateRating|"review"/i.test(html), 'sin opiniones, nota ni recuento (no se ha leído ninguna nota real)');
  comprobar(!/<iframe/.test(html), 'ningún iframe en el HTML (el mapa se crea al pedirlo)');
  comprobar(D.tipos.every((t) => new RegExp(`id="ficha-${t.id}"[\\s\\S]*?<dt>Desde</dt><dd class="cifra">${t.desde}<small> € la noche`).test(html)) && /<dt>Mínimo<\/dt><dd class="cifra">2<small> noches/.test(html), 'las tres fichas con los «desde» de su portada (58, 100 y 140 €) y mínimo 2 noches');
  comprobar((html.match(/por confirmar/gi) || []).length >= 4 && /Por meses<\/dt><dd>Consultar/.test(html) && !/420 €|550 €/.test(texto), 'lo que no consta va «por confirmar» y la larga duración, «consultar» y sin cifras');
  comprobar(/del 1 de noviembre al 23 de abril y del 15 de junio al 15 de septiembre/.test(texto), 'temporadas de Turismo escritas en «Antes de pedirlo»');
  comprobar(!/se llama así|por eso se llama|nombre (viene|le viene) de/i.test(texto), 'no se dice que el nombre venga de la estación de tren');
  comprobar(/<h1[^>]*>[^<]*estación[^<]*<\/h1>/i.test(html), 'la palabra «estación» se lee en el titular de la portada');
  // CONTRATO con Lugar 3D
  const scripts = [...html.matchAll(/<script src="(js\/[a-z]+\.js)[^"]*" defer><\/script>/g)].map((m) => m[1]);
  comprobar(scripts[0] === 'js/ahora.js' && scripts.includes('js/lugar.js') && scripts[scripts.length - 1] === 'js/main.js' && /<link rel="stylesheet" href="css\/lugar\.css/.test(html), 'contrato: ahora.js antes que los demás, lugar.js con defer, lugar.css en el head y main.js el último', scripts);
  comprobar(!/three(\.module)?(\.min)?\.js/.test(html), 'la Web no carga Three.js (lo carga Lugar)');
  comprobar(/<section class="lugar" id="lugar"[\s\S]*?<div data-modulo="lugar">\s*<div class="lugar__respaldo/.test(html), 'el hueco del 3D: <section id="lugar"> con <div data-modulo="lugar"> y el respaldo de la Web dentro');
  const base = leer('css/base.css');
  comprobar(['--fondo', '--superficie', '--texto', '--texto-suave', '--tinta', '--menta', '--menta-texto', '--acento', '--linea', '--letra-titular', '--letra-texto', '--letra-cifras'].every((v) => base.includes(v + ':')) && /\.oscuro, #lugar \{[^}]*--fondo:[^}]*--texto:[^}]*--texto-suave:[^}]*--menta-texto:/.test(base), 'variables comunes en base.css (también --menta-texto) y redefinidas para fondo oscuro dentro de #lugar');
  comprobar(ORDEN.every((e) => new RegExp(`html\\[data-estacion="${e}"\\] \\{ --acento: #`).test(base)), '--acento cambia con la estación (html[data-estacion])');
  const ah = leer('js/ahora.js');
  comprobar(/E\.ahora = function/.test(ah) && /get\('fecha'\)/.test(ah) && /get\('hora'\)/.test(ah) && /w\.Estacion/.test(ah), 'js/ahora.js: Estacion.ahora() con ?fecha= y ?hora=');
  comprobar(/'estacion:cambio'/.test(leer('js/portada.js')) && /detail: \{ estacion: id/.test(leer('js/portada.js')), 'la portada emite «estacion:cambio» con detail.estacion');
  // LA VÍA: las mismas cifras que el 3D
  comprobar(!existe('data/via-provisional.json'), 'no queda vía provisional: manda data/lugar-via.json (Lugar 3D)');
  comprobar(html.includes(`acaba a <span class="cifra">${V.metrosCasaTope}</span> metros de la puerta`) && !/unos 200|200 m de la puerta/.test(texto), `«La casa»: la vía acaba a ${V.metrosCasaTope} m de la puerta, medidos (lugar-via.json), no «unos 200»`);
  comprobar(DIST.casa.lat === V.casa.lat && DIST.casa.lon === V.casa.lon, 'las distancias parten de la misma casa que el 3D (Catastro)', [DIST.casa, V.casa]);
  // QUÉ HACER: solo OSRM
  const tabla = html.match(/<table class="tabla salidas__tabla">[\s\S]*?<\/table>/)[0];
  const okD = SITIOS_OK.every((id) => { const s = DIST.sitios[id]; const fila = (tabla.match(new RegExp(`<tr class="salida" data-sitio="${id}"[\\s\\S]*?</tr>`)) || [''])[0]; return s.modo === 'recta' ? fila.includes(kmTxt(s.recta) + ' km') && fila.includes(String(s.ele).replace(/\B(?=(\d{3})+(?!\d))/g, '.')) : fila.includes(minTxt(s.min)) && fila.includes(s.km < 1 ? s.metros + ' m' : kmTxt(s.km) + ' km'); });
  comprobar(okD && (tabla.match(/data-sitio=/g) || []).length === SITIOS_OK.length && SITIOS_OK.length >= 14, `Qué hacer (sin JS): los ${SITIOS_OK.length} sitios con km y minutos de OSRM (los picos, altura y línea recta)`);
  comprobar(SITIOS_OK.every((id) => /^(node|way|relation)\/\d+$/.test(DIST.sitios[id].osm)) && SITIOS_OK.filter((id) => DIST.sitios[id].snap).every((id) => DIST.sitios[id].snap[0] < 60 && DIST.sitios[id].snap[1] < 400), 'cada sitio con su id de OSM y la ruta pegada a la casa y al sitio (snap)');
  comprobar(['fuentes', 'sanisidro', 'peluganu', 'entrepenas', 'estorbin', 'tresconcejos', 'fitona', 'faro', 'cabanaquinta', 'mieres', 'oviedo', 'gijon', 'aeropuerto', 'estacion'].every((id) => SITIOS_OK.includes(id)), 'están los sitios del encargo: San Isidro, Fuentes de Invierno, Pelúgano, el coto de Entrepeñas, los cuatro picos, Cabañaquinta, Mieres, Oviedo, Gijón, el aeropuerto y la estación');
  // el tren: solo si hay servicio
  comprobar(V.servicio && (V.servicio.hayTren === true ? /En tren\.<\/b> Collanzo es el final de la línea C8/.test(html) : !/En tren\.<\/b> Collanzo es el final/.test(html)), `«Cómo llegar» en tren solo si hay servicio (lugar-via.json: hayTren ${V.servicio && V.servicio.hayTren}, comprobado ${V.servicio && V.servicio.comprobado})`);
  // MARCA: calcos en línea
  comprobar(/<g id="l-montana">/.test(html) && /<g id="l-letras">/.test(html) && /<g id="l-arco">/.test(html) && /<g id="e-edificio">/.test(html) && ['btt', 'escalada', 'pesca', 'senderismo', 'caza', 'esqui'].every((a) => html.includes(`<symbol id="a-${a}"`)), 'el logo (montaña, letras y arco), el paisaje y los seis iconos de actividades van en línea, en vector');
  comprobar(ORDEN.every((e) => html.includes(`class="estacion estacion--${e}`)) && (html.match(/class="capa[ "]/g) || []).length === 3 + 5 + 3 + 5, 'la portada: las cuatro estaciones con sus capas (3 + 5 + 3 + 5)');
  // la receta de borrado del mando, sobre copias en memoria
  const quitar = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); return i < 0 || j < 0 ? null : s.slice(0, i) + s.slice(j + b.length); };
  const cab = quitar(leer('partes/cabeza.html'), '// MANDO DE MAQUETA', '// fin del MANDO DE MAQUETA');
  const pieP = quitar(leer('partes/pie.html'), '<!-- MANDO DE MAQUETA', '<!-- fin del MANDO DE MAQUETA -->');
  const mj = quitar(leer('js/main.js'), '/* ============ 12. MANDO DE MAQUETA', '/* fin del MANDO DE MAQUETA */');
  const css = quitar(leer('css/estilos.css'), '/* MANDO DE MAQUETA', '/* fin del MANDO DE MAQUETA */');
  const restos = Object.entries({ cab, pieP, mj, css }).filter(([, s]) => !s || /revision|data-densidad|\.mando\b|id="mando"/.test(s)).map(([k, s]) => k + ': ' + (s ? s.match(/.{0,50}(revision|data-densidad|\.mando\b|id="mando").{0,30}/)[0] : 'sin sus marcas'));
  comprobar(restos.length === 0, 'receta de borrado del mando (README): tras quitar los cuatro bloques no queda rastro', restos);
  let sint = true; try { new vm.Script(mj); } catch (e) { sint = false; }
  comprobar(sint, 'main.js sigue siendo JS válido sin el bloque del mando');
  for (const f of ['aviso-legal.html', 'privacidad.html']) comprobar(/<dt>Titular<\/dt><dd>Por confirmar<\/dd>/.test(leer(f)) && /<dt>NIF<\/dt><dd>Por confirmar<\/dd>/.test(leer(f)) && /AR0461/.test(leer(f)), `${f}: titular y NIF «por confirmar», con el registro`);
  comprobar(/laestacion-cookies/.test(leer('cookies.html')) && /Google Maps/.test(leer('cookies.html')), 'cookies.html: la clave local y Google Maps');
}

/* ================= navegador ================= */
const necesitaNav = !SOLO.length || SOLO.some((n) => n > 1);
let browser = null;
const externas = [];
const peticiones = [];
async function nueva(op = {}) {
  const ctxN = await browser.newContext({ viewport: op.viewport || { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: op.movimiento ? 'no-preference' : 'reduce', hasTouch: !!op.touch, isMobile: !!op.movil, locale: 'es-ES', timezoneId: 'Europe/Madrid', javaScriptEnabled: op.sinJs ? false : true });
  if (!op.cookies) await ctxN.addInitScript(sinCookies);
  await ctxN.route('**/*', (route) => {
    const req = route.request(), u = new URL(req.url());
    peticiones.push({ metodo: req.method(), url: req.url(), tipo: req.resourceType() });
    if (u.hostname === 'localhost') return route.continue();
    if (u.hostname === 'www.google.com') return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>falso</title><p>falso</p>' });
    externas.push(u.href);
    return route.abort();
  });
  const page = await ctxN.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) errores.push(m.text()); });
  page.errores = errores;
  return { ctx: ctxN, page };
}
const ir = async (page, url) => { await page.goto(url, { waitUntil: 'load' }); await page.waitForFunction(() => window.Estacion && window.Estacion.web); };
const montar = async (page, sec, mod) => { await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start' }), sec); await page.waitForFunction((m) => document.querySelector(`[data-modulo="${m}"][data-montado]`), mod, { timeout: 8000 }); await page.waitForTimeout(120); };
const sinDesborde = (page) => page.evaluate(() => { const w = document.documentElement.clientWidth; const anchos = [...document.querySelectorAll('main *, footer *, header *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > w + 1 || r.left < -1) && !e.closest('svg, .escena, .menu-movil, .tabla-caja, .sel__ops, .galeria__indice, .pie__anio') && getComputedStyle(e).position !== 'fixed' && !e.classList.contains('vh'); }).slice(0, 4).map((e) => e.tagName + '.' + e.className); return { sw: document.documentElement.scrollWidth, w, anchos }; });
const pisa = (a, b) => a && b && a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1;
const portadaInst = 'const P=[...window.Estacion.web.montados].find(([el])=>el.dataset.modulo==="portada")[1].inst;';

if (necesitaNav) {
  browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-gpu', '--disable-webgl'] });
  try {

/* ================= 2. portada quieta (movimiento reducido), a cinco tamaños ================= */
if (toca(2)) {
  console.log('\n2. Portada «Cada estación» con movimiento reducido (cinco tamaños)');
  for (const [w, hh] of [[360, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]]) {
    const { ctx: c, page } = await nueva({ viewport: { width: w, height: hh }, movil: w < 700, touch: w < 700 });
    await ir(page, PAG + '&fecha=' + FECHAS.otono);
    const m = await page.evaluate(() => {
      const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { t: b.top, b: b.bottom, l: b.left, r: b.right, w: b.width, h: b.height }; };
      const vis = [...document.querySelectorAll('.escena .estacion')].filter((e) => getComputedStyle(e).visibility === 'visible').map((e) => e.dataset.est);
      // el edificio de la estación que se ve: su caja en pantalla
      const est = document.querySelector('.escena .estacion--otono .capa--suelo use[href="#e-edificio"]');
      return { vis, est: document.documentElement.dataset.estacion, edif: r(est), escena: r(document.querySelector('#escena')), cab: r(document.querySelector('#cab')), tit: r(document.querySelector('.portada__tit')), sel: r(document.querySelector('#sel-ops')), suelo: r(document.querySelector('.suelo__est[data-est="otono"]')), btn: r(document.querySelector('.suelo__est[data-est="otono"] .btn')), lineas: Math.round(document.querySelector('.portada__tit').getBoundingClientRect().height / parseFloat(getComputedStyle(document.querySelector('.portada__tit')).lineHeight)), sw: document.documentElement.scrollWidth, iw: document.documentElement.clientWidth, ih: innerHeight, sub: r(document.querySelector('.portada__sub')), capas: [...document.querySelectorAll('.escena .estacion--otono .capa')].map((x) => getComputedStyle(x).transform) };
    });
    comprobar(m.est === 'otono' && JSON.stringify(m.vis) === '["otono"]', `${w}×${hh}: con ?fecha=${FECHAS.otono} sale la estación de ese día (otoño) y solo esa`, m.vis);
    comprobar(m.edif && m.edif.l >= m.escena.l - 2 && m.edif.r <= m.escena.r + 2 && m.edif.t >= m.escena.t - 2 && m.edif.b <= m.escena.b + 2 && m.edif.w > 30, `${w}×${hh}: el edificio azul cabe en la escena (${Math.round(m.edif && m.edif.w)} px de ancho)`, [m.edif, m.escena]);
    comprobar(m.tit.t >= m.cab.b - 1 && m.lineas <= (w >= 1000 ? 2 : 5) && !pisa(m.tit, m.sel) && !pisa(m.sub, m.sel), `${w}×${hh}: el titular no pisa la cabecera ni el selector y ocupa ${m.lineas} líneas`, { lineas: m.lineas, tit: m.tit, sel: m.sel });
    comprobar(m.sel.t >= m.cab.b - 1 && m.sel.b <= m.escena.t + m.escena.h * 0.3 && !pisa(m.sel, m.edif), `${w}×${hh}: el selector de estaciones, bajo la cabecera y en el cielo del paisaje (sin tapar el edificio)`, { sel: m.sel, escena: m.escena });
    comprobar(m.suelo && m.suelo.t >= m.escena.b - 2 && (w < 700 || m.btn.b <= m.ih + 1), `${w}×${hh}: la línea de la estación va debajo del paisaje${w < 700 ? '' : ' y «Ver fechas» se ve sin bajar'}`, { suelo: m.suelo, btn: m.btn, ih: m.ih });
    comprobar(m.capas.every((t) => t === 'none' || /matrix\(1, 0, 0, 1, 0, 0\)/.test(t)), `${w}×${hh}: con movimiento reducido las capas están quietas en su sitio`, m.capas);
    comprobar(m.sw <= m.iw, `${w}×${hh}: sin scroll horizontal`, [m.sw, m.iw]);
    comprobar(page.errores.length === 0, `${w}×${hh}: sin errores en la consola`, page.errores);
    await c.close();
  }
}

/* ================= 3. el selector de estaciones: teclado, ?fecha=, «hoy», movimiento reducido ================= */
if (toca(3)) {
  console.log('\n3. Selector de estaciones');
  for (const est of ORDEN) {
    const { ctx: c, page } = await nueva();
    await ir(page, PAG + '&fecha=' + FECHAS[est]);
    const m = await page.evaluate(() => ({ est: document.documentElement.dataset.estacion, hoy: [...document.querySelectorAll('.sel__op')].filter((a) => !a.querySelector('.sel__hoy').hidden).map((a) => a.dataset.est), marcado: document.querySelector('.sel__op[aria-checked="true"]').dataset.est, suelo: [...document.querySelectorAll('.suelo__est')].filter((s) => getComputedStyle(s).display !== 'none').map((s) => s.dataset.est), acento: getComputedStyle(document.documentElement).getPropertyValue('--acento').trim() }));
    comprobar(m.est === est && JSON.stringify(m.hoy) === `["${est}"]` && m.marcado === est && JSON.stringify(m.suelo) === `["${est}"]`, `?fecha=${FECHAS[est]}: sale ${est}, marcada «hoy» y elegida, con su línea debajo`, m);
    await c.close();
  }
  const { ctx: c, page } = await nueva();
  await ir(page, PAG + '&fecha=' + FECHAS.invierno);
  const g = await page.evaluate(() => ({ rol: document.querySelector('#sel-ops').getAttribute('role'), radios: [...document.querySelectorAll('#sel-ops [role="radio"]')].length, tab: [...document.querySelectorAll('.sel__op')].filter((a) => a.tabIndex === 0).map((a) => a.dataset.est) }));
  comprobar(g.rol === 'radiogroup' && g.radios === 4 && JSON.stringify(g.tab) === '["invierno"]', 'el selector es un grupo de cuatro radios con una sola parada de tabulación (la elegida)', g);
  const acentos = [];
  await page.focus('.sel__op[data-est="invierno"]');
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'End', 'Home', 'ArrowLeft']) {
    await page.keyboard.press(k);
    acentos.push(await page.evaluate(() => [document.documentElement.dataset.estacion, document.activeElement.dataset.est, getComputedStyle(document.documentElement).getPropertyValue('--acento').trim(), document.querySelector('.sel__op[aria-checked="true"]').dataset.est]));
  }
  comprobar(JSON.stringify(acentos.map((a) => a[0])) === '["primavera","verano","otono","invierno","otono","invierno","otono"]' && acentos.every((a) => a[0] === a[1] && a[0] === a[3]), 'con el teclado: flechas (en vuelta), Fin e Inicio cambian la estación, el foco y la marca a la vez', acentos.map((a) => a[0]));
  comprobar(new Set(acentos.slice(0, 4).map((a) => a[2])).size === 4, 'el acento de la página cambia con cada estación', acentos.slice(0, 4).map((a) => a[2]));
  await page.keyboard.press('ArrowRight');   // invierno
  await page.keyboard.press(' ');
  await page.waitForTimeout(60);   // con movimiento reducido las transiciones duran 1 ms (base.css): un fotograma
  const t = await page.evaluate(() => ({ est: document.documentElement.dataset.estacion, vis: [...document.querySelectorAll('.escena .estacion')].filter((e) => getComputedStyle(e).visibility === 'visible').map((e) => e.dataset.est), sale: document.querySelectorAll('.estacion.es-sale, .estacion.es-preparada').length, casa: getComputedStyle(document.querySelector('.casa__img--nieve')).display, que: document.querySelector('#que-est').textContent, ev: window.Estacion.estacion }));
  comprobar(t.est === 'invierno' && JSON.stringify(t.vis) === '["invierno"]' && t.sale === 0, 'con movimiento reducido el cambio es al momento: sin capas a medio camino', t);
  comprobar(t.casa === 'block' && t.ev === 'invierno', 'la estación es común: Estacion.estacion al día y «La casa» enseña la foto nevada en invierno', t);
  // el evento
  const ev = await page.evaluate(() => new Promise((r) => { document.addEventListener('estacion:cambio', (e) => r(e.detail), { once: true }); document.querySelector('.sel__op[data-est="verano"]').click(); }));
  comprobar(ev && ev.estacion === 'verano' && ev.de === 'invierno', 'al pulsar, document recibe «estacion:cambio» con detail.estacion', ev);
  // «Ver fechas» del verano: abre el simulador con fechas de verano
  await page.click('.suelo__est[data-est="verano"] .btn');
  await page.waitForFunction(() => document.querySelector('[data-modulo="reserva"][data-montado]'), null, { timeout: 8000 });
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => { const e = window.Estacion.reserva.instancia().estado(); return { ...e, verano: window.Estacion.estacionDe(e.ini), y: Math.round(document.querySelector('#reservar').getBoundingClientRect().top) }; });
  comprobar(r.ini && r.fin && r.verano === 'verano' && Math.abs(r.y) < 140, '«Ver fechas» del verano lleva al simulador con dos noches de verano ya elegidas', r);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 4. la casa y los apartamentos (fichas, galería por estancias y visor por nombre) ================= */
if (toca(4)) {
  console.log('\n4. La casa y los apartamentos');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG + '&fecha=' + FECHAS.verano);
  await page.evaluate(() => document.querySelector('#casa').scrollIntoView());
  await page.waitForFunction(() => [...document.querySelectorAll('.casa__img')].some((i) => i.complete && i.naturalWidth > 0 && getComputedStyle(i).display !== 'none'));
  const casa = await page.evaluate(() => { const i = [...document.querySelectorAll('.casa__img')].find((x) => getComputedStyle(x).display !== 'none'); return { foto: i.currentSrc.split('/').pop(), nat: i.naturalWidth, w: Math.round(i.getBoundingClientRect().width), cifras: [...document.querySelectorAll('.casa__cifras dd')].map((d) => d.textContent.trim()) }; });
  comprobar(/casa-rio/.test(casa.foto) && casa.nat >= casa.w && casa.cifras[0] === '6' && casa.cifras[1] === '29' && /todo el año/.test(casa.cifras[2]) && /Aparcamiento/.test(casa.cifras[3]) && /Jardín/.test(casa.cifras[3]), 'la casa: foto del río (sin ampliar) y cifras grandes: 6 apartamentos, 29 plazas, todo el año, aparcamiento y jardín', casa);
  await page.evaluate(() => document.querySelector('#apartamentos').scrollIntoView());
  const vis = () => page.evaluate(() => [...document.querySelectorAll('#fichas .ficha')].filter((f) => getComputedStyle(f).display !== 'none').map((f) => f.dataset.tipo));
  comprobar(JSON.stringify(await vis()) === '["p4"]', 'al entrar, la ficha del de 4 personas (pestaña elegida)', await vis());
  await page.click('#tab-p6');
  comprobar(JSON.stringify(await vis()) === '["p6"]', 'al pulsar «6», su ficha');
  await page.focus('#tab-p6'); await page.keyboard.press('Home');
  const p2 = await page.evaluate(() => ({ vis: [...document.querySelectorAll('#fichas .ficha')].filter((f) => getComputedStyle(f).display !== 'none').map((f) => f.dataset.tipo), foco: document.activeElement.id, cifras: [...document.querySelectorAll('#ficha-p2 .ficha__cifras dd')].map((d) => d.textContent.replace(/\s+/g, ' ').trim()) }));
  comprobar(JSON.stringify(p2.vis) === '["p2"]' && p2.foco === 'tab-p2' && p2.cifras[0] === '1-2' && /^58/.test(p2.cifras[1]) && /^2/.test(p2.cifras[2]) && /por confirmar/.test(p2.cifras[3]), 'con el teclado (Inicio): 1-2 personas, desde 58 €, mínimo 2 noches y cuántos hay «por confirmar»', p2);
  const eq = await page.evaluate(() => [...document.querySelectorAll('.equipo__lista li')].map((l) => [l.querySelector('svg use').getAttribute('href'), l.querySelector('b').textContent, l.querySelector('span').textContent]));
  comprobar(eq.length === 6 && eq.every((e) => e[0].startsWith('#i-') && e[2].length > 3) && /microondas/.test(JSON.stringify(eq)) && /vitrocerámica/.test(JSON.stringify(eq)), 'equipamiento con icono propio y detalle (cocina con microondas y vitrocerámica, sofá cama, TV, wifi, menaje)', eq.map((e) => e[1]));
  // la galería: alturas iguales por fila, índice que marca la estancia que se ve
  const gal = await page.evaluate(() => { const filas = {}; document.querySelectorAll('#g-dormitorios .galeria__fotos li').forEach((li) => { const r = li.getBoundingClientRect(); const k = Math.round(r.top); (filas[k] = filas[k] || []).push(Math.round(r.height)); }); return Object.values(filas); });
  comprobar(gal.length >= 1 && gal.every((f) => Math.max(...f) - Math.min(...f) <= 2), 'galería: las fotos de cada fila con la misma altura (sin marcos)', gal);
  await page.evaluate(() => { const g = document.querySelector('#g-banos'); scrollTo(0, g.getBoundingClientRect().top + scrollY - 140); });
  await page.waitForTimeout(400);
  const cur = await page.evaluate(() => document.querySelector('.galeria__indice a[aria-current]').dataset.estancia);
  comprobar(cur === 'banos', 'el índice fijo marca la estancia que se ve (Baños)', cur);
  // el visor: CADA miniatura abre su misma foto (por nombre)
  const total = await page.evaluate(() => document.querySelectorAll('.galeria__ampliar').length);
  const malos = [];
  for (let i = 0; i < total; i++) {
    const nombre = await page.evaluate((k) => document.querySelectorAll('.galeria__ampliar')[k].dataset.foto, i);
    await page.locator('.galeria__ampliar').nth(i).click();
    await page.waitForSelector('dialog.visor[open]', { timeout: 4000 });
    const v = await page.evaluate(() => document.querySelector('#visor-img').dataset.foto);
    if (v !== nombre) malos.push([nombre, v]);
    await page.keyboard.press('Escape');
  }
  comprobar(malos.length === 0 && total === 15, `visor: las ${total} miniaturas abren cada una SU foto (por nombre)`, malos);
  await page.locator('.galeria__ampliar[data-foto="dorm-h"]').click();
  await page.waitForSelector('dialog.visor[open]');
  await page.keyboard.press('ArrowRight');
  const sig = await page.evaluate(() => ({ f: document.querySelector('#visor-img').dataset.foto, c: document.querySelector('.visor__cuenta').textContent }));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(60);
  const vc = await page.evaluate(() => ({ abierto: !!document.querySelector('dialog.visor[open]'), foco: document.activeElement.dataset.foto }));
  comprobar(sig.f === 'dorm-d' && /de 7$/.test(sig.c) && !vc.abierto && vc.foco === 'dorm-d', 'visor: las flechas pasan dentro de la estancia (7 dormitorios) y al cerrar el foco vuelve a la foto', { sig, vc });
  // «Ver fechas» del de 6
  await page.click('#tab-p6');
  await page.click('#ficha-p6 [data-reservar="p6"]');
  await page.waitForFunction(() => document.querySelector('[data-modulo="reserva"][data-montado]'), null, { timeout: 8000 });
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => ({ tipo: window.Estacion.reserva.instancia().estado().tipo, marcado: document.querySelector('.sim__tipo[aria-checked="true"]').dataset.tipo }));
  comprobar(r.tipo === 'p6' && r.marcado === 'p6', '«Ver fechas» del de 6 personas lleva al simulador con ese tipo elegido', r);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 5. el hueco del 3D (sin pintar WebGL) ================= */
if (toca(5)) {
  console.log('\n5. Última parada: el hueco del 3D y su respaldo');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG);
  await page.evaluate(() => document.querySelector('#lugar').scrollIntoView());
  await page.waitForTimeout(500);
  const l = await page.evaluate(() => { const sec = document.querySelector('#lugar'), m = sec.querySelector('[data-modulo="lugar"]'), r = sec.querySelector('.lugar__respaldo'); return { fondo: getComputedStyle(sec).backgroundColor, texto: getComputedStyle(sec.querySelector('.sec-tit')).color, existe: !!m, respaldo: !!r && r.getBoundingClientRect().height > 120 && getComputedStyle(r).visibility !== 'hidden', paradas: sec.querySelectorAll('.lugar__hitos li').length, perfil: !!sec.querySelector('.perfil__linea'), canvas: sec.querySelectorAll('canvas').length, sub: sec.querySelector('.sec-sub').textContent, var: getComputedStyle(sec).getPropertyValue('--texto').trim() }; });
  const paradasV = V.hitos.filter((h) => /estacion|apeadero|tope/.test(h.tipo)).length;
  comprobar(l.existe && l.respaldo && l.perfil && l.paradas === paradasV && /29, 30, 28/.test(l.fondo) && l.var === '#EEF0EC', `#lugar: oscura, con las variables de texto para fondo oscuro, su contenedor y el respaldo a la vista (perfil de la vía y ${paradasV} paradas)`, l);
  comprobar(l.canvas === 0, 'ningún canvas pintado (el 3D no se prueba aquí: lugar.js servido vacío)');
  comprobar(l.sub.includes(kmTxt(V.kmTotal) + ' km') && l.sub.includes(String(V.metrosCasaTope)), `la entradilla con los ${kmTxt(V.kmTotal)} km de vía y los ${V.metrosCasaTope} m de lugar-via.json`, l.sub);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 6. qué hacer, según la estación ================= */
if (toca(6)) {
  console.log('\n6. Qué hacer, según la estación');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG + '&fecha=' + FECHAS.invierno);
  await montar(page, '#que-hacer', 'salidas');
  const est = () => page.evaluate(() => [...window.Estacion.web.montados].find(([el]) => el.dataset.modulo === 'salidas')[1].inst.estado());
  const SIEMPRE = SITIOS_OK.filter((id) => DIST.sitios[id].act.some((a) => a === 'llegar' || a === 'tren'));
  const esperado = (acts) => SITIOS_OK.filter((id) => DIST.sitios[id].act.some((a) => acts.includes(a)) || SIEMPRE.includes(id)).sort();
  const s0 = await est();
  comprobar(JSON.stringify(s0.visibles.slice().sort()) === JSON.stringify(esperado(['esqui'])), `en invierno: los sitios de esquí (Fuentes de Invierno y San Isidro) y los de llegar (${s0.visibles.length})`, s0.visibles);
  const a0 = await page.evaluate(() => ({ fuera: [...document.querySelectorAll('.act.es-fuera')].map((a) => a.dataset.act), tit: document.querySelector('#que-est').textContent }));
  comprobar(JSON.stringify(a0.fuera.sort()) === JSON.stringify(['btt', 'caza', 'escalada', 'pesca', 'senderismo']) && a0.tit === 'en invierno', 'las actividades de otras estaciones, en papel discontinuo; el título dice «en invierno»', a0);
  await page.click('.act__btn[data-act="senderismo"]');
  const s1 = await est();
  comprobar(s1.elegida === 'senderismo' && JSON.stringify(s1.visibles.slice().sort()) === JSON.stringify(esperado(['senderismo'])) && (await page.getAttribute('.act__btn[data-act="senderismo"]', 'aria-pressed')) === 'true', 'al pulsar «Senderismo», los cuatro picos (altura y línea recta) y los de llegar', s1.visibles);
  await page.focus('.act__btn[data-act="btt"]'); await page.keyboard.press('Enter');
  const v = await page.evaluate(() => document.querySelector('.salidas__vacio') && document.querySelector('.salidas__vacio').textContent);
  comprobar(v && /BTT/.test(v) && /pistas forestales/i.test(v), 'con el teclado, «BTT»: sin sitio concreto, lo dice con su texto', v);
  await page.click('.sel__op[data-est="primavera"]');
  const s2 = await est();
  comprobar(s2.estacion === 'primavera' && s2.elegida === null && JSON.stringify(s2.visibles.slice().sort()) === JSON.stringify(esperado(D.estaciones.primavera.act)), 'al cambiar la estación arriba, «Qué hacer» pasa a la primavera (mismo estado)', s2);
  const fila = await page.evaluate(() => { const tr = document.querySelector('tr[data-sitio="fuentes"]'); return { txt: tr.textContent.replace(/\s+/g, ' '), ir: tr.querySelector('.salida__ir').href }; });
  const fu = DIST.sitios.fuentes;
  comprobar(fila.txt.includes(minTxt(fu.min)) && fila.txt.includes(kmTxt(fu.km) + ' km') && /google\.com\/maps\/dir\/\?api=1&origin=43\.12/.test(fila.ir), `Fuentes de Invierno: ${minTxt(fu.min)} y ${kmTxt(fu.km)} km de OSRM (su web dice ${fu.suWeb} km) y «Cómo ir» desde la casa`, fila);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 7. reservar: el simulador ================= */
if (toca(7)) {
  console.log('\n7. Elige fechas: el simulador');
  const R = 'const r=window.Estacion.reserva.instancia();';
  const mapa = async (fecha) => {
    const { ctx: c, page } = await nueva();
    await ir(page, PAG + '&fecha=' + fecha);
    await montar(page, '#reservar', 'reserva');
    const m = await page.evaluate(new Function(R + `const out={}; for (const t of ['p2','p4','p6']) { out[t]=[]; for (let k=0;k<60;k++){ const d=new Date(Date.UTC(2027,0,1+k)).toISOString().slice(0,10); out[t].push(r.libres(t,d)); } } return out;`));
    return { c, page, m };
  };
  const a = await mapa('2026-11-27');
  const b = await mapa('2026-12-03');
  comprobar(JSON.stringify(a.m) === JSON.stringify(b.m), 'ocupación con semilla: las mismas noches libres para las mismas fechas, cargando la página dos veces (otro día de hoy)');
  const nums = Object.values(a.m).flat();
  comprobar(nums.some((x) => x === 0) && nums.some((x) => x > 0) && a.m.p2.every((x) => x <= 1) && a.m.p4.every((x) => x <= 2) && a.m.p6.every((x) => x <= 3), 'hay noches libres y ocupadas, y nunca más libres que apartamentos de ese tipo (1, 2 y 3)');
  await b.c.close();
  const page = a.page;
  const sim = await page.evaluate(() => ({ aviso: document.querySelector('#sim-simulado').textContent, inputs: document.querySelectorAll('.sim input, .sim textarea, .sim select, .sim form').length }));
  comprobar(/Calendario de prueba/.test(sim.aviso) && /simulada/.test(sim.aviso) && /no se reserva nada/.test(sim.aviso) && sim.inputs === 0, 'marcado como simulado y sin un solo campo para datos personales', sim);
  const temp = await page.evaluate(() => ['2026-10-31', '2026-11-01', '2027-04-23', '2027-04-24', '2027-06-14', '2027-06-15', '2027-09-15', '2027-09-16'].map((d) => window.Estacion.esAlta(d)));
  comprobar(JSON.stringify(temp) === '[false,true,true,false,false,true,true,false]', 'temporadas de Turismo: alta del 1/11 al 23/4 y del 15/6 al 15/9, incluidos', temp);
  const pint = await page.evaluate(() => [...document.querySelectorAll('.dia:not(.es-pasado)')].every((d) => d.classList.contains('es-alta') === window.Estacion.esAlta(d.dataset.f)));
  comprobar(pint, 'el calendario pinta la temporada alta día a día');
  const pr = await page.evaluate(new Function(R + 'return [r.precio("p2","2027-01-08","2027-01-10"), r.precio("p4","2027-05-10","2027-05-15"), r.precio("p6","2027-07-01","2027-07-04"), r.precio("p4","2027-05-10","2027-05-11")];'));
  comprobar(pr[0].total === 116 && pr[1].total === 500 && pr[2].total === 420 && pr[3].minimo === false, 'precio con los «desde»: 2 noches de 1-2 = 116 €; 5 de 4 = 500 €; 3 de 6 = 420 €; una noche no llega al mínimo', pr.map((p) => p.total));
  // elegir de verdad con clics: una noche → aviso de mínimo; dos noches libres → precio y correo
  const f = await page.evaluate(new Function(R + 'let d="2026-12-01"; for (let k=0;k<200;k++){ const x=new Date(Date.parse(d)+k*864e5).toISOString().slice(0,10), y=new Date(Date.parse(x)+2*864e5).toISOString().slice(0,10); if (r.nochesLibres("p4",x,y)) return [x, new Date(Date.parse(x)+864e5).toISOString().slice(0,10), y]; } return null;'));
  const ir2 = async (d) => { for (let i = 0; i < 14; i++) { if (await page.evaluate((x) => !!document.querySelector(`.dia[data-f="${x}"]`), d)) return; await page.click('#cal-sig'); } };
  await page.click('.sim__tipo[data-tipo="p4"]');
  await ir2(f[0]); await page.click(`.dia[data-f="${f[0]}"]`);
  await page.click(`.dia[data-f="${f[1]}"]`);
  const una = await page.evaluate(() => ({ aviso: document.querySelector('#sim-aviso').textContent, err: document.querySelector('#sim-aviso').classList.contains('es-error'), precio: !!document.querySelector('#sim-precio') }));
  comprobar(una.err && /mínimo es de 2 noches/.test(una.aviso) && !una.precio, 'una sola noche: aviso del mínimo de 2 noches y sin precio', una);
  await page.click(`.dia[data-f="${f[0]}"]`); await page.click(`.dia[data-f="${f[2]}"]`);
  await page.click('#sim-mas');
  const dos = await page.evaluate(() => ({ precio: document.querySelector('#sim-precio') && document.querySelector('#sim-precio').textContent, aviso: document.querySelector('#sim-aviso').textContent, mail: decodeURIComponent(document.querySelector('#sim-escribir').href), tel: document.querySelector('#sim-llamar').href, pers: document.querySelector('#sim-pers').textContent }));
  comprobar(dos.precio === '200 €' && /orientativo/.test(dos.aviso) && /por confirmar/.test(dos.aviso), 'dos noches del de 4 personas: 200 € «orientativo … por confirmar»', dos);
  comprobar(/^mailto:alaestacion@gmail\.com\?subject=Consulta: 4 personas/.test(dos.mail) && /Apartamento 4 personas/.test(dos.mail) && /2 noches/.test(dos.mail) && /Personas: 3/.test(dos.mail) && /200 €/.test(dos.mail) && dos.tel === 'tel:+34653807442', '«Escribir» abre un correo con el mensaje escrito (tipo, fechas, noches, personas y precio) y «Llamar» llama al 653 807 442', dos.mail.slice(0, 200));
  // teclado: flechas por el calendario
  await page.focus(`.dia[data-f="${f[2]}"]`);
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown');
  const k = await page.evaluate(() => document.activeElement.dataset.f);
  const esp = new Date(Date.parse(f[2]) + 8 * 864e5).toISOString().slice(0, 10);
  comprobar(k === esp, 'con el teclado, las flechas mueven el foco por el calendario (+1 día, +1 semana)', [k, esp]);
  // nada se envía: ninguna petición nueva al usar el simulador
  const antes = peticiones.length;
  await page.click('.sim__tipo[data-tipo="p6"]'); await page.click('#cal-sig'); await page.click('#cal-ant'); await page.click('#sim-menos');
  await page.waitForTimeout(300);
  const nuevas = peticiones.slice(antes).filter((p) => p.tipo === 'fetch' || p.tipo === 'xhr' || p.metodo === 'POST');
  comprobar(nuevas.length === 0, 'nada se envía: ninguna petición al usar el simulador', nuevas);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await a.c.close();
}

/* ================= 8. contacto, mapa y cookies ================= */
if (toca(8)) {
  console.log('\n8. Cómo llegar, mapa a petición y cookies');
  const { ctx: c, page } = await nueva({ cookies: true });
  await ir(page, PAG);
  comprobar(await page.evaluate(() => getComputedStyle(document.querySelector('#cookies')).display) === 'flex', 'el aviso de cookies sale la primera vez');
  await page.click('#ck-si');
  const ck2 = await page.evaluate((k) => ({ d: getComputedStyle(document.querySelector('#cookies')).display, v: localStorage.getItem(k) }), LLAVE);
  comprobar(ck2.d === 'none' && ck2.v === 'si', '«Entendido» lo cierra de verdad y lo recuerda', ck2);
  comprobar(await page.evaluate(() => !document.querySelector('#mapa iframe')), 'sin iframe del mapa hasta pulsar');
  await page.evaluate(() => document.querySelector('#contacto').scrollIntoView());
  await page.click('#mapa-btn');
  const mp = await page.evaluate(() => { const f = document.querySelector('#mapa iframe'); return f && f.src; });
  comprobar(mp && /^https:\/\/www\.google\.com\/maps\?q=Apartamentos%20Rurales%20La%20Estaci%C3%B3n.*&output=embed$/.test(mp) && mp.includes(`ll=${V.casa.lat},${V.casa.lon}`), 'el mapa, tras pulsar, con el nombre, la dirección y la casa del Catastro, sin clave de API', mp);
  const cl = await page.evaluate(() => document.querySelector('.contacto__modos').textContent.replace(/\s+/g, ' '));
  const ov = DIST.sitios.oviedo;
  comprobar(cl.includes(kmTxt(ov.km) + ' km') && cl.includes(minTxt(ov.min)) && /AS-112/.test(cl) && !/AS-253/.test(cl), `en coche: ${kmTxt(ov.km)} km y ${minTxt(ov.min)} desde Oviedo, por la AS-112 (la de OSM; la AS-253 no sale)`, cl.slice(0, 200));
  comprobar(V.servicio.hayTren ? /C8/.test(cl) && /renfe\.com/.test(await page.evaluate(() => document.querySelector('.contacto__modos').innerHTML)) : true, 'en tren: la C8 hasta Collanzo, con el horario de Renfe y su fecha');
  await page.reload(); await page.waitForFunction(() => window.Estacion && window.Estacion.web);
  comprobar(await page.evaluate(() => getComputedStyle(document.querySelector('#cookies')).display) === 'none', 'al volver, el aviso ya no sale');
  const pie = await page.evaluate(() => document.querySelector('#pie').textContent.replace(/\s+/g, ' '));
  comprobar(/AR0461/.test(pie) && /653 807 442/.test(pie) && /629 455 022/.test(pie) && /Instagram/.test(pie) && /Facebook/.test(pie), 'pie con el registro AR0461, teléfonos, correo y redes');
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 9. móvil: menú, desbordes y el gesto del paisaje ================= */
if (toca(9)) {
  console.log('\n9. Móvil');
  for (const [w, hh] of [[360, 640], [390, 844]]) {
    const { ctx: c, page } = await nueva({ viewport: { width: w, height: hh }, movil: true, touch: true });
    await ir(page, PAG);
    for (const s of ['#casa', '#apartamentos', '#lugar', '#que-hacer', '#reservar', '#contacto', '#pie']) { await page.evaluate((x) => document.querySelector(x).scrollIntoView(), s); await page.waitForTimeout(120); }
    await page.waitForFunction(() => document.querySelector('[data-modulo="reserva"][data-montado]') && document.querySelector('[data-modulo="salidas"][data-montado]'));
    const d = await sinDesborde(page);
    comprobar(d.sw <= d.w && d.anchos.length === 0, `${w}×${hh}: nada se sale por los lados con todo montado`, d);
    await page.evaluate(() => scrollTo(0, 3000));
    await page.waitForTimeout(150);
    await page.tap('#menu-btn');
    const ab = await page.evaluate(() => ({ exp: document.querySelector('#menu-btn').getAttribute('aria-expanded'), vis: getComputedStyle(document.querySelector('#menu-movil')).visibility, h: document.querySelector('#menu-movil').getBoundingClientRect().height }));
    comprobar(ab.exp === 'true' && ab.vis === 'visible' && ab.h >= hh - 2, `${w}×${hh}: el menú se abre (con la cabecera ya fija) y ocupa la pantalla`, ab);
    await page.tap('#menu-btn');
    comprobar(await page.evaluate(() => document.querySelector('#menu-btn').getAttribute('aria-expanded')) === 'false', `${w}×${hh}: y se cierra con el mismo botón`);
    await page.tap('#menu-btn');
    await page.tap('#menu-movil a[href="#que-hacer"]');
    await page.waitForTimeout(500);
    const y = await page.evaluate(() => ({ menu: document.body.classList.contains('menu'), top: Math.round(document.querySelector('#que-hacer').getBoundingClientRect().top) }));
    comprobar(!y.menu && Math.abs(y.top) < 90, `${w}×${hh}: un enlace del menú lo cierra y lleva a su sección`, y);
    comprobar(page.errores.length === 0, `${w}×${hh}: sin errores en la consola`, page.errores);
    await c.close();
  }
  // el gesto del hero: arrastrar en horizontal cambia de estación; en vertical, la página baja (toques reales por CDP)
  const mv = await nueva({ viewport: { width: 390, height: 844 }, movil: true, touch: true });
  await ir(mv.page, PAG + '&fecha=' + FECHAS.invierno);
  const cdp = await mv.ctx.newCDPSession(mv.page);
  const toque = async (tipo, x, y) => cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: tipo === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const caja = await mv.page.evaluate(() => { const r = document.querySelector('#escena').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await toque('touchStart', caja.x + 100, caja.y);
  for (let s = 1; s <= 8; s++) await toque('touchMove', caja.x + 100 - s * 25, caja.y + s);
  await toque('touchEnd');
  await mv.page.waitForTimeout(300);
  const e1 = await mv.page.evaluate(() => document.documentElement.dataset.estacion);
  await toque('touchStart', caja.x - 100, caja.y);
  for (let s = 1; s <= 8; s++) await toque('touchMove', caja.x - 100 + s * 25, caja.y);
  await toque('touchEnd');
  await mv.page.waitForTimeout(300);
  const e2 = await mv.page.evaluate(() => document.documentElement.dataset.estacion);
  comprobar(e1 === 'primavera' && e2 === 'invierno', `con el dedo: arrastrar el paisaje a la izquierda pasa a la siguiente (${e1}) y a la derecha vuelve (${e2})`);
  const y0 = await mv.page.evaluate(() => scrollY);
  await toque('touchStart', caja.x, caja.y + 40);
  for (let s = 1; s <= 10; s++) await toque('touchMove', caja.x, caja.y + 40 - s * 30);
  await toque('touchEnd');
  await mv.page.waitForTimeout(700);
  const y1 = await mv.page.evaluate(() => scrollY);
  const e3 = await mv.page.evaluate(() => document.documentElement.dataset.estacion);
  comprobar(y1 - y0 > 100 && e3 === 'invierno', `un barrido vertical sobre el paisaje sigue bajando la página (${y0} → ${y1} px) y no cambia de estación`);
  // la barra del móvil (cambio de alto sin cambio de ancho) no mueve nada (checklist 10)
  await mv.page.addStyleTag({ content: '.portada{min-height:844px!important}.escena{min-height:320px!important}' });
  await mv.page.evaluate(() => document.querySelector('#casa').scrollIntoView());
  const tops = [];
  for (const h of [844, 900, 844, 790, 844]) { await mv.page.setViewportSize({ width: 390, height: h }); await mv.page.waitForTimeout(260); tops.push(await mv.page.evaluate(() => Math.round(document.querySelector('.casa__texto').getBoundingClientRect().top))); }
  comprobar(new Set(tops).size === 1, 'la barra del móvil (sale y entra) no mueve el contenido', tops);
  comprobar(mv.page.errores.length === 0, 'sin errores en la consola', mv.page.errores);
  await mv.ctx.close();
}

/* ================= 10. sin JS, legales y 404 ================= */
if (toca(10)) {
  console.log('\n10. Sin JS, legales y 404');
  const { ctx: c, page } = await nueva({ sinJs: true });
  await page.goto(PAG, { waitUntil: 'load' });
  const construida = (leer('index.html').match(/data-estacion="([a-z]+)"/) || [])[1];
  const s = await page.evaluate(() => ({ vis: [...document.querySelectorAll('.escena .estacion')].filter((e) => getComputedStyle(e).visibility === 'visible').map((e) => e.dataset.est), suelo: [...document.querySelectorAll('.suelo__est')].filter((x) => getComputedStyle(x).display !== 'none').length, fichas: [...document.querySelectorAll('.ficha')].filter((f) => getComputedStyle(f).display !== 'none').length, tabla: [...document.querySelectorAll('.salidas__tabla tbody tr')].filter((tr) => getComputedStyle(tr).display !== 'none').length, respaldo: !!document.querySelector('.sim__respaldo a[href^="tel:"]') && !!document.querySelector('.sim__respaldo a[href^="mailto:"]'), cookies: getComputedStyle(document.querySelector('#cookies')).display, pie: getComputedStyle(document.querySelector('.anio-dib__cuarto')).transform }));
  comprobar(s.vis.length === 1 && s.vis[0] === construida && s.suelo === 1, `sin JS: una estación entera y quieta (la de la construcción, ${construida}) con su línea`, s);
  await page.click('.sel__op[data-est="verano"]');
  await page.waitForTimeout(60);
  const t = await page.evaluate(() => ({ hash: location.hash, vis: [...document.querySelectorAll('.escena .estacion')].filter((e) => getComputedStyle(e).visibility === 'visible').map((e) => e.dataset.est), suelo: [...document.querySelectorAll('.suelo__est')].filter((x) => getComputedStyle(x).display !== 'none').map((x) => x.dataset.est) }));
  comprobar(t.hash === '#verano' && JSON.stringify(t.vis) === '["verano"]' && JSON.stringify(t.suelo) === '["verano"]', 'sin JS: el selector sigue funcionando (enlace a #verano y :target)', t);
  comprobar(s.fichas === 3 && s.tabla === SITIOS_OK.length && s.respaldo && s.pie === 'none', 'sin JS: las tres fichas seguidas, la tabla entera de distancias, «Llamar» y «Escribir», y el pie con las cuatro estaciones', s);
  for (const f of ['aviso-legal.html', 'privacidad.html', 'cookies.html', 'accesibilidad.html', '404.html']) {
    const r = await page.goto(BASE + f);
    const ok = await page.evaluate(() => ({ h1: document.querySelector('h1').textContent, dibujo: !!document.querySelector('.marca__svg, .no__dibujo svg') }));
    comprobar(r.status() === 200 && ok.h1.length > 5 && ok.dibujo, `${f}: «${ok.h1}»`);
  }
  await c.close();
}

/* ================= 11. foco con forma de cumbre y contraste ================= */
if (toca(11)) {
  console.log('\n11. Foco del teclado y contraste');
  const { ctx: c, page } = await nueva();
  await ir(page, PAG + '&fecha=' + FECHAS.otono);
  const formas = [];
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Tab'); await page.waitForTimeout(40);
    formas.push(await page.evaluate(() => { const m = document.querySelector('#foco-cumbre'), a = document.activeElement; return { el: a.tagName + (typeof a.className === 'string' && a.className ? '.' + a.className.split(' ')[0] : ''), vis: m.classList.contains('es-visible'), pico: m.querySelector('.foco-cumbre__pico').getAttribute('d') }; }));
  }
  const conMarco = formas.filter((f) => f.vis);
  comprobar(conMarco.length >= 7 && conMarco.every((f) => /^M[\d.]+ [\d.]+L[\d.]+ 1L/.test(f.pico)), `el foco dibuja la cumbre del logo sobre lo enfocado (${conMarco.length} de 10 paradas con marco)`, formas.map((f) => f.el));
  for (const est of ORDEN) {
    await page.evaluate((e) => document.querySelector(`.sel__op[data-est="${e}"]`).click(), est);
    await page.waitForTimeout(80);
    const contr = await page.evaluate(() => {
      const rgb = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number);
      const L = (c) => { const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      const K = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
      const fondo = (e) => { for (; e; e = e.parentElement) { const b = getComputedStyle(e).backgroundColor; if (b && !/rgba\(0, 0, 0, 0\)|transparent/.test(b) && (b.match(/[\d.]+/g)[3] === undefined || +b.match(/[\d.]+/g)[3] > 0.95)) return rgb(b); } return [244, 245, 242]; };
      const malos = [];
      for (const sel of ['.portada__sub', '.sel__op', '.sel__op[aria-checked="true"]', '.suelo__que', '.suelo__temp', '.suelo__precio', '.suelo__est .btn', '.sec-sub', '.casa__cifras dt', '.tipo__txt small', '.ficha__nota', '.equipo__lista span', '.galeria__nota', '.act__cuando', '.act__txt', '.salidas__tabla small', '.salida__ir', '.fino', '.condiciones__pc li', '.pie__cols p', '.pie__creditos p', '.lugar__hitos small', '.perfil figcaption']) for (const e of document.querySelectorAll(sel)) { if (!e.getClientRects().length || getComputedStyle(e).visibility === 'hidden') continue; const k = K(rgb(getComputedStyle(e).color), fondo(e)); if (k < 4.5) malos.push([sel, k.toFixed(2)]); }
      return malos.slice(0, 8);
    });
    comprobar(contr.length === 0, `${est}: textos secundarios, botones y la línea de la portada a 4,5:1 o más contra su fondo (medido en la página)`, contr);
  }
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 12. mando de maqueta: «Cada estación» y «Sobria» ================= */
if (toca(12)) {
  console.log('\n12. Mando de maqueta (?revision)');
  const { ctx: c, page } = await nueva({ cookies: true, movimiento: true });
  await ir(page, PAG);
  comprobar(await page.evaluate(() => document.querySelector('#mando').hidden), 'sin ?revision, el mando no existe a la vista');
  await ir(page, PAG + '&revision');
  comprobar(await page.evaluate(() => document.querySelector('#mando').hidden && getComputedStyle(document.querySelector('#cookies')).display === 'flex'), 'con ?revision, el mando se aparta mientras está el aviso de cookies');
  await page.click('#ck-si');
  comprobar(await page.evaluate(() => !document.querySelector('#mando').hidden && document.documentElement.classList.contains('con-capas')), 'cerrado el aviso, sale el mando; versión «Cada estación» con las capas en movimiento');
  await page.click('[data-densidad="sobria"]');
  await page.waitForTimeout(200);
  const s = await page.evaluate(() => ({ capas: document.documentElement.classList.contains('con-capas'), anio: getComputedStyle(document.querySelector('.anio-sec')).display, filas: document.querySelectorAll('.anio tbody tr').length, pie: getComputedStyle(document.querySelector('.pie__anio')).display, url: location.search, sw: document.documentElement.scrollWidth, w: document.documentElement.clientWidth }));
  comprobar(!s.capas && s.anio === 'block' && s.filas === 4 && s.pie === 'none' && /densidad=sobria/.test(s.url) && s.sw <= s.w, 'Sobria: el paisaje quieto, el dibujo del pie cambia por el dato y AÑADE «El año, de un vistazo» (cuatro estaciones)', s);
  await page.click('[data-densidad="estacion"]');
  comprobar(await page.evaluate(() => document.documentElement.classList.contains('con-capas') && getComputedStyle(document.querySelector('.anio-sec')).display === 'none'), 'y se puede volver a «Cada estación»');
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

/* ================= 13. rendimiento en móvil de gama media ================= */
if (toca(13)) {
  console.log('\n13. Rendimiento (412×915, CPU ×4, red 4G lenta, movimiento reducido, 3D vacío)');
  const { ctx: c, page } = await nueva({ viewport: { width: 412, height: 915 }, movil: true, touch: true });
  const cdp = await c.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
  await page.addInitScript(() => { window.__lcp = []; window.__largas = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lcp.push({ t: e.startTime, el: e.element ? e.element.tagName + '.' + (typeof e.element.className === 'string' ? e.element.className : '') : '', url: (e.url || '').split('/').pop() }))).observe({ type: 'largest-contentful-paint', buffered: true }); new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__largas.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true }); });
  await page.goto(PAG, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => ({ lcp: window.__lcp[window.__lcp.length - 1], largas: window.__largas, peso: performance.getEntriesByType('resource').reduce((s, e) => s + (e.transferSize || 0), 0) + (performance.getEntriesByType('navigation')[0].transferSize || 0), html: performance.getEntriesByType('navigation')[0].transferSize }));
  nota(`LCP ${Math.round(r.lcp.t)} ms (${r.lcp.el} ${r.lcp.url}) · tareas largas: ${JSON.stringify(r.largas)} · transferido al cargar: ${Math.round(r.peso / 1024)} KB (HTML ${Math.round(r.html / 1024)} KB)`);
  comprobar(r.lcp.t < 4000, `LCP móvil estrangulado por debajo de 4 s (${Math.round(r.lcp.t)} ms)`, r.lcp);
  await c.close();
  const d2 = await nueva({ viewport: { width: 1280, height: 800 } });
  await d2.page.addInitScript(() => { window.__lcp = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lcp.push({ t: e.startTime, el: e.element ? e.element.tagName + '.' + (typeof e.element.className === 'string' ? e.element.className : '') : '' }))).observe({ type: 'largest-contentful-paint', buffered: true }); });
  await d2.page.goto(PAG, { waitUntil: 'load' });
  await d2.page.waitForTimeout(800);
  const r2 = await d2.page.evaluate(() => window.__lcp[window.__lcp.length - 1]);
  nota(`escritorio (sin estrangular): LCP ${Math.round(r2.t)} ms (${r2.el})`);
  await d2.ctx.close();
}

/* ================= 14. con movimiento (una vez, al final): el cambio de papel, el puntero y el pie ================= */
if (toca(14)) {
  console.log('\n14. Con movimiento: cambio de papel, capas con el puntero y el pie');
  const { ctx: c, page } = await nueva({ movimiento: true });
  await ir(page, PAG + '&fecha=' + FECHAS.invierno);
  await page.waitForFunction(() => document.querySelector('#escena[data-montado]'));
  await page.click('.sel__op[data-est="primavera"]');
  await page.waitForTimeout(320);
  const medio = await page.evaluate(() => ({ sale: !!document.querySelector('.estacion--invierno.es-sale'), entra: !!document.querySelector('.estacion--primavera.es-entra'), vis: [...document.querySelectorAll('.escena .estacion')].filter((e) => getComputedStyle(e).visibility === 'visible').map((e) => e.dataset.est), yFrente: new DOMMatrix(getComputedStyle(document.querySelector('.estacion--invierno .capa--suelo')).transform).m42, yFondo: new DOMMatrix(getComputedStyle(document.querySelector('.estacion--primavera .capa')).transform).m42, alto: document.querySelector('#escena').getBoundingClientRect().height }));
  comprobar(medio.sale && medio.entra && medio.vis.length === 2 && medio.yFrente > 4 && medio.yFondo < medio.alto, `a mitad del cambio: las dos estaciones a la vez; el suelo del invierno ya cae (${Math.round(medio.yFrente)} px) mientras el fondo de la primavera sube`, medio);
  await page.waitForTimeout(1600);
  const fin = await page.evaluate(() => ({ vis: [...document.querySelectorAll('.escena .estacion')].filter((e) => getComputedStyle(e).visibility === 'visible').map((e) => e.dataset.est), clases: document.querySelectorAll('.estacion.es-sale, .estacion.es-entra, .estacion.es-preparada').length, y: [...document.querySelectorAll('.estacion--primavera .capa')].map((x) => Math.round(new DOMMatrix(getComputedStyle(x).transform).m42)) }));
  comprobar(JSON.stringify(fin.vis) === '["primavera"]' && fin.clases === 0 && fin.y.every((v) => v === 0), 'al acabar: solo la primavera, con todas sus capas en su sitio', fin);
  // el puntero mueve las capas según su profundidad
  await page.mouse.move(200, 300);
  await page.mouse.move(1200, 700, { steps: 8 });
  await page.waitForTimeout(700);
  const px = await page.evaluate(() => [...document.querySelectorAll('.estacion--primavera .capa > svg')].map((s) => Math.round(new DOMMatrix(getComputedStyle(s).transform).m41 * 10) / 10));
  comprobar(px.length === 5 && px.every((v) => v < 0) && px[4] < px[0], 'con el ratón, cada capa se desplaza según su profundidad (más la de delante)', px);
  // el pie: las cuatro estaciones suben al llegar
  await page.evaluate(() => document.querySelector('#pie').scrollIntoView());
  await page.waitForFunction(() => document.querySelector('#pie-anio.es-visto'));
  await page.waitForTimeout(1700);
  const pie = await page.evaluate(() => [...document.querySelectorAll('.anio-dib__cuarto')].map((g) => getComputedStyle(g).transform));
  comprobar(pie.length === 4 && pie.every((t) => t === 'none'), 'el pie: las cuatro estaciones del mismo paisaje, completas al llegar', pie);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await c.close();
}

  } finally {
    await browser.close();
  }
}
servidor.close();
const fuera = [...new Set(externas.map((u) => new URL(u).hostname))];
if (fuera.length) nota('peticiones a terceros cortadas: ' + fuera.join(', '));
console.log(`\n${nOk} bien, ${fallos.length} mal`);
if (fallos.length) { console.log('Fallos:\n- ' + fallos.join('\n- ')); process.exitCode = 1; }
