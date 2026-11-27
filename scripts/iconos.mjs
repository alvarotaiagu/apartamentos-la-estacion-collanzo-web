// Iconos de la interfaz (los de actividades son los suyos, calcados: scripts/iconos_papel.py): Phosphor Icons, peso «light» (licencia MIT), bajados de unpkg una vez a ref/raw/phosphor/ y montados en un
// sprite en línea (partes/iconos.html). Un solo peso y una sola familia en toda la web (design-taste-frontend §3.C).
//   node scripts/iconos.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(RAIZ, 'ref/raw/phosphor');
fs.mkdirSync(CACHE, { recursive: true });
const ICONOS = {
  tel: ['phone'], correo: ['envelope-simple'], instagram: ['instagram-logo'], facebook: ['facebook-logo'], twitter: ['x-logo', 'twitter-logo'],
  flecha: ['arrow-right'], fuera: ['arrow-up-right'], cerrar: ['x'], ampliar: ['arrows-out-simple'], mapa: ['map-trifold'],
  tren: ['train-simple'], coche: ['car-simple'], pie: ['person-simple-walk'], calendario: ['calendar-blank'], personas: ['users'],
  cocina: ['cooking-pot'], sofa: ['couch'], tv: ['television-simple', 'television'], wifi: ['wifi-high'], menaje: ['fork-knife'],
  bano: ['shower', 'bathtub'], cama: ['bed'], nevera: ['snowflake'], aparcamiento: ['letter-circle-p', 'car-profile', 'car'], jardin: ['plant', 'tree'],
  info: ['info'], ok: ['check'], aviso: ['warning-circle'], mas: ['plus'], menos: ['minus'], reloj: ['clock'], euro: ['currency-eur'],
  casa: ['house-line', 'house'], montana: ['mountains'], ruta: ['path'], llave: ['key'], abierto: ['calendar-check'], luna: ['moon-stars'],
  anterior: ['caret-left'], siguiente: ['caret-right'], cama2: ['bed'],
};
const UA = 'maqueta-web-local/1.0 (prueba de maqueta sin publicar)';
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
async function svg(n) {
  const f = path.join(CACHE, n + '-light.svg');
  if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8');
  const r = await fetch(`https://unpkg.com/@phosphor-icons/core@2.1.1/assets/light/${n}-light.svg`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) });
  await dormir(150);
  if (!r.ok) return null;
  const t = await r.text();
  if (!t.includes('<svg')) return null;
  fs.writeFileSync(f, t);
  return t;
}
let sprite = '<!-- Iconos: Phosphor Icons «light» (MIT, phosphoricons.com). Sprite generado por scripts/iconos.mjs: no editar a mano. -->\n<svg class="sprite" width="0" height="0" aria-hidden="true" focusable="false">\n';
let n = 0;
for (const [nombre, candidatos] of Object.entries(ICONOS)) {
  let hecho = false;
  for (const c of candidatos) {
    const t = await svg(c);
    if (!t) continue;
    const dentro = t.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<rect width="256" height="256" fill="none"\/>/g, '').trim();
    sprite += `<symbol id="i-${nombre}" viewBox="0 0 256 256">${dentro}</symbol>\n`;
    hecho = true; n++; break;
  }
  if (!hecho) console.warn('  SIN ICONO:', nombre, candidatos);
}
sprite += '</svg>\n';
fs.writeFileSync(path.join(RAIZ, 'partes/iconos.html'), sprite);
console.log(n + ' iconos → partes/iconos.html', (sprite.length / 1024).toFixed(0) + ' KB');
