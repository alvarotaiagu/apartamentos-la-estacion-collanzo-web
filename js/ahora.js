/* La Estación · la fecha y la hora comunes a toda la web (contrato con Lugar 3D). Va el primero.
   window.Estacion.ahora() → Date. Sin parámetros, es ahora mismo. Para probar: ?fecha=AAAA-MM-DD y ?hora=HH:MM
   (hora de Madrid). Lo usan la estación de hoy, el calendario y las temporadas (Web) y el sol del 3D (Lugar).
   Estacion.madrid(date) → { anio, mes, dia, hora, minuto, diaSemana } en hora de Madrid.
   Estacion.estacionDe(date) → 'invierno' | 'primavera' | 'verano' | 'otono'
   Estacion.esAlta('AAAA-MM-DD') → temporada alta de Turismo (01/11–23/04 y 15/06–15/09) */
(function (w) {
  'use strict';
  var E = (w.Estacion = w.Estacion || {});
  var q = null;
  try { q = new URLSearchParams(w.location.search); } catch (e) { /* sin URLSearchParams */ }

  function partes(t) {
    var p = {};
    try {
      new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
        .formatToParts(new Date(t)).forEach(function (x) { p[x.type] = +x.value; });
    } catch (e) {
      var u = new Date(t + 3600000);
      p = { year: u.getUTCFullYear(), month: u.getUTCMonth() + 1, day: u.getUTCDate(), hour: u.getUTCHours(), minute: u.getUTCMinutes() };
    }
    return p;
  }
  // el instante en que en Madrid son las hh:mi del día a-m-d
  function desdeMadrid(a, m, d, hh, mi) {
    var base = Date.UTC(a, m - 1, d, hh, mi), x = base - 3600000;
    for (var k = 0; k < 3; k++) {
      var v = partes(x), vista = Date.UTC(v.year, v.month - 1, v.day, v.hour, v.minute);
      if (vista === base) break;
      x += base - vista;
    }
    return x;
  }
  var hq = q && q.get('hora'), fq = q && q.get('fecha');
  var mh = hq && /^(\d{1,2}):(\d{2})$/.exec(hq), mf = fq && /^(\d{4})-(\d{2})-(\d{2})$/.exec(fq);
  var arranque = Date.now(), fijo = null;
  if (mh || mf) {
    var p = partes(arranque);
    fijo = desdeMadrid(mf ? +mf[1] : p.year, mf ? +mf[2] : p.month, mf ? +mf[3] : p.day, mh ? +mh[1] : p.hour, mh ? +mh[2] : p.minute);
  }
  // con fecha u hora de prueba, el reloj sigue andando desde ese instante
  E.ahora = function () { return new Date(fijo === null ? Date.now() : fijo + (Date.now() - arranque)); };
  E.deprueba = fijo !== null;
  E.madrid = function (fecha) {
    var t = (fecha || E.ahora()).getTime(), v = partes(t);
    return { anio: v.year, mes: v.month, dia: v.day, hora: v.hour, minuto: v.minute, diaSemana: new Date(Date.UTC(v.year, v.month - 1, v.day)).getUTCDay() };
  };
  E.desdeMadrid = function (a, m, d, hh, mi) { return new Date(desdeMadrid(a, m, d, hh || 0, mi || 0)); };
  // la fecha de hoy en Madrid, 'AAAA-MM-DD'
  E.hoyISO = function () { var m = E.madrid(); return m.anio + '-' + String(m.mes).padStart(2, '0') + '-' + String(m.dia).padStart(2, '0'); };

  // estaciones del año (fechas fijas, las de data/estacion.json): 21/12, 21/3, 21/6, 23/9
  var LIM = [['invierno', 1221, 320], ['primavera', 321, 620], ['verano', 621, 922], ['otono', 923, 1220]];
  function md(x) { if (typeof x === 'string') { var s = x.split('-'); return +s[1] * 100 + +s[2]; } var m = E.madrid(x); return m.mes * 100 + m.dia; }
  E.estacionDe = function (fecha) {
    var x = md(fecha || E.ahora());
    for (var i = 0; i < LIM.length; i++) { var a = LIM[i][1], b = LIM[i][2]; if (a <= b ? x >= a && x <= b : x >= a || x <= b) return LIM[i][0]; }
    return 'invierno';
  };
  // temporada alta de Turismo Asturias: del 1/11 al 23/4 y del 15/6 al 15/9, incluidos
  E.esAlta = function (iso) { var x = md(iso); return x >= 1101 || x <= 423 || (x >= 615 && x <= 915); };
  // el primer día (AAAA-MM-DD) de la próxima vez que llega esa estación desde hoy (si es la de hoy, hoy)
  E.inicioDe = function (id) {
    var hoy = E.hoyISO(), a = +hoy.slice(0, 4);
    if (E.estacionDe(hoy) === id) return hoy;
    var ini = { invierno: '12-21', primavera: '03-21', verano: '06-21', otono: '09-23' }[id];
    var f = a + '-' + ini;
    return f > hoy ? f : (a + 1) + '-' + ini;
  };
  E.estacion = E.estacion || (document.documentElement.getAttribute('data-estacion') || E.estacionDe());
})(window);
