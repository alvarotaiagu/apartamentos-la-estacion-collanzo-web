/* ------------------------------------------------------------------
   La Estación · «Cada estación» · lo común de la página (receta de ../la-escanda-proaza-web/js/main.js)
   - Monta los módulos con su respaldo: la portada al cargar; el 3D (Estacion.lugar, de Lugar 3D), «Qué hacer» y el
     simulador al acercarse (IntersectionObserver, 900 px). Contrato:
     Estacion.<mod>.montar(el, { movimiento, densidad, webgl, estacion }) → { destruir(), cambiarEstacion?(id) }.
     Si un módulo falla, vuelve su respaldo. Al cambiar de estación (evento «estacion:cambio», lo emite la portada) se
     llama a cambiarEstacion de los que la tengan.
   - Cabecera, menú móvil, pestañas de los tres tipos, galería por estancias y su visor (por NOMBRE de foto), «Ver fechas»
     (de cada tipo y de cada estación), mapa a petición, cookies, el foco con la cumbre del logo, el pie y el mando de
     maqueta (bloque 12; no viaja al cliente).
   Sin GSAP ni Lenis.
   ------------------------------------------------------------------ */
(function () {
  'use strict';

  const raiz = document.documentElement;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motion = !quieto;
  const sobria = () => raiz.classList.contains('densidad-sobria');
  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));
  const E = (window.Estacion = window.Estacion || {});
  if (motion) raiz.classList.add('anima');
  const anno = $('#anno');
  if (anno) anno.textContent = (E.ahora ? E.ahora() : new Date()).getFullYear();

  // el resize de la barra del móvil (mismo ancho, poca altura) no rehace NADA (checklist punto 10)
  let anchoVista = innerWidth, altoVista = innerHeight;
  const esBarra = () => innerWidth === anchoVista && Math.abs(innerHeight - altoVista) < 160;

  /* ============ 1. ir a un sitio ============ */
  const cabAlto = () => parseFloat(getComputedStyle(raiz).getPropertyValue('--cabecera')) || 68;
  let viaje = 0, tocado = false;
  const irA = (sel) => {
    const el = typeof sel === 'string' ? $(sel) : sel;
    if (!el) return;
    const margen = el.matches('main > section') ? 0 : cabAlto() + 12;
    const y = el.getBoundingClientRect().top + scrollY - margen;
    scrollTo({ top: Math.max(0, y), behavior: quieto || sobria() ? 'auto' : 'smooth' });
    // al llegar se montan módulos por encima y la página crece: se comprueba el sitio y se corrige
    const marca = ++viaje;
    [quieto || sobria() ? 260 : 1000, quieto || sobria() ? 700 : 1600].forEach((ms) => setTimeout(() => {
      if (marca !== viaje || tocado) return;
      const d = el.getBoundingClientRect().top - margen;
      if (Math.abs(d) > 6) scrollTo({ top: Math.max(0, scrollY + d), behavior: 'auto' });
    }, ms));
  };
  ['wheel', 'touchstart', 'keydown'].forEach((ev) => addEventListener(ev, () => { tocado = true; viaje++; setTimeout(() => { tocado = false; }, 50); }, { passive: true }));

  /* ============ 2. cabecera: fondo al bajar y el enlace de la sección que se ve ============ */
  const cab = $('#cab');
  const enlaces = $$('.cab__nav a');
  const secciones = enlaces.map((a) => $(a.getAttribute('href'))).filter(Boolean);
  let actual = null;
  function pintarCabecera() {
    cab.classList.toggle('sc', scrollY > 24);
    const y = cabAlto() + altoVista * 0.25;
    let sec = null;
    for (const s of secciones) { const r = s.getBoundingClientRect(); if (r.top <= y && r.bottom > y) sec = s; }
    if (sec !== actual) {
      actual = sec;
      enlaces.forEach((a) => { if (sec && a.getAttribute('href') === '#' + sec.id) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    }
  }

  /* ============ 3. módulos ============ */
  const montados = new Map();
  const esperando = new Set();
  const modulo = (el) => { const m = E[el.dataset.modulo]; return m && typeof m.montar === 'function' ? m : null; };
  const opciones = () => ({ movimiento: motion && !sobria(), densidad: sobria() ? 'sobria' : 'estacion', webgl: !raiz.classList.contains('sin-webgl'), estacion: E.estacion || raiz.getAttribute('data-estacion') });
  const SOBRE_SU_DIBUJO = new Set(['portada', 'salidas']);   // se montan sobre su propio HTML: no se repinta el respaldo
  function fallo(el, respaldo, er) {
    console.warn('Módulo ' + el.dataset.modulo + ': se queda el respaldo', er);
    if (!SOBRE_SU_DIBUJO.has(el.dataset.modulo) && el.innerHTML !== respaldo) el.innerHTML = respaldo;
    delete el.dataset.montado;
    el.classList.add('sin-modulo');
    raiz.classList.add('sin-' + el.dataset.modulo);
  }
  function montarModulo(el) {
    if (montados.has(el)) return;
    const mod = modulo(el);
    if (!mod) { esperando.add(el); if (document.readyState === 'complete') { el.classList.add('sin-modulo'); raiz.classList.add('sin-' + el.dataset.modulo); } return; }
    esperando.delete(el);
    el.classList.remove('sin-modulo');
    raiz.classList.remove('sin-' + el.dataset.modulo);
    const respaldo = el.innerHTML;
    try {
      const inst = mod.montar(el, opciones());
      montados.set(el, { inst, respaldo });
      el.dataset.montado = '';
      if (inst && inst.listo && typeof inst.listo.catch === 'function') inst.listo.catch((er) => { try { inst.destruir && inst.destruir(); } catch (e) { /* nada */ } fallo(el, respaldo, er); });
    } catch (er) {
      fallo(el, respaldo, er);
      montados.set(el, { inst: null, respaldo });
    }
  }
  const reintentar = () => { if (esperando.size) [...esperando].forEach(montarModulo); };
  addEventListener('load', () => { reintentar(); esperando.forEach((el) => { el.classList.add('sin-modulo'); raiz.classList.add('sin-' + el.dataset.modulo); }); });
  function remontarTodos() {
    [...montados].forEach(([el, { inst, respaldo }]) => {
      try { inst && inst.destruir && inst.destruir(); } catch (er) { console.warn(er); }
      if (!SOBRE_SU_DIBUJO.has(el.dataset.modulo)) el.innerHTML = respaldo;
      el.classList.remove('sin-modulo', 'es-montado');
      delete el.dataset.montado;
      montados.delete(el);
      montarModulo(el);
    });
  }
  const alCargar = $$('[data-modulo="portada"]');
  alCargar.forEach(montarModulo);
  const resto = $$('[data-modulo]').filter((el) => !alCargar.includes(el));
  if ('IntersectionObserver' in window) {
    const ioMod = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { ioMod.unobserve(e.target); montarModulo(e.target); }
    }), { rootMargin: '900px 0px' });
    resto.forEach((el) => ioMod.observe(el));
  } else resto.forEach(montarModulo);
  const deModulo = (t) => !!t.closest('[data-modulo="lugar"][data-montado]');
  // la estación elegida en la portada: cada módulo escucha «estacion:cambio» por su cuenta (salidas.js y lugar.js lo
  // hacen); aquí solo se deja Estacion.estacion al día para los que se monten después
  document.addEventListener('estacion:cambio', (e) => { E.estacion = e.detail.estacion; });

  /* ============ 4. menú ============ */
  const btnMenu = $('#menu-btn'), menu = $('#menu-movil');
  const cerrarMenu = () => {
    document.body.classList.remove('menu');
    btnMenu.setAttribute('aria-expanded', 'false');
    menu.setAttribute('aria-hidden', 'true');
  };
  btnMenu.addEventListener('click', () => {
    const abierto = document.body.classList.toggle('menu');
    btnMenu.setAttribute('aria-expanded', String(abierto));
    menu.setAttribute('aria-hidden', String(!abierto));
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('menu')) { cerrarMenu(); btnMenu.focus(); } });

  /* ============ 5. los tres tipos: pestañas (sin JS, las tres fichas seguidas) ============ */
  const tabs = $$('.tipos__lista [role="tab"]');
  const fichas = $$('#fichas .ficha');
  function elegirTipo(id, conFoco) {
    tabs.forEach((t) => { const si = t.dataset.tipo === id; t.setAttribute('aria-selected', String(si)); t.tabIndex = si ? 0 : -1; if (si && conFoco) t.focus(); });
    fichas.forEach((f) => { f.hidden = f.dataset.tipo !== id; });
  }
  if (tabs.length) {
    fichas.forEach((f) => { f.setAttribute('role', 'tabpanel'); f.setAttribute('aria-labelledby', 'tab-' + f.dataset.tipo); });
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => elegirTipo(t.dataset.tipo));
      t.addEventListener('keydown', (e) => {
        const paso = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1, Home: -99, End: 99 }[e.key];
        if (!paso) return;
        e.preventDefault();
        const j = Math.max(0, Math.min(tabs.length - 1, paso === -99 ? 0 : paso === 99 ? tabs.length - 1 : i + paso));
        elegirTipo(tabs[j].dataset.tipo, true);
      });
    });
    elegirTipo((tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0]).dataset.tipo);
  }

  /* ============ 6. galería por estancias: el índice marca la que se ve ============ */
  const indice = $$('.galeria__indice a');
  const grupos = $$('.galeria__grupo');
  const marcarEstancia = (id) => indice.forEach((a) => { if (a.dataset.estancia === id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  if (grupos.length && 'IntersectionObserver' in window) {
    const vistos = new Map();
    const ioG = new IntersectionObserver((es) => {
      es.forEach((e) => vistos.set(e.target.dataset.estancia, e.isIntersecting ? e.intersectionRatio : 0));
      // la de más arriba que se ve (al bajar manda la que entra por arriba de la pantalla)
      const visible = grupos.find((g) => (vistos.get(g.dataset.estancia) || 0) > 0);
      if (visible) marcarEstancia(visible.dataset.estancia);
    }, { rootMargin: `-${cabAlto() + 60}px 0px -45% 0px`, threshold: [0, 0.01] });
    grupos.forEach((g) => ioG.observe(g));
  }

  /* ============ 6 bis. el visor: abre por NOMBRE de foto (checklist 11), con las de la misma estancia ============
     Cada foto es un enlace a su JPG grande (sin JS lo abre solo). Con JS, <dialog>: flechas o teclas ← →, deslizar con
     el dedo, Esc o un toque fuera para cerrar; al cerrar, el foco vuelve a la foto. Se pone primero la de 800 (ya en
     caché por el srcset) y la grande al cargar. */
  const SERIE = $$('.galeria__ampliar').map((a) => ({ a, nombre: a.dataset.foto, grupo: a.closest('.galeria__grupo').dataset.estancia }));
  let visor = null;
  function crearVisor() {
    const d = document.createElement('dialog');
    d.className = 'visor';
    d.setAttribute('aria-label', 'Fotos de los apartamentos');
    const i = (n) => `<svg class="ico" width="26" height="26" aria-hidden="true" focusable="false"><use href="#i-${n}" width="26" height="26"/></svg>`;
    d.innerHTML = '<div class="visor__in"><figure class="visor__fig"><div class="visor__foto"><img id="visor-img" alt=""></div><figcaption class="visor__pie"><span class="visor__texto"></span><span class="visor__cuenta"></span></figcaption></figure>'
      + `<button type="button" class="visor__btn visor__cerrar" aria-label="Cerrar las fotos">${i('cerrar')}</button>`
      + `<button type="button" class="visor__btn visor__ant" aria-label="Foto anterior">${i('anterior')}</button>`
      + `<button type="button" class="visor__btn visor__sig" aria-label="Foto siguiente">${i('siguiente')}</button></div>`;
    document.body.appendChild(d);
    const img = $('#visor-img', d), foto = $('.visor__foto', d), texto = $('.visor__texto', d), cuenta = $('.visor__cuenta', d);
    const v = { d, lista: [], n: 0 };
    v.mostrar = (n) => {
      const L = v.lista.length;
      v.n = (n + L) % L;
      const it = v.lista[v.n], peq = $('img', it.a);
      const w0 = +peq.getAttribute('width'), h0 = +peq.getAttribute('height');
      d.style.setProperty('--r', (w0 / h0).toFixed(3));
      img.dataset.foto = it.nombre;
      img.alt = peq.alt;
      img.src = `img/fotos/${it.nombre}-800.jpg`;
      const grande = new Image();
      grande.onload = () => { if (img.dataset.foto === it.nombre) img.src = grande.src; };
      grande.src = it.a.getAttribute('href');
      texto.textContent = peq.alt;
      cuenta.textContent = (v.n + 1) + ' de ' + L;
    };
    v.cerrar = () => { if (d.open) d.close(); };
    $('.visor__ant', d).addEventListener('click', () => v.mostrar(v.n - 1));
    $('.visor__sig', d).addEventListener('click', () => v.mostrar(v.n + 1));
    $('.visor__cerrar', d).addEventListener('click', v.cerrar);
    d.addEventListener('click', (e) => { if (e.target === d || e.target === $('.visor__in', d)) v.cerrar(); });
    d.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); v.mostrar(v.n - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); v.mostrar(v.n + 1); }
    });
    let x0 = null, y0 = 0;
    foto.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; x0 = e.clientX; y0 = e.clientY; });
    foto.addEventListener('pointerup', (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) v.mostrar(v.n + (dx < 0 ? 1 : -1));
    });
    foto.addEventListener('pointercancel', () => { x0 = null; });
    d.addEventListener('close', () => {
      raiz.classList.remove('visor-abierto');
      document.body.style.paddingRight = '';
      const it = v.lista[v.n];
      // el <dialog> devuelve el foco a la foto con la que se abrió DESPUÉS de este evento: se pone en la última vista
      if (it) setTimeout(() => it.a.focus({ preventScroll: true }), 0);
    });
    return v;
  }
  SERIE.forEach(({ a, nombre, grupo }) => a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button || typeof HTMLDialogElement === 'undefined') return;
    e.preventDefault();
    if (!visor) visor = crearVisor();
    visor.lista = SERIE.filter((s) => s.grupo === grupo);
    visor.mostrar(visor.lista.findIndex((s) => s.nombre === nombre));     // por NOMBRE, no por posición
    const hueco = innerWidth - raiz.clientWidth;
    raiz.classList.add('visor-abierto');
    if (hueco > 0) document.body.style.paddingRight = hueco + 'px';
    visor.d.showModal();
  }));

  /* ============ 7. enlaces internos, «Ver fechas» de cada tipo y de cada estación ============ */
  const conReserva = (fn) => {
    const el = $('[data-modulo="reserva"]');
    if (el && !el.hasAttribute('data-montado')) montarModulo(el);
    try { fn(); } catch (er) { console.warn(er); }
  };
  E.reservar = function (tipo) {
    if (tipo) conReserva(() => E.reserva && E.reserva.apto(tipo));
    cerrarMenu();
    irA('#reservar');
  };
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || deModulo(e.target)) return;
    const r = e.target.closest('[data-reservar]');
    if (r) { e.preventDefault(); E.reservar(r.getAttribute('data-reservar')); return; }
    const f = e.target.closest('[data-fechas]');
    if (f) { e.preventDefault(); conReserva(() => E.reserva && E.reserva.fechasEstacion(f.getAttribute('data-fechas'))); cerrarMenu(); irA('#reservar'); return; }
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.closest('#sel-ops')) return;
    const destino = a.getAttribute('href');
    if (destino.length < 2 || !$(destino)) return;
    e.preventDefault();
    cerrarMenu();
    irA(destino);
    setTimeout(() => {
      const t = $(destino);
      if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
      t.focus({ preventScroll: true });
    }, quieto ? 50 : 900);
  });

  /* ============ 8. el mapa: el iframe no existe hasta que se pide ============ */
  const mapaBtn = $('#mapa-btn');
  if (mapaBtn) mapaBtn.addEventListener('click', () => {
    const mapa = $('#mapa');
    const marco = document.createElement('iframe');
    marco.src = 'https://www.google.com/maps?q=' + encodeURIComponent(mapa.dataset.q) + '&ll=' + mapa.dataset.ll + '&z=16&output=embed';
    marco.loading = 'lazy';
    marco.title = 'Mapa de Apartamentos La Estación, en Collanzo (Google Maps)';
    marco.referrerPolicy = 'no-referrer-when-downgrade';
    mapa.classList.add('es-abierto');
    mapa.insertBefore(marco, mapa.firstChild);
    mapaBtn.remove();
    marco.focus();
  });

  /* ============ 9. cookies (y el mando se aparta mientras están) ============ */
  const ck = $('#cookies');
  const LLAVE = 'laestacion-cookies';
  const leer = () => { try { return localStorage.getItem(LLAVE); } catch (e) { return null; } };
  const guardar = (v) => { try { localStorage.setItem(LLAVE, v); } catch (e) { /* sin almacenamiento */ } };
  let verMando = () => {};
  const cerrarCk = (v) => { guardar(v); ck.hidden = true; verMando(); };
  $('#ck-si').addEventListener('click', () => cerrarCk('si'));
  $('#ck-no').addEventListener('click', () => cerrarCk('no'));
  $('#abrir-cookies').addEventListener('click', () => { ck.hidden = false; verMando(); $('#ck-si').focus(); });
  if (!leer()) ck.hidden = false;

  /* ============ 10. apariciones: el pie reúne las cuatro estaciones ============ */
  const aparecer = (sel, clase, margen) => {
    const el = $(sel);
    if (!el) return;
    if (!motion || !('IntersectionObserver' in window)) { el.classList.add(clase); return; }
    // se observa el contenedor, no el propio elemento (checklist 13)
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { el.classList.add(clase); io.disconnect(); } }, { rootMargin: margen || '0px 0px -15% 0px' });
    io.observe(el.parentElement || el);
  };
  aparecer('#pie-anio', 'es-visto', '0px 0px -5% 0px');

  /* ============ 11. el foco del teclado: la cumbre del logo sobre lo enfocado ============ */
  const marco = $('#foco-cumbre');
  const marcoPath = marco && $('.foco-cumbre__marco', marco);
  const picoPath = marco && $('.foco-cumbre__pico', marco);
  if (marco) raiz.classList.add('foco-propio');
  let enfocado = null;
  function ponerMarco() {
    if (!marco) return;
    const el = enfocado;
    if (!el || !document.contains(el)) { marco.classList.remove('es-visible'); return; }
    const r = el.getBoundingClientRect();
    if (!r.width) { marco.classList.remove('es-visible'); return; }
    let fijo = false;
    for (let e = el; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).position === 'fixed') { fijo = true; break; }
    const m = 5, w = Math.round(r.width + 2 * m), h = Math.round(r.height + 2 * m);
    const alto = Math.min(14, Math.max(8, h * 0.4));         // lo que asoma la cumbre por encima del marco
    marco.classList.toggle('es-fijo', fijo);
    marco.style.left = (r.left - m + (fijo ? 0 : scrollX)) + 'px';
    marco.style.top = (r.top - m - alto + (fijo ? 0 : scrollY)) + 'px';
    marco.style.width = w + 'px'; marco.style.height = (h + alto) + 'px';
    marco.setAttribute('viewBox', `0 0 ${w} ${h + alto}`);
    // el marco y, encima, a la izquierda, la cumbre de la montaña del logo (pico grande y uno pequeño al lado)
    marcoPath.setAttribute('d', `M1.5 ${alto + 1.5}H${w - 1.5}V${h + alto - 1.5}H1.5Z`);
    const b = alto + 1.5, x0 = Math.min(10, w * 0.12);
    picoPath.setAttribute('d', `M${x0} ${b}L${x0 + alto * 0.9} 1L${x0 + alto * 1.35} ${b - alto * 0.45}L${x0 + alto * 1.6} ${b - alto * 0.62}L${x0 + alto * 2.3} ${b}Z`);
    const oscuro = el.closest('.oscuro, #lugar, .cookies, .visor');
    marco.style.color = oscuro ? '#BEE1DF' : '';
    marco.classList.add('es-visible');
  }
  let tFoco = 0;
  const mirarFoco = () => {
    clearTimeout(tFoco);
    tFoco = setTimeout(() => {
      const el = document.activeElement;
      let visible = false;
      try { visible = !!el && el !== document.body && el.matches(':focus-visible') && !el.closest('.visor'); } catch (er) { /* navegador viejo */ }
      enfocado = visible ? el : null;
      ponerMarco();
    }, 0);
  };
  document.addEventListener('focusin', mirarFoco);
  document.addEventListener('focusout', mirarFoco);

  /* ============ con el scroll (un rAF por fotograma, pasivo) ============ */
  let pend = 0;
  function alScroll() {
    pend = 0;
    pintarCabecera();
    reintentar();
    if (enfocado && marco && marco.classList.contains('es-fijo')) ponerMarco();
  }
  addEventListener('scroll', () => { if (!pend) pend = requestAnimationFrame(alScroll); }, { passive: true });
  pintarCabecera();

  /* ============ 12. MANDO DE MAQUETA (no viaja al cliente) ============ */
  const mando = $('#mando');
  if (mando && raiz.classList.contains('revision')) {
    verMando = () => { mando.hidden = !ck.hidden; };
    const botones = $$('button[data-densidad]', mando);
    const pintarMando = () => botones.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.densidad === 'sobria') === sobria())));
    botones.forEach((b) => b.addEventListener('click', () => {
      const antes = sobria();
      raiz.classList.toggle('densidad-sobria', b.dataset.densidad === 'sobria');
      const u = new URL(location.href);
      if (b.dataset.densidad === 'sobria') u.searchParams.set('densidad', 'sobria'); else u.searchParams.delete('densidad');
      history.replaceState(null, '', u);
      pintarMando();
      if (antes === sobria()) return;
      remontarTodos();
      document.dispatchEvent(new CustomEvent('estacion:densidad', { detail: sobria() ? 'sobria' : 'estacion' }));
    }));
    pintarMando();
    verMando();
  }
  /* fin del MANDO DE MAQUETA */

  /* ============ 13. resize de verdad (no el de la barra del móvil) ============ */
  let tRes = 0;
  addEventListener('resize', () => {
    if (esBarra()) return;
    clearTimeout(tRes);
    tRes = setTimeout(() => {
      anchoVista = innerWidth; altoVista = innerHeight;
      document.dispatchEvent(new CustomEvent('estacion:resize'));
      alScroll();
      ponerMarco();
    }, 200);
  });

  // recargar a media página: se entra arriba (checklist 12)
  addEventListener('pageshow', () => { if ((!location.hash || /^#(invierno|primavera|verano|otono)$/.test(location.hash)) && scrollY > 0) scrollTo(0, 0); });

  // lo que pueden usar los módulos y las pruebas
  E.web = { motion, quieto, sobria, irA, montados, get altoVista() { return altoVista; } };
  document.dispatchEvent(new CustomEvent('estacion:web'));
})();
