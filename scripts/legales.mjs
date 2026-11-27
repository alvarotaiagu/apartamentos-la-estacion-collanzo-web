/* Genera los *.src.html de las páginas legales y el 404 con una plantilla común (receta de Muniellos y La Escanda).
   Uso: node scripts/legales.mjs  (después, node construir.mjs)
   El titular y el NIF NO constan (su web no tiene aviso legal): van «por confirmar». Solo castellano; noindex en todas. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/estacion.json'), 'utf8'));
const C = D.contacto, DIR = D.direccion;
const TEL = `<a href="tel:${C.reservas.tel}">${C.reservas.texto}</a>`;
const CORREO = `<a href="mailto:${C.correo}">${C.correo}</a>`;
const WEB = `<a href="${C.web}">apartamentoslaestacion.com</a>`;

const TITULAR = `<dl>
  <dt>Titular</dt><dd>Por confirmar</dd>
  <dt>NIF</dt><dd>Por confirmar</dd>
  <dt>Domicilio</dt><dd>${DIR.calle}, ${DIR.cp} ${DIR.pueblo} (${DIR.concejo}), ${DIR.region}</dd>
  <dt>Nombre comercial</dt><dd>${D.nombre}</dd>
  <dt>Teléfono</dt><dd>${TEL}</dd>
  <dt>Correo</dt><dd>${CORREO}</dd>
  <dt>Registro de turismo</dt><dd>${D.registro} (${D.categoria}), Principado de Asturias</dd>
</dl>
<p class="aviso">Por confirmar con la casa antes de publicar: esta web es una propuesta que nadie ha encargado todavía, y su web actual no tiene aviso legal, así que el titular y el NIF no constan.</p>`;

const paginas = {
  'aviso-legal': {
    titulo: 'Aviso legal',
    cuerpo: `
<p>En cumplimiento del artículo 10 de la Ley 34/2002, de Servicios de la Sociedad de la Información y de Comercio Electrónico (LSSI-CE), estos son los datos del titular de esta web:</p>
${TITULAR}
<h2>Uso de la web</h2>
<p>Esta web informa sobre ${D.nombre}: seis apartamentos rurales en Collanzo (Aller, Asturias).</p>
<p>Las reservas se hacen por teléfono o por correo. El calendario de «Elige fechas» es una <b>simulación</b>: la ocupación que enseña no es real y el precio que calcula es orientativo, con los precios «desde» que publica la casa en su web. No reserva nada ni envía nada: el botón «Escribir» abre tu programa de correo con un mensaje escrito para que lo envíes tú. La reserva existe cuando la casa la confirma.</p>
<h2>Propiedad intelectual</h2>
<p>Las fotos, el logotipo, las ilustraciones de temporada y los iconos de actividades son de ${D.nombre} y se toman de su web (${WEB}). El logotipo, las ilustraciones y los iconos están pasados a vector a partir de sus dibujos; el verano y el otoño de la portada se han dibujado en el estilo de sus ilustraciones de invierno y primavera.</p>
<p class="aviso">Por confirmar con la casa: el uso de sus fotos y dibujos, y pedirle las fotos originales.</p>
<p>La vía del tren, los sitios y las rutas son de OpenStreetMap (© colaboradores de OpenStreetMap, ODbL, <a href="https://www.openstreetmap.org/copyright">openstreetmap.org/copyright</a>), con el enrutador OSRM. La casa se ha situado con la cartografía de la Dirección General del Catastro; el relieve, las alturas y la foto aérea de la escena en 3D son del Instituto Geográfico Nacional («© Instituto Geográfico Nacional», CC BY 4.0). Los horarios del tren, de los datos abiertos de Renfe. Las temporadas y el registro, de Turismo Asturias.</p>
<p>Las letras Source Serif 4 y Host Grotesk se usan con su licencia libre (SIL Open Font License) y van alojadas en esta misma web. Los iconos de la interfaz son de Phosphor Icons (licencia MIT).</p>
<h2>Responsabilidad</h2>
<p>Los enlaces a otros servicios (Google Maps, Instagram, Facebook, Renfe, su web actual) llevan a terceros con sus propias condiciones. Los tiempos por carretera y a pie son orientativos, y el precio que calcula el calendario también: el definitivo lo da la casa.</p>
<h2>Ley aplicable</h2>
<p>Estas condiciones se rigen por la ley española.</p>`,
  },
  privacidad: {
    titulo: 'Política de privacidad',
    cuerpo: `
<h2>Responsable</h2>
${TITULAR}
<h2>Qué datos tratamos y para qué</h2>
<p>Los que nos das al escribirnos o al llamarnos: nombre, teléfono, correo, las fechas, cuántos venís y lo que quieras contarnos. Los usamos para contestarte y gestionar tu reserva.</p>
<p>Al alojarte, la ley obliga a registrar los datos de los viajeros y comunicarlos a las autoridades (Real Decreto 933/2021).</p>
<h2>El calendario de la web</h2>
<p>El calendario es una simulación que funciona en tu navegador: no guarda ni envía nada y no te pide ningún dato. «Escribir» abre tu programa de correo con un mensaje escrito; solo nos llega si tú lo envías.</p>
<h2>Base legal y plazos</h2>
<p>La base es tu consentimiento al escribirnos, la gestión de la reserva que pides y, para el registro de viajeros, una obligación legal. Los datos se guardan mientras dura la relación y, después, el tiempo que exige la ley.</p>
<h2>Con quién se comparten</h2>
<p>Con nadie, salvo lo que obliga la ley (el registro de viajeros).</p>
<h2>Tus derechos</h2>
<p>Puedes pedir el acceso, la rectificación, la supresión, la oposición, la limitación o la portabilidad de tus datos escribiendo a ${CORREO} o llamando al ${TEL}. Si crees que no se han respetado, puedes reclamar ante la Agencia Española de Protección de Datos (<a href="https://www.aepd.es">aepd.es</a>).</p>
<h2>Lo que guarda esta web en tu navegador</h2>
<p>Una sola cosa: <code>laestacion-cookies</code> en el almacenamiento local, para recordar que ya has visto el aviso de cookies. Más detalles en <a href="cookies.html">cookies</a>.</p>`,
  },
  cookies: {
    titulo: 'Política de cookies',
    cuerpo: `
<p>Esta web no usa cookies propias de análisis ni de publicidad.</p>
<h2>Lo que se guarda en tu navegador</h2>
<ul>
  <li><b>laestacion-cookies</b> (almacenamiento local): recuerda que has visto el aviso, para no enseñártelo en cada visita. Es técnica y no caduca sola; puedes borrarla desde tu navegador.</li>
</ul>
<h2>Servicios de terceros</h2>
<ul>
  <li><b>Google Maps</b>: el mapa de «Cómo llegar» solo se carga si pulsas «Ver el mapa». A partir de ese momento, Google puede poner sus cookies. Los enlaces «Cómo ir» abren Google Maps en otra pestaña.</li>
  <li><b>Instagram y Facebook</b>: son enlaces; hasta que los pulsas, no se carga nada suyo.</li>
</ul>
<h2>Las letras, los dibujos, el calendario y el 3D</h2>
<p>Las letras, el paisaje de la portada, el calendario y la escena de «Última parada» se sirven desde esta misma web y se dibujan en tu navegador: no ponen cookies.</p>
<p>Puedes volver a ver el aviso desde «Preferencias de cookies», en el pie de la página.</p>
<p class="aviso">Por revisar: si la escena en 3D de «Última parada» pide datos a otro servicio, añadirlo aquí (ver LUGAR.md).</p>`,
  },
  accesibilidad: {
    titulo: 'Declaración de accesibilidad',
    cuerpo: `
<p>El titular se compromete a que esta web sea accesible conforme a la norma UNE-EN 301 549 (nivel AA de las WCAG 2.1).</p>
<h2>Situación de cumplimiento</h2>
<p class="aviso">Por completar tras la revisión de accesibilidad previa a la publicación.</p>
<p>La web se ha construido para poder usarse entera con el teclado y con lector de pantalla: contrastes de al menos 4,5:1 en el texto, foco visible, textos alternativos en las fotos y en el paisaje de cada estación, el selector de estaciones como grupo de opciones con flechas, el calendario con flechas y las distancias de «Qué hacer» también en una tabla. Si tu sistema pide reducir el movimiento, el paisaje de la portada se queda quieto y cambia de estación sin animación.</p>
<h2>Contenido de terceros</h2>
<p>El mapa de Google y las redes sociales no dependen de esta web: su accesibilidad es la de sus servicios.</p>
<h2>Contacto</h2>
<p>Si encuentras una barrera, llama al ${TEL} o escribe a ${CORREO}. Te daremos la información en un formato accesible.</p>`,
  },
};

const cabeza = (titulo) => `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo} · La Estación</title>
<link rel="stylesheet" href="css/fuentes.css">
<link rel="stylesheet" href="css/base.css">
<link rel="stylesheet" href="css/legal.css">
<link rel="icon" href="marca/favicon.svg" type="image/svg+xml">
<link rel="icon" href="marca/favicon-32.png" sizes="32x32" type="image/png">
</head>`;
const MARCA = `<a class="legal-marca" href="./" aria-label="La Estación, apartamentos rurales: a la portada"><!--marca--></a>`;

for (const [nombre, p] of Object.entries(paginas)) {
  fs.writeFileSync(path.join(RAIZ, `${nombre}.src.html`), `${cabeza(p.titulo)}
<body>
<!--sprite-->
<header class="legal-cab">
  <div class="env">
    ${MARCA}
    <a class="volver" href="./">Volver a la portada</a>
  </div>
</header>
<main class="legal">
  <div class="env">
    <h1>${p.titulo}</h1>
${p.cuerpo}
  </div>
</main>
<footer class="legal-pie">
  <div class="env">
    <a href="aviso-legal.html">Aviso legal</a>
    <a href="privacidad.html">Privacidad</a>
    <a href="cookies.html">Cookies</a>
    <a href="accesibilidad.html">Accesibilidad</a>
  </div>
</footer>
</body>
</html>
`);
  console.log(`${nombre}.src.html`);
}
// el 404: la estación de hoy… no está. El edificio en su ladera de invierno, y la vía que acaba en un tope.
fs.writeFileSync(path.join(RAIZ, '404.src.html'), `${cabeza('Página no encontrada')}
<body class="no-hay">
<!--sprite-->
  <main class="no">
    <div class="no__dibujo estacion--invierno"><svg viewBox="1380 250 580 300" width="380" height="197" aria-hidden="true" focusable="false"><use href="#e-nieve" style="--r:var(--c-nieve)"/><use href="#e-monte" style="--r:var(--c-monte)"/><use href="#e-rocas" style="--r:var(--c-rocas)"/><use href="#e-ladera-i" style="--r:var(--c-ladera)"/><use href="#e-edificio"/></svg></div>
    <h1>Fin de la vía: esta página no existe</h1>
    <p>La que buscas no está o ha cambiado de sitio. La casa sigue en el mismo, a la orilla del Aller.</p>
    <p class="no__acc"><a class="btn btn--principal" href="./#reservar">Ver fechas</a><a class="btn btn--linea" href="./">Volver a la portada</a></p>
  </main>
</body>
</html>
`);
console.log('404.src.html');
