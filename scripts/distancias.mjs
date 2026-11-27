// «Qué hacer, según la estación»: distancias REALES desde la puerta de la casa. Km y minutos SOLO de OSRM (coche:
// router.project-osrm.org; a pie hasta la estación: routing.openstreetmap.de, perfil «foot», también OSRM). Datos de
// © colaboradores de OpenStreetMap (ODbL). Nada a ojo.   node scripts/distancias.mjs  → data/distancias.json
// - La casa: la de data/lugar-via.json (Lugar 3D, comprobada contra el Catastro y la foto aérea). Mientras no exista, la
//   de data/via-provisional.json (el GPS de Turismo). El 3D y esta sección no pueden dar cifras distintas: al llegar
//   lugar-via.json se vuelve a pasar este script.
// - Los sitios se buscaron por nombre en OSM (Overpass, 2026-11-27) y se fijan aquí por su id. El script vuelve a pedir a
//   OSM su posición y su nombre: si un id desaparece, ese sitio sale con error y construir.mjs lo deja fuera.
// - Los cuatro picos no tienen carretera: se da su altura (OSM) y la distancia en línea recta; el inicio de ruta queda
//   por confirmar (PENDIENTES). Su web dice Tres Concejos 2.020 m y Pico Faro 2.110 m; en OSM, 2.014 y 2.112 («Pico
//   Peñas del Faro»): manda OSM y se anota.
// UNA petición cada 1,3 s; User-Agent genérico, sin datos personales.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const UA = 'maqueta-web-local/1.0 (prueba de maqueta sin publicar)';
const ESPEJOS = ['https://overpass.openstreetmap.fr/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const VIA_F = fs.existsSync(path.join(RAIZ, 'data/lugar-via.json')) ? 'data/lugar-via.json' : 'data/via-provisional.json';
const VIA = JSON.parse(fs.readFileSync(path.join(RAIZ, VIA_F), 'utf8'));
const CASA = { lat: VIA.casa.lat, lon: VIA.casa.lon };

// act: actividades de su web a las que sirve el sitio. modo: coche | pie | recta
const SITIOS = [
  { id: 'fuentes', nombre: 'Fuentes de Invierno', tipo: 'Estación de esquí (acceso)', act: ['esqui'], osm: 'node/6192528930', modo: 'coche', suWeb: 17 },
  { id: 'sanisidro', nombre: 'San Isidro', tipo: 'Estación de esquí (puerto de San Isidro)', act: ['esqui'], osm: 'node/4416677341', modo: 'coche', suWeb: 20 },
  { id: 'peluganu', nombre: 'Pelúgano', tipo: 'Escuela de escalada en caliza', act: ['escalada'], osm: 'node/2372792784', modo: 'coche', suWeb: 8 },
  { id: 'entrepenas', nombre: 'Entrepeñas', tipo: 'Coto de pesca de Collanzo y Entrepeñas', act: ['pesca'], osm: 'node/2371409883', modo: 'coche', suWeb: 1.5 },
  { id: 'estorbin', nombre: 'Estorbín de Valverde', tipo: 'Pico, en el límite con León', act: ['senderismo'], osm: 'node/1260553779', modo: 'recta', eleWeb: 2115 },
  { id: 'tresconcejos', nombre: 'Pico Tres Concejos', tipo: 'Pico, en el límite con León', act: ['senderismo'], osm: 'node/1260543084', modo: 'recta', eleWeb: 2020 },
  { id: 'fitona', nombre: 'La Fitona', tipo: 'Pico, en el límite con León', act: ['senderismo'], osm: 'node/705055741', modo: 'recta', eleWeb: 2040 },
  { id: 'faro', nombre: 'Pico Faro', tipo: 'Pico, en el límite con León (en OSM, «Pico Peñas del Faro»)', act: ['senderismo'], osm: 'node/1250018922', modo: 'recta', eleWeb: 2110 },
  { id: 'estacion', nombre: 'Estación de Collanzo', tipo: 'Tren de cercanías, final de la línea', act: ['tren'], osm: 'node/30550675', modo: 'pie' },
  { id: 'cabanaquinta', nombre: 'Cabañaquinta', tipo: 'Capital del concejo de Aller', act: ['llegar'], osm: 'node/2371212103', modo: 'coche' },
  { id: 'mieres', nombre: 'Mieres', tipo: 'Ciudad', act: ['llegar'], osm: 'node/30789582', modo: 'coche' },
  { id: 'oviedo', nombre: 'Oviedo', tipo: 'Ciudad', act: ['llegar'], osm: 'node/493395619', modo: 'coche' },
  { id: 'gijon', nombre: 'Gijón', tipo: 'Ciudad y playa', act: ['llegar'], osm: 'node/529391484', modo: 'coche' },
  { id: 'aeropuerto', nombre: 'Aeropuerto de Asturias', tipo: 'Aeropuerto', act: ['llegar'], osm: 'way/35951935', modo: 'coche' },
];

async function overpass(q) {
  for (let ronda = 0; ronda < 3; ronda++) for (const e of ESPEJOS) {
    try {
      const r = await fetch(e, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(120000) });
      if (r.ok) { const t = await r.text(); if (t.startsWith('{')) { const j = JSON.parse(t); if (j.elements) return j; } } else console.error(e, r.status);
    } catch (err) { console.error(e, err.message); }
    await dormir(3000 * (ronda + 1));
  }
  throw new Error('Overpass no responde');
}
async function ruta(a, b, modo) {
  const url = modo === 'pie'
    ? `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false&steps=true`
    : `https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false&steps=true&alternatives=false`;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60000) });
      if (r.ok) { const j = await r.json(); if (j.code === 'Ok') return j; }
    } catch (e) { /* otra vez, más tarde */ }
    await dormir(3000 * (i + 1));
  }
  throw new Error('OSRM falla ' + url);
}
const r5 = (v) => Math.round(v * 1e5) / 1e5;
const hav = (a, b) => { const r = Math.PI / 180, dx = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r), dy = (b.lat - a.lat) * r; return 6371000 * Math.hypot(dx, dy); };
const rumbo = (a, b) => { const r = Math.PI / 180, y = Math.sin((b.lon - a.lon) * r) * Math.cos(b.lat * r), x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lon - a.lon) * r); return (Math.atan2(y, x) / r + 360) % 360; };

const ids = { node: [], way: [], relation: [] };
for (const s of SITIOS) { const [t, i] = s.osm.split('/'); ids[t].push(i); }
const q = '[out:json][timeout:90];(' + Object.entries(ids).filter(([, v]) => v.length).map(([t, v]) => `${t}(id:${v.join(',')});`).join('') + ');out center tags;';
const J = await overpass(q);
const porId = new Map(J.elements.map((e) => [`${e.type}/${e.id}`, e]));
const salida = {
  fuente: 'OSRM (router.project-osrm.org en coche; routing.openstreetmap.de a pie); datos de © colaboradores de OpenStreetMap, ODbL',
  fecha: new Date().toISOString().slice(0, 10),
  nota: 'Tiempos de OSRM con velocidades teóricas, sin tráfico ni paradas: orientativos. snap = metros del punto pedido a la carretera.',
  casa: { ...CASA, de: VIA_F },
  orden: SITIOS.map((s) => s.id),
  sitios: {},
};
for (const s of SITIOS) {
  const d = { nombre: s.nombre, tipo: s.tipo, act: s.act, modo: s.modo };
  if (s.suWeb) d.suWeb = s.suWeb;
  try {
    const e = porId.get(s.osm);
    if (!e) throw new Error('no está en OSM: ' + s.osm);
    const pt = Number.isFinite(e.lat) ? { lat: e.lat, lon: e.lon } : { lat: e.center.lat, lon: e.center.lon };
    Object.assign(d, { osm: s.osm, osmNombre: e.tags && (e.tags['name:es'] || e.tags.name), lat: r5(pt.lat), lon: r5(pt.lon), recta: +(hav(CASA, pt) / 1000).toFixed(2), rumbo: Math.round(rumbo(CASA, pt)) });
    if (e.tags && e.tags.ele) d.ele = Math.round(parseFloat(e.tags.ele));
    if (s.eleWeb) d.eleWeb = s.eleWeb;
    if (s.modo !== 'recta') {
      const j = await ruta(CASA, pt, s.modo);
      const r = j.routes[0], carreteras = [];
      for (const leg of r.legs) for (const st of leg.steps) { const ref = (st.ref || '').split(';')[0].trim(); if (ref && st.distance > 300 && !carreteras.includes(ref)) carreteras.push(ref); }
      Object.assign(d, { km: +(r.distance / 1000).toFixed(1), metros: Math.round(r.distance), min: Math.max(1, Math.round(r.duration / 60)), carreteras, snap: [Math.round(j.waypoints[0].distance), Math.round(j.waypoints[1].distance)] });
      await dormir(1300);
    }
  } catch (er) { d.error = er.message; }
  salida.sitios[s.id] = d;
  console.log(s.id.padEnd(13), (d.osmNombre || '').padEnd(32), d.km !== undefined ? `${d.km} km ${d.min} min ${d.carreteras.join('>')} snap ${d.snap}` : `recta ${d.recta} km ele ${d.ele}`, d.suWeb ? `(su web: ${d.suWeb} km)` : '', d.error || '');
}
fs.writeFileSync(path.join(RAIZ, 'data/distancias.json'), JSON.stringify(salida, null, 1));
console.log('→ data/distancias.json (casa de ' + VIA_F + ')');
