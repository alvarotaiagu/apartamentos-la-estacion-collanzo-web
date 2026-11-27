# Fotos publicables → img/fotos/<nombre>-<ancho>.{webp,jpg} + img/fotos/fotos.json. NUNCA se amplía.
#   python -I -X utf8 scripts/fotos.py   (antes: scripts/nitidez.py → ref/raw/nitidez.json)
# Regla dura del encargo: solo las SUYAS (ref/origen/web/) y la de Turismo del edificio (ficha suya). La nitidez se mide:
# a 1200 px o más solo las de cociente ≥ 0,7; las de Instagram (1134²) van pequeñas. Sin caras de menores (las de
# personas: Caminantes.jpeg, dos adultos de espaldas).
# Las de interior van POR ESTANCIAS (data/fotos.json): el reparto por apartamento de su web es incoherente.
import json
from pathlib import Path
from PIL import Image, ImageOps

RAIZ = Path(__file__).resolve().parent.parent
SAL = RAIZ / 'img/fotos'; SAL.mkdir(parents=True, exist_ok=True)
WEB = RAIZ / 'ref/origen/web'
NITIDEZ = {r['foto']: r['cociente'] for r in json.loads((RAIZ / 'ref/raw/nitidez.json').read_text(encoding='utf-8'))}

SUELTAS = {   # nombre: (fichero, anchos)
    'casa-rio': ('DSC_0073.jpg', [640, 960, 1300]),
    'casa-nieve': ('image3-peq.jpg', [560, 860, 1134]),
    'casa-turismo': ('turismoasturias-AR0461_1.jpg', [708]),
    'esqui': ('Fuentes.jpeg', [480, 800]),
    'senderismo': ('Caminantes.jpeg', [480, 800, 1200]),
    'pesca': ('AL22.jpg', [480, 800]),
    'prados': ('Vaques-1.jpeg', [480, 800, 1200]),
}
lista = []

def guardar(nombre, im, anchos, fuente, nitidez):
    im = ImageOps.exif_transpose(im).convert('RGB'); w0, h0 = im.size; hechos = []
    for w in sorted(set(min(a, w0) for a in anchos)):
        r = im if w == w0 else im.resize((w, round(h0 * w / w0)), Image.LANCZOS)
        r.save(SAL / f'{nombre}-{w}.webp', 'WEBP', quality=80, method=6)
        r.save(SAL / f'{nombre}-{w}.jpg', 'JPEG', quality=82, optimize=True, progressive=True)
        hechos.append(w)
    if max(hechos) >= 1200:
        assert nitidez >= 0.7, f'{fuente}: cociente {nitidez}, no aguanta a {max(hechos)} px'
    lista.append({'nombre': nombre, 'ancho': max(hechos), 'alto': round(h0 * max(hechos) / w0), 'anchos': hechos, 'fuente': fuente, 'nitidez': nitidez})
    print(nombre.ljust(18), max(hechos), 'x', round(h0 * max(hechos) / w0), hechos, nitidez)

for nombre, (f, anchos) in SUELTAS.items():
    guardar(nombre, Image.open(WEB / f), anchos, f, NITIDEZ[f])
GAL = json.loads((RAIZ / 'data/fotos.json').read_text(encoding='utf-8'))
for est in GAL['estancias']:
    for e in est['fotos']:
        n = NITIDEZ[e['fichero']]
        anchos = [480, 800, 1200, 1600] if n >= 0.7 else [480, 800, 1100]
        guardar(e['foto'], Image.open(WEB / e['fichero']), anchos, e['fichero'], n)

(SAL / 'fotos.json').write_text(json.dumps(lista, ensure_ascii=False, indent=1), encoding='utf-8')
vivos = {f'{d["nombre"]}-{w}.{e}' for d in lista for w in d['anchos'] for e in ('webp', 'jpg')} | {'fotos.json'}
for p in SAL.iterdir():
    if p.name not in vivos:
        p.unlink(); print('  fuera', p.name)
# og:image: el edificio azul junto al río (DSC_0073), 1200×630
im = Image.open(WEB / 'DSC_0073.jpg').convert('RGB')
w, h = im.size; alto = round(w * 630 / 1200); y = round((h - alto) * 0.2)
im.crop((0, y, w, y + alto)).resize((1200, 630), Image.LANCZOS).save(RAIZ / 'img/og.jpg', 'JPEG', quality=84, optimize=True)
print('→ img/fotos/fotos.json, img/og.jpg')
