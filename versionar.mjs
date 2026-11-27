/* Pone ?v=<huella> a los CSS y JS propios de cada HTML (la de js/lugar.js incluye también js/lugar/, img/lugar/ y
   data/lugar*.json), para que GitHub Pages
   no sirva ficheros viejos de la cache del navegador tras un cambio.
   Solo toca los atributos href= y src= (nunca texto suelto que se parezca). */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const huellas = new Map();

function huella(rel) {
  if (huellas.has(rel)) return huellas.get(rel);
  const f = path.join(RAIZ, rel);
  if (!fs.existsSync(f)) return null;
  const hash = crypto.createHash('sha1').update(fs.readFileSync(f));
  // js/lugar.js carga después sus JSON, sus imágenes y js/lugar/escena.js con su MISMA ?v=: su huella los incluye a todos
  // (si se rehace solo un JSON o una imagen del 3D, cambia la huella y Pages no sirve lo viejo). LUGAR.md, «Para Web» 9.
  if (rel === 'js/lugar.js') for (const extra of dependenciasLugar()) hash.update(extra).update(fs.readFileSync(path.join(RAIZ, extra)));
  const h = hash.digest('hex').slice(0, 8);
  huellas.set(rel, h);
  return h;
}

function dependenciasLugar() {
  const lista = [];
  const recorrer = (dir) => { const d = path.join(RAIZ, dir); if (!fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((x, y) => x.name.localeCompare(y.name))) { const r = dir + '/' + e.name; if (e.isDirectory()) recorrer(r); else lista.push(r); } };
  recorrer('js/lugar'); recorrer('img/lugar');
  for (const f of fs.readdirSync(path.join(RAIZ, 'data')).sort()) if (/^lugar.*.json$/.test(f)) lista.push('data/' + f);
  return lista;
}

let tocados = 0;
for (const html of fs.readdirSync(RAIZ).filter((f) => f.endsWith('.html') && !f.endsWith('.src.html'))) {
  const p = path.join(RAIZ, html);
  const antes = fs.readFileSync(p, 'utf8');
  const despues = antes.replace(
    /(\b(?:href|src)=")((?:css|js)\/[A-Za-z0-9._\/-]+\.(?:css|js))(?:\?v=[0-9a-f]+)?(")/g,
    (todo, pre, rel, post) => {
      const h = huella(rel);
      return h ? pre + rel + '?v=' + h + post : todo;
    });
  if (despues !== antes) {
    fs.writeFileSync(p, despues);
    tocados++;
    console.log('  ' + html);
  }
}
console.log(`${tocados} html actualizados, ${huellas.size} ficheros con huella`);
