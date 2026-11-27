/* La Estación · la portada «Cada estación» (Estacion.portada).
   montar(el, { movimiento, densidad, webgl, estacion }) → { destruir(), cambiarEstacion(id), estado() }
   - El paisaje de papel tiene una pila de capas por estación (construir.mjs). Se ve la de html[data-estacion], que el
     script del <head> ya puso con la de HOY (o la de ?fecha=). Este módulo marca «hoy» en el selector y lo hace andar.
   - Selector: un grupo de cuatro radios (flechas, Inicio y Fin, como pide el patrón); sin JS son enlaces a #invierno…
   - El cambio es «de papel»: las capas de la que se va caen por delante primero y las de la que llega suben por detrás
     primero (clases es-sale / es-preparada / es-entra; el movimiento lo hace el CSS). Sin movimiento: cambio al momento.
   - Movimiento sutil: con el puntero, cada capa se desplaza según su profundidad (--p); al bajar, las del fondo se quedan
     un poco atrás. Solo mientras la portada se ve, un rAF que se para solo.
   - Gesto táctil (PLIEGO §5 bis): arrastrar el paisaje en horizontal con el dedo mueve las capas y, al soltar pasado un
     umbral, pasa a la estación de al lado. touch-action: pan-y, así el scroll vertical sigue siendo de la página.
   - Avisa a todos con el evento document → «estacion:cambio» (detail.estacion) y deja Estacion.estacion al día. */
(function (w) {
  'use strict';
  var E = (w.Estacion = w.Estacion || {});
  var raiz = document.documentElement;
  var ORDEN = ['invierno', 'primavera', 'verano', 'otono'];

  function montar(el, op) {
    op = op || {};
    var mov = !!op.movimiento;
    var escena = el, lienzo = el.querySelector('.escena__lienzo');
    var ops = Array.prototype.slice.call(document.querySelectorAll('#sel-ops .sel__op'));
    var grupo = document.getElementById('sel-ops');
    var hoy = E.estacionDe ? E.estacionDe() : raiz.getAttribute('data-hoy');
    var actual = raiz.getAttribute('data-estacion') || hoy;
    if (ORDEN.indexOf(actual) < 0) actual = hoy;
    var quitar = [];
    var on = function (t, ev, fn, o) { t.addEventListener(ev, fn, o); quitar.push(function () { t.removeEventListener(ev, fn, o); }); };
    var tFin = 0;

    // el selector, como grupo de radios
    grupo.setAttribute('role', 'radiogroup');
    grupo.setAttribute('aria-labelledby', 'sel-eti');
    ops.forEach(function (a) {
      a.setAttribute('role', 'radio');
      var h = a.querySelector('.sel__hoy');
      if (h) h.hidden = a.getAttribute('data-est') !== hoy;
      if (a.getAttribute('data-est') === hoy) a.setAttribute('aria-describedby', 'sel-eti');
      var nombre = a.querySelector('.sel__nombre').textContent;
      a.setAttribute('aria-label', nombre + (a.getAttribute('data-est') === hoy ? ' (la de hoy)' : ''));
    });
    function marcar() {
      ops.forEach(function (a) {
        var si = a.getAttribute('data-est') === actual;
        a.setAttribute('aria-checked', String(si));
        a.tabIndex = si ? 0 : -1;
      });
    }

    function cambiar(id, conFoco) {
      if (ORDEN.indexOf(id) < 0) return;
      if (id === actual) { if (conFoco) foco(id); return; }
      var de = actual;
      actual = id;
      E.estacion = id;
      var elDe = lienzo.querySelector('.estacion--' + de), elA = lienzo.querySelector('.estacion--' + id);
      clearTimeout(tFin);
      Array.prototype.forEach.call(lienzo.querySelectorAll('.estacion'), function (x) { if (x !== elDe && x !== elA) x.classList.remove('es-sale', 'es-entra', 'es-preparada'); });
      if (mov && elDe && elA) {
        elDe.classList.remove('es-entra', 'es-preparada');
        elDe.classList.add('es-sale');
        elA.classList.remove('es-sale');
        elA.classList.add('es-preparada', 'es-entra');
        raiz.setAttribute('data-estacion', id);
        void elA.offsetWidth;                       // que el navegador pinte la capa abajo antes de subirla
        requestAnimationFrame(function () { elA.classList.remove('es-preparada'); });
        tFin = setTimeout(function () { elDe.classList.remove('es-sale'); elA.classList.remove('es-entra'); }, 1350);
      } else {
        raiz.setAttribute('data-estacion', id);
      }
      marcar();
      if (conFoco) foco(id);
      document.dispatchEvent(new CustomEvent('estacion:cambio', { detail: { estacion: id, de: de } }));
    }
    function foco(id) { var a = ops.filter(function (x) { return x.getAttribute('data-est') === id; })[0]; if (a) a.focus(); }

    ops.forEach(function (a, i) {
      on(a, 'click', function (e) { e.preventDefault(); cambiar(a.getAttribute('data-est')); });
      on(a, 'keydown', function (e) {
        var k = e.key, j = null;
        if (k === 'ArrowRight' || k === 'ArrowDown') j = (i + 1) % ops.length;
        else if (k === 'ArrowLeft' || k === 'ArrowUp') j = (i - 1 + ops.length) % ops.length;
        else if (k === 'Home') j = 0;
        else if (k === 'End') j = ops.length - 1;
        else if (k === ' ' || k === 'Spacebar') { e.preventDefault(); cambiar(a.getAttribute('data-est')); return; }
        if (j === null) return;
        e.preventDefault();
        cambiar(ops[j].getAttribute('data-est'), true);
      });
    });
    marcar();
    E.estacion = actual;
    // en la línea de la estación de hoy, la temporada de HOY (Turismo), delante de la de toda la estación
    var tempHoy = document.querySelector('.suelo__est[data-est="' + hoy + '"] .suelo__temp');
    var tempTxt = tempHoy && tempHoy.textContent;
    if (tempHoy && E.esAlta && E.hoyISO) tempHoy.textContent = 'Hoy, temporada ' + (E.esAlta(E.hoyISO()) ? 'alta' : 'baja') + '. ' + tempTxt.replace(/^Temporada /, 'Temporada ');

    /* ---------- movimiento por capas: puntero y scroll (solo con movimiento y mientras se ve) ---------- */
    var vis = true, mx = 0, my = 0, tx = 0, ty = 0, sy = 0, raf = 0, arrastre = null;
    function pintar() {
      raf = 0;
      mx += (tx - mx) * 0.12; my += (ty - my) * 0.12;
      escena.style.setProperty('--mx', mx.toFixed(2));
      escena.style.setProperty('--my', my.toFixed(2));
      escena.style.setProperty('--sy', sy.toFixed(1));
      if (Math.abs(tx - mx) > 0.05 || Math.abs(ty - my) > 0.05) raf = requestAnimationFrame(pintar);
    }
    var pedir = function () { if (!raf && vis) raf = requestAnimationFrame(pintar); };
    if (mov) {
      raiz.classList.add('con-capas');
      var fino = matchMedia('(pointer: fine)');
      on(w, 'pointermove', function (e) {
        if (!vis || arrastre || e.pointerType !== 'mouse' || !fino.matches) return;
        tx = (e.clientX / w.innerWidth - 0.5) * -28;
        ty = (e.clientY / w.innerHeight - 0.5) * -10;
        pedir();
      }, { passive: true });
      on(w, 'scroll', function () {
        if (!vis) return;
        sy = Math.min(w.scrollY, w.innerHeight) * 0.16;
        if (!raf) raf = requestAnimationFrame(pintar);
      }, { passive: true });
      if ('IntersectionObserver' in w) {
        var io = new IntersectionObserver(function (es) { vis = es[0].isIntersecting; }, { rootMargin: '80px 0px' });
        io.observe(escena);
        quitar.push(function () { io.disconnect(); });
      }
    }

    /* ---------- gesto táctil: arrastrar en horizontal pasa de estación ---------- */
    on(escena, 'pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      arrastre = { x: e.clientX, y: e.clientY, id: e.pointerId, h: null };
    });
    on(escena, 'pointermove', function (e) {
      if (!arrastre || e.pointerId !== arrastre.id) return;
      var dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y;
      if (arrastre.h === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) arrastre.h = Math.abs(dx) > Math.abs(dy) * 1.2;
      if (!arrastre.h) return;
      if (mov) { tx = dx * 0.9; mx = tx; escena.style.setProperty('--mx', mx.toFixed(1)); }
    });
    function soltar(e) {
      if (!arrastre || (e && e.pointerId !== arrastre.id)) return;
      var dx = e ? e.clientX - arrastre.x : 0, h = arrastre.h;
      arrastre = null;
      tx = 0; ty = 0; pedir();
      if (h && Math.abs(dx) > 56) {
        var i = ORDEN.indexOf(actual), j = (i + (dx < 0 ? 1 : -1) + ORDEN.length) % ORDEN.length;
        cambiar(ORDEN[j]);
      }
    }
    on(escena, 'pointerup', soltar);
    on(escena, 'pointercancel', function () { arrastre = null; tx = 0; pedir(); });
    on(escena, 'lostpointercapture', function () { if (arrastre) { arrastre = null; tx = 0; pedir(); } });

    return {
      cambiarEstacion: cambiar,
      estado: function () { return { estacion: actual, hoy: hoy, mx: mx, my: my, sy: sy, movimiento: mov }; },
      destruir: function () {
        quitar.forEach(function (f) { f(); });
        if (tempHoy) tempHoy.textContent = tempTxt;
        cancelAnimationFrame(raf); clearTimeout(tFin);
        raiz.classList.remove('con-capas');
        ['--mx', '--my', '--sy'].forEach(function (v) { escena.style.removeProperty(v); });
        Array.prototype.forEach.call(lienzo.querySelectorAll('.estacion'), function (x) { x.classList.remove('es-sale', 'es-entra', 'es-preparada'); });
      },
    };
  }
  E.portada = { montar: montar };
})(window);
