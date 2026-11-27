/* ------------------------------------------------------------------
   La Estación · js/lugar/escena.js · la escena 3D de «Última parada»
   Módulo ES que pide js/lugar.js con import() junto con Three.js (vendor/). No se
   carga nunca sin WebGL, con movimiento reducido ni en el móvil antes del botón.
   export crear(THREE, ctx) → { luces(f), activo(si), tinte(estacion), estado(), destruir(), … }

   - Relieve a escala real: MDT05 a 5 m en las teselas de 250 m junto a la vía
     (10 m en el móvil y en el modo ligero; se cambian por 25 m al alejarse),
     20 m en el valle (40 en el móvil) y MDT25 a 250 m en un anillo de 50 km.
   - Ortofoto PNOA: una base, bloques de 750 m junto a la vía según se acerca la
     cámara y la de la casa a 0,33 m/px con los tejados borrados.
   - La vía (balasto, traviesas y carriles en una textura dibujada), el puente
     sobre el Aller, las bocas de los túneles, los andenes de OSM, el tope, y un
     tren genérico de tres coches (sin librea de ninguna empresa) que para en
     las nueve paradas y se queda en el tope.
   - El edificio azul (planta y orientación del Catastro; alturas, huecos y
     colores a ojo de la foto de Turismo) y los vecinos de Collanzo (volúmenes).
   - El sol y la luna de ahora; la sombra del relieve, calculada en el navegador.
   - Sin ShaderMaterial propio (unas líneas en el Lambert de Three.js), sin
     transmission, sin RectAreaLight, sin bloom (halos dibujados), colores en sRGB
     ('#hex'), DPR ≤ 1,5 con bajada automática, se pinta solo si algo cambia.
   ------------------------------------------------------------------ */
export function crear(THREE, ctx) {
  'use strict';
  var U = ctx.U, u_ = U._u, lim = u_.lim, lerp = u_.lerp, suave = u_.suave, mezcla = u_.mezcla, esc = u_.esc, coma = u_.coma, RAD = u_.RAD;
  var el = ctx.el, escenario = ctx.escenario, pista = ctx.pista, capaRot = ctx.capaRot, m = ctx.meta, via = ctx.via, R = ctx.R, hor = ctx.horario;
  var hiDef = ctx.hiDef, movil = ctx.movil, ligera = ctx.ligera, reduce = ctx.reduce, q = ctx.q, estado = ctx.estado, BASE = ctx.BASE, VER = ctx.VER;
  var i, j;

  var cv = document.createElement('canvas');
  cv.className = 'lugar__lienzo'; cv.setAttribute('aria-hidden', 'true');
  escenario.insertBefore(cv, escenario.firstChild);
  var ren = new THREE.WebGLRenderer({ canvas: cv, antialias: hiDef, powerPreference: 'high-performance', alpha: false, stencil: false });
  var topeDPR = function () { return ligera || estado.calidad >= 1 ? 1 : (movil ? 1.25 : 1.5); };
  ren.setPixelRatio(Math.min(devicePixelRatio || 1, topeDPR()));
  ren.outputColorSpace = THREE.SRGBColorSpace;
  var conSombras = !ligera;
  ren.shadowMap.enabled = conSombras; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.shadowMap.autoUpdate = false;
  var anis = Math.min(8, ren.capabilities.getMaxAnisotropy());
  var esc3 = new THREE.Scene();
  var cam = new THREE.PerspectiveCamera(50, 1.6, 0.5, 140000);
  var disponer = [];
  var guarda = function (o) { disponer.push(o); return o; };
  var CJ = m.caja, TES = m.tesela, NTX = Math.round((CJ.x1 - CJ.x0) / TES), NTZ = Math.round((CJ.z1 - CJ.z0) / TES);
  var CASA = m.casa;

  /* --- alturas: el valle (20 m; 40 en el móvil), el relieve fino junto a la vía (atlas de teselas) y lejos (250 m) --- */
  var hV = U.muestreador(R.valle), dV = U.muestreador(R.valle, R.valle.b), hL = U.muestreador(R.lejos);
  var AT = hiDef ? m.atlas.via5 : m.atlas.via10, F = R.fino, PF = AT.paso, NF = AT.n, COLS = AT.cols;
  var slot = new Int32Array(NTX * NTZ).fill(-1);
  m.atlas.teselas.forEach(function (t, k) { slot[t[1] * NTX + t[0]] = k; });
  function fino(x, z) {
    var ti = Math.min(NTX - 1, Math.max(0, Math.floor((x - CJ.x0) / TES))), tj = Math.min(NTZ - 1, Math.max(0, Math.floor((z - CJ.z0) / TES)));
    var k = slot[tj * NTX + ti];
    if (k < 0) return NaN;
    var u = lim((x - CJ.x0 - ti * TES) / PF, 0, NF - 1.0001), v = lim((z - CJ.z0 - tj * TES) / PF, 0, NF - 1.0001);
    var a = u | 0, b = v | 0, fu = u - a, fv = v - b, r0 = Math.floor(k / COLS) * NF + b, c0 = (k % COLS) * NF + a, o = r0 * F.w + c0, d = F.data;
    return (d[o] * (1 - fu) + d[o + 1] * fu) * (1 - fv) + (d[o + F.w] * (1 - fu) + d[o + F.w + 1] * fu) * fv;
  }
  function distVia(x, z) { return dV(x, z) * 4; }
  function altura(x, z) {
    if (x <= CJ.x0 || x >= CJ.x1 || z <= CJ.z0 || z >= CJ.z1) return hL(x, z);
    var h = hV(x, z), d = distVia(x, z);
    if (d < 240) { var f = fino(x, z); if (f === f) h = lerp(h, f, 1 - suave(170, 240, d)); }
    return h;
  }
  var hMax = 0; for (i = 0; i < R.lejos.data.length; i++) if (R.lejos.data[i] > hMax) hMax = R.lejos.data[i];
  hMax += 30;

  /* --- la sombra del relieve: una textura que se rehace en el navegador (por tandas) solo cuando el sol cambia --- */
  var SW = hiDef ? 512 : 256, SH = Math.round(SW * (CJ.z1 - CJ.z0) / (CJ.x1 - CJ.x0));
  var sDatos = new Uint8Array(SW * SH * 4).fill(255), sTrabajo = new Uint8Array(SW * SH * 4);
  var sTex = guarda(new THREE.DataTexture(sDatos, SW, SH, THREE.RGBAFormat, THREE.UnsignedByteType));
  sTex.minFilter = sTex.magFilter = THREE.LinearFilter; sTex.generateMipmaps = false; sTex.flipY = false; sTex.needsUpdate = true;
  // uniformes comunes: la sombra del relieve y el tinte de la estación del año (ilustrativo) en el suelo
  var uSom = { sRelieve: { value: sTex }, scRelieve: { value: new THREE.Vector4(CJ.x0, CJ.z0, CJ.x1, CJ.z1) } };
  var uTin = { tinteMul: { value: new THREE.Vector3(1, 1, 1) }, tinteSat: { value: 1 }, nieveCota: { value: 9000 }, nieveFuerza: { value: 0 } };
  var sombra = { tarea: 0, fila: 0, az: 0, alt: 0, lista: false, veces: 0, pend: null };
  function pasoSombra() {
    sombra.tarea = 0;
    if (estado.destruido) return;
    var t0 = performance.now();
    while (sombra.fila < SH && performance.now() - t0 < 9) {
      var j1 = Math.min(SH, sombra.fila + 4);
      U.sombraRelieve(altura, CJ, SW, SH, sombra.az, sombra.alt, sTrabajo, sombra.fila, j1, hMax);
      sombra.fila = j1;
    }
    if (sombra.fila < SH) { sombra.tarea = setTimeout(pasoSombra, 0); return; }
    sDatos.set(sTrabajo); sTex.needsUpdate = true; sombra.lista = true; sombra.veces++;
    if (sombra.pend) { var n = sombra.pend; sombra.pend = null; pideSombra(n[0], n[1]); }
    pedir(true);
  }
  function pideSombra(az, alt) {
    if (sombra.tarea) { sombra.pend = [az, alt]; return; }
    sombra.az = az; sombra.alt = alt; sombra.fila = 0;
    sombra.tarea = setTimeout(pasoSombra, 0);
  }
  // Lambert + la sombra del relieve en la luz direccional; el suelo, además, funde la ortofoto de la casa y lleva el
  // tinte de la estación (y la nieve en las cumbres en invierno: ilustrativo, no «la nieve de hoy»)
  function parchea(mat, op) {
    op = op || {};
    var cerca = !!op.cerca, suelo = !!op.suelo;
    var u = cerca ? { mapCerca: { value: null }, cerCaja: { value: new THREE.Vector4(0, 0, 1, 1) }, cercaListo: { value: 0 } } : null;
    mat.userData.u = u;
    mat.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, uSom); if (u) Object.assign(sh.uniforms, u); if (suelo) Object.assign(sh.uniforms, uTin);
      sh.vertexShader = 'varying vec3 vMundo;\n' + sh.vertexShader.replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        'vec4 mw_ = vec4( transformed, 1.0 );',
        '#ifdef USE_INSTANCING', 'mw_ = instanceMatrix * mw_;', '#endif',
        'vMundo = ( modelMatrix * mw_ ).xyz;'].join('\n'));
      var luces = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',
        'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= factorRelieve;');
      var fs = sh.fragmentShader.replace('#include <lights_fragment_begin>',
        'vec2 uvRelieve = clamp( ( vMundo.xz - scRelieve.xy ) / ( scRelieve.zw - scRelieve.xy ), 0.0, 1.0 );\nfloat factorRelieve = texture2D( sRelieve, uvRelieve ).r;\n' + luces);
      if (suelo) fs = fs.replace('#include <map_fragment>', [
        '#ifdef USE_MAP',
        '  vec4 texelSuelo = texture2D( map, vMapUv );',
        cerca ? [
          '  vec2 cu = ( vMundo.xz - cerCaja.xy ) / ( cerCaja.zw - cerCaja.xy );',
          '  float wCerca = cercaListo * smoothstep( 0.0, 0.12, min( min( cu.x, 1.0 - cu.x ), min( cu.y, 1.0 - cu.y ) ) );',
          '  vec4 texelCerca = texture2D( mapCerca, clamp( vec2( cu.x, 1.0 - cu.y ), 0.0, 1.0 ) );',
          '  texelSuelo = mix( texelSuelo, texelCerca, wCerca );'].join('\n') : '',
        // la ortofoto trae las sombras del día del vuelo: se aclaran un poco los oscuros (las de ahora las pone el relieve)
        '  texelSuelo.rgb = pow( texelSuelo.rgb, vec3( 0.88 ) );',
        '  float grisSuelo = dot( texelSuelo.rgb, vec3( 0.299, 0.587, 0.114 ) );',
        '  texelSuelo.rgb = mix( vec3( grisSuelo ), texelSuelo.rgb, tinteSat ) * tinteMul;',
        '  float nieve = nieveFuerza * smoothstep( nieveCota, nieveCota + 220.0, vMundo.y + ( grisSuelo - 0.35 ) * 160.0 );',
        '  texelSuelo.rgb = mix( texelSuelo.rgb, vec3( 0.92, 0.94, 0.97 ), nieve );',
        '  diffuseColor *= texelSuelo;',
        '#endif'].join('\n'));
      sh.fragmentShader = 'varying vec3 vMundo;\nuniform sampler2D sRelieve;\nuniform vec4 scRelieve;\n' + (u ? 'uniform sampler2D mapCerca;\nuniform vec4 cerCaja;\nuniform float cercaListo;\n' : '') +
        (suelo ? 'uniform vec3 tinteMul;\nuniform float tinteSat;\nuniform float nieveCota;\nuniform float nieveFuerza;\n' : '') + fs;
      mat.userData.sh = sh;
    };
    mat.customProgramCacheKey = function () { return 'estacion-' + (cerca ? 'cerca' : suelo ? 'suelo' : 'pieza'); };
    return mat;
  }

  /* --- texturas del suelo: la base y, según se acerca la cámara, la de cada bloque de 750 m junto a la vía --- */
  var ldr = new THREE.TextureLoader(), pendientes = 0, tListo = performance.now() + 9000;
  var cargaTex = function (url, alListo) {
    pendientes++;
    return ldr.load(url, function (t) { if (estado.destruido) { t.dispose(); return; } t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anis; guarda(t); if (alListo) alListo(t); pendientes--; pedir(true); },
      undefined, function () { pendientes--; console.warn('Lugar: no carga', url); pedir(true); });
  };
  var O = m.orto, cal = hiDef ? 'alta' : 'baja', NBX = O.nbx, NBZ = O.nbz, BW = (CJ.x1 - CJ.x0) / NBX, BH = (CJ.z1 - CJ.z0) / NBZ;
  var cajaV4 = function (o) { return new THREE.Vector4(o.x0, o.z0, o.x1, o.z1); };
  var texBase = null;
  // los bloques lejos de la vía (sin ortofoto propia) comparten material y van en una sola malla (pocas llamadas)
  var matLejano = parchea(guarda(new THREE.MeshLambertMaterial({ color: '#5f6a55' })), { cerca: true, suelo: true }), estLejano = nuevoB();
  var bloques = O.bloques.map(function (b) {
    var mat = b.archivos ? parchea(guarda(new THREE.MeshLambertMaterial({ color: '#5f6a55' })), { cerca: true, suelo: true }) : matLejano;
    return { b: b, mat: mat, cx: (b.x0 + b.x1) / 2, cz: (b.z0 + b.z1) / 2, pedido: false, est: b.archivos ? nuevoB() : estLejano, lo: nuevoB(), finas: [], hi: null, mLo: null, mHi: null, quiere: false };
  });
  function nuevoB() { return { pos: [], uv: [], nor: [], idx: [], n: 0 }; }
  cargaTex(BASE + O.base.archivos[cal] + VER, function (t) { texBase = t; bloques.map(function (B) { return B.mat; }).concat([matLejano]).forEach(function (mt) { if (!mt.map) { mt.map = t; mt.color.set('#ffffff'); mt.needsUpdate = true; } }); });
  var enCola = 0, nBloques = 0;
  function pideBloques(x, z) {              // el bloque más cercano (a menos de 2,5 km) que aún no tiene su ortofoto
    if (enCola >= 2) return;
    var mejor = null, dm = 2500;
    bloques.forEach(function (B) { if (B.b.archivos && !B.pedido) { var d = Math.hypot(B.cx - x, B.cz - z); if (d < dm) { dm = d; mejor = B; } } });
    if (!mejor) return;
    mejor.pedido = true; enCola++;
    pendientes++;
    ldr.load(BASE + mejor.b.archivos[cal] + VER, function (t) {
      pendientes--; enCola--; if (estado.destruido) { t.dispose(); return; }
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anis; guarda(t);
      t.repeat.set(NBX, NBZ); t.offset.set(-mejor.b.i, mejor.b.j + 1 - NBZ);
      mejor.mat.map = t; mejor.mat.color.set('#ffffff'); mejor.mat.needsUpdate = true; nBloques++; pedir(true);
    }, undefined, function () { pendientes--; enCola--; pedir(true); });
  }
  // la ortofoto de detalle de la casa: se funde en el sombreado del suelo
  var cerca = { o: O.casa, tex: null, pedido: false };
  function ponCerca(mat, x0, z0, x1, z1) {
    var c = cerca;
    if (x1 > c.o.x0 && x0 < c.o.x1 && z1 > c.o.z0 && z0 < c.o.z1) { mat.userData.cerca = c; mat.userData.u.cerCaja.value.copy(cajaV4(c.o)); }
  }
  function pideCerca() {
    if (cerca.pedido) return; cerca.pedido = true;
    cargaTex(BASE + cerca.o.archivos[cal] + VER, function (t) { cerca.tex = t; bloques.forEach(function (B) { var mt = B.mat; if (mt.userData.cerca === cerca) { mt.userData.u.mapCerca.value = t; mt.userData.u.cercaListo.value = 1; } }); });
  }

  /* --- el relieve: teselas de 250 m; las de junto a la vía, finas de cerca y a 25 m de lejos; las demás, según la distancia --- */
  var VPT = m.via, pasoTes = new Float32Array(NTX * NTZ);
  var PASO_FINO_LEJOS = 25, LOD_D = hiDef ? 820 : 600;
  var normalEn = function (x, z, d, out, o) {
    var nx = (altura(x - d, z) - altura(x + d, z)) / (2 * d), nz = (altura(x, z - d) - altura(x, z + d)) / (2 * d), l = 1 / Math.sqrt(nx * nx + nz * nz + 1);
    out[o] = nx * l; out[o + 1] = l; out[o + 2] = nz * l;
  };
  function rejilla(B, x0, z0, n, s, faldon, uvFn) {
    var base = B.n, nv = n + 1, ii, jj, nor = [0, 0, 0];
    for (jj = 0; jj <= n; jj++) for (ii = 0; ii <= n; ii++) {
      var x = x0 + ii * s, z = z0 + jj * s;
      B.pos.push(x, altura(x, z), z); uvFn(B.uv, x, z);
      normalEn(x, z, Math.max(s, 6), nor, 0); B.nor.push(nor[0], nor[1], nor[2]);
    }
    B.n += nv * nv;
    for (jj = 0; jj < n; jj++) for (ii = 0; ii < n; ii++) {
      var a = base + jj * nv + ii, b = a + 1, c = a + nv, d = c + 1;
      B.idx.push(a, c, b, b, c, d);
    }
    var borde = [];
    for (ii = 0; ii <= n; ii++) borde.push(ii);
    for (jj = 1; jj <= n; jj++) borde.push(jj * nv + n);
    for (ii = n - 1; ii >= 0; ii--) borde.push(n * nv + ii);
    for (jj = n - 1; jj > 0; jj--) borde.push(jj * nv);
    var f0 = B.n;
    borde.forEach(function (v) {
      var k = (base + v) * 3, ku = (base + v) * 2;
      B.pos.push(B.pos[k], B.pos[k + 1] - faldon, B.pos[k + 2]); B.uv.push(B.uv[ku], B.uv[ku + 1]); B.nor.push(B.nor[k], B.nor[k + 1], B.nor[k + 2]);
    });
    B.n += borde.length;
    for (var q2 = 0; q2 < borde.length; q2++) {
      var v0 = base + borde[q2], v1 = base + borde[(q2 + 1) % borde.length], w0 = f0 + q2, w1 = f0 + (q2 + 1) % borde.length;
      B.idx.push(v0, w0, v1, v1, w0, w1, v0, v1, w0, v1, w1, w0);
    }
  }
  var uvCaja = function (uv, x, z) { uv.push((x - CJ.x0) / (CJ.x1 - CJ.x0), 1 - (z - CJ.z0) / (CJ.z1 - CJ.z0)); };
  var nTri = 0;
  function geoDe(B) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(B.nor), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(B.uv), 2));
    g.setIndex(B.n > 65535 ? new THREE.Uint32BufferAttribute(B.idx, 1) : new THREE.Uint16BufferAttribute(B.idx, 1));
    g.computeBoundingSphere();
    nTri += B.idx.length / 3;
    B.pos = B.uv = B.nor = B.idx = null;
    return guarda(g);
  }
  var bloqueDe = function (x, z) { return bloques[Math.min(NBZ - 1, Math.max(0, Math.floor((z - CJ.z0) / BH))) * NBX + Math.min(NBX - 1, Math.max(0, Math.floor((x - CJ.x0) / BW)))]; };
  // los bloques lejos de la vía: una rejilla por bloque de 750 m (50 m si está a menos de 1 km de la vía; si no, 125 m)
  bloques.forEach(function (B) {
    if (B.b.archivos) return;
    var sB = B.b.dist < 1000 ? 50 : 125;
    rejilla(estLejano, B.b.x0, B.b.z0, Math.round(BW / sB), sB, Math.max(8, sB * 0.5), uvCaja);
    for (var jj = 0; jj < 3; jj++) for (var ii = 0; ii < 3; ii++) { var ti = Math.round((B.b.x0 - CJ.x0) / TES) + ii, tj = Math.round((B.b.z0 - CJ.z0) / TES) + jj; if (ti < NTX && tj < NTZ) pasoTes[tj * NTX + ti] = sB; }
  });
  for (j = 0; j < NTZ; j++) for (i = 0; i < NTX; i++) {
    var tx0 = CJ.x0 + i * TES, tz0 = CJ.z0 + j * TES, tcx = tx0 + TES / 2, tcz = tz0 + TES / 2, B0 = bloqueDe(tcx, tcz);
    if (!B0.b.archivos) continue;
    if (slot[j * NTX + i] >= 0) {
      pasoTes[j * NTX + i] = PF; B0.finas.push([tx0, tz0]);
      rejilla(B0.lo, tx0, tz0, Math.round(TES / PASO_FINO_LEJOS), PASO_FINO_LEJOS, 12, uvCaja);
      continue;
    }
    var dmin = distVia(tcx, tcz) - TES * 0.7;
    var s = dmin < 600 ? (hiDef ? 25 : 50) : dmin < 2000 ? 50 : 125;
    pasoTes[j * NTX + i] = s;
    rejilla(B0.est, tx0, tz0, Math.round(TES / s), s, Math.max(6, s * 0.6), uvCaja);
  }
  var suelo = new THREE.Group(); esc3.add(suelo);
  bloques.forEach(function (B) {
    if (!B.b.archivos) return;
    ponCerca(B.mat, B.b.x0, B.b.z0, B.b.x1, B.b.z1);
    if (B.est.n) { var me = new THREE.Mesh(geoDe(B.est), B.mat); me.name = 'bloque ' + B.b.i + '-' + B.b.j; me.receiveShadow = false; suelo.add(me); }
    if (B.lo.n) { B.mLo = new THREE.Mesh(geoDe(B.lo), B.mat); B.mLo.name = 'vía lejos ' + B.b.i + '-' + B.b.j; suelo.add(B.mLo); } else B.lo = null;
  });
  if (estLejano.n) { var mL = new THREE.Mesh(geoDe(estLejano), matLejano); mL.name = 'valle lejos de la vía'; mL.frustumCulled = false; suelo.add(mL); }
  var nTriBase = nTri, nFinas = 0;
  // el relieve fino de un bloque, cuando la cámara se acerca (uno por fotograma)
  function construyeFino(B) {
    var H0 = nuevoB();
    B.finas.forEach(function (t) { rejilla(H0, t[0], t[1], Math.round(TES / PF), PF, 4, uvCaja); });
    B.mHi = new THREE.Mesh(geoDe(H0), B.mat); B.mHi.name = 'vía cerca ' + B.b.i + '-' + B.b.j; B.mHi.receiveShadow = conSombras; B.mHi.visible = false;
    suelo.add(B.mHi); nFinas++;
  }
  var conFinas = bloques.filter(function (B) { return B.finas.length; });
  function lod(x, z, todos) {
    var hecho = false;
    conFinas.forEach(function (B) {
      var d = Math.hypot(Math.max(Math.abs(B.cx - x) - BW / 2, 0), Math.max(Math.abs(B.cz - z) - BH / 2, 0));
      var quiere = d < LOD_D;
      if (quiere && !B.mHi && (!hecho || todos)) { construyeFino(B); hecho = true; }
      var hi = quiere && !!B.mHi;
      if (B.mHi) B.mHi.visible = hi;
      if (B.mLo) B.mLo.visible = !hi;
    });
    return hecho;
  }
  // la altura de la MALLA fina en un punto (no la del MDT): la vía, el tren y los andenes se apoyan en los triángulos que se pintan cerca
  function alturaMalla(x, z) {
    if (x <= CJ.x0 || x >= CJ.x1 || z <= CJ.z0 || z >= CJ.z1) return altura(x, z);
    var s = pasoTes[Math.min(NTZ - 1, Math.floor((z - CJ.z0) / TES)) * NTX + Math.min(NTX - 1, Math.floor((x - CJ.x0) / TES))];
    var gx = Math.floor((x - CJ.x0) / s), gz = Math.floor((z - CJ.z0) / s), xa = CJ.x0 + gx * s, za = CJ.z0 + gz * s, fx = (x - xa) / s, fz = (z - za) / s;
    var hb = altura(xa + s, za), hc = altura(xa, za + s);
    if (fx + fz <= 1) { var ha = altura(xa, za); return ha + (hb - ha) * fx + (hc - ha) * fz; }
    var hd = altura(xa + s, za + s); return hd + (hc - hd) * (1 - fx) + (hb - hd) * (1 - fz);
  }
  // el anillo lejano (MDT25 a 250 m): las sierras del fondo
  var matLejos = parchea(guarda(new THREE.MeshLambertMaterial({ color: '#5c6658', polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })), { suelo: true });
  cargaTex(BASE + O.lejos.archivo + VER, function (t) { matLejos.map = t; matLejos.color.set('#ffffff'); matLejos.needsUpdate = true; });
  (function () {
    var L = R.lejos, B = nuevoB(), sx = (L.x1 - L.x0) / (L.w - 1), sz = (L.z1 - L.z0) / (L.h - 1), ii, jj;
    for (jj = 0; jj < L.h; jj++) for (ii = 0; ii < L.w; ii++) {
      var x = L.x0 + ii * sx, z = L.z0 + jj * sz;
      B.pos.push(x, L.data[jj * L.w + ii], z); B.uv.push(ii / (L.w - 1), 1 - jj / (L.h - 1));
      var nx = (hL(x - sx, z) - hL(x + sx, z)) / (2 * sx), nz = (hL(x, z - sz) - hL(x, z + sz)) / (2 * sz), l = 1 / Math.sqrt(nx * nx + nz * nz + 1);
      B.nor.push(nx * l, l, nz * l);
    }
    B.n = L.w * L.h;
    var hu = L.hueco;
    for (jj = 0; jj < L.h - 1; jj++) for (ii = 0; ii < L.w - 1; ii++) {
      if (ii >= hu[0] && ii < hu[2] && jj >= hu[1] && jj < hu[3]) continue;
      var a = jj * L.w + ii, b = a + 1, c = a + L.w, d = c + 1;
      B.idx.push(a, c, b, b, c, d);
    }
    var me = new THREE.Mesh(geoDe(B), matLejos); me.name = 'lejos'; esc3.add(me);
  })();

  /* --- cielo: cúpula con el degradado en los vértices (sin shader propio), sol y luna dibujados, estrellas --- */
  var RC = 110000;
  var geoCielo = guarda(new THREE.SphereGeometry(RC, 48, 24)), nC = geoCielo.attributes.position.count;
  geoCielo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nC * 3), 3));
  var cielo = new THREE.Mesh(geoCielo, guarda(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false })));
  cielo.renderOrder = -10; cielo.frustumCulled = false; esc3.add(cielo);
  var cZ = new THREE.Color(), cH = new THREE.Color(), cL = new THREE.Color('#ffb27a');
  function pintarCielo(c, dir, brillo) {
    cZ.set(c.cz); cH.set(c.ch);
    var P = geoCielo.attributes.position.array, Cc = geoCielo.attributes.color.array;
    for (var k = 0; k < nC; k++) {
      var x = P[k * 3] / RC, y = P[k * 3 + 1] / RC, z = P[k * 3 + 2] / RC;
      var t = y < -0.02 ? 0 : suave(-0.02, 0.5, y), sd = Math.max(0, x * dir.x + y * dir.y + z * dir.z), vel = 1 - suave(0, 0.5, Math.abs(y));
      var g = brillo * (Math.pow(sd, 5) * 0.45 + Math.pow(sd, 40) * 0.4) * vel;
      Cc[k * 3] = lerp(cH.r, cZ.r, t) + cL.r * g; Cc[k * 3 + 1] = lerp(cH.g, cZ.g, t) + cL.g * g; Cc[k * 3 + 2] = lerp(cH.b, cZ.b, t) + cL.b * g;
    }
    geoCielo.attributes.color.needsUpdate = true;
  }
  var NIEBLA = 1 / 15000, nieblaEst = 1;
  esc3.fog = new THREE.FogExp2('#d9e2e9', NIEBLA);
  function azar(semilla) { var s0 = semilla >>> 0 || 1; return function () { s0 = (s0 * 16807) % 2147483647; return s0 / 2147483647; }; }
  var rnd = azar(29), nE = hiDef ? 1000 : 500, ePos = new Float32Array(nE * 3);
  for (i = 0; i < nE; i++) {
    var a0 = rnd() * Math.PI * 2, hh0 = Math.asin(0.02 + rnd() * 0.97);
    ePos[i * 3] = Math.cos(hh0) * Math.sin(a0) * 100000; ePos[i * 3 + 1] = Math.sin(hh0) * 100000; ePos[i * 3 + 2] = -Math.cos(hh0) * Math.cos(a0) * 100000;
  }
  var eGeo = guarda(new THREE.BufferGeometry()); eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  var estrellas = new THREE.Points(eGeo, guarda(new THREE.PointsMaterial({ color: '#f3eee4', size: movil ? 1.4 : 1.7, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })));
  estrellas.frustumCulled = false; estrellas.visible = false; esc3.add(estrellas);
  function lienzo(lado, pintar, alto) { var c = document.createElement('canvas'); c.width = lado; c.height = alto || lado; pintar(c.getContext('2d'), lado, alto || lado); return c; }
  var texDe = function (lado, f, alto) { var c = lienzo(lado, f, alto), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return guarda(t); };
  var solS = new THREE.Sprite(guarda(new THREE.SpriteMaterial({ map: texDe(128, function (g, l) { var r = g.createRadialGradient(l / 2, l / 2, 0, l / 2, l / 2, l / 2); r.addColorStop(0, 'rgba(255,248,226,1)'); r.addColorStop(0.13, 'rgba(255,236,190,1)'); r.addColorStop(0.3, 'rgba(255,205,150,.35)'); r.addColorStop(1, 'rgba(255,205,150,0)'); g.fillStyle = r; g.fillRect(0, 0, l, l); }), fog: false, depthWrite: false, transparent: true, toneMapped: false })));
  solS.scale.set(9000, 9000, 1); esc3.add(solS);
  var lunaCv = document.createElement('canvas'); lunaCv.width = lunaCv.height = 128;
  var lunaTex = guarda(new THREE.CanvasTexture(lunaCv)); lunaTex.colorSpace = THREE.SRGBColorSpace;
  var lunaS = new THREE.Sprite(guarda(new THREE.SpriteMaterial({ map: lunaTex, fog: false, depthWrite: false, transparent: true, toneMapped: false })));
  lunaS.scale.set(3300, 3300, 1); lunaS.visible = false; esc3.add(lunaS);
  var faseLuna = -1;
  function pintarLuna(fase) {
    var g = lunaCv.getContext('2d'), Ld = 128, r = Ld * 0.36, c = Ld / 2;
    g.clearRect(0, 0, Ld, Ld); g.save(); g.translate(c, c);
    g.fillStyle = 'rgba(40,50,70,.5)'; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
    var crec = fase < 0.5, p = crec ? fase : 1 - fase; if (!crec) g.scale(-1, 1);
    var kk = Math.cos(2 * Math.PI * p);
    g.shadowColor = 'rgba(242,236,227,.55)'; g.shadowBlur = Ld * 0.1; g.fillStyle = '#f1ebdc';
    g.beginPath(); g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
    g.ellipse(0, 0, Math.max(0.01, Math.abs(kk)) * r, r, 0, Math.PI / 2, kk >= 0 ? -Math.PI / 2 : 3 * Math.PI / 2, kk >= 0);
    g.fill(); g.restore(); lunaTex.needsUpdate = true;
  }

  /* --- luces: el mapa de sombras va con el tren (±70 m) y, al final, en la casa --- */
  var luzSol = new THREE.DirectionalLight('#ffffff', 2.6);
  luzSol.castShadow = conSombras;
  var SM = hiDef ? 2048 : 1024;
  luzSol.shadow.mapSize.set(SM, SM);
  Object.assign(luzSol.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 1200 });
  luzSol.shadow.camera.updateProjectionMatrix();
  luzSol.shadow.bias = -0.0006; luzSol.shadow.normalBias = 0.06;
  var luzLuna = new THREE.DirectionalLight('#a8bce0', 0);
  var hemi = new THREE.HemisphereLight('#dfe8f0', '#5d5444', 1.6);
  esc3.add(luzSol, luzSol.target, luzLuna, luzLuna.target, hemi);
  var centroSombra = new THREE.Vector3(0, 0, 0);

  /* --- texturas dibujadas (ligeras) --- */
  function ruidoPlano(g, L, H2, r, k) {
    var im = g.getImageData(0, 0, L, H2), d = im.data;
    for (var n = 0; n < d.length; n += 4) { var v = (r() - 0.5) * k; d[n] += v; d[n + 1] += v; d[n + 2] += v; }
    g.putImageData(im, 0, 0);
  }
  function texRevoco(base, semilla) {
    return lienzo(256, function (g, L) {
      var r = azar(semilla); g.fillStyle = base; g.fillRect(0, 0, L, L);
      ruidoPlano(g, L, L, r, 7);
      for (var k = 0; k < 22; k++) { g.fillStyle = 'rgba(30,35,50,' + (r() * 0.035).toFixed(3) + ')'; g.fillRect(r() * L, r() * L, 10 + r() * 40, 2 + r() * 30); }
    });
  }
  function texPiedra(semilla) {               // el zócalo de piedra (oscura, de la foto de Turismo)
    return lienzo(512, function (g, L) {
      var r = azar(semilla);
      g.fillStyle = '#3c3a37'; g.fillRect(0, 0, L, L);
      var y = 0;
      while (y < L) {
        var hh = 16 + r() * 22, x = -r() * 50;
        while (x < L + 50) {
          var ww = 28 + r() * 60, qq = r();
          var base = qq < 0.4 ? '#6d665b' : qq < 0.7 ? '#585450' : qq < 0.88 ? '#857c6c' : '#4a4642';
          g.fillStyle = mezcla(base, r() < 0.5 ? '#2a2826' : '#a89c88', r() * 0.25);
          g.beginPath();
          g.moveTo(x + 2, y + 2 + (r() - 0.5) * 4); g.lineTo(x + ww - 2, y + 2 + (r() - 0.5) * 4); g.lineTo(x + ww - 2 + (r() - 0.5) * 5, y + hh - 2); g.lineTo(x + 2 + (r() - 0.5) * 5, y + hh - 2);
          g.closePath(); g.fill();
          x += ww;
        }
        y += hh;
      }
      ruidoPlano(g, L, L, r, 14);
    });
  }
  function texTeja(base, semilla) {            // teja plana oscura en hileras
    return lienzo(256, function (g, L) {
      var r = azar(semilla); g.fillStyle = mezcla(base, '#000000', 0.2); g.fillRect(0, 0, L, L);
      for (var y = 0; y < L; y += 16) for (var x = (y / 16) % 2 ? -10 : 0; x < L; x += 20) {
        g.fillStyle = mezcla(base, r() < 0.5 ? '#1c1a1a' : '#7a6a62', r() * 0.25); g.fillRect(x + 0.5, y, 19, 15);
        g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + 0.5, y + 13.5, 19, 1.8);
      }
      ruidoPlano(g, L, L, r, 8);
    });
  }
  function texTejado(semilla) {             // hileras neutras: el color de cada tejado vecino lo pone la ortofoto
    return lienzo(128, function (g, L) {
      var r = azar(semilla); g.fillStyle = '#e4e2de'; g.fillRect(0, 0, L, L);
      for (var k = 0; k < 8; k++) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, (k + 1) * L / 8 - 2, L, 2); }
      ruidoPlano(g, L, L, r, 20);
    });
  }
  // la vía: balasto, traviesas cada 0,6 m y los dos carriles (ancho métrico: a ±0,5 m del eje en una cinta de 3,6 m)
  function texVia() {
    return lienzo(128, function (g, W, Hh) {
      var r = azar(5);
      g.fillStyle = '#6b665e'; g.fillRect(0, 0, W, Hh);
      for (var k = 0; k < 900; k++) { g.fillStyle = mezcla('#837c70', r() < 0.5 ? '#45423d' : '#a39b8c', r()); g.fillRect(r() * W, r() * Hh, 1.5 + r() * 2.5, 1.5 + r() * 2.5); }
      for (var y = 0; y < Hh; y += Hh / 4) {             // traviesas de hormigón, 2,0 m de largo
        g.fillStyle = '#8f8b84'; g.fillRect(W * 0.22, y + 6, W * 0.56, Hh / 4 * 0.32);
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(W * 0.22, y + 6 + Hh / 4 * 0.32, W * 0.56, 2);
      }
      [0.361, 0.639].forEach(function (u) {
        g.fillStyle = '#3a3633'; g.fillRect(W * u - 3, 0, 6, Hh);
        g.fillStyle = '#c9c6c0'; g.fillRect(W * u - 1.2, 0, 2.4, Hh);
      });
      g.fillStyle = 'rgba(40,35,30,.35)'; g.fillRect(0, 0, W * 0.05, Hh); g.fillRect(W * 0.95, 0, W * 0.05, Hh);
    }, 256);
  }

  /* --- materiales y piezas --- */
  var texRep = function (c) { var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anis; return guarda(t); };
  var lam = function (o) { return parchea(guarda(new THREE.MeshLambertMaterial(o)), {}); };
  var MAT = {
    azul: lam({ map: texRep(texRevoco('#4c6590', 11)) }), crema: lam({ color: '#e3d6aa' }), piedra: lam({ map: texRep(texPiedra(7)) }),
    teja: lam({ map: texRep(texTeja('#4b4442', 3)), side: THREE.DoubleSide }), remate: lam({ color: '#8a3b2c' }), ladrillo: lam({ color: '#8f4f38' }),
    cristal: lam({ color: '#2a3138' }), visillo: lam({ color: '#d9d6cf' }), blanco: lam({ color: '#eeede8' }), hierro: lam({ color: '#2c2a29' }), madera: lam({ color: '#5b3a26' }),
    claro: lam({ map: texRep(texRevoco('#ddd6ca', 13)) }), tejado: lam({ map: texRep(texTejado(4)), vertexColors: true, side: THREE.DoubleSide }),
    hormigon: lam({ color: '#a39f96' }), granito: lam({ color: '#8f8a80' }), anden: lam({ color: '#b5b0a6' }), borde: lam({ color: '#e8e3d2' }),
    tren: lam({ color: '#e9ecee' }), trenOsc: lam({ color: '#262b31' }), trenTecho: lam({ color: '#9aa0a6' }), bogie: lam({ color: '#1e1f21' }),
    rojo: lam({ color: '#b83a2e' }), boca: lam({ color: '#0b0c0d' }),
  };
  function cajaGeo(w, h, d, tesela) {           // caja con la textura a escala real (tesela de 2,4 m), por cara
    var g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, T = tesela || 2.4;
    var dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (var f = 0; f < 6; f++) for (var v = 0; v < 4; v++) { var ix = f * 4 + v; uv.setXY(ix, uv.getX(ix) * dims[f][0] / T, uv.getY(ix) * dims[f][1] / T); }
    return g;
  }
  function trisGeo(tris, T) {
    var pos = [], uv = [];
    tris.forEach(function (t) {
      var a = t[0], b = t[1], c = t[2];
      var ux = b[0] - a[0], uz = b[2] - a[2], vx = c[0] - a[0], vz = c[2] - a[2];
      if (uz * vx - ux * vz < 0) { var tmp = b; b = c; c = tmp; }
      [a, b, c].forEach(function (p) { pos.push(p[0], p[1], p[2]); uv.push(p[0] / (T || 2), p[2] / (T || 2)); });
    });
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  }
  // a dos aguas (cumbrera a lo largo de x)
  function tejadoGeo(lu, lv, pend, vuelo, vueloH) {
    var hu = lu / 2 + vueloH, hv = lv / 2 + vuelo, alto = lv / 2 * pend, ye = -vuelo * pend;
    return trisGeo([[[-hu, ye, -hv], [hu, ye, -hv], [hu, alto, 0]], [[-hu, ye, -hv], [hu, alto, 0], [-hu, alto, 0]], [[-hu, ye, hv], [-hu, alto, 0], [hu, alto, 0]], [[-hu, ye, hv], [hu, alto, 0], [hu, ye, hv]]]);
  }
  function hastialGeo(lv, alto) {              // el triángulo de un hastial (en el plano x = 0, mirando a +x)
    var g = new THREE.BufferGeometry(), hv = lv / 2;
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, hv, 0, 0, -hv, 0, alto, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([hv / 2.4, 0, -hv / 2.4, 0, 0, alto / 2.4], 2));
    g.computeVertexNormals();
    return g;
  }
  function muroGeo(anillo, y0, y1) {
    var pos = [], uv = [], u = 0, n = anillo.length, ar = 0, k;
    for (k = 0; k < n; k++) { var p0 = anillo[k], p1 = anillo[(k + 1) % n]; ar += p0[0] * p1[1] - p1[0] * p0[1]; }
    var sg = ar > 0 ? 1 : -1;
    for (k = 0; k < n; k++) {
      var a = anillo[k], b = anillo[(k + 1) % n], lg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      var qd = [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]];
      var o = sg > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3], uvs = [[u, y0], [u + lg, y0], [u + lg, y1], [u, y1]];
      o.forEach(function (id) { pos.push(qd[id][0], qd[id][1], qd[id][2]); uv.push(uvs[id][0] / 2.4, uvs[id][1] / 2.4); });
      u += lg;
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  }
  // lotes: las piezas de un mismo material se unen en una sola malla (pocas llamadas de dibujo)
  var mPieza = new THREE.Matrix4(), qPieza = new THREE.Quaternion(), ePieza = new THREE.Euler(), vPieza = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1);
  function coloca(g, x, y, z, ry, rz) { ePieza.set(0, ry || 0, rz || 0, 'YZX'); qPieza.setFromEuler(ePieza); mPieza.compose(vPieza.set(x, y, z), qPieza, uno); g.applyMatrix4(mPieza); return g; }
  function junta(lista, conColor) {
    var n = 0; lista.forEach(function (x) { n += x.g.attributes.position.count; });
    var Pp = new Float32Array(n * 3), N = new Float32Array(n * 3), Uv = new Float32Array(n * 2), Cc = conColor ? new Float32Array(n * 3) : null, o = 0;
    lista.forEach(function (x) {
      var g = x.g, c = g.attributes.position.count;
      Pp.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); Uv.set(g.attributes.uv.array, o * 2);
      if (Cc) for (var k = 0; k < c; k++) { Cc[(o + k) * 3] = x.c ? x.c.r : 1; Cc[(o + k) * 3 + 1] = x.c ? x.c.g : 1; Cc[(o + k) * 3 + 2] = x.c ? x.c.b : 1; }
      o += c; g.dispose();
    });
    var r = new THREE.BufferGeometry();
    r.setAttribute('position', new THREE.BufferAttribute(Pp, 3)); r.setAttribute('normal', new THREE.BufferAttribute(N, 3)); r.setAttribute('uv', new THREE.BufferAttribute(Uv, 2));
    if (Cc) r.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
    r.computeBoundingSphere();
    return guarda(r);
  }
  function Lote() { this.l = {}; this.n = 0; }
  Lote.prototype.pon = function (mat, g, x, y, z, ry, color, rz) { if (g.index) { var g2 = g.toNonIndexed(); g.dispose(); g = g2; } coloca(g, x, y, z, ry, rz); (this.l[mat] = this.l[mat] || []).push({ g: g, c: color }); this.n++; return this; };
  Lote.prototype.caja = function (mat, w, h, d, x, y, z, ry, rz) { return this.pon(mat, cajaGeo(w, h, d), x, y, z, ry, null, rz); };
  Lote.prototype.mallas = function (grupo, sombra, recibe) {
    var l = this.l;
    Object.keys(l).forEach(function (k) { var me = new THREE.Mesh(junta(l[k], k === 'tejado'), MAT[k]); me.name = k; me.castShadow = !!sombra; me.receiveShadow = recibe === undefined ? !!sombra : recibe; grupo.add(me); nTri += me.geometry.attributes.position.count / 3; });
  };
  // fachadas en el marco de un edificio: x a lo ancho de la cara del río, z hacia dentro, y desde el suelo. La cara del río mira a −z.
  var RY = { '-z': Math.PI, '+z': 0, '+x': Math.PI / 2, '-x': -Math.PI / 2 };
  function Fachadas(L, W, D) { this.L = L; this.W = W; this.D = D; }
  Fachadas.prototype.pieza = function (mat, cara, u, y, fuera, w, h, t) {
    var ry = RY[cara], nx = Math.sin(ry), nz = Math.cos(ry), tx = Math.cos(ry), tz = -Math.sin(ry), mitad = cara.charAt(1) === 'z' ? this.D / 2 : this.W / 2;
    var o = mitad + fuera + t / 2;
    this.L.caja(mat, w, h, t, nx * o + tx * u, y, nz * o + tz * u, ry);
    return this;
  };
  // ventana con recercado claro (como las de la foto): marco crema, cristal oscuro, visillo y un montante
  Fachadas.prototype.ventana = function (cara, u, y, w, h) {
    this.pieza('crema', cara, u, y, 0, w + 0.36, h + 0.36, 0.07);
    this.pieza('cristal', cara, u, y, 0.03, w, h, 0.06);
    this.pieza('visillo', cara, u, y + h * 0.12, 0.05, w - 0.12, h * 0.7, 0.04);
    this.pieza('blanco', cara, u, y, 0.08, 0.06, h, 0.05);
    return this;
  };

  /* --- el edificio azul (Catastro 1481401TN9718S): bloque de cinco alturas desde el río, recercados y esquinas claras,
         tejado oscuro a dos aguas con la cumbrera a lo largo de la cara del río, zócalo de piedra. Planta y orientación
         del Catastro; alturas, huecos y colores, a ojo de la foto de la ficha de Turismo (LUGAR.md). --- */
  var piezasCasa = 0, luzCasa = new THREE.Group(), puntosLuz = [];
  var matLuz = guarda(new THREE.MeshBasicMaterial({ color: '#ffc883', toneMapped: false, transparent: true, opacity: 0 }));
  var haloTex = texDe(64, function (g, l) { var r = g.createRadialGradient(l / 2, l / 2, 0, l / 2, l / 2, l / 2); r.addColorStop(0, 'rgba(255,196,120,.85)'); r.addColorStop(0.3, 'rgba(255,190,110,.25)'); r.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = r; g.fillRect(0, 0, l, l); });
  var matHalo = guarda(new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, opacity: 0, toneMapped: false, fog: false }));
  function luzEn(grupo, Fa, cara, u, y, w, h) {
    var ry = RY[cara], nx = Math.sin(ry), nz = Math.cos(ry), tx = Math.cos(ry), tz = -Math.sin(ry), mitad = cara.charAt(1) === 'z' ? Fa.D / 2 : Fa.W / 2;
    var pl = new THREE.Mesh(guarda(new THREE.PlaneGeometry(w, h)), matLuz); pl.position.set(nx * (mitad + 0.13) + tx * u, y, nz * (mitad + 0.13) + tz * u); pl.rotation.y = ry; grupo.add(pl);
    var hs = new THREE.Sprite(matHalo); hs.scale.set(w * 2.8, h * 2.2, 1); hs.position.set(nx * (mitad + 0.5) + tx * u, y, nz * (mitad + 0.5) + tz * u); grupo.add(hs);
    puntosLuz.push(pl, hs);
  }
  var casaG = new THREE.Group(); casaG.name = 'casa'; esc3.add(casaG);
  (function () {
    var W = CASA.ancho, D = CASA.fondo, PISO = 2.9, NP = 5, Y0 = CASA.suelo, ALERO = NP * PISO + 0.4, L = new Lote(), Fa = new Fachadas(L, W, D);
    casaG.position.set(CASA.x, Y0, CASA.z); casaG.rotation.y = CASA.ry;
    var HS = CASA.hastial, OTRO = -HS, cH = HS < 0 ? '-x' : '+x', cO = HS < 0 ? '+x' : '-x';
    // el cuerpo azul, hundido 2 m (el terreno sube hacia la carretera) y el zócalo de piedra oscura
    L.caja('azul', W, ALERO + 2, D, 0, (ALERO - 2) / 2, 0);
    L.caja('piedra', W + 0.16, 3.2, D + 0.16, 0, -0.4, 0);
    // el tejado a dos aguas (cumbrera a lo largo de x) y los hastiales azules; el remate rojizo de la foto en los bordes
    var PEND = 0.5, VUELO = 0.6;
    L.pon('teja', tejadoGeo(W, D, PEND, VUELO, 0.45), 0, ALERO, 0);
    [-1, 1].forEach(function (sg) { L.pon('azul', hastialGeo(D, D / 2 * PEND), sg * W / 2, ALERO, 0, sg > 0 ? 0 : Math.PI); });
    L.caja('remate', W + 1.0, 0.22, 0.4, 0, ALERO + D / 2 * PEND + 0.06, 0);
    L.caja('ladrillo', 0.7, 1.6, 0.7, W * 0.12, ALERO + D / 2 * PEND - 0.2, D * 0.18);
    // las esquinas: sillares claros alternos (la «cremallera» de la foto) en la esquina del hastial con la cara del río
    for (var y = 0.8; y < ALERO - 0.2; y += 0.55) {
      var largo = (Math.round(y / 0.55) % 2) ? 0.55 : 0.32;
      L.caja('crema', largo, 0.5, 0.05, HS * (W / 2 - largo / 2), y, -D / 2 - 0.03);
      L.caja('crema', 0.05, 0.5, (Math.round(y / 0.55) % 2) ? 0.32 : 0.55, HS * (W / 2 + 0.03), y, -D / 2 + ((Math.round(y / 0.55) % 2) ? 0.16 : 0.275));
    }
    // cara del río: tres columnas de ventanas en las cuatro plantas de arriba; abajo, la puerta y una ventana sobre el zócalo
    var cols = [-W * 0.27, 0, W * 0.27].map(function (u) { return u + OTRO * W * 0.04; });
    for (var p = 1; p < NP; p++) cols.forEach(function (u) { Fa.ventana('-z', u, p * PISO + 1.35, 0.95, 1.15); });
    Fa.ventana('-z', cols[2], 1.6, 0.95, 1.0);
    // los puntos blancos de la fachada (tacos claros entre las ventanas, como en la foto)
    var rp = azar(17);
    for (var k = 0; k < 16; k++) Fa.pieza('blanco', '-z', (rp() - 0.5) * W * 0.8, PISO + 0.6 + rp() * (ALERO - PISO - 1.5), 0, 0.14, 0.14, 0.04);
    // el hastial (al noroeste): dos columnas de ventanas a distinta altura (la escalera) y la puerta con su tejadillo
    for (p = 1; p <= NP - 1; p++) { Fa.ventana(cH, -D * 0.2, p * PISO + 1.4, 0.7, 1.0); Fa.ventana(cH, D * 0.2, p * PISO + 0.6, 0.7, 1.0); }
    Fa.ventana(cH, D * 0.2, NP * PISO + 0.9, 0.6, 0.8);
    Fa.pieza('madera', cH, -D * 0.12, 1.15, 0, 1.0, 2.1, 0.08).pieza('crema', cH, -D * 0.12, 1.15, -0.01, 1.4, 2.4, 0.06);
    Fa.pieza('teja', cH, -D * 0.12, 2.55, 0.25, 1.8, 0.12, 0.9);
    // la otra punta y la cara de la carretera: tres columnas, cuatro plantas
    for (p = 1; p < NP; p++) { Fa.ventana(cO, 0, p * PISO + 1.35, 0.8, 1.1); [-W * 0.27, 0, W * 0.27].forEach(function (u) { Fa.ventana('+z', u, p * PISO + 1.35, 0.9, 1.1); }); }
    Fa.pieza('madera', '+z', W * 0.1, 3.0 + 1.1, 0, 1.1, 2.2, 0.08);
    L.mallas(casaG, true); piezasCasa = L.n;
    // de noche, algunas ventanas encendidas
    [[cols[0], 2], [cols[2], 3], [cols[1], 4]].forEach(function (v) { luzEn(luzCasa, Fa, '-z', v[0], v[1] * PISO + 1.35, 0.9, 1.1); });
    luzEn(luzCasa, Fa, cH, D * 0.2, 2 * PISO + 0.6, 0.65, 0.95);
    casaG.add(luzCasa);
  })();
  luzCasa.visible = false;

  /* --- los vecinos de Collanzo (plantas del Catastro) y los edificios de viajeros de OSM: muros claros y tejado con el color de la ortofoto --- */
  var colTmp = new THREE.Color(), nVecinos = 0, pueblo = new THREE.Group(); esc3.add(pueblo);
  (function () {
    var L = new Lote();
    m.edificios.concat(m.estacionesEd.map(function (e) { return Object.assign({ tejado: '#8a6a5a' }, e); })).forEach(function (e) {
      var alto = Math.max(1, e.pisos) * 2.85 + 0.15, techo = e.sueloMax + alto, rc = e.rect;
      L.pon('claro', muroGeo(e.anillo, e.suelo - 1.5, techo), 0, 0, 0);
      var c = U._u.hexA(e.tejado), lu = (c[0] + c[1] + c[2]) / 3;
      colTmp.set(lu > 200 ? '#8c9198' : mezcla(e.tejado, '#6b6f76', 0.15));
      L.pon('tejado', tejadoGeo(rc.lu, rc.lv, 0.45, 0.45, 0.3), rc.cx, techo, rc.cz, -rc.ang, colTmp.clone());
      [-1, 1].forEach(function (sg) { L.pon('claro', hastialGeo(rc.lv, rc.lv / 2 * 0.45), rc.cx + Math.cos(rc.ang) * sg * rc.lu / 2, techo, rc.cz + Math.sin(rc.ang) * sg * rc.lu / 2, -rc.ang + (sg > 0 ? 0 : Math.PI)); });
      nVecinos++;
    });
    L.mallas(pueblo, true);
  })();

  /* --- la vía: una cinta con balasto, traviesas y carriles, apoyada en la malla fina; en el puente, a la cota de la vía --- */
  var kmV = VPT.map(function (p) { return p[3]; });
  var xDe = U.lineal(kmV, VPT.map(function (p) { return p[0]; })), zDe = U.lineal(kmV, VPT.map(function (p) { return p[1]; })), cotaDe = U.lineal(kmV, VPT.map(function (p) { return p[2]; }));
  var TUN = m.tramos.filter(function (t) { return t.tipo === 'tunel'; }), PUE = m.tramos.filter(function (t) { return t.tipo === 'puente'; });
  var enTunel = function (km, mg) { mg = mg || 0; for (var k = 0; k < TUN.length; k++) if (km > TUN[k].k0 - mg && km < TUN[k].k1 + mg) return true; return false; };
  var enPuente = function (km) { for (var k = 0; k < PUE.length; k++) if (km >= PUE[k].k0 - 0.008 && km <= PUE[k].k1 + 0.008) return true; return false; };
  function yVia(km) {
    var x = xDe(km), z = zDe(km);
    if (enPuente(km) || enTunel(km, 0.01)) return cotaDe(km) + 0.4;
    return alturaMalla(x, z) + 0.3;
  }
  (function () {
    var n = VPT.length, pos = new Float32Array(n * 6), uv = new Float32Array(n * 4), idx = [], AN = 1.8;
    for (var k = 0; k < n; k++) {
      var pa = VPT[Math.max(0, k - 1)], pb = VPT[Math.min(n - 1, k + 1)], tx = pb[0] - pa[0], tz = pb[1] - pa[1], tl = Math.hypot(tx, tz) || 1, nx = -tz / tl, nz = tx / tl;
      var km = VPT[k][3], yb = yVia(km);
      for (var sgi = 0; sgi < 2; sgi++) {
        var sg = sgi ? 1 : -1, x = VPT[k][0] + nx * AN * sg, z = VPT[k][1] + nz * AN * sg;
        var y = enPuente(km) || enTunel(km, 0.01) ? yb : Math.max(yb - 0.15, alturaMalla(x, z) + 0.22);
        pos.set([x, y, z], (k * 2 + sgi) * 3); uv.set([sgi, km * 1000 / 2.4], (k * 2 + sgi) * 2);
      }
      if (k < n - 1 && !(enTunel(km) && enTunel(VPT[k + 1][3]))) { var v0 = k * 2; idx.push(v0, v0 + 2, v0 + 1, v0 + 1, v0 + 2, v0 + 3); }
    }
    var g = guarda(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
    var t = texRep(texVia());
    var mv = parchea(guarda(new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })), {});
    var me = new THREE.Mesh(g, mv); me.name = 'vía'; me.receiveShadow = conSombras; me.frustumCulled = false; esc3.add(me);
    nTri += idx.length / 3;
  })();
  // el puente sobre el Aller, las bocas de los túneles, los andenes de OSM y el tope de vía
  var obras = new THREE.Group(); esc3.add(obras);
  (function () {
    var L = new Lote();
    function rumboEn(km) { var a = Math.max(0, km - 0.004), b = Math.min(m.kmFinal, km + 0.004); return Math.atan2(-(zDe(b) - zDe(a)), xDe(b) - xDe(a)); }
    PUE.forEach(function (t) {
      for (var km = t.k0 - 0.004; km < t.k1 + 0.004; km += 0.006) {
        var k2 = Math.min(km + 0.006, t.k1 + 0.006), x = (xDe(km) + xDe(k2)) / 2, z = (zDe(km) + zDe(k2)) / 2, y = (cotaDe(km) + cotaDe(k2)) / 2, ry = rumboEn((km + k2) / 2);
        L.caja('hormigon', 6.3, 1.3, 4.6, x, y - 0.35, z, ry);
        [-1, 1].forEach(function (sg) { L.caja('hierro', 6.3, 1.0, 0.08, x - Math.sin(ry) * sg * 2.25, y + 0.85, z - Math.cos(ry) * sg * 2.25, ry); });
      }
      var largo = (t.k1 - t.k0) * 1000, nP = Math.max(1, Math.round(largo / 24) - 1);
      for (var p = 1; p <= nP; p++) {
        var kp = t.k0 + (t.k1 - t.k0) * p / (nP + 1), xp = xDe(kp), zp = zDe(kp), yp = cotaDe(kp), suelo0 = altura(xp, zp) - 2;
        if (yp - suelo0 > 2) L.caja('granito', 2.2, yp - suelo0, 4.0, xp, (yp + suelo0) / 2 - 1, zp, rumboEn(kp));
      }
    });
    TUN.forEach(function (t) {
      [t.k0, t.k1].forEach(function (km, e) {
        var x = xDe(km), z = zDe(km), y = cotaDe(km), ry = rumboEn(km), dir = e ? 1 : -1;
        L.caja('granito', 1.6, 7.6, 10, x + Math.cos(ry) * dir * 0.6, y + 2.6, z - Math.sin(ry) * dir * 0.6, ry);
        L.caja('boca', 0.2, 4.9, 4.6, x + Math.cos(ry) * dir * 1.45, y + 2.0, z - Math.sin(ry) * dir * 1.45, ry);
      });
    });
    m.andenes.forEach(function (a) {
      for (var k = 0; k < a.eje.length - 1; k++) {
        var p0 = a.eje[k], p1 = a.eje[k + 1], lg = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        if (lg < 1) continue;
        var ry = Math.atan2(-(p1[1] - p0[1]), p1[0] - p0[0]), x = (p0[0] + p1[0]) / 2, z = (p0[1] + p1[1]) / 2, y = alturaMalla(x, z);
        L.caja('anden', lg, 1.6, 3.0, x, y - 0.2, z, ry).caja('borde', lg, 0.06, 0.4, x, y + 0.62, z, ry);
      }
    });
    // el tope: la topera al final de la vía (pieza genérica: el tope real no se ha visto de cerca)
    var kt = m.kmFinal, xt = xDe(kt), zt = zDe(kt), yt = yVia(kt), ryt = rumboEn(kt - 0.002), dx = Math.cos(ryt), dz = -Math.sin(ryt);
    L.caja('hierro', 0.5, 1.2, 2.6, xt + dx * 0.6, yt + 0.6, zt + dz * 0.6, ryt);
    for (var s = -1; s <= 1; s += 0.5) L.caja(Math.round((s + 1) * 2) % 2 ? 'blanco' : 'rojo', 0.12, 0.55, 0.5, xt + dx * 0.32 - dz * s, yt + 0.95, zt + dz * 0.32 + dx * s, ryt);
    L.mallas(obras, true);
  })();

  /* --- el tren: tres coches de 15,2 m (genérico, sin librea de ninguna empresa) que siguen la vía --- */
  var LC = 15.2, HUECO = 0.7, NCOCHES = 3, tren = new THREE.Group(); tren.name = 'tren'; esc3.add(tren);
  var coches = [], matVentTren = MAT.trenOsc;
  var matVentLuz = guarda(new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false, transparent: true, opacity: 0 }));
  for (var c = 0; c < NCOCHES; c++) {
    var Lc = new Lote(), gC = new THREE.Group();
    Lc.caja('tren', LC, 2.35, 2.55, 0, 2.05, 0);                          // caja
    Lc.caja('trenTecho', LC - 0.4, 0.4, 2.3, 0, 3.4, 0);                   // techo
    Lc.caja('trenOsc', LC - 1.6, 0.85, 2.6, 0, 2.45, 0);                   // la banda de ventanas
    Lc.caja('trenTecho', LC - 0.6, 0.1, 2.62, 0, 1.25, 0);                 // la línea de abajo
    [-1, 1].forEach(function (sg) { Lc.caja('trenOsc', 1.1, 1.9, 2.62, sg * LC * 0.18, 1.95, 0); });  // las puertas
    [-1, 1].forEach(function (sg) { Lc.caja('bogie', 2.6, 0.7, 2.0, sg * (LC / 2 - 2.6), 0.55, 0); });
    if (c === 0 || c === NCOCHES - 1) {                                     // la cabina: el frontal oscuro
      var fr = c === 0 ? 1 : -1;
      Lc.caja('trenOsc', 0.12, 1.1, 2.2, fr * (LC / 2 + 0.04), 2.55, 0);
      Lc.caja('rojo', 0.1, 0.18, 2.3, fr * (LC / 2 + 0.05), 1.55, 0);
    }
    Lc.mallas(gC, true, false);
    var luzV = new THREE.Mesh(guarda(new THREE.BoxGeometry(LC - 1.8, 0.7, 2.64)), matVentLuz); luzV.position.set(0, 2.45, 0); gC.add(luzV);
    gC.rotation.order = 'YZX'; tren.add(gC); coches.push(gC);
  }
  var faros = new THREE.Group(); tren.add(faros);
  [-0.8, 0.8].forEach(function (o) { var hs = new THREE.Sprite(matHalo); hs.scale.set(2.2, 2.2, 1); hs.position.set(0, 0, o); faros.add(hs); });
  var kmTren = -1;
  function ponTren(km) {
    kmTren = km;
    var frente = km, bb = new THREE.Vector3();
    for (var k = 0; k < NCOCHES; k++) {
      var kf = frente - k * (LC + HUECO) / 1000, kb = kf - LC / 1000, km_ = (kf + kb) / 2, g = coches[k];
      var xf = xDe(Math.max(0, kf)), zf = zDe(Math.max(0, kf)), xb = xDe(Math.max(0, kb)), zb = zDe(Math.max(0, kb)), yf = yVia(Math.max(0, kf)), yb = yVia(Math.max(0, kb));
      if (kb < 0) { var dx0 = xDe(0.01) - xDe(0), dz0 = zDe(0.01) - zDe(0), l0 = Math.hypot(dx0, dz0); xb = xf - dx0 / l0 * LC; zb = zf - dz0 / l0 * LC; yb = yf; }
      g.position.set((xf + xb) / 2, (yf + yb) / 2, (zf + zb) / 2);
      g.rotation.set(0, Math.atan2(-(zf - zb), xf - xb), Math.atan2(yf - yb, Math.hypot(xf - xb, zf - zb)));
      g.visible = !enTunel(km_, -0.004);
      if (k === 0) { bb.set(xf, yf + 1.6, zf); faros.position.copy(bb); faros.rotation.y = g.rotation.y; faros.visible = g.visible && noche > 0.05; }
    }
    var med = coches[1].position;
    if (!finalActivo) { centroSombra.copy(med); colocaLuces(); }
  }

  /* --- rótulos (HTML encima del lienzo): pueblos, túneles, el puente, el tope y la casa --- */
  var rotulos = m.hitos.filter(function (h) { return h.tipo !== 'estacion' && h.tipo !== 'apeadero'; }).map(function (h) {
    var s = document.createElement('span');
    s.className = 'lugar__rotulo lugar__rotulo--' + h.tipo;
    var sub = h.tipo === 'pueblo' ? 'pueblo · a ' + h.aMetros + ' m de la vía' : h.tipo === 'tope' ? 'km ' + coma(h.km, 2) + ' · aquí se acaba la vía' : (h.largo ? h.largo + ' m' : '') + ' · km ' + coma(h.km, 1);
    s.innerHTML = '<span><b>' + esc(h.nombre) + '</b><small>' + esc(sub) + '</small></span>';
    capaRot.appendChild(s);
    var v = h.tipo === 'pueblo' ? new THREE.Vector3(h.x, altura(h.x, h.z) + 14, h.z) : new THREE.Vector3(xDe(h.km), cotaDe(h.km) + 9, zDe(h.km));
    return { el: s, h: h, v: v, visto: false };
  });
  (function () {
    var s = document.createElement('span');
    s.className = 'lugar__rotulo lugar__rotulo--casa';
    s.innerHTML = '<span><b>La Estación</b><small>apartamentos rurales · a ' + via.metrosCasaTope + ' m del tope</small></span>';
    capaRot.appendChild(s);
    rotulos.push({ el: s, h: { tipo: 'casa', km: m.kmFinal }, v: new THREE.Vector3(CASA.x, CASA.suelo + 22, CASA.z), visto: false, casa: true });
  })();
  function tapado(a, b) {
    for (var n = 1; n < 20; n++) {
      var t = n / 20, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = a.y + (b.y - a.y) * t;
      if (altura(x, z) > y + 2) return true;
    }
    return false;
  }
  var v3 = new THREE.Vector3(), vista = { w: 0, h: 0 };
  function colocarRotulos(r) {
    var w = vista.w, h = vista.h, n = 0, MAX = movil ? 2 : 4, km = r.km;
    rotulos.forEach(function (ro) {
      var ok = n < MAX;
      if (ok) ok = ro.casa ? r.final > 0.45 && r.final < 0.995 : ro.h.tipo === 'tope' ? km > m.kmFinal - 0.5 && r.final < 0.5 : (r.final === 0 && ro.h.km > km - 0.05 && ro.h.km < km + 1.4);
      if (ok) {
        v3.copy(ro.v).project(cam);
        ok = v3.z < 1 && Math.abs(v3.x) < 0.88 && v3.y > -0.55 && v3.y < 0.78;
        if (ok && !ro.casa) ok = !tapado(cam.position, ro.v);
      }
      if (ok) { n++; ro.el.style.transform = 'translate3d(' + ((v3.x + 1) / 2 * w).toFixed(1) + 'px,' + ((1 - v3.y) / 2 * h).toFixed(1) + 'px,0)'; }
      if (ok !== ro.visto) { ro.visto = ok; ro.el.classList.toggle('es-visible', ok); }
    });
  }

  /* --- la luz de un instante: sol, luna, cielo y la sombra del relieve --- */
  var dirSol = new THREE.Vector3(0, 1, 0), dirLuna = new THREE.Vector3(0, 1, 0), dirPase = new THREE.Vector3(), ultPase = new THREE.Vector3(9, 9, 9);
  var dirDe = function (az, alt, v) { return v.set(Math.sin(az * RAD) * Math.cos(alt * RAD), Math.sin(alt * RAD), -Math.cos(az * RAD) * Math.cos(alt * RAD)); };
  var noche = 0, solAhora = { azimut: 180, altura: 30 }, finalActivo = false, cieloAct = null;
  function colocaLuces() {
    luzSol.position.copy(centroSombra).addScaledVector(dirSol, 500); luzSol.target.position.copy(centroSombra); luzSol.target.updateMatrixWorld();
    luzLuna.position.copy(centroSombra).addScaledVector(dirLuna, 500); luzLuna.target.position.copy(centroSombra); luzLuna.target.updateMatrixWorld();
    ren.shadowMap.needsUpdate = true;
  }
  function luces(f) {
    f = f || ctx.ahora();
    var s = U.sol(f, m.lat, m.lon), l = U.luna(f, m.lat, m.lon), c = U.cieloPara(s.altura);
    solAhora = s; cieloAct = c;
    noche = lim((-s.altura - 2) / 10, 0, 1);
    var diaL = lim((s.altura + 4) / 14, 0, 1);
    dirDe(s.azimut, s.altura, dirSol); dirDe(l.az, l.alt, dirLuna);
    pintarCielo(c, dirSol, lim(1 - Math.abs(s.altura - 2) / 16, 0, 1));
    ponNiebla();
    luzSol.intensity = 2.6 * suave(-1, 8, s.altura);
    luzSol.color.set(mezcla('#fff4e6', '#ff9a5a', lim(1 - s.altura / 20, 0, 1)));
    solS.visible = s.altura > -3; solS.material.opacity = lim((s.altura + 3) / 4, 0, 1);
    luzLuna.intensity = l.alt > 0 ? (0.2 + 0.8 * l.luz) * noche : 0;
    lunaS.visible = l.alt > -1.5 && l.luz > 0.03;
    if (lunaS.visible) { var fk = Math.round(l.fase * 100); if (fk !== faseLuna) { faseLuna = fk; pintarLuna(l.fase); } lunaS.material.opacity = lim((l.alt + 1.5) / 3, 0, 1); }
    hemi.intensity = lerp(0.5, 1.6, diaL);
    hemi.color.set(mezcla('#3c4f86', '#d8e4f0', diaL)); hemi.groundColor.set(mezcla('#15131c', tinteSueloHemi, diaL));
    estrellas.visible = noche > 0.02; estrellas.material.opacity = noche * noche;
    var deSol = s.altura > -4;
    dirPase.copy(deSol ? dirSol : dirLuna);
    if (dirPase.distanceToSquared(ultPase) > 2e-6) { ultPase.copy(dirPase); pideSombra(deSol ? s.azimut : l.az, deSol ? s.altura : l.alt); }
    luzCasa.visible = noche > 0.05; matLuz.opacity = lim(noche * 1.4, 0, 1); matHalo.opacity = noche * 0.9; matVentLuz.opacity = noche * 0.85;
    faros.visible = noche > 0.05 && coches[0].visible;
    colocaLuces();
    pedir(true);
  }

  /* --- la estación del año (la que elige la portada): ilustrativo, no el tiempo de hoy --- */
  var TINTES = {     // multiplicador, saturación, cota de la nieve (m) y su fuerza, niebla (×), color del suelo para la luz de rebote
    invierno: { mul: [0.97, 0.99, 1.05], sat: 0.62, nieve: 1150, fuerza: 0.95, niebla: 1.25, suelo: '#6a6a6c' },
    primavera: { mul: [0.98, 1.05, 0.95], sat: 1.12, nieve: 1750, fuerza: 0.55, niebla: 1.0, suelo: '#566043' },
    verano: { mul: [1.03, 1.02, 0.96], sat: 1.0, nieve: 9000, fuerza: 0, niebla: 0.85, suelo: '#5a5040' },
    otono: { mul: [1.09, 0.98, 0.84], sat: 0.92, nieve: 9000, fuerza: 0, niebla: 1.7, suelo: '#5c4a34' },
  };
  var tinteSueloHemi = '#5a5040', tinteAct = null;
  function ponNiebla() {
    if (!cieloAct) return;
    var col = mezcla(cieloAct.ch, cieloAct.cz, 0.15);
    if (tinteAct === 'otono') col = mezcla(col, '#c9c4b8', 0.35 * (1 - noche));
    esc3.fog.color.set(col); esc3.fog.density = NIEBLA * nieblaEst;
  }
  function tinte(nombre) {
    var t = TINTES[nombre]; if (!t) return;
    tinteAct = nombre;
    uTin.tinteMul.value.set(t.mul[0], t.mul[1], t.mul[2]); uTin.tinteSat.value = t.sat; uTin.nieveCota.value = t.nieve; uTin.nieveFuerza.value = t.fuerza;
    nieblaEst = t.niebla; tinteSueloHemi = t.suelo;
    luces();
  }

  /* --- cámara: detrás del tren con el scroll; al final, gira hacia la casa --- */
  var CAM = m.camara;
  function camEn(km, outP, outM) {
    var f = lim((km - CAM.s0) / CAM.paso, 0, CAM.pos.length - 1.0001), k = f | 0, t = f - k, a = CAM.pos[k], b = CAM.pos[k + 1], c2 = CAM.mira[k], d = CAM.mira[k + 1];
    for (var e = 0; e < 3; e++) { outP[e] = a[e] + (b[e] - a[e]) * t; outM[e] = c2[e] + (d[e] - c2[e]) * t; }
  }
  var kmUlt = hor.paradas[hor.paradas.length - 1].km, P0 = [0, 0, 0], M0 = [0, 0, 0];
  camEn(kmUlt, P0, M0);
  var FK = m.final.slice(); FK[0] = { t: 0, pos: P0.slice(), mira: M0.slice() };
  var fts = FK.map(function (k) { return k.t; });
  var finP = [0, 1, 2].map(function (e) { return U.monotona(fts, FK.map(function (k) { return k.pos[e]; })); });
  var finM = [0, 1, 2].map(function (e) { return U.monotona(fts, FK.map(function (k) { return k.mira[e]; })); });
  var hCam = 0, pTmp = [0, 0, 0], mTmp = [0, 0, 0];
  function ajustar() {
    var w = escenario.clientWidth, h = escenario.clientHeight;
    if (!w || !h) return;
    if (vista.w === w && Math.abs(vista.h - h) < 160 && vista.h) { if (vista.h !== h) { vista.h = h; ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); pedir(true); } return; }
    vista.w = w; vista.h = h;
    ren.setPixelRatio(Math.min(devicePixelRatio || 1, topeDPR()));
    ren.setSize(w, h, false);
    cam.aspect = w / h;
    cam.fov = w / h < 1 ? 64 : w / h < 1.3 ? 55 : 48;
    cam.updateProjectionMatrix();
    pedir(true);
  }
  var kmAnt = -1, rAnt = null;
  function situar(p) {
    var r = hor.en(p);
    if (r.final > 0) {
      var t = r.final, e = t * t * (3 - 2 * t);
      for (var k = 0; k < 3; k++) { pTmp[k] = finP[k](e); mTmp[k] = finM[k](e); }
    } else camEn(r.km, pTmp, mTmp);
    cam.position.set(pTmp[0], pTmp[1], pTmp[2]);
    cam.lookAt(mTmp[0], mTmp[1], mTmp[2]);
    cam.updateMatrixWorld();
    hCam = Math.max(0.5, pTmp[1] - altura(pTmp[0], pTmp[2]));
    var cerca2 = lim(hCam * 0.08, 0.3, 6);
    if (Math.abs(cerca2 - cam.near) / cam.near > 0.1) { cam.near = cerca2; cam.updateProjectionMatrix(); }
    var fin = r.final > 0.5;
    if (fin !== finalActivo) { finalActivo = fin; if (fin) { centroSombra.set(CASA.x, CASA.suelo + 6, CASA.z); colocaLuces(); } }
    if (Math.abs(r.km - kmAnt) > 0.00002 || !rAnt || rAnt.parada !== r.parada || rAnt.final !== r.final) { kmAnt = r.km; ponTren(r.km); ctx.ponKm(r.km, r); }
    rAnt = r;
    pideBloques(pTmp[0] * 0.4 + mTmp[0] * 0.6, pTmp[2] * 0.4 + mTmp[2] * 0.6);
    if (r.km > m.kmFinal - 2) pideCerca();
    return r;
  }

  /* --- bucle: pinta solo si algo cambia; se para fuera de pantalla --- */
  var raf = 0, tPrev = 0, activo = false, visible = true, sucio = true, primero = true, pAnt = -1;
  var fpsEl = null, fN = 0, fT0 = 0, tAc = 0, nAc = 0;
  if (q.has('fps')) { fpsEl = document.createElement('p'); fpsEl.className = 'lugar__fps'; escenario.appendChild(fpsEl); }
  function leerScroll() {
    var r = pista.getBoundingClientRect(), largo = pista.offsetHeight - escenario.offsetHeight;
    estado.p = largo > 0 ? lim(-r.top / largo, 0, 1) : 0;
  }
  function paso(t) {
    raf = 0;
    if (estado.destruido || !activo || !visible) return;
    var dt = tPrev ? Math.min(0.1, (t - tPrev) / 1000) : 0.016; tPrev = t;
    leerScroll();
    var kk = reduce ? 1 : 1 - Math.exp(-dt * 5);                    // inercia suave, independiente de los fps
    var pV = estado.pVis + (estado.p - estado.pVis) * kk;
    if (Math.abs(estado.p - pV) < 0.00002) pV = estado.p;
    var mueve = Math.abs(pV - pAnt) > 0.000004;
    estado.pVis = pV;
    var construyo = lod(cam.position.x, cam.position.z, false);
    if (mueve || sucio || primero || construyo) {
      var r = situar(pV);
      cielo.position.copy(cam.position); estrellas.position.copy(cam.position);
      solS.position.copy(cam.position).addScaledVector(dirSol, 100000);
      lunaS.position.copy(cam.position).addScaledVector(dirLuna, 100000);
      if (mueve && conSombras) ren.shadowMap.needsUpdate = true;
      ren.render(esc3, cam);
      colocarRotulos(r);
      pAnt = pV; sucio = false;
      if (primero && ((sombra.lista && texBase && pendientes <= 0) || t > tListo)) { primero = false; escenario.classList.add('lugar--listo'); estado.cargado = true; ctx.avisar(''); }
      if (fpsEl) { fN++; if (!fT0) fT0 = t; if (t - fT0 > 500) { fpsEl.textContent = (fN * 1000 / (t - fT0)).toFixed(0) + ' fps · calidad ' + estado.calidad + (ligera ? ' (ligera)' : '') + ' · DPR ' + ren.getPixelRatio().toFixed(2) + ' · cámara a ' + hCam.toFixed(1) + ' m del suelo · ' + Math.round(ren.info.render.triangles / 1000) + ' k triángulos · ' + ren.info.render.calls + ' llamadas · ' + nBloques + ' bloques · ' + nFinas + ' relieves finos · sol ' + solAhora.altura.toFixed(1) + '°'; fN = 0; fT0 = t; } }
      if (mueve) { tAc += dt; nAc++; }
      if (nAc >= 50) { var media = tAc / nAc; tAc = 0; nAc = 0; if (media > 0.03 && estado.calidad < 2 && !document.hidden) bajarCalidad(); }
      raf = requestAnimationFrame(paso);
    }
  }
  function pedir(ensuciar) { if (ensuciar) sucio = true; if (!raf && activo && visible && !estado.destruido) { tPrev = 0; raf = requestAnimationFrame(paso); } }
  function bajarCalidad() {
    estado.calidad++;
    if (estado.calidad === 1) { ren.setPixelRatio(1); ren.setSize(vista.w, vista.h, false); }
    if (estado.calidad === 2) { ren.shadowMap.enabled = false; luzSol.castShadow = false; conSombras = false; ren.setPixelRatio(0.8); ren.setSize(vista.w, vista.h, false); esc3.traverse(function (o) { if (o.material) o.material.needsUpdate = true; }); }
    pedir(true);
  }
  var alRedim = new ResizeObserver(function () { ajustar(); });
  alRedim.observe(escenario);
  var io = new IntersectionObserver(function (es) {
    visible = es[0].isIntersecting;
    if (visible) pedir(true); else { cancelAnimationFrame(raf); raf = 0; }
  }, { rootMargin: '160px' });
  io.observe(pista);
  var alScroll = function () { pedir(false); };
  window.addEventListener('scroll', alScroll, { passive: true });
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); estado.error3d = 'contexto perdido'; ctx.ponModo('plano'); });

  ajustar();
  leerScroll(); estado.pVis = estado.p;
  situar(estado.p); lod(cam.position.x, cam.position.z, true);
  luces(ctx.ahora());
  try { ren.compile(esc3, cam); } catch (e) { /* sin compilación previa */ }

  var t3 = {
    luces: luces,
    tinte: tinte,
    activo: function (si) { activo = si; cv.hidden = !si; if (si) { vista.w = 0; ajustar(); pedir(true); } else { cancelAnimationFrame(raf); raf = 0; } },
    estado: function () {
      return { p: estado.p, pVis: estado.pVis, km: kmAnt, kmTren: kmTren, calidad: estado.calidad, near: cam.near, fov: cam.fov, hCam: hCam, triangulos: ren.info.render.triangles, llamadas: ren.info.render.calls,
        trianglesEscena: nTri, trianglesBase: nTriBase, piezasCasa: piezasCasa, vecinos: nVecinos, bloques: nBloques, finas: nFinas, sombras: sombra.veces, final: finalActivo,
        sombraMedia: (function () { var sm = 0; for (var k = 0; k < sDatos.length; k += 4) sm += sDatos[k]; return sm / (sDatos.length / 4) / 255; })(),
        sol: solAhora, noche: noche, tinte: tinteAct, nieve: uTin.nieveFuerza.value, niebla: esc3.fog.density, cam: [cam.position.x, cam.position.y, cam.position.z],
        tren: coches.map(function (g) { return { x: g.position.x, y: g.position.y, z: g.position.z, visible: g.visible }; }),
        rotulos: rotulos.filter(function (r) { return r.visto; }).map(function (r) { return r.el.textContent; }) };
    },
    // para las pruebas (no pinta): los shaders de Lambert ya parcheados, con los #include resueltos
    shaders: function () {
      var res = function (s) { for (var n = 0; n < 6 && /#include <\w+>/.test(s); n++) s = s.replace(/^[ \t]*#include <(\w+)>/gm, function (_, c) { return THREE.ShaderChunk[c] || ''; }); return s; };
      return [bloques[0].mat, matLejos, MAT.azul].map(function (mt) {
        var sh = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
        mt.onBeforeCompile(sh);
        return { clave: mt.customProgramCacheKey(), uniformes: Object.keys(sh.uniforms), v: res(sh.vertexShader), f: res(sh.fragmentShader) };
      });
    },
    // para las pruebas: triángulos a la vista por tipo de malla (con el recorte por el frustum de la cámara)
    desglose: function () {
      var fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), r = {}, sp = new THREE.Sphere();
      esc3.updateMatrixWorld();
      esc3.traverse(function (o) {
        if (!o.isMesh || !o.visible) return; for (var pa = o.parent; pa; pa = pa.parent) if (!pa.visible) return;
        var g = o.geometry; if (o.frustumCulled && g.boundingSphere) { sp.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); if (!fr.intersectsSphere(sp)) return; }
        var k = (o.name || 'x').replace(/ [\d-]+$/, ''); r[k] = (r[k] || 0) + (g.index ? g.index.count : g.attributes.position.count) / 3;
      });
      return r;
    },
    alturaMalla: alturaMalla, altura: altura, yVia: yVia, situar: situar, lod: lod, escena: esc3, camara: cam, casa: casaG, render: function () { ren.render(esc3, cam); },
    destruir: function () {
      cancelAnimationFrame(raf); raf = 0; clearTimeout(sombra.tarea); alRedim.disconnect(); io.disconnect();
      window.removeEventListener('scroll', alScroll);
      esc3.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
      disponer.forEach(function (o) { if (o && o.dispose) o.dispose(); });
      ren.dispose(); if (ren.forceContextLoss) try { ren.forceContextLoss(); } catch (e) { /* ya perdido */ }
      cv.remove(); capaRot.innerHTML = ''; if (fpsEl) fpsEl.remove();
      escenario.classList.remove('lugar--listo');
    },
  };
  return t3;
}
