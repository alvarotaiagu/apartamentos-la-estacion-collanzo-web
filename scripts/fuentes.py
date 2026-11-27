# Letras AUTOALOJADAS (encargo: «el nombre, en una serif de licencia libre y autoalojada lo más parecida a la del
# logo»; tres letras como máximo: aquí dos). Baja de Google Fonts los woff2 latin y latin-ext y escribe css/fuentes.css.
#   python -I -X utf8 scripts/fuentes.py
# - Source Serif 4 (SIL OFL 1.1), variable con tamaño óptico: la serif de transición, de remates en cuña y poco
#   contraste, más cercana a la del logo («La estación» en negrita; «Collanzo, Asturias» en fina). Titulares y cifras.
# - Host Grotesk (SIL OFL 1.1): palo seco de texto, abierta y nueva en la cartera (0 webs al elegirla, 2026-11-27).
# Comprueba €, ñ, tildes, ¡ ¿, « » y ·.
import re, time, urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DEST = RAIZ / 'fuentes'; DEST.mkdir(exist_ok=True)
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
FAMILIAS = [('Source Serif 4', 'family=Source+Serif+4:opsz,wght@8..60,300..800', 'source-serif'),
            ('Host Grotesk', 'family=Host+Grotesk:wght@300..700', 'host-grotesk')]

def pedir(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=60) as r:
        return r.read()

css = ['/* Letras autoalojadas (scripts/fuentes.py). SIL Open Font License 1.1: Source Serif 4 y Host Grotesk. Subconjuntos latin y latin-ext. */']
for nombre, consulta, corto in FAMILIAS:
    hoja = pedir('https://fonts.googleapis.com/css2?' + consulta + '&display=swap').decode('utf-8')
    n = 0
    for sub, bloque in re.findall(r'/\* ([a-z-]+) \*/\s*(@font-face \{.*?\})', hoja, re.S):
        if sub not in ('latin', 'latin-ext') or 'italic' in bloque:
            continue
        url = re.search(r'url\((https://[^)]+\.woff2)\)', bloque).group(1)
        peso = re.search(r'font-weight: ([\d ]+)', bloque).group(1).strip()
        rango = re.search(r'unicode-range: ([^;]+);', bloque).group(1)
        f = f'{corto}-{sub}.woff2'
        if not (DEST / f).exists():
            (DEST / f).write_bytes(pedir(url)); time.sleep(0.4)
        css.append(f'@font-face {{ font-family: "{nombre}"; font-style: normal; font-weight: {peso}; font-display: swap; src: url(../fuentes/{f}) format("woff2"); unicode-range: {rango}; }}')
        n += 1
    print(nombre, n, 'ficheros')
# letras de reserva con proporciones parecidas (menos salto al cargar)
css.append('@font-face { font-family: "Serif reserva"; src: local("Georgia"), local("Times New Roman"); size-adjust: 104%; ascent-override: 92%; descent-override: 30%; line-gap-override: 0%; }')
css.append('@font-face { font-family: "Grotesk reserva"; src: local("Arial"), local("Helvetica"); size-adjust: 98%; ascent-override: 96%; descent-override: 24%; line-gap-override: 0%; }')
(RAIZ / 'css').mkdir(exist_ok=True)
(RAIZ / 'css/fuentes.css').write_text('\n'.join(css) + '\n', encoding='utf-8')

from fontTools.ttLib import TTFont
NECESARIOS = '€ñÑáéíóúüÁÉÍÓÚ¡¿«»·’'
for f in sorted(DEST.glob('*-latin.woff2')):
    cmap = TTFont(f).getBestCmap()
    faltan = [c for c in NECESARIOS if ord(c) not in cmap]
    print(' ', f.name, f.stat().st_size // 1024, 'KB', 'faltan: ' + ' '.join(faltan) if faltan else 'glifos bien')
print('→ css/fuentes.css, fuentes/*.woff2')
