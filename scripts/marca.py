# El logo de 2019, CALCADO en vector, y los favicons.
#   python -I -X utf8 scripts/marca.py  → data/marca.json, marca/favicon.svg, marca/*.png, manifest.json,
#                                         ref/raw/logo-comprobacion.png (original | calco)
# - «La estación» (negro #1D1E1C): de LOGO-WEB-01.png (988×450) ampliado ×6, potrace.
# - La montaña (dos menta, #BEE1DF y #BADFDD): de FAVICON-02.png (la montaña sola a 2204 px), llevada a la caja que
#   ocupa en el logo. Es su mismo dibujo a seis veces más resolución.
# - «COLLANZO, ASTURIAS» (en arco) y «APARTAMENTOS RURALES»: de LOGO-WEB-01.png ampliado ×8 (letras de 16 px con
#   palos de 1,5 px: el calco a ×8 conserva su letra; ver la comprobación).
import json, re
from pathlib import Path
import numpy as np, cv2
from PIL import Image, ImageDraw
from scipy import ndimage
import potrace

RAIZ = Path(__file__).resolve().parent.parent
WEB = RAIZ / 'ref/origen/web'

def f1(v):
    return ('%.1f' % v).rstrip('0').rstrip('.')

def trazar(mask, k, dx=0.0, dy=0.0, escala=1.0, alphamax=1.0, turd=4, tol=0.2):
    bm = potrace.Bitmap(~mask)
    p = bm.trace(turdsize=turd, alphamax=alphamax, opticurve=True, opttolerance=tol)
    s = escala / k
    out = []
    for c in p:
        sp = c.start_point
        d = [f'M{f1(sp.x * s + dx)} {f1(sp.y * s + dy)}']
        for g in c.segments:
            if g.is_corner:
                d.append(f'L{f1(g.c.x * s + dx)} {f1(g.c.y * s + dy)}L{f1(g.end_point.x * s + dx)} {f1(g.end_point.y * s + dy)}')
            else:
                d.append(f'C{f1(g.c1.x * s + dx)} {f1(g.c1.y * s + dy)} {f1(g.c2.x * s + dx)} {f1(g.c2.y * s + dy)} {f1(g.end_point.x * s + dx)} {f1(g.end_point.y * s + dy)}')
        out.append(''.join(d) + 'Z')
    return ''.join(out)

logo = Image.open(WEB / 'LOGO-WEB-01.png').convert('RGBA')
A = np.asarray(logo).astype(np.float32)
alfa = A[..., 3] / 255
negro = (A[..., 0] < 100) & (alfa > 0.05)
# filas de cada bloque (medidas): arco 83-140, montaña 141-231, «La estación» 232-312, «APARTAMENTOS RURALES» 330-353
def bloque(y0, y1, k, umbral=0.5, alphamax=1.0, desenfoque=0.6):
    sub = Image.fromarray((np.where(negro, alfa, 0)[y0:y1] * 255).astype(np.uint8))
    w, h = sub.size
    big = np.asarray(sub.resize((w * k, h * k), Image.LANCZOS)).astype(np.float32) / 255
    big = cv2.GaussianBlur(big, (0, 0), k * desenfoque)
    return trazar(big > umbral, k, dy=y0, alphamax=alphamax, turd=k)

letras = bloque(232, 318, 6, 0.5, 1.0, 0.35)
arco = bloque(78, 152, 8, 0.42, 1.0, 0.25)
sub = bloque(326, 358, 8, 0.42, 1.0, 0.25)

# la montaña: favicon (2204 px) → caja del logo
F = np.asarray(Image.open(WEB / 'FAVICON-02.png').convert('RGBA')).astype(np.int32)
fa = F[..., 3] > 128
# los dos menta se distinguen por el verde: #BCE0DC (G 224) y #B8DCDC (G 220); el borde suavizado va con su vecino
G = cv2.medianBlur(np.where(fa, F[..., 1], 0).astype(np.uint8), 7)
claro = fa & (G >= 222)
oscuro = fa & (G < 222) & (G > 200)                                                         # #B8DCDC → cara en sombra
ys, xs = np.where(fa)
fx0, fy0, fx1, fy1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
lm = (A[..., 0] > 150) & (alfa > 0.5)
ly, lx = np.where(lm)
lx0, ly0, lx1, ly1 = lx.min(), ly.min(), lx.max() + 1, ly.max() + 1
esc = (lx1 - lx0) / (fx1 - fx0)
def montana(m):
    m = cv2.medianBlur(m.astype(np.uint8) * 255, 5) > 127
    return trazar(m[fy0:fy1, fx0:fx1], 1, dx=lx0, dy=ly0, escala=esc, alphamax=0.2, turd=40, tol=0.4)
mont_claro = montana(claro)
mont_oscuro = montana(oscuro)
print('montaña: escala', round(esc, 4), 'caja logo', (lx0, ly0, lx1, ly1))

caja = [222, 76, 766, 360]   # viewBox del logo entero (x, y, x1, y1)
datos = {'viewBox': [caja[0], caja[1], caja[2] - caja[0], caja[3] - caja[1]],
         'montanaCaja': [int(lx0), int(ly0), int(lx1), int(ly1)],
         'letrasCaja': [228, 232, 760, 318],
         'montana': {'claro': mont_claro, 'sombra': mont_oscuro},
         'letras': letras, 'arco': arco, 'sub': sub,
         'colores': {'negro': '#1D1E1C', 'menta': '#BEE1DF', 'mentaSombra': '#BADFDD'}}
(RAIZ / 'data/marca.json').write_text(json.dumps(datos), encoding='utf-8')
print('data/marca.json', sum(len(v) for v in (letras, arco, sub, mont_claro, mont_oscuro)) // 1024, 'KB')

# ---------- favicons: la montaña menta sobre el negro de la marca (en una pestaña clara, la menta sola no se ve) ----------
(RAIZ / 'marca').mkdir(exist_ok=True)
L = 2204
mc = montana(claro); mo = montana(oscuro)
# favicon.svg en coordenadas del favicon original (sin pasar por la caja del logo)
def montana_fav(m):
    m = cv2.medianBlur(m.astype(np.uint8) * 255, 5) > 127
    return trazar(m, 1, alphamax=0.2, turd=40, tol=0.4)
cx = (fx0 + fx1) / 2; cy = (fy0 + fy1) / 2
lado = (fx1 - fx0) * 1.28
x0 = cx - lado / 2; y0 = cy - lado / 2 - lado * 0.03
(RAIZ / 'marca/favicon.svg').write_text(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:.0f} {y0:.0f} {lado:.0f} {lado:.0f}"><rect x="{x0:.0f}" y="{y0:.0f}" width="{lado:.0f}" height="{lado:.0f}" rx="{lado * 0.2:.0f}" fill="#1D1E1C"/>'
    f'<path fill="#BEE1DF" d="{montana_fav(claro)}"/><path fill="#BADFDD" d="{montana_fav(oscuro)}"/></svg>\n', encoding='utf-8')
fav = Image.open(WEB / 'FAVICON-02.png').convert('RGBA').crop((fx0, fy0, fx1, fy1))
def png(n, nombre, margen):
    base = Image.new('RGBA', (n * 4, n * 4), (29, 30, 28, 255))
    ancho = int(n * 4 * (1 - 2 * margen))
    t = fav.resize((ancho, round(ancho * fav.height / fav.width)), Image.LANCZOS)
    base.alpha_composite(t, ((n * 4 - t.width) // 2, (n * 4 - t.height) // 2))
    base.convert('RGB').resize((n, n), Image.LANCZOS).save(RAIZ / 'marca' / nombre)
png(32, 'favicon-32.png', 0.08); png(180, 'apple-touch-icon.png', 0.16); png(512, 'icono-512.png', 0.18)
(RAIZ / 'manifest.json').write_text(json.dumps({'name': 'La Estación · Apartamentos rurales en Collanzo', 'short_name': 'La Estación', 'lang': 'es', 'start_url': './', 'display': 'browser', 'background_color': '#F3F4F1', 'theme_color': '#1D1E1C',
    'icons': [{'src': 'marca/icono-512.png', 'sizes': '512x512', 'type': 'image/png'}, {'src': 'marca/apple-touch-icon.png', 'sizes': '180x180', 'type': 'image/png'}]}, ensure_ascii=False, indent=1), encoding='utf-8')

# ---------- comprobación: original | calco (×2) ----------
def pintar(lienzo, d, color, esc, ox, oy):
    mask = Image.new('L', lienzo.size, 0)
    for subp in re.findall(r'M[^M]+', d):
        toks = re.findall(r'[MLCZ]|-?[\d.]+', subp)
        pts = []; i = 0; cmd = None; cur = None
        while i < len(toks):
            t = toks[i]
            if t in 'MLCZ':
                cmd = t; i += 1
                if t == 'Z':
                    break
                continue
            if cmd in ('M', 'L'):
                cur = (float(toks[i]), float(toks[i + 1])); pts.append(cur); i += 2
            elif cmd == 'C':
                c1 = (float(toks[i]), float(toks[i + 1])); c2 = (float(toks[i + 2]), float(toks[i + 3])); e = (float(toks[i + 4]), float(toks[i + 5]))
                for nn in range(1, 9):
                    tt = nn / 8
                    pts.append(tuple((1 - tt) ** 3 * cur[j] + 3 * (1 - tt) ** 2 * tt * c1[j] + 3 * (1 - tt) * tt * tt * c2[j] + tt ** 3 * e[j] for j in range(2)))
                cur = e; i += 6
            else:
                i += 1
        if len(pts) > 2:
            m2 = Image.new('L', lienzo.size, 0)
            ImageDraw.Draw(m2).polygon([((x - ox) * esc, (y - oy) * esc) for x, y in pts], fill=255)
            mask = Image.fromarray(np.bitwise_xor(np.asarray(mask), np.asarray(m2)))
    lienzo.paste(Image.new('RGB', lienzo.size, color), (0, 0), mask)
E2 = 3
w, h = caja[2] - caja[0], caja[3] - caja[1]
orig = Image.new('RGBA', logo.size, (255, 255, 255, 255)); orig.alpha_composite(logo)
orig = orig.convert('RGB').crop(tuple(caja)).resize((w * E2, h * E2), Image.LANCZOS)
calco = Image.new('RGB', (w * E2, h * E2), (255, 255, 255))
pintar(calco, mont_claro, (190, 225, 223), E2, caja[0], caja[1]); pintar(calco, mont_oscuro, (150, 200, 200), E2, caja[0], caja[1])
for d in (letras, arco, sub):
    pintar(calco, d, (29, 30, 28), E2, caja[0], caja[1])
hoja = Image.new('RGB', (w * E2, h * E2 * 2 + 20), (230, 230, 230))
hoja.paste(orig, (0, 0)); hoja.paste(calco, (0, h * E2 + 20))
hoja.save(RAIZ / 'ref/raw/logo-comprobacion.png')
print('→ marca/, manifest.json, ref/raw/logo-comprobacion.png')
