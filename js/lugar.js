/* ------------------------------------------------------------------
   La Estación · lugar.js · «Última parada» (agente Lugar 3D)
   window.Estacion.lugar.montar(el, { movimiento, densidad, webgl, estacion })
     → { destruir(), cambiarEstacion(nombre), listo (promesa), estado(), ver3d(), verPlano(), irA(km) }

   El tren sube el valle del Aller por la vía real de FEVE (OpenStreetMap), de
   Moreda al tope de vía de Collanzo, parando en sus nueve estaciones y apeaderos;
   la cámara lo sigue con el scroll sobre el relieve (MDT05/MDT25) y la ortofoto
   (PNOA) del IGN, CC BY 4.0, a escala real. Al final el tren se para en el tope y
   la cámara gira hacia el edificio azul junto al río. El sol y la luna son los de
   ahora (Estacion.ahora(), que admite ?fecha= y ?hora=) y el relieve echa su
   sombra, calculada en el navegador solo cuando el sol cambia.
   - Este fichero (con defer) lleva el plan B, los datos y el arranque. La escena
     (js/lugar/escena.js) y Three.js 0.160.0 (copia propia en vendor/) se piden con
     import() solo cuando hace falta (en el móvil, nunca antes de pulsar el botón).
   - Plan B en el mismo hueco (sin WebGL, movimiento reducido, «sobria», ahorro de
     datos, móvil antes del botón, navegador automatizado, equipo sin tarjeta
     gráfica, mientras carga el 3D y si falla): el mapa del valle con la vía, sus
     paradas, el perfil de la línea y una regla para recorrerla.
   - Modo ligero (?ligera, densidad 'ligera' o un equipo que pinta con la CPU):
     relieve más grueso, sin mapa de sombras, DPR 1; sin tarjeta gráfica empieza
     en el plan B con el botón «Ver el viaje en 3D (versión ligera)».
   El HTML que trae `el` es el respaldo: se guarda y se repone al destruir.
   Parámetros: ?fps · ?sin-webgl · ?ligera · ?lugar=3d (fuerza el 3D en un
   navegador automatizado; solo para pruebas).
   ------------------------------------------------------------------ */
(function () {
  'use strict';
  var A = (window.Estacion = window.Estacion || {});
  if (A.lugar && A.lugar.montar) return;

  var SCRIPT = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) || '';
  var RAIZ = SCRIPT ? new URL('../', SCRIPT).href : (typeof location !== 'undefined' ? new URL('./', location.href).href : './');
  var VER = SCRIPT.indexOf('?') > 0 ? SCRIPT.slice(SCRIPT.indexOf('?')) : '';       // la misma huella que le ponga versionar.mjs
  var BASE = RAIZ + 'img/lugar/';
  var VIA = RAIZ + 'data/lugar-via.json' + VER;
  var ESCENA = RAIZ + 'data/lugar-escena.json' + VER;
  var THREE_URL = RAIZ + 'vendor/three-0.160.0.module.min.js';
  var ESCENA_JS = RAIZ + 'js/lugar/escena.js' + VER;
  var RAD = Math.PI / 180;
  var ESTACIONES = ['invierno', 'primavera', 'verano', 'otono'];

  /* ============ utilidades ============ */
  var lim = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var suave = function (a, b, x) { var t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var hexA = function (c) { return [1, 3, 5].map(function (i) { return parseInt(c.slice(i, i + 2), 16); }); };
  var mezcla = function (a, b, t) { var x = hexA(a), y = hexA(b); return '#' + x.map(function (v, i) { return pad(Math.round(lim(lerp(v, y[i], t), 0, 255)).toString(16)); }).join(''); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var coma = function (v, d) { return v.toFixed(d === undefined ? 1 : d).replace('.', ','); };
  var miles = function (v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  var RUMBOS = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];
  var rumbo = function (az) { return RUMBOS[Math.round((((az % 360) + 360) % 360) / 45) % 8]; };
  function ahora() { try { if (A.ahora) { var f = A.ahora(); if (f instanceof Date && !isNaN(f)) return f; } } catch (e) { /* sin ahora.js */ } return new Date(); }
  var fmtHora = null;
  function horaDe(f) {
    try { fmtHora = fmtHora || new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hour12: false }); return fmtHora.format(f); }
    catch (e) { return pad(f.getHours()) + ':' + pad(f.getMinutes()); }
  }

  /* ============ el sol (fórmulas de la NOAA / Meeus; las de Camín de Muniellos, validadas contra JPL Horizons) ============ */
  // { azimut (desde el norte, hacia el este), altura (aparente, con refracción), alturaGeometrica } en grados
  function sol(f, lat, lon) {
    var jd = f.valueOf() / 864e5 + 2440587.5, T = (jd - 2451545) / 36525;
    var L0 = (((280.46646 + T * (36000.76983 + T * 0.0003032)) % 360) + 360) % 360;
    var M = 357.52911 + T * (35999.05029 - 0.0001537 * T), Mr = M * RAD;
    var e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
    var C = Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) + Math.sin(3 * Mr) * 0.000289;
    var om = (125.04 - 1934.136 * T) * RAD;
    var lam = (L0 + C - 0.00569 - 0.00478 * Math.sin(om)) * RAD;
    var eps = (23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(om)) * RAD;
    var dec = Math.asin(Math.sin(eps) * Math.sin(lam));
    var y = Math.tan(eps / 2); y *= y;
    var L0r = L0 * RAD;
    var eqT = 4 / RAD * (y * Math.sin(2 * L0r) - 2 * e * Math.sin(Mr) + 4 * e * y * Math.sin(Mr) * Math.cos(2 * L0r) - 0.5 * y * y * Math.sin(4 * L0r) - 1.25 * e * e * Math.sin(2 * Mr));
    var minUTC = (((f.valueOf() % 864e5) + 864e5) % 864e5) / 6e4;
    var tst = (((minUTC + eqT + 4 * lon) % 1440) + 1440) % 1440;
    var ha = (tst / 4 - 180) * RAD, la = lat * RAD;
    var cosZ = lim(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha), -1, 1);
    var geo = 90 - Math.acos(cosZ) / RAD;
    var az = (Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(la) - Math.tan(dec) * Math.cos(la)) / RAD + 180 + 360) % 360;
    var refr = geo > -1 ? 1.02 / Math.tan((geo + 10.3 / (geo + 5.11)) * RAD) / 60 : 0;      // Bennett, en grados
    return { azimut: az, altura: geo + refr, alturaGeometrica: geo };
  }

  /* ============ la luna (fórmulas de SunCalc, V. Agafonkin; solo para la noche) ============ */
  var J1970 = 2440588, J2000 = 2451545, OBL = RAD * 23.4397;
  var diasJ = function (f) { return f.valueOf() / 864e5 - 0.5 + J1970 - J2000; };
  var ascRec = function (l, b) { return Math.atan2(Math.sin(l) * Math.cos(OBL) - Math.tan(b) * Math.sin(OBL), Math.cos(l)); };
  var declin = function (l, b) { return Math.asin(Math.sin(b) * Math.cos(OBL) + Math.cos(b) * Math.sin(OBL) * Math.sin(l)); };
  function luna(f, lat, lon) {
    var d = diasJ(f), phi = RAD * lat;
    var L = RAD * (218.316 + 13.176396 * d), M = RAD * (134.963 + 13.064993 * d), F = RAD * (93.272 + 13.22935 * d);
    var l = L + RAD * 6.289 * Math.sin(M), b = RAD * 5.128 * Math.sin(F), dist = 385001 - 20905 * Math.cos(M);
    var ra = ascRec(l, b), dec = declin(l, b);
    var Ms = RAD * (357.5291 + 0.98560028 * d), Ls = Ms + RAD * (1.9148 * Math.sin(Ms) + 0.02 * Math.sin(2 * Ms) + 0.0003 * Math.sin(3 * Ms)) + RAD * 102.9372 + Math.PI;
    var sra = ascRec(Ls, 0), sdec = declin(Ls, 0);
    var H = RAD * (280.16 + 360.9856235 * d) + RAD * lon - ra;
    var alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)) / RAD;
    var az = (Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)) / RAD + 180 + 360) % 360;
    var fi = Math.acos(Math.sin(sdec) * Math.sin(dec) + Math.cos(sdec) * Math.cos(dec) * Math.cos(sra - ra));
    var inc = Math.atan2(149598000 * Math.sin(fi), dist - 149598000 * Math.cos(fi));
    var ang = Math.atan2(Math.cos(sdec) * Math.sin(sra - ra), Math.sin(sdec) * Math.cos(dec) - Math.cos(sdec) * Math.sin(dec) * Math.cos(sra - ra));
    return { alt: alt, az: az, luz: (1 + Math.cos(inc)) / 2, fase: 0.5 + 0.5 * inc * (ang < 0 ? -1 : 1) / Math.PI };
  }

  /* ============ el cielo según la altura del sol ============ */
  var CIELO = [            // [altura del sol, cenit, horizonte]
    [-18, '#05070e', '#0b1020'],
    [-10, '#0b1331', '#23294b'],
    [-4, '#23315d', '#8b5d6d'],
    [0, '#3d5994', '#ef9f7b'],
    [5, '#5b81be', '#f5c8a1'],
    [15, '#6d97cf', '#dde6ed'],
    [40, '#4d83c5', '#d0dfeb'],
  ];
  function cieloPara(alt) {
    if (alt <= CIELO[0][0]) return { cz: CIELO[0][1], ch: CIELO[0][2] };
    for (var i = 1; i < CIELO.length; i++) {
      if (alt <= CIELO[i][0]) { var a = CIELO[i - 1], b = CIELO[i], t = (alt - a[0]) / (b[0] - a[0]); return { cz: mezcla(a[1], b[1], t), ch: mezcla(a[2], b[2], t) }; }
    }
    var u = CIELO[CIELO.length - 1]; return { cz: u[1], ch: u[2] };
  }
  function fraseCielo(f, lat, lon, fijada) {
    var s = sol(f, lat, lon), h = horaDe(f), ini = fijada ? 'A las ' + h : 'Ahora, ' + h;
    if (s.altura > 0.5) return ini + ': el sol está al ' + rumbo(s.azimut) + ', a ' + Math.round(s.altura) + '° sobre el horizonte.';
    if (s.altura > -6) return ini + ': el sol está justo bajo el horizonte, al ' + rumbo(s.azimut) + '.';
    var l = luna(f, lat, lon);
    return ini + ': es de noche en el valle del Aller' + (l.alt > 0 && l.luz > 0.05 ? '; la luna está al ' + rumbo(l.az) + ', a ' + Math.round(l.alt) + '°.' : '.');
  }

  /* ============ interpolación ============ */
  function monotona(ps, vs) {          // Hermite con tangentes de Fritsch-Butland
    var n = ps.length, d = [], m = [], i;
    for (i = 0; i < n - 1; i++) d[i] = (vs[i + 1] - vs[i]) / (ps[i + 1] - ps[i]);
    m[0] = 0; m[n - 1] = 0;
    for (i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) { m[i] = 0; continue; }
      var h0 = ps[i] - ps[i - 1], h1 = ps[i + 1] - ps[i];
      m[i] = 3 * (h0 + h1) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]);
    }
    var k = 0;
    return function (p) {
      if (p <= ps[0]) return vs[0];
      if (p >= ps[n - 1]) return vs[n - 1];
      if (p < ps[k]) k = 0;
      while (k < n - 2 && p > ps[k + 1]) k++;
      var h = ps[k + 1] - ps[k], t = (p - ps[k]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * vs[k] + (t3 - 2 * t2 + t) * h * m[k] + (-2 * t3 + 3 * t2) * vs[k + 1] + (t3 - t2) * h * m[k + 1];
    };
  }
  function lineal(xs, ys) {
    var k = 0, n = xs.length;
    return function (x) {
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n - 1]) return ys[n - 1];
      if (x < xs[k]) k = 0;
      while (k < n - 2 && x > xs[k + 1]) k++;
      return ys[k] + (ys[k + 1] - ys[k]) * (x - xs[k]) / (xs[k + 1] - xs[k]);
    };
  }

  /* ============ el horario del viaje: el scroll → el km del tren, con paradas ============ */
  // Recorrido trapezoidal (arranca, va, frena) entre paradas; en cada parada el tren se queda quieto un rato del scroll.
  // p en [0, fin]; de fin a 1, el final (la cámara gira hacia la casa). kmF: el km del tope; el tren se para con la
  // cabeza a 6 m del tope.
  var TA = 0.26;
  function trapecio(t) {
    t = lim(t, 0, 1);
    var x = t < TA ? t * t / (2 * TA) : t <= 1 - TA ? TA / 2 + (t - TA) : 1 - TA - (1 - t) * (1 - t) / (2 * TA);
    return x / (1 - TA);
  }
  function horario(hitos, kmF, fin) {
    var paradas = hitos.filter(function (h) { return h.tipo === 'estacion' || h.tipo === 'apeadero'; }).map(function (h) { return { h: h, km: h.km }; });
    paradas[paradas.length - 1].km = kmF - 0.006;
    var DW_I = 0.022, DW_EXT = 0.03, n = paradas.length, dw = paradas.map(function (_, i) { return i === 0 || i === n - 1 ? DW_EXT : DW_I; });
    var libre = fin - dw.reduce(function (s, v) { return s + v; }, 0), pesos = [], sp = 0, i;
    for (i = 0; i < n - 1; i++) { pesos[i] = Math.pow(paradas[i + 1].km - paradas[i].km, 0.72); sp += pesos[i]; }
    var tramos = [], p = 0;              // [{p0, p1, tipo: 'parada'|'marcha', i, km0, km1}]
    for (i = 0; i < n; i++) {
      tramos.push({ p0: p, p1: p + dw[i], tipo: 'parada', i: i, km0: paradas[i].km, km1: paradas[i].km }); p += dw[i];
      if (i < n - 1) { var d = libre * pesos[i] / sp; tramos.push({ p0: p, p1: p + d, tipo: 'marcha', i: i, km0: paradas[i].km, km1: paradas[i + 1].km }); p += d; }
    }
    function en(pp) {
      if (pp >= fin) return { km: paradas[n - 1].km, parada: n - 1, marcha: 0, final: lim((pp - fin) / (1 - fin), 0, 1) };
      for (var k = 0; k < tramos.length; k++) {
        var t = tramos[k];
        if (pp < t.p1 || k === tramos.length - 1) {
          if (t.tipo === 'parada') return { km: t.km0, parada: t.i, marcha: 0, final: 0 };
          var u = (pp - t.p0) / (t.p1 - t.p0), v = u < TA ? u / TA : u > 1 - TA ? (1 - u) / TA : 1;
          return { km: t.km0 + (t.km1 - t.km0) * trapecio(u), parada: -1, marcha: v, final: 0, desde: t.i };
        }
      }
      return { km: 0, parada: 0, marcha: 0, final: 0 };
    }
    function pDe(km) {                    // el p en el que el tren llega a ese km (para los botones de la tira)
      for (var k = 0; k < tramos.length; k++) {
        var t = tramos[k];
        if (t.tipo === 'parada' && Math.abs(km - t.km0) < 0.03) return (t.p0 + t.p1) / 2;
        if (t.tipo === 'marcha' && km >= t.km0 && km <= t.km1) {
          var a = 0, b = 1;
          for (var it = 0; it < 30; it++) { var m = (a + b) / 2; if (t.km0 + (t.km1 - t.km0) * trapecio(m) < km) a = m; else b = m; }
          return t.p0 + (t.p1 - t.p0) * (a + b) / 2;
        }
      }
      return km <= 0 ? 0 : fin;
    }
    return { paradas: paradas, tramos: tramos, en: en, pDe: pDe, fin: fin };
  }
  // el hito en el que se está (el último ya pasado) y la parada siguiente
  function hitoEn(hitos, km) {
    var i = 0;
    for (var k = 0; k < hitos.length; k++) if (hitos[k].km <= km + 0.02) i = k;
    var sig = null;
    for (k = i + 1; k < hitos.length; k++) if (hitos[k].tipo === 'estacion' || hitos[k].tipo === 'apeadero') { sig = hitos[k]; break; }
    return { actual: hitos[i], indice: i, siguiente: sig };
  }
  function paradaAntes(hitos, km) {
    var r = null;
    hitos.forEach(function (h) { if ((h.tipo === 'estacion' || h.tipo === 'apeadero') && h.km <= km + 0.03) r = h; });
    return r;
  }
  var ETIQUETA = { estacion: 'Estación', apeadero: 'Apeadero', tunel: 'Túnel', puente: 'Puente', pueblo: 'Pueblo junto a la vía', tope: 'Fin de la vía' };
  function conArticulo(h) {
    var n = h.nombre;
    if (h.tipo === 'tunel' || h.tipo === 'puente' || h.tipo === 'tope') return 'el ' + n.charAt(0).toLowerCase() + n.slice(1);
    return n;
  }

  /* ============ alturas: PNG RGB → metros (y B, la distancia a la vía) ============ */
  function cargarAlturas(url, conB) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error('alturas ' + r.status); return r.blob(); })
      .then(function (b) {
        var op = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
        return (window.createImageBitmap ? createImageBitmap(b, op).catch(function () { return createImageBitmap(b); }) : Promise.reject(new Error('sin createImageBitmap')));
      })
      .then(function (bmp) {
        var c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
        var g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
        var d = g.getImageData(0, 0, c.width, c.height).data, n = c.width * c.height, out = new Float32Array(n), bb = conB ? new Uint8Array(n) : null;
        for (var i = 0; i < n; i++) { out[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 10 - 100; if (bb) bb[i] = d[i * 4 + 2]; }
        if (bmp.close) bmp.close();
        return { w: c.width, h: c.height, data: out, b: bb };
      });
  }
  function muestreador(r, canal) {
    var sx = (r.w - 1) / (r.x1 - r.x0), sz = (r.h - 1) / (r.z1 - r.z0), w = r.w, h = r.h, a = canal || r.data;
    return function (x, z) {
      var fx = lim((x - r.x0) * sx, 0, w - 1.0001), fz = lim((z - r.z0) * sz, 0, h - 1.0001);
      var i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * w + i;
      return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + w] * (1 - u) + a[k + w + 1] * u) * v;
    };
  }

  /* ============ la sombra del relieve (en el navegador, sin GPU) ============ */
  function sombraRelieve(hFn, caja, W, H, az, alt, out, j0, j1, hMax) {
    var dx = Math.sin(az * RAD), dz = -Math.cos(az * RAD), tanS = Math.tan(alt * RAD);
    var pw = (caja.x1 - caja.x0) / W, ph = (caja.z1 - caja.z0) / H, wd = 0.0047 * (1 + tanS * tanS);
    for (var j = j0; j < j1; j++) {
      for (var i = 0; i < W; i++) {
        var luz = 0;
        if (alt > -1) {
          var x = caja.x0 + (i + 0.5) * pw, z = caja.z0 + (j + 0.5) * ph, y = hFn(x, z) + 1.5, t = 15, maxT = -10;
          while (t < 16000) {
            var a = (hFn(x + dx * t, z + dz * t) - y) / t;
            if (a > maxT) { maxT = a; if (maxT > tanS + wd) break; }
            if (y + (tanS + wd) * t > hMax) break;
            t += Math.min(t * 0.12 + 10, 220);
          }
          luz = suave(-wd, wd, tanS - maxT);
        }
        var k = (j * W + i) * 4, v = Math.round(luz * 255);
        out[k] = v; out[k + 1] = v; out[k + 2] = v; out[k + 3] = 255;
      }
    }
  }

  /* ============ el perfil de la línea (SVG) ============ */
  function perfil(via, o) {
    var W = o.w, H = o.h, mi = o.izq || 0, md = o.der || 0, ma = o.arriba || 0, mb = o.abajo || 0;
    var R = via.ruta, kmF = R[R.length - 1][3];
    var c0 = Math.floor((via.tramo.cotaMin - 20) / 50) * 50, c1 = Math.ceil((via.tramo.cotaMax + 20) / 50) * 50;
    var X = function (km) { return mi + (W - mi - md) * km / kmF; };
    var Y = function (c) { return H - mb - (H - ma - mb) * (c - c0) / (c1 - c0); };
    var linea = R.map(function (p, i) { return (i ? 'L' : 'M') + X(p[3]).toFixed(1) + ' ' + Y(p[2]).toFixed(1); }).join('');
    var area = linea + 'L' + X(kmF).toFixed(1) + ' ' + (H - mb) + 'L' + X(0).toFixed(1) + ' ' + (H - mb) + 'Z';
    var exag = ((H - ma - mb) / (c1 - c0)) / ((W - mi - md) / (kmF * 1000));
    return { linea: linea, area: area, X: X, Y: Y, c0: c0, c1: c1, kmF: kmF, exageracion: exag };
  }
  function cotaEn(via) { return lineal(via.ruta.map(function (p) { return p[3]; }), via.ruta.map(function (p) { return p[2]; })); }

  /* ============ módulo ============ */
  function montar(el, opciones) {
    opciones = opciones || {};
    var q = new URLSearchParams(location.search);
    var reduce = opciones.movimiento === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sobria = opciones.densidad === 'sobria';
    var movil = matchMedia('(max-width: 820px)').matches || matchMedia('(pointer: coarse)').matches;
    var ahorro = !!(navigator.connection && navigator.connection.saveData);
    var forzar3d = q.get('lugar') === '3d';                                       // solo para pruebas
    var automatizado = !!navigator.webdriver && !forzar3d;                         // Playwright: nunca pinta el 3D
    var sinWebgl = opciones.webgl === false || q.has('sin-webgl') || automatizado;
    var ligera = q.has('ligera') || opciones.densidad === 'ligera', porCPU = false;
    if (!sinWebgl && !sobria && !reduce) {
      try {
        var cv0 = document.createElement('canvas'), gl0 = cv0.getContext('webgl2');
        sinWebgl = !gl0;
        if (gl0) {                                   // ¿pinta con la CPU? (Chrome sin aceleración, SwiftShader, llvmpipe)
          var ext = gl0.getExtension('WEBGL_debug_renderer_info');
          porCPU = /swiftshader|llvmpipe|software|basic render/i.test(ext ? gl0.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '');
          var lose = gl0.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
        }
      } catch (e) { sinWebgl = true; }
      if (forzar3d) sinWebgl = false;
    }
    if (porCPU) ligera = true;
    var puede3d = !sinWebgl && !sobria && !reduce;
    var auto3d = puede3d && !movil && !ahorro && !porCPU;
    var fijada = A.deprueba !== undefined ? !!A.deprueba : (q.has('hora') || q.has('fecha'));
    var respaldo = el.innerHTML;
    var estacionAct = ESTACIONES.indexOf(opciones.estacion) >= 0 ? opciones.estacion : (ESTACIONES.indexOf(A.estacion) >= 0 ? A.estacion : null);
    var estado = { modo: 'plano', destruido: false, error3d: null, cargado: false, p: 0, pVis: 0, km: 0, calidad: 0, hito: '', parada: '', ligera: ligera, porCPU: porCPU, estacion: estacionAct };
    var escuchas = [];
    var escucha = function (o, ev, fn, op) { o.addEventListener(ev, fn, op); escuchas.push(function () { o.removeEventListener(ev, fn, op); }); };
    var t3 = null, meta = null, via = null, cargando = null, intervalo = 0, cotaDe = null, planoB = null, tira = null, hor = null;
    var FIN = 0.86;

    /* ---------- DOM ---------- */
    el.classList.add('lugar-mod');
    if (estacionAct) el.dataset.estacion = estacionAct;
    el.innerHTML =
      '<div class="lugar__pista">' +
        '<div class="lugar__escenario">' +
          '<p class="lugar__sr" data-l="resumen"></p>' +
          '<p class="lugar__botones"><button type="button" class="lugar__btn lugar__btn--velo" data-l="saltar">Saltar el viaje</button>' +
          '<button type="button" class="lugar__btn lugar__btn--velo" data-l="aplano">Ver el mapa</button></p>' +
          '<div class="lugar__espera" data-l="espera"><p class="lugar__aviso" data-l="aviso" role="status"></p></div>' +
          '<div class="lugar__rotulos" aria-hidden="true"></div>' +
          '<div class="lugar__panel" aria-hidden="true">' +
            '<p class="lugar__panel-linea">Línea Ujo–Collanzo · ancho métrico</p>' +
            '<p class="lugar__cartel" data-l="cartel"><span class="lugar__cartel-tipo" data-l="cartelTipo"></span><b data-l="cartelNombre"></b></p>' +
            '<p class="lugar__dato"><span><b data-l="km">0,0</b> km</span><span><b data-l="cota">0</b> m</span><span data-l="kmDe"></span></p>' +
            '<p class="lugar__sig" data-l="sig"></p>' +
          '</div>' +
          '<p class="lugar__cielo" data-l="cielo3d"></p>' +
          '<div class="lugar__tira" data-l="tira"></div>' +
          '<p class="lugar__creditos">Relieve y foto aérea: IGN (CC BY 4.0) · Vía y nombres: OpenStreetMap · Edificios: Catastro</p>' +
        '</div>' +
      '</div>' +
      '<div class="lugar__planob">' +
        '<div class="lugar__cifras" data-l="cifras"></div>' +
        '<figure class="lugar__mapa">' +
          '<div class="lugar__mapa-marco" data-l="mapa"></div>' +
          '<figcaption data-l="mapaPie"></figcaption>' +
        '</figure>' +
        '<div class="lugar__linea">' +
          '<div class="lugar__recorre">' +
            '<label class="lugar__regla"><span class="lugar__regla-tit">Recorre la línea</span>' +
            '<input type="range" data-l="regla" min="0" max="17.4" step="0.01" value="0" aria-label="Kilómetro de la vía, de Moreda al tope de Collanzo"></label>' +
            '<p class="lugar__lectura" data-l="lectura" aria-live="polite"></p>' +
          '</div>' +
          '<figure class="lugar__perfil"><div data-l="perfil"></div><figcaption data-l="perfilPie"></figcaption></figure>' +
        '</div>' +
        '<div class="lugar__pie2">' +
          '<ol class="lugar__lista" data-l="lista"></ol>' +
          '<div class="lugar__notas">' +
            '<p class="lugar__cielo" data-l="cielo2d"></p>' +
            '<p class="lugar__servicio" data-l="servicio"></p>' +
            '<p class="lugar__acciones"><button type="button" class="lugar__btn" data-l="a3d" hidden>Ver el viaje en 3D</button></p>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<p class="lugar__fuente" data-l="fuente">Relieve MDT05 y MDT25 y foto aérea PNOA © Instituto Geográfico Nacional (CC BY 4.0), a escala real y sin exagerar. Trazado de la vía, estaciones, túneles, puente y nombres © colaboradores de OpenStreetMap (ODbL). Edificios © Dirección General del Catastro. Horario: datos abiertos de Renfe. El sol se calcula en tu navegador para el valle del Aller.</p>';
    var $ = function (k, raiz) { return (raiz || el).querySelector('[data-l="' + k + '"]'); };
    var pista = el.querySelector('.lugar__pista'), escenario = el.querySelector('.lugar__escenario');
    var capaRot = el.querySelector('.lugar__rotulos');
    var aviso = $('aviso');
    var avisar = function (t) { aviso.textContent = t || ''; };

    function ponModo(m) {
      estado.modo = m;
      el.dataset.modo = m;
      if (t3) t3.activo(m === '3d');
      var b = $('a3d');
      if (!b) return;
      b.hidden = !(puede3d && m === 'plano' && !estado.error3d && meta);
      b.textContent = ligera ? 'Ver el viaje en 3D (versión ligera)' : 'Ver el viaje en 3D';
    }

    /* ---------- el cielo de ahora (texto) ---------- */
    function ponCielo() {
      if (!meta) return;
      var f = ahora(), t = fraseCielo(f, meta.lat, meta.lon, fijada);
      $('cielo3d').textContent = t; $('cielo2d').textContent = t + (puede3d ? ' En el viaje en 3D, la luz y las sombras del valle son las de este momento.' : '');
      if (t3) t3.luces(f);
    }

    /* ---------- el km del tren: cartel, dato, siguiente parada ---------- */
    function ponKm(km, r) {
      if (!via) return;
      estado.km = km;
      var h = hitoEn(via.hitos, km), c = cotaDe(km), kmF = via.ruta[via.ruta.length - 1][3];
      estado.hito = h.actual.nombre;
      $('km').textContent = coma(km, 1); $('cota').textContent = Math.round(c);
      var cartel = $('cartel'), enParada = r && r.parada >= 0 ? hor.paradas[r.parada].h : null, fin = r && r.final > 0;
      if (fin) {
        cartel.dataset.tipo = 'casa'; $('cartelTipo').textContent = 'A ' + via.metrosCasaTope + ' m del tope'; $('cartelNombre').textContent = 'La Estación';
        $('sig').textContent = 'El edificio azul junto al río Aller: Ctra. General, 2.';
      } else if (enParada) {
        cartel.dataset.tipo = enParada.tipo; $('cartelTipo').textContent = r.parada === hor.paradas.length - 1 ? 'Estación término' : ETIQUETA[enParada.tipo];
        $('cartelNombre').textContent = enParada.nombre;
        $('sig').textContent = h.siguiente && r.parada < hor.paradas.length - 1 ? 'Próxima: ' + h.siguiente.nombre + ', a ' + coma(h.siguiente.km - km, 1) + ' km' : 'Aquí se acaba la vía.';
      } else {
        var ant = paradaAntes(via.hitos, km);
        cartel.dataset.tipo = 'marcha';
        $('cartelTipo').textContent = ant ? 'Saliendo de ' + ant.nombre : '';
        $('cartelNombre').textContent = h.siguiente ? 'Hacia ' + h.siguiente.nombre : 'Hacia el tope';
        var d = h.siguiente ? h.siguiente.km - km : kmF - km;
        $('sig').textContent = (h.actual.tipo !== 'estacion' && h.actual.tipo !== 'apeadero' && km - h.actual.km < 0.4 ? (h.actual.tipo === 'pueblo' ? 'Junto a ' + h.actual.nombre : conArticulo(h.actual).replace(/^el /, 'Por el ')) + ' · ' : '') +
          (d < 1 ? 'faltan ' + Math.max(10, Math.round(d * 100) * 10) + ' m' : 'faltan ' + coma(d, 1) + ' km');
      }
      estado.parada = enParada ? enParada.nombre : '';
      if (tira) tira.mover(km, h.indice);
    }
    function irA(km) {
      if (!meta) return;
      if (estado.modo !== '3d') { if (planoB) planoB.mover(km); return; }
      var p = km >= meta.kmFinal + 0.5 ? 1 : hor.pDe(km);
      var r = pista.getBoundingClientRect(), largo = pista.offsetHeight - escenario.offsetHeight;
      window.scrollTo({ top: r.top + window.scrollY + p * largo, behavior: reduce ? 'auto' : 'smooth' });
    }

    /* ---------- la tira: el esquema de la línea con las paradas como botones ---------- */
    function montarTira() {
      var kmF = via.ruta[via.ruta.length - 1][3], caja = $('tira');
      var par = via.hitos.filter(function (h) { return h.tipo === 'estacion' || h.tipo === 'apeadero'; });
      caja.innerHTML = '<span class="lugar__tira-via"></span><span class="lugar__tira-hecho" data-l="hecho"></span><span class="lugar__tira-tren" data-l="tren"></span>' +
        '<ol class="lugar__tira-paradas">' + par.map(function (h, i) {
          return '<li style="left:' + (h.km / kmF * 100).toFixed(2) + '%" class="es-' + h.tipo + (i % 2 ? ' es-par' : '') + '"><button type="button" data-km="' + h.km + '" title="' + esc(h.nombre) + ' · km ' + coma(h.km, 1) + '"><span class="lugar__sr">Ir a </span><span class="lugar__tira-n">' + esc(h.nombre) + '</span></button></li>';
        }).join('') + '</ol>';
      var hecho = $('hecho', caja), tren = $('tren', caja), lis = [].slice.call(caja.querySelectorAll('li'));
      escucha(caja, 'click', function (e) { var b = e.target.closest('button[data-km]'); if (b) irA(+b.dataset.km); });
      return { mover: function (km) {
        var f = lim(km / kmF, 0, 1);
        hecho.style.transform = 'scaleX(' + f.toFixed(4) + ')'; tren.style.left = (f * 100).toFixed(2) + '%';
        lis.forEach(function (li, k) { var hk = par[k].km; li.classList.toggle('es-actual', Math.abs(hk - km) < 0.05); li.classList.toggle('es-pasado', hk < km - 0.05); });
      } };
    }

    /* ---------- plan B: el mapa del valle (foto aérea PNOA con el relieve sombreado), la vía, el perfil y una regla ---------- */
    function montarPlano() {
      var M = meta.mapa, W = M.w, Hh = M.h, kmF = via.ruta[via.ruta.length - 1][3];
      var px = function (x) { return (x - M.x0) / (M.x1 - M.x0) * W; }, pz = function (z) { return (z - M.z0) / (M.z1 - M.z0) * Hh; };
      var lx = function (lon) { return (lon - meta.lon) * meta.kx; }, lz = function (lat) { return (meta.lat - lat) * meta.kz; };
      var X = function (lon) { return px(lx(lon)); }, Z = function (lat) { return pz(lz(lat)); };
      var R = via.ruta;
      var d = R.map(function (p, i) { return (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Z(p[1]).toFixed(1); }).join('');
      var esc1 = 1000 / (M.x1 - M.x0) * W;
      var par = via.hitos.filter(function (h) { return h.tipo === 'estacion' || h.tipo === 'apeadero'; });
      var cs = via.casa, tp = via.tope;
      var img = BASE + (movil ? M.archivos.baja : M.archivos.alta) + VER;
      var svg = '<svg class="lugar__mapa-svg" data-l="mapaSvg" viewBox="0 0 ' + W + ' ' + Hh + '" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Mapa del valle del Aller con la vía de Moreda (a la izquierda) al tope de Collanzo (a la derecha): ' + coma(via.kmTotal, 1) + ' km y ' + par.length + ' paradas.">' +
        '<image href="' + img + '" x="0" y="0" width="' + W + '" height="' + Hh + '" preserveAspectRatio="none"/>' +
        '<path class="lugar__mapa-via" d="' + d + '"/>' +
        '<path class="lugar__mapa-hecho" data-l="hechoMapa" pathLength="1000" stroke-dasharray="0 1000" d="' + d + '"/>' +
        via.hitos.filter(function (h) { return h.tipo === 'tunel' || h.tipo === 'puente'; }).map(function (h) {
          return '<g class="lugar__mapa-obra es-' + h.tipo + '"><circle cx="' + X(h.lon).toFixed(1) + '" cy="' + Z(h.lat).toFixed(1) + '" r="5"/></g>';
        }).join('') +
        par.map(function (h, i) {
          var x = X(h.lon), z = Z(h.lat), arriba = i % 2 === 0;
          return '<g class="lugar__mapa-parada es-' + h.tipo + '" data-km="' + h.km + '"><circle cx="' + x.toFixed(1) + '" cy="' + z.toFixed(1) + '" r="' + (h.tipo === 'estacion' ? 9 : 6.5) + '"/>' +
            '<text x="' + x.toFixed(1) + '" y="' + (z + (arriba ? -18 : 30)).toFixed(1) + '" text-anchor="middle">' + esc(h.nombre) + '</text></g>';
        }).join('') +
        '<g class="lugar__mapa-casa"><path d="M' + (X(cs.lon) - 9).toFixed(1) + ' ' + (Z(cs.lat) + 2).toFixed(1) + 'l9 -10l9 10v9h-18z"/>' +
        '<text x="' + (X(cs.lon) + 16).toFixed(1) + '" y="' + (Z(cs.lat) - 8).toFixed(1) + '">La Estación</text></g>' +
        '<rect class="lugar__mapa-tope" x="' + (X(tp.lon) - 5).toFixed(1) + '" y="' + (Z(tp.lat) - 5).toFixed(1) + '" width="10" height="10"/>' +
        '<g class="lugar__mapa-cursor" data-l="mcur"><circle r="15"/><circle r="6"/></g>' +
        '<g class="lugar__mapa-escala" data-l="escala"><path d="M0 -6V0H' + esc1.toFixed(1) + 'V-6"/><text x="' + (esc1 / 2).toFixed(1) + '" y="-12" text-anchor="middle">1 km</text></g>' +
        '<g class="lugar__mapa-norte" data-l="norte"><path d="M0 -18L7 4L0 0L-7 4Z"/><text y="22" text-anchor="middle">N</text></g>' +
        '</svg>';
      $('mapa').style.setProperty('--lugar-mapa-ar', W + ' / ' + Hh);
      $('mapa').innerHTML = svg;
      var msvg = $('mapaSvg', $('mapa'));
      $('mapaPie').textContent = 'Foto aérea del PNOA con el relieve sombreado; norte arriba. La línea es el trazado real de la vía (OpenStreetMap), de la estación de Moreda al tope de vía de Collanzo.';
      $('cifras').innerHTML =
        '<p><b>' + coma(via.kmTotal, 1) + '</b><span>km de vía, de Moreda al tope</span></p>' +
        '<p><b>' + par.length + '</b><span>paradas, de Moreda a Collanzo</span></p>' +
        '<p><b>' + via.tramo.cotaSalida + ' → ' + via.tramo.cotaLlegada + '</b><span>m de altitud: el tren sube el valle del Aller</span></p>' +
        '<p><b>' + via.metrosCasaTope + '</b><span>m en línea recta del tope de vía a la casa</span></p>';
      var regla = $('regla'); regla.max = String(Math.round(kmF * 100) / 100);
      $('lista').innerHTML = par.map(function (h, i) {
        return '<li class="es-' + h.tipo + '"><button type="button" data-km="' + h.km + '"><span class="lugar__lista-n" aria-hidden="true"></span>' +
          '<span class="lugar__lista-txt"><b>' + esc(h.nombre) + '</b><small>' + (i === par.length - 1 ? 'Estación término' : ETIQUETA[h.tipo]) + ' · km ' + coma(h.km, 1) + ' · ' + h.cota + ' m</small></span></button></li>';
      }).join('');
      // el perfil de la línea, con las paradas
      var PW = 1000, PH = 150, P = perfil(via, { w: PW, h: PH, izq: 40, der: 10, arriba: 26, abajo: 22 });
      var ejes = '';
      for (var c = P.c0; c <= P.c1; c += 50) ejes += '<line class="lugar__eje" x1="40" x2="' + (PW - 10) + '" y1="' + P.Y(c).toFixed(1) + '" y2="' + P.Y(c).toFixed(1) + '"/><text class="lugar__eje-t" x="34" y="' + (P.Y(c) + 4).toFixed(1) + '" text-anchor="end">' + c + '</text>';
      var marcas = par.map(function (h) { var x = P.X(h.km).toFixed(1); return '<line class="lugar__perfil-par" x1="' + x + '" x2="' + x + '" y1="' + P.Y(cotaDe(h.km)).toFixed(1) + '" y2="' + (PH - 22) + '"/><circle class="lugar__perfil-pto es-' + h.tipo + '" cx="' + x + '" cy="' + P.Y(cotaDe(h.km)).toFixed(1) + '" r="4"/>'; }).join('');
      var obras = via.hitos.filter(function (h) { return h.tipo === 'tunel' || h.tipo === 'puente'; }).map(function (h) {
        return '<rect class="lugar__perfil-obra es-' + h.tipo + '" x="' + P.X(h.km).toFixed(1) + '" y="' + (PH - 20) + '" width="' + Math.max(3, P.X(h.kmFin) - P.X(h.km)).toFixed(1) + '" height="5"><title>' + esc(h.nombre) + '</title></rect>';
      }).join('');
      $('perfil').innerHTML = '<svg viewBox="0 0 ' + PW + ' ' + PH + '" role="img" aria-label="Perfil de la línea: de ' + via.tramo.cotaSalida + ' metros en Moreda a ' + via.tramo.cotaLlegada + ' en Collanzo">' + ejes +
        '<path class="lugar__perfil-area" d="' + P.area + '"/><path class="lugar__perfil-linea" d="' + P.linea + '"/>' + marcas + obras +
        '<line class="lugar__perfil-cur" data-l="pcur" x1="0" x2="0" y1="8" y2="' + (PH - 22) + '"/>' +
        '<text class="lugar__eje-t" x="40" y="' + (PH - 4) + '">Moreda</text><text class="lugar__eje-t" x="' + (PW - 10) + '" y="' + (PH - 4) + '" text-anchor="end">Collanzo</text></svg>';
      $('perfilPie').textContent = 'Altura de la vía (MDT05 del IGN), con las alturas exageradas ×' + Math.round(P.exageracion) + '. Debajo, los túneles y el puente.';
      var sv = via.servicio;
      $('servicio').textContent = sv && sv.hayTren ? 'Según el horario de Renfe consultado el ' + sv.comprobado.split('-').reverse().join('-') + ', la C8 de Cercanías llega hasta Collanzo.' : (sv && sv.nota ? sv.nota : '');
      var cur = $('mcur'), hechoM = $('hechoMapa'), pcur = $('pcur'), escala = $('escala'), norte = $('norte');
      var kms = R.map(function (p) { return p[3]; });
      var lonDe = lineal(kms, R.map(function (p) { return p[0]; })), latDe = lineal(kms, R.map(function (p) { return p[1]; }));
      var lis = [].slice.call($('lista').querySelectorAll('li')), gs = [].slice.call($('mapa').querySelectorAll('.lugar__mapa-parada'));
      // en pantallas estrechas el mapa es una ventana que sigue al cursor (el valle es muy alargado)
      var ventana = { w: W, h: Hh, x: 0, y: 0 };
      function encuadre(cx, cz) {
        var ancho = $('mapa').clientWidth || W, alto = $('mapa').clientHeight || Hh;
        var vw = W, vh = Hh;
        if (ancho < 760) { vw = W * 0.42; vh = vw * alto / ancho; if (vh > Hh) { vh = Hh; vw = vh * ancho / alto; } }
        ventana.w = vw; ventana.h = vh;
        ventana.x = lim(cx - vw / 2, 0, W - vw); ventana.y = lim(cz - vh / 2, 0, Hh - vh);
        msvg.setAttribute('viewBox', ventana.x.toFixed(1) + ' ' + ventana.y.toFixed(1) + ' ' + vw.toFixed(1) + ' ' + vh.toFixed(1));
        var k = vw / ancho;                       // la escala y el norte, siempre en la esquina de la ventana
        escala.setAttribute('transform', 'translate(' + (ventana.x + vw - 24 * k - esc1).toFixed(1) + ' ' + (ventana.y + vh - 22 * k).toFixed(1) + ')');
        norte.setAttribute('transform', 'translate(' + (ventana.x + vw - 30 * k).toFixed(1) + ' ' + (ventana.y + 34 * k).toFixed(1) + ') scale(' + Math.max(1, k).toFixed(2) + ')');
      }
      function mover(km, desdeRegla) {
        km = lim(km, 0, kmF);
        var c = cotaDe(km), h = hitoEn(via.hitos, km), x = X(lonDe(km)), z = Z(latDe(km));
        cur.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + z.toFixed(1) + ')');
        hechoM.setAttribute('stroke-dasharray', (km / kmF * 1000).toFixed(1) + ' 1000');
        pcur.setAttribute('x1', P.X(km).toFixed(1)); pcur.setAttribute('x2', P.X(km).toFixed(1));
        encuadre(x, z);
        if (!desdeRegla) regla.value = String(Math.round(km * 100) / 100);
        var ant = paradaAntes(via.hitos, km), sig = h.siguiente;
        var enPar = ant && Math.abs(ant.km - km) < 0.06;
        var txt = 'km ' + coma(km, 2) + ' · ' + Math.round(c) + ' m · ' + (km >= kmF - 0.03 ? 'en el tope de vía de Collanzo, a ' + via.metrosCasaTope + ' m de la casa'
          : enPar ? 'en ' + ant.nombre + (ant.tipo === 'estacion' ? ' (estación)' : ' (apeadero)')
          : (h.actual.tipo === 'tunel' && km <= h.actual.kmFin ? 'dentro del ' + h.actual.nombre.charAt(0).toLowerCase() + h.actual.nombre.slice(1) + ', '
            : h.actual.tipo === 'puente' && km <= h.actual.kmFin + 0.02 ? 'en el ' + h.actual.nombre.charAt(0).toLowerCase() + h.actual.nombre.slice(1) + ', ' : '') +
            'entre ' + (ant ? ant.nombre : 'Moreda') + ' y ' + (sig ? sig.nombre : 'el tope') + (sig ? ', a ' + (sig.km - km < 1 ? Math.round((sig.km - km) * 100) * 10 + ' m' : coma(sig.km - km, 1) + ' km') + ' de ' + sig.nombre : ''));
        $('lectura').textContent = txt; regla.setAttribute('aria-valuetext', txt);
        lis.forEach(function (li, k) { li.classList.toggle('es-actual', Math.abs(par[k].km - km) < 0.06); });
        gs.forEach(function (g) { g.classList.toggle('es-actual', Math.abs(+g.dataset.km - km) < 0.06); });
        estado.km = km; estado.hito = h.actual.nombre; estado.lectura = txt;
      }
      escucha(regla, 'input', function () { mover(+regla.value, true); });
      escucha($('lista'), 'click', function (e) { var b = e.target.closest('button[data-km]'); if (b) mover(+b.dataset.km); });
      var ro = new ResizeObserver(function () { mover(estado.modo === 'plano' ? +regla.value : estado.km, true); });
      ro.observe($('mapa')); escuchas.push(function () { ro.disconnect(); });
      mover(0);
      return { mover: mover, ventana: ventana };
    }

    /* ---------- datos ---------- */
    var pDatos = Promise.all([
      fetch(VIA).then(function (r) { if (!r.ok) throw new Error('lugar-via.json ' + r.status); return r.json(); }),
      fetch(ESCENA).then(function (r) { if (!r.ok) throw new Error('lugar-escena.json ' + r.status); return r.json(); }),
    ]).then(function (r) {
      via = r[0]; meta = r[1];
      if (estado.destruido) return meta;
      cotaDe = cotaEn(via);
      hor = horario(via.hitos, meta.kmFinal, FIN);
      var par = hor.paradas.map(function (p) { return p.h.nombre; });
      $('kmDe').textContent = 'de ' + coma(via.kmTotal, 1);
      $('resumen').textContent = 'Viaje en 3D sobre el relieve real del valle del Aller: un tren sube por la vía de FEVE desde Moreda hasta el tope de vía de Collanzo, ' +
        coma(via.kmTotal, 1) + ' kilómetros, parando en ' + par.join(', ') + '. Allí se acaba la vía y, a ' + via.metrosCasaTope + ' metros, junto al río, está el edificio azul de La Estación. Avanza al bajar por la página; con «Saltar el viaje» se pasa de largo.';
      planoB = montarPlano(); tira = montarTira();
      ponKm(0, { parada: 0, final: 0 }); ponCielo();
      ponModo(estado.modo);
      return meta;
    });
    pDatos.catch(function (e) { console.warn('Lugar: sin datos', e); estado.error3d = 'sin datos'; el.classList.add('lugar--sin-datos'); el.innerHTML = respaldo; });

    /* ---------- el 3D ---------- */
    function cargar3d() {
      if (t3) return Promise.resolve(t3);
      if (cargando) return cargando;
      avisar('Cargando el relieve del valle del Aller…');
      var hiDef = !movil && !ahorro && !ligera;
      cargando = pDatos.then(function (m) {
        var R = m.rasters, At = m.atlas, lista = [['valle', hiDef ? R.valle : R.valle40, true], ['lejos', R.lejos, false], ['fino', hiDef ? At.via5 : At.via10, false]];
        return Promise.all([import(THREE_URL), import(ESCENA_JS)].concat(lista.map(function (x) { return cargarAlturas(BASE + x[1].archivo + VER, x[2]); }))).then(function (r) {
          if (estado.destruido) return null;
          var RR = {};
          lista.forEach(function (x, i) { var b = r[i + 2]; RR[x[0]] = Object.assign({}, x[1], { w: b.w, h: b.h, data: b.data, b: b.b }); });
          return r[1].crear(r[0], {
            el: el, escenario: escenario, pista: pista, capaRot: capaRot, meta: m, via: via, R: RR, hiDef: hiDef, movil: movil, ligera: ligera, reduce: reduce, q: q,
            estado: estado, ponKm: ponKm, avisar: avisar, ponModo: ponModo, ahora: ahora, BASE: BASE, VER: VER, U: A.lugar, horario: hor, estacion: estacionAct,
          });
        });
      }).then(function (t) { t3 = t; if (t && estacionAct) t.tinte(estacionAct); return t; }, function (e) {
        estado.error3d = String((e && e.message) || e);
        console.warn('Lugar: el 3D no está disponible:', e);
        avisar(''); cargando = null; ponModo('plano');
        return null;
      });
      return cargando;
    }

    /* ---------- mandos ---------- */
    function activar3d(desdeBoton) {
      ponModo('3d');
      if (desdeBoton) el.scrollIntoView({ block: 'start', behavior: 'auto' });
      cargar3d().then(function (t) { if (t && !estado.destruido && estado.modo === '3d') t.activo(true); });
    }
    escucha($('a3d'), 'click', function () { activar3d(true); });
    escucha($('aplano'), 'click', function () { ponModo('plano'); el.scrollIntoView({ block: 'start', behavior: 'auto' }); });
    escucha($('saltar'), 'click', function () {
      var r = pista.getBoundingClientRect();
      window.scrollTo({ top: r.bottom + window.scrollY - Math.min(120, window.innerHeight * 0.2), behavior: 'auto' });
      var f = $('fuente'); if (f) { f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); }
    });
    // la estación del año que elige la portada (Web): tiñe la escena; es ilustrativo, no el tiempo de hoy
    function cambiarEstacion(nombre) {
      if (ESTACIONES.indexOf(nombre) < 0) return;
      estacionAct = nombre; estado.estacion = nombre; el.dataset.estacion = nombre;
      if (t3) t3.tinte(nombre);
    }
    escucha(document, 'estacion:cambio', function (e) { cambiarEstacion(e && e.detail && e.detail.estacion); });

    intervalo = setInterval(function () { if (!document.hidden) ponCielo(); }, 60000);
    if (auto3d) activar3d(false); else ponModo('plano');
    el.dataset.montado = '1';

    return {
      destruir: function () {
        estado.destruido = true;
        clearInterval(intervalo);
        escuchas.forEach(function (f) { f(); });
        if (t3) t3.destruir();
        t3 = null;
        el.classList.remove('lugar-mod', 'lugar--sin-datos'); delete el.dataset.modo; delete el.dataset.montado; delete el.dataset.estacion;
        el.innerHTML = respaldo;
      },
      cambiarEstacion: cambiarEstacion,
      listo: pDatos.then(function () { /* los datos han llegado (si no, rechaza y main.js repone el respaldo) */ }),
      estado: function () { return { modo: estado.modo, puede3d: puede3d, auto3d: auto3d, ligera: ligera, porCPU: porCPU, error3d: estado.error3d, cargado: estado.cargado, km: estado.km, hito: estado.hito, parada: estado.parada, estacion: estacionAct, lectura: estado.lectura, t3: t3 ? t3.estado() : null }; },
      ver3d: function () { activar3d(false); },
      verPlano: function () { ponModo('plano'); },
      irA: irA,
      _t3: function () { return t3; },
      _datos: function () { return pDatos; },
      _plano: function () { return planoB; },
    };
  }

  A.lugar = {
    montar: montar,
    // utilidades que usan js/lugar/escena.js y las pruebas
    sol: sol, luna: luna, monotona: monotona, lineal: lineal, horario: horario, trapecio: trapecio, hitoEn: hitoEn, cieloPara: cieloPara, fraseCielo: fraseCielo,
    sombraRelieve: sombraRelieve, perfil: perfil, muestreador: muestreador,
    _u: { lim: lim, lerp: lerp, suave: suave, mezcla: mezcla, hexA: hexA, esc: esc, coma: coma, miles: miles, RAD: RAD },
  };
})();
