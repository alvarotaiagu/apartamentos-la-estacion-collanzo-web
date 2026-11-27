/* La Estación · «Elige fechas»: el SIMULADOR de reservas (Estacion.reserva). No tienen motor: su web solo manda un correo.
   montar(el, { movimiento, densidad, webgl, estacion }) → { destruir(), estado(), precio(), libres(), elegir(), ... }
   - Ocupación SIMULADA y marcada como tal en pantalla: siempre la misma para la misma fecha (una semilla por fecha, tipo
     y apartamento; nada de Math.random). Estancias de tres noches, más llenas en temporada alta y en fin de semana.
   - Temporadas de Turismo pintadas en el calendario (alta 01/11–23/04 y 15/06–15/09: Estacion.esAlta).
   - Tipo (1-2, 4 o 6 personas; cuántos hay de cada uno, por confirmar: 1, 2 y 3), personas y fechas con un mínimo de
     2 noches → precio con los «desde» de su portada (58 / 100 / 140 € la noche) y el aviso «orientativo, por confirmar».
   - «Llamar» (tel:) y «Escribir» (mailto con el mensaje ya escrito). No se envía nada, no se guarda nada, no se pide
     ningún dato personal y no se simula ningún pago.
   - Teclado: los días son botones; las flechas mueven el foco por el calendario (±1 día, ±1 semana). */
(function (w) {
  'use strict';
  var E = (w.Estacion = w.Estacion || {});
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var DS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  var actual = null;

  // ---------- fechas como 'AAAA-MM-DD' (sin horas ni zonas: se cuenta en días UTC) ----------
  var aDia = function (iso) { var p = iso.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5; };
  var deDia = function (n) { return new Date(n * 864e5).toISOString().slice(0, 10); };
  var sumar = function (iso, k) { return deDia(aDia(iso) + k); };
  var dsem = function (iso) { return new Date(aDia(iso) * 864e5).getUTCDay(); };
  var largo = function (iso) { var p = iso.split('-'); return DIAS[dsem(iso)] + ' ' + +p[2] + ' de ' + MESES[+p[1] - 1] + ' de ' + p[0]; };
  var corto = function (iso) { var p = iso.split('-'); return DIAS[dsem(iso)] + ' ' + +p[2] + ' de ' + MESES[+p[1] - 1]; };
  // semilla: un número de 0 a 1 que depende SOLO del texto (FNV-1a + mezcla)
  function semilla(txt) {
    var h = 2166136261;
    for (var i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  }
  var alta = function (iso) { return E.esAlta ? E.esAlta(iso) : false; };

  function montar(el, op) {
    op = op || {};
    var D = JSON.parse(document.getElementById('datos-reserva').textContent);
    var TIPOS = D.tipos, MIN = D.minNoches || 2;
    var hoy = E.hoyISO ? E.hoyISO() : new Date().toISOString().slice(0, 10);
    var mes0 = hoy.slice(0, 7) + '-01';
    var st = { tipo: TIPOS[1].id, personas: 2, ini: null, fin: null, mes: mes0, foco: null };
    var porId = function (id) { return TIPOS.filter(function (t) { return t.id === id; })[0]; };
    var respaldo = el.innerHTML;

    // ---------- ocupación simulada ----------
    function ocupadoUnidad(tipo, k, iso) {
      var n = aDia(iso), bloque = Math.floor((n + k * 2 + (tipo.charCodeAt(1) % 3)) / 3);
      var p = 0.26 + (alta(iso) ? 0.18 : 0) + (dsem(iso) === 5 || dsem(iso) === 6 ? 0.16 : 0);
      return semilla(tipo + ':' + k + ':' + bloque) < p;
    }
    function libres(tipo, iso) {
      var t = porId(tipo), n = 0;
      for (var k = 0; k < t.cuantos; k++) if (!ocupadoUnidad(tipo, k, iso)) n++;
      return n;
    }
    function nochesLibres(tipo, ini, fin) {
      for (var d = ini; d < fin; d = sumar(d, 1)) if (libres(tipo, d) === 0 || d < hoy) return false;
      return true;
    }
    function precio(tipo, ini, fin) {
      var t = porId(tipo), n = aDia(fin) - aDia(ini);
      return { noches: n, desde: t.desde, total: n * t.desde, minimo: n >= MIN };
    }

    // ---------- pintar ----------
    el.innerHTML = '';
    el.classList.add('sim--montado');
    var ico = function (n, t) { return '<svg class="ico" width="' + (t || 20) + '" height="' + (t || 20) + '" aria-hidden="true" focusable="false"><use href="#i-' + n + '" width="' + (t || 20) + '" height="' + (t || 20) + '"/></svg>'; };
    el.innerHTML =
      '<p class="sim__simulado" id="sim-simulado">' + ico('info', 20) + '<span><b>Calendario de prueba.</b> La ocupación es simulada (siempre la misma para cada fecha) y aquí no se reserva nada: la casa confirma por teléfono o por correo.</span></p>' +
      '<div class="sim__fila">' +
      '<div class="sim__campo"><span class="sim__eti" id="sim-eti-tipo">Apartamento</span><div class="sim__tipos" role="radiogroup" aria-labelledby="sim-eti-tipo" id="sim-tipos">' +
      TIPOS.map(function (t) { return '<button type="button" class="sim__tipo" role="radio" data-tipo="' + t.id + '" aria-checked="false">' + t.corto + ' <small class="cifra">· ' + t.desde + ' €</small></button>'; }).join('') +
      '</div></div>' +
      '<div class="sim__campo"><span class="sim__eti" id="sim-eti-pers">Personas</span><div class="sim__pers" role="group" aria-labelledby="sim-eti-pers"><button type="button" id="sim-menos" aria-label="Una persona menos">' + ico('menos', 18) + '</button><output id="sim-pers" aria-live="polite">2</output><button type="button" id="sim-mas" aria-label="Una persona más">' + ico('mas', 18) + '</button></div></div>' +
      '</div>' +
      '<div class="cal"><div class="cal__cab"><p class="sim__eti" id="sim-pista" aria-live="polite">Elige el día de llegada</p><div class="cal__nav"><button type="button" id="cal-ant" aria-label="Mes anterior">' + ico('anterior', 20) + '</button><button type="button" id="cal-sig" aria-label="Mes siguiente">' + ico('siguiente', 20) + '</button></div></div>' +
      '<div class="cal__meses" id="cal-meses"></div>' +
      '<ul class="cal__leyenda"><li><i class="l-alta"></i>Temporada alta (Turismo)</li><li><i class="l-ocupado"></i>Ocupado (simulado)</li><li><i class="l-elegido"></i>Tus noches</li></ul></div>' +
      '<div class="sim__resumen" id="sim-resumen"><p class="sim__res-txt" id="sim-txt"></p><p class="sim__total" id="sim-total"></p><p class="sim__aviso" id="sim-aviso"></p>' +
      '<p class="sim__botones"><a class="btn btn--principal" id="sim-llamar" href="tel:' + D.contacto.tel + '">' + ico('tel', 20) + 'Llamar</a><a class="btn btn--linea" id="sim-escribir" href="#">' + ico('correo', 20) + 'Escribir</a></p></div>';
    var $ = function (s) { return el.querySelector(s); };
    var meses = $('#cal-meses'), ant = $('#cal-ant'), sig = $('#cal-sig');
    var maxMes = (+mes0.slice(0, 4) + 1) + mes0.slice(4);   // un año por delante

    function nMeses() { return w.matchMedia('(max-width: 899px)').matches ? 1 : 2; }
    function mesMas(m, k) { var a = +m.slice(0, 4), mm = +m.slice(5, 7) - 1 + k; a += Math.floor(mm / 12); mm = ((mm % 12) + 12) % 12; return a + '-' + String(mm + 1).padStart(2, '0') + '-01'; }
    function pintarCal() {
      var html = '';
      for (var k = 0; k < 2; k++) {
        var m = mesMas(st.mes, k), a = +m.slice(0, 4), mi = +m.slice(5, 7) - 1;
        var dias = new Date(Date.UTC(a, mi + 1, 0)).getUTCDate(), hueco = (dsem(m) + 6) % 7;
        html += '<div class="cal__mes"><h4>' + MESES[mi] + ' ' + a + '</h4><div class="cal__rej" role="group" aria-label="' + MESES[mi] + ' de ' + a + '">' + DS.map(function (x) { return '<span class="cal__dsem" aria-hidden="true">' + x + '</span>'; }).join('');
        for (var i = 0; i < hueco; i++) html += '<span aria-hidden="true"></span>';
        for (var d = 1; d <= dias; d++) {
          var iso = m.slice(0, 8) + String(d).padStart(2, '0');
          var pasado = iso < hoy, lib = pasado ? 0 : libres(st.tipo, iso), ocu = !pasado && lib === 0, al = alta(iso);
          var cls = ['dia'];
          if (al) cls.push('es-alta');
          if (ocu) cls.push('es-ocupado');
          if (pasado) cls.push('es-pasado');
          if (iso === hoy) cls.push('es-hoy');
          if (st.ini && iso === st.ini) cls.push('es-ini');
          if (st.fin && iso === st.fin) cls.push('es-fin');
          if (st.ini && st.fin && iso > st.ini && iso < st.fin) cls.push('es-rango');
          var et = corto(iso) + (al ? ', temporada alta' : ', temporada baja') + (pasado ? '' : ocu ? ', ocupado (simulado)' : ', libre (simulado)') + (iso === st.ini ? ', llegada' : iso === st.fin ? ', salida' : '');
          html += '<button type="button" class="' + cls.join(' ') + '" data-f="' + iso + '" aria-label="' + et + '"' + (pasado ? ' disabled' : '') + ' tabindex="-1">' + d + '</button>';
        }
        html += '</div></div>';
      }
      meses.innerHTML = html;
      ant.disabled = st.mes <= mes0;
      sig.disabled = mesMas(st.mes, nMeses() - 1) >= maxMes;
      // una sola parada de tabulación en el calendario: el día elegido, o hoy, o el primero que se vea
      var foco = st.foco && meses.querySelector('.dia[data-f="' + st.foco + '"]:not(:disabled)') || meses.querySelector('.dia.es-ini') || meses.querySelector('.dia:not(:disabled)');
      if (foco) foco.tabIndex = 0;
    }
    function pintarTipos() {
      Array.prototype.forEach.call(el.querySelectorAll('.sim__tipo'), function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-tipo') === st.tipo)); b.tabIndex = b.getAttribute('data-tipo') === st.tipo ? 0 : -1; });
      var t = porId(st.tipo);
      if (st.personas > t.personas) st.personas = t.personas;
      $('#sim-pers').textContent = st.personas;
      $('#sim-menos').disabled = st.personas <= 1;
      $('#sim-mas').disabled = st.personas >= t.personas;
    }
    function mensaje() {
      var t = porId(st.tipo), p = precio(st.tipo, st.ini, st.fin);
      return 'Hola, quería consultar disponibilidad en ' + D.nombre + ':\n' +
        '- ' + t.nombre + '\n' +
        '- Llegada: ' + largo(st.ini) + '\n' +
        '- Salida: ' + largo(st.fin) + ' (' + p.noches + ' noches)\n' +
        '- Personas: ' + st.personas + '\n' +
        'En vuestra web pone desde ' + t.desde + ' € la noche: ' + p.total + ' € en total, si no me equivoco.\n¿Está libre? Gracias.';
    }
    function pintarResumen() {
      var t = porId(st.tipo), txt = $('#sim-txt'), tot = $('#sim-total'), av = $('#sim-aviso'), esc = $('#sim-escribir'), pista = $('#sim-pista');
      av.classList.remove('es-error');
      var asunto = 'Consulta de fechas', cuerpo = 'Hola, quería consultar disponibilidad en ' + D.nombre + ' (' + t.nombre + ', ' + st.personas + ' personas).';
      if (!st.ini) {
        pista.textContent = 'Elige el día de llegada';
        txt.innerHTML = '<b>' + t.nombre + '</b><br>' + st.personas + (st.personas === 1 ? ' persona' : ' personas') + ', sin fechas todavía.';
        tot.innerHTML = '<small>desde</small><span class="cifra">' + t.desde + ' €</span><small>la noche</small>';
        av.textContent = 'Mínimo ' + MIN + ' noches. Precio orientativo de su web, por confirmar.';
      } else if (!st.fin) {
        pista.textContent = 'Ahora, el día de salida';
        txt.innerHTML = '<b>' + t.nombre + '</b><br>Llegada el ' + corto(st.ini) + '.';
        tot.innerHTML = '<small>desde</small><span class="cifra">' + t.desde + ' €</span><small>la noche</small>';
        av.textContent = 'Elige el día de salida: mínimo ' + MIN + ' noches.';
      } else {
        var p = precio(st.tipo, st.ini, st.fin);
        pista.textContent = 'Tus fechas';
        txt.innerHTML = '<b>' + t.nombre + '</b><br>Del ' + corto(st.ini) + ' al ' + corto(st.fin) + ': <span class="cifra">' + p.noches + '</span> noches, ' + st.personas + (st.personas === 1 ? ' persona' : ' personas') + '.';
        if (!p.minimo) {
          tot.innerHTML = '';
          av.textContent = 'El mínimo es de ' + MIN + ' noches: elige otro día de salida.';
          av.classList.add('es-error');
        } else if (!nochesLibres(st.tipo, st.ini, st.fin)) {
          tot.innerHTML = '';
          av.textContent = 'Alguna de esas noches está ocupada en este calendario simulado: prueba otras fechas o pregunta a la casa.';
          av.classList.add('es-error');
        } else {
          tot.innerHTML = '<small>orientativo</small><span class="cifra" id="sim-precio">' + p.total + ' €</span><small><span class="cifra">' + p.noches + '</span> × <span class="cifra">' + p.desde + '</span> €</small>';
          av.textContent = 'Precio orientativo con el «desde» de su web, por confirmar. Al pulsar «Escribir» se abre tu correo con el mensaje: no se envía nada hasta que tú lo mandes.';
          asunto = 'Consulta: ' + t.corto + ', del ' + corto(st.ini) + ' al ' + corto(st.fin);
          cuerpo = mensaje();
        }
      }
      esc.href = 'mailto:' + D.contacto.correo + '?subject=' + encodeURIComponent(asunto) + '&body=' + encodeURIComponent(cuerpo);
    }
    function todo() { pintarTipos(); pintarCal(); pintarResumen(); }

    // ---------- interacción ----------
    var quitar = [];
    var on = function (t, ev, fn) { t.addEventListener(ev, fn); quitar.push(function () { t.removeEventListener(ev, fn); }); };
    function elegirDia(iso) {
      if (iso < hoy) return;
      st.foco = iso;
      if (!st.ini || st.fin || iso <= st.ini) {
        if (libres(st.tipo, iso) === 0) { st.ini = null; st.fin = null; todo(); $('#sim-aviso').textContent = 'Esa noche está ocupada en este calendario simulado: elige otro día de llegada.'; $('#sim-aviso').classList.add('es-error'); enfocar(iso); return; }
        st.ini = iso; st.fin = null;
      } else st.fin = iso;
      todo();
      enfocar(iso);
    }
    function enfocar(iso) { var b = meses.querySelector('.dia[data-f="' + iso + '"]'); if (b) { Array.prototype.forEach.call(meses.querySelectorAll('.dia'), function (x) { x.tabIndex = -1; }); b.tabIndex = 0; b.focus(); } }
    on(meses, 'click', function (e) { var b = e.target.closest('.dia'); if (b && !b.disabled) elegirDia(b.getAttribute('data-f')); });
    on(meses, 'keydown', function (e) {
      var b = e.target.closest('.dia'); if (!b) return;
      var paso = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (!paso) return;
      e.preventDefault();
      var f = sumar(b.getAttribute('data-f'), paso);
      if (f < hoy) return;
      if (!meses.querySelector('.dia[data-f="' + f + '"]')) { st.mes = mesMas(st.mes, paso > 0 ? 1 : -1); if (st.mes < mes0) st.mes = mes0; st.foco = f; pintarCal(); }
      enfocar(f);
    });
    on(ant, 'click', function () { st.mes = mesMas(st.mes, -1); if (st.mes < mes0) st.mes = mes0; pintarCal(); });
    on(sig, 'click', function () { st.mes = mesMas(st.mes, 1); pintarCal(); });
    on($('#sim-tipos'), 'click', function (e) { var b = e.target.closest('.sim__tipo'); if (b) { st.tipo = b.getAttribute('data-tipo'); todo(); } });
    on($('#sim-tipos'), 'keydown', function (e) {
      var paso = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]; if (!paso) return;
      e.preventDefault();
      var i = TIPOS.findIndex(function (t) { return t.id === st.tipo; }), j = (i + paso + TIPOS.length) % TIPOS.length;
      st.tipo = TIPOS[j].id; todo();
      el.querySelector('.sim__tipo[data-tipo="' + st.tipo + '"]').focus();
    });
    on($('#sim-menos'), 'click', function () { if (st.personas > 1) { st.personas--; pintarTipos(); pintarResumen(); } });
    on($('#sim-mas'), 'click', function () { if (st.personas < porId(st.tipo).personas) { st.personas++; pintarTipos(); pintarResumen(); } });
    var anchoAntes = w.innerWidth;
    var alResize = function () { if (w.innerWidth !== anchoAntes) { anchoAntes = w.innerWidth; pintarCal(); } };
    on(w, 'resize', alResize);
    todo();
    el.setAttribute('data-montado', '');

    var inst = {
      estado: function () { return { tipo: st.tipo, personas: st.personas, ini: st.ini, fin: st.fin, mes: st.mes, hoy: hoy }; },
      precio: precio, libres: libres, nochesLibres: nochesLibres,
      apto: function (id) { if (porId(id)) { st.tipo = id; todo(); } },
      elegir: function (ini, fin) { st.ini = ini; st.fin = fin || null; st.mes = ini.slice(0, 8) + '01'; st.foco = ini; todo(); },
      // «Ver fechas de invierno…»: el primer viernes desde que empieza esa estación (y desde mañana) con dos noches libres
      fechasEstacion: function (id) {
        var d = E.inicioDe ? E.inicioDe(id) : hoy;
        if (d <= hoy) d = sumar(hoy, 1);
        for (var k = 0; k < 120; k++) {
          var f = sumar(d, k);
          if (dsem(f) === 5 && nochesLibres(st.tipo, f, sumar(f, MIN))) { inst.elegir(f, sumar(f, MIN)); return f; }
        }
        inst.elegir(d, sumar(d, MIN));
        return d;
      },
      destruir: function () { quitar.forEach(function (f) { f(); }); el.innerHTML = respaldo; el.classList.remove('sim--montado'); el.removeAttribute('data-montado'); if (actual === inst) actual = null; },
    };
    actual = inst;
    return inst;
  }
  E.reserva = {
    montar: montar,
    apto: function (id) { if (actual) actual.apto(id); },
    fechasEstacion: function (id) { return actual ? actual.fechasEstacion(id) : null; },
    instancia: function () { return actual; },
  };
})(window);
