# Los iconos de actividades de su web (papel recortado, 2015), CALCADOS en vector: bici (BTT), montaña con bandera
# (escalada), pez (pesca), mochila (senderismo) y ciervo (caza). El de esquí no se pudo bajar de su web (nombre con
# tilde rota): se monta en construir.mjs con SU esquiador y SU cumbre de la ilustración de invierno (no se dibuja uno).
#   python -I -X utf8 scripts/iconos_papel.py  → data/iconos.json y ref/raw/iconos-comprobacion.png
# Cada píxel va al color más cercano de los de la marca (blanco, menta, rojo, verde) y cada color se traza con potrace.
import json, re
from pathlib import Path
import numpy as np, cv2
from PIL import Image, ImageDraw
from scipy import ndimage
import potrace

RAIZ = Path(__file__).resolve().parent.parent
WEB = RAIZ / 'ref/origen/web'
COLORES = {'blanco': (255, 255, 255), 'menta': (186, 220, 218), 'rojo': (195, 80, 88), 'verde': (65, 115, 108), 'oscuro': (46, 105, 97), 'gris': (172, 182, 179)}
ICONOS = {'btt': ('A_CICLISMO.png', ['menta', 'rojo', 'oscuro']), 'escalada': ('A_ESCALADA.png', ['verde', 'rojo']),
          'pesca': ('A_PESCA.png', ['menta', 'oscuro']), 'senderismo': ('A_SENDERISMO.png', ['verde', 'rojo', 'gris']),
          'caza': ('caza-02copia.png', ['rojo', 'menta'])}
# el color «verde» de la escalada y la mochila y el «oscuro» de la bici y el pez son el mismo verde de bosque en su dibujo
PINTAR = {'menta': '#BADCDA', 'rojo': '#C3505A', 'verde': '#41736C', 'oscuro': '#2E6961', 'gris': '#AFBCB9'}

def f1(v):
    return ('%.1f' % v).rstrip('0').rstrip('.')

def trazar(mask, s, dx, dy):
    bm = potrace.Bitmap(~mask)
    p = bm.trace(turdsize=30, alphamax=0.9, opticurve=True, opttolerance=0.3)
    out = []
    for c in p:
        sp = c.start_point
        d = [f'M{f1(sp.x * s - dx)} {f1(sp.y * s - dy)}']
        for g in c.segments:
            if g.is_corner:
                d.append(f'L{f1(g.c.x * s - dx)} {f1(g.c.y * s - dy)}L{f1(g.end_point.x * s - dx)} {f1(g.end_point.y * s - dy)}')
            else:
                d.append(f'C{f1(g.c1.x * s - dx)} {f1(g.c1.y * s - dy)} {f1(g.c2.x * s - dx)} {f1(g.c2.y * s - dy)} {f1(g.end_point.x * s - dx)} {f1(g.end_point.y * s - dy)}')
        out.append(''.join(d) + 'Z')
    return ''.join(out)

datos = {}
for id_, (fich, usados) in ICONOS.items():
    im = np.asarray(Image.open(WEB / fich).convert('RGB'))
    m = cv2.medianBlur(im, 9).astype(np.float32)
    claves = ['blanco'] + usados
    dist = np.stack([np.linalg.norm(m - np.array(COLORES[k], np.float32), axis=2) for k in claves])
    k = dist.argmin(0)
    tinta = k > 0
    ys, xs = np.where(tinta)
    x0, y0, x1, y1 = xs.min() - 6, ys.min() - 6, xs.max() + 7, ys.max() + 7
    lado = max(x1 - x0, y1 - y0)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    # viewBox cuadrado de 100 alrededor del dibujo
    s = 100 / lado
    dx, dy = (cx - lado / 2) * s, (cy - lado / 2) * s
    capas = []
    for i, clave in enumerate(usados, 1):
        mask = k == i
        mask = ndimage.binary_closing(mask, iterations=2)
        if clave != 'gris':
            mask = ndimage.binary_opening(mask, iterations=1)
        else:   # el mástil de la bandera y las correas: finos; solo las piezas alargadas, no el halo de los bordes
            lab, n = ndimage.label(mask)
            keep = [i + 1 for i, sl in enumerate(ndimage.find_objects(lab)) if sl[1].stop - sl[1].start < 45 and sl[0].stop - sl[0].start > 100]
            mask = np.isin(lab, keep)
        if mask.sum() < 200:
            continue
        capas.append({'color': PINTAR[clave], 'clave': clave, 'd': trazar(mask, s, dx, dy)})
    if id_ == 'escalada':
        # el mástil de la bandera (una raya gris de 2 px que el filtro se come): de la bandera a la cumbre, medido
        ry, rx = np.where(k == 2)
        fx, fy1 = rx.min(), ry.max()
        col = np.where(k[:, fx] == 1)[0]
        cumbre = col.min() if len(col) else fy1 + 80
        a, b = fx * s - dx, fy1 * s - dy
        c = cumbre * s - dy
        capas.append({'color': PINTAR['gris'], 'clave': 'gris', 'd': f'M{f1(a - 0.35)} {f1(b - 6)}L{f1(a + 0.35)} {f1(b - 6)}L{f1(a + 0.35)} {f1(c + 1)}L{f1(a - 0.35)} {f1(c + 1)}Z'})
    datos[id_] = {'fuente': fich, 'capas': capas}
    print(id_, [(c['clave'], len(c['d'])) for c in capas])
(RAIZ / 'data/iconos.json').write_text(json.dumps(datos), encoding='utf-8')

# comprobación: original | calco
def pintar(lienzo, d, color, esc, ox):
    mask = Image.new('L', lienzo.size, 0)
    for sub in re.findall(r'M[^M]+', d):
        toks = re.findall(r'[MLCZ]|-?[\d.]+', sub); pts = []; i = 0; cmd = None; cur = None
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
                for n in range(1, 9):
                    tt = n / 8
                    pts.append(tuple((1 - tt) ** 3 * cur[j] + 3 * (1 - tt) ** 2 * tt * c1[j] + 3 * (1 - tt) * tt * tt * c2[j] + tt ** 3 * e[j] for j in range(2)))
                cur = e; i += 6
            else:
                i += 1
        if len(pts) > 2:
            m2 = Image.new('L', lienzo.size, 0)
            ImageDraw.Draw(m2).polygon([(x * esc + ox, y * esc) for x, y in pts], fill=255)
            mask = Image.fromarray(np.bitwise_xor(np.asarray(mask), np.asarray(m2)))
    lienzo.paste(Image.new('RGB', lienzo.size, tuple(int(color[i:i + 2], 16) for i in (1, 3, 5))), (0, 0), mask)
T = 220
hoja = Image.new('RGB', (T * 2 + 10, (T + 10) * len(datos)), (255, 255, 255))
for n, (id_, v) in enumerate(datos.items()):
    fila = Image.new('RGB', (T * 2 + 10, T), (255, 255, 255))
    fila.paste(Image.open(WEB / v['fuente']).convert('RGB').resize((T, T)), (0, 0))
    for c in v['capas']:
        pintar(fila, c['d'], c['color'], T / 100, T + 10)
    hoja.paste(fila, (0, n * (T + 10)))
hoja.save(RAIZ / 'ref/raw/iconos-comprobacion.png')
print('→ data/iconos.json, ref/raw/iconos-comprobacion.png')
