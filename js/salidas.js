/* La Estación · «Qué hacer, según la estación» (Estacion.salidas).
   montar(el, { movimiento, densidad, webgl, estacion }) → { destruir(), cambiarEstacion(id), estado() }
   - Las seis actividades de su web con sus iconos. Las de la estación elegida en la portada (mismo estado: el evento
     «estacion:cambio») van encendidas; las de otras estaciones, en papel discontinuo (siguen pudiéndose elegir).
   - La tabla «Desde la puerta» (km y minutos de OSRM, ya en el HTML: sin JS se lee entera) se filtra: de entrada, los
     sitios de las actividades de la estación; al pulsar una actividad, solo los suyos (otra vez, vuelve a la estación).
     Los de llegar y salir (Cabañaquinta, Mieres, Oviedo, Gijón, el aeropuerto y el tren) se quedan siempre.
   - Teclado: cada actividad es un botón con aria-pressed; la tabla es una tabla. */
(function (w) {
  'use strict';
  var E = (w.Estacion = w.Estacion || {});
  var SIEMPRE = ['llegar', 'tren'];
  var NOMBRE = { invierno: 'en invierno', primavera: 'en primavera', verano: 'en verano', otono: 'en otoño' };

  function montar(el, op) {
    op = op || {};
    var datos = JSON.parse((document.getElementById('datos-estaciones') || {}).textContent || '{}');
    var acts = Array.prototype.slice.call(document.querySelectorAll('#acts .act'));
    var filas = Array.prototype.slice.call(el.querySelectorAll('tr.salida'));
    var titEst = document.getElementById('que-est');
    var tbody = el.querySelector('tbody');
    var est = op.estacion || E.estacion || 'invierno';
    var elegida = null;
    var quitar = [];
    var on = function (t, ev, fn) { t.addEventListener(ev, fn); quitar.push(function () { t.removeEventListener(ev, fn); }); };
    var vacio = document.createElement('tr');
    vacio.className = 'salidas__vacio';
    vacio.innerHTML = '<td colspan="4"></td>';

    function delaEstacion() { return ((datos.estaciones || {})[est] || {}).act || []; }
    function pintar() {
      var deEst = delaEstacion();
      var sel = elegida ? [elegida] : deEst;
      acts.forEach(function (li) {
        var a = li.getAttribute('data-act'), b = li.querySelector('.act__btn');
        li.classList.toggle('es-fuera', deEst.indexOf(a) < 0);
        b.setAttribute('aria-pressed', String(a === elegida));
      });
      var visibles = [];
      filas.forEach(function (tr) {
        var aa = tr.getAttribute('data-act').split(' ');
        var si = aa.some(function (x) { return sel.indexOf(x) >= 0 || SIEMPRE.indexOf(x) >= 0; });
        tr.classList.toggle('es-oculta', !si);
        if (si) visibles.push(tr.getAttribute('data-sitio'));
      });
      // una actividad sin sitio concreto (BTT, caza): se dice qué es, en lugar de dejar la tabla sin nada suyo
      var conSitio = filas.some(function (tr) { return !tr.classList.contains('es-oculta') && sel.some(function (x) { return tr.getAttribute('data-act').split(' ').indexOf(x) >= 0; }); });
      if (elegida && !conSitio) {
        var li = acts.filter(function (x) { return x.getAttribute('data-act') === elegida; })[0];
        vacio.firstChild.textContent = (li ? li.querySelector('.act__nombre').textContent + ': ' + li.querySelector('.act__txt').textContent : '') + ' Sin un sitio concreto que medir: pregunta en la casa.';
        tbody.insertBefore(vacio, tbody.firstChild);
      } else if (vacio.parentNode) vacio.parentNode.removeChild(vacio);
      if (titEst) titEst.textContent = NOMBRE[est] || 'en cada estación';
      return visibles;
    }
    acts.forEach(function (li) {
      var b = li.querySelector('.act__btn');
      on(b, 'click', function () { var a = li.getAttribute('data-act'); elegida = elegida === a ? null : a; pintar(); });
    });
    var alCambio = function (e) { est = e.detail.estacion; elegida = null; pintar(); };
    document.addEventListener('estacion:cambio', alCambio);
    quitar.push(function () { document.removeEventListener('estacion:cambio', alCambio); });
    pintar();
    el.setAttribute('data-montado', '');

    return {
      cambiarEstacion: function (id) { est = id; elegida = null; pintar(); },
      estado: function () { return { estacion: est, elegida: elegida, visibles: filas.filter(function (tr) { return !tr.classList.contains('es-oculta'); }).map(function (tr) { return tr.getAttribute('data-sitio'); }) }; },
      destruir: function () {
        quitar.forEach(function (f) { f(); });
        filas.forEach(function (tr) { tr.classList.remove('es-oculta'); });
        acts.forEach(function (li) { li.classList.remove('es-fuera'); li.querySelector('.act__btn').setAttribute('aria-pressed', 'false'); });
        if (vacio.parentNode) vacio.parentNode.removeChild(vacio);
        el.removeAttribute('data-montado');
      },
    };
  }
  E.salidas = { montar: montar };
})(window);
