// Contraste de las parejas de color de css/base.css: el papel (con el acento de cada estación) y la sección oscura.
// WCAG 2 para el mínimo y APCA para ELEGIR el texto sobre el acento (memoria «Texto sobre el acento: APCA»).
//   node scripts/paleta.mjs  → sale con 1 si algo no llega
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const css = fs.readFileSync(path.join(RAIZ, 'css/base.css'), 'utf8');
function bloque(selector) {
  const i = css.indexOf(selector + ' {');
  if (i < 0) throw new Error('falta ' + selector);
  const v = {};
  for (const m of css.slice(css.indexOf('{', i) + 1, css.indexOf('}', i)).matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)) v[m[1]] = m[2];
  return v;
}
const canal = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const lum = (hex) => { const c = canal(hex).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export function apca(texto, fondo) {
  const Y = (hex) => { const [r, g, b] = canal(hex).map((x) => x ** 2.4); let y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b; return y < 0.022 ? y + (0.022 - y) ** 1.414 : y; };
  const t = Y(texto), f = Y(fondo);
  if (Math.abs(f - t) < 0.0005) return 0;
  const lc = f > t ? (f ** 0.56 - t ** 0.57) * 1.14 : (f ** 0.65 - t ** 0.62) * 1.14;
  return Math.abs(lc) < 0.1 ? 0 : (lc > 0 ? lc - 0.027 : lc + 0.027) * 100;
}
const CLARO = bloque(':root'), OSC = { ...CLARO, ...bloque('.oscuro, #lugar') };
const filas = [];
const par = (a, b, min, que, donde) => filas.push([donde, a, b, min, que]);
for (const f of ['fondo', 'fondo-2', 'superficie']) {
  par(CLARO.texto, CLARO[f], 7, 'texto sobre --' + f, 'papel');
  par(CLARO['texto-suave'], CLARO[f], 4.5, 'texto secundario sobre --' + f, 'papel');
  par(CLARO['menta-texto'], CLARO[f], 4.5, 'menta como texto y enlaces sobre --' + f, 'papel');
  par(OSC.texto, OSC[f], 7, 'texto sobre --' + f, 'oscuro');
  par(OSC['texto-suave'], OSC[f], 4.5, 'texto secundario sobre --' + f, 'oscuro');
  par(OSC['menta-texto'], OSC[f], 4.5, 'menta sobre --' + f, 'oscuro');
}
par(CLARO.menta, CLARO.fondo, 1.2, 'la menta de la marca como superficie (no es texto)', 'papel');
console.log(`La menta de la marca (${CLARO.menta}) como texto sobre el papel: ${contraste(CLARO.menta, CLARO.fondo).toFixed(2)}:1 → --menta-texto ${CLARO['menta-texto']} (${contraste(CLARO['menta-texto'], CLARO.fondo).toFixed(2)}:1)`);
// el acento de cada estación: como texto sobre el papel y como fondo de botón (texto claro u oscuro, por APCA)
for (const est of ['invierno', 'primavera', 'verano', 'otono']) {
  const v = bloque(`html[data-estacion="${est}"]`);
  for (const f of ['fondo', 'fondo-2', 'superficie']) par(v.acento, CLARO[f], 4.5, `acento de ${est} como texto sobre --${f}`, est);
  par(CLARO['sobre-acento'], v.acento, 4.5, `botón de ${est}`, est);
  par(CLARO['sobre-acento'], v['acento-fuerte'], 4.5, `botón de ${est} al pasar`, est);
  console.log(`${est}: sobre el acento ${v.acento}, papel claro Lc ${apca(CLARO['sobre-acento'], v.acento).toFixed(0)} · tinta Lc ${apca(CLARO.texto, v.acento).toFixed(0)} → claro`);
}
// los suelos de la portada (ladera de cada estación) con texto negro y secundario
for (const [est, hex] of Object.entries({ invierno: '#FAFBFB', primavera: '#F8F9F6', verano: '#EDF1DE', otono: '#F1EADC' })) {
  par(CLARO.texto, hex, 7, `texto sobre el suelo de ${est}`, 'portada');
  par(CLARO['texto-suave'], hex, 4.5, `secundario sobre el suelo de ${est}`, 'portada');
}
par(OSC.texto, '#262825', 7, 'aviso de cookies y mando', 'fijos');
let mal = 0;
for (const [donde, ca, cb, min, que] of filas) {
  const c = contraste(ca, cb), ok = c >= min; if (!ok) mal++;
  console.log(`  ${ok ? 'ok ' : 'MAL'} ${c.toFixed(2).padStart(6)} ≥ ${String(min).padEnd(3)} ${donde.padEnd(9)} ${ca} sobre ${cb} (${que})  APCA Lc ${apca(ca, cb).toFixed(0)}`);
}
console.log(mal ? `\n${mal} parejas por debajo` : '\nTodas las parejas llegan a su mínimo');
process.exitCode = mal ? 1 : 0;
