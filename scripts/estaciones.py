# «Cada estación»: las capas de papel de la portada, CALCADAS de sus dos ilustraciones de 2015 (no reinterpretadas).
#   python -I -X utf8 scripts/estaciones.py   → data/escena.json (trazados) y ref/raw/escena-comprobacion.png
#
# Un solo paisaje, en el lienzo del invierno (1960×783):
# - Invierno (INVIERNO-tonos-logo.jpg): cumbres pálidas, montes menta con las caras negras de roca, la ladera blanca,
#   los abetos, los tres esquiadores con sus huellas y SU EDIFICIO AZUL arriba a la derecha.
# - Primavera (primavera-tonos-logo.jpg): las cuatro bandas de bosque, la casita de tejado rojo y las dos vacas. Se
#   escala al ancho del invierno y se apoya abajo (mismo suelo).
# - La ladera y el edificio son COMUNES a las cuatro estaciones (el sitio no cambia; cambia la estación): la ladera
#   es la del invierno; las vacas, que en su dibujo pisan su propia ladera, se apoyan en esta, a la misma x.
# - Verano = las formas del invierno (montes y ladera) con otra paleta; otoño = las formas de la primavera (bandas)
#   con otra paleta. Los detalles que no existen en sus dibujos (senderistas, niebla, ciervo) se dibujan aquí, en su
#   mismo estilo de silueta recortada: van marcados como «dibujados» en el JSON.
#
# Cómo se calca:
# - Las capas de horizonte (cumbres, montes, ladera, bandas) son «perfiles»: para cada columna, la primera fila desde
#   arriba donde empieza la capa (con una racha mínima de píxeles, para no hacer caso del grano), y Douglas-Peucker.
#   Así cada capa sigue por DEBAJO de las de delante, como un papel recortado de verdad.
# - Las piezas sueltas (rocas, abetos, esquiadores, vacas, casita) se trazan con potrace sobre la máscara ampliada.
# - El edificio es geométrico (dos caras en perspectiva, tejado, ventanas): se mide en su dibujo ampliado ×4 y se
#   escribe con esas coordenadas.
import json, re
from pathlib import Path
import numpy as np, cv2
from PIL import Image, ImageDraw
from scipy import ndimage
import potrace

RAIZ = Path(__file__).resolve().parent.parent
WEB = RAIZ / 'ref/origen/web'
W, H = 1960, 783

def f1(v):
    return ('%.1f' % v).rstrip('0').rstrip('.')

def poli(pts, cerrar=True):
    return 'M' + 'L'.join(f'{f1(x)} {f1(y)}' for x, y in pts) + ('Z' if cerrar else '')

def perfil(mask, racha=14):
    """fila donde empieza la capa en cada columna (H si no hay)."""
    h, w = mask.shape
    top = np.full(w, h, np.float32)
    for x in range(w):
        col = mask[:, x]
        if not col.any():
            continue
        # racha de `racha` píxeles seguidos: convolución
        c = np.convolve(col.astype(np.int16), np.ones(racha, np.int16), 'valid')
        idx = np.where(c >= racha - 1)[0]
        if len(idx):
            top[x] = idx[0]
    return top

def capa_perfil(top, eps, mediana=1, escala=1.0, dy=0.0, ancho=None):
    if mediana > 1:
        top = ndimage.median_filter(top, size=mediana, mode='nearest')
    w = len(top)
    pts = np.array([[x * escala, top[x] * escala + dy] for x in range(w)], np.float32)
    ap = cv2.approxPolyDP(pts.reshape(-1, 1, 2), eps, False).reshape(-1, 2)
    ancho = ancho or W
    lista = [(0, ap[0][1])] + [tuple(p) for p in ap] + [(ancho, ap[-1][1]), (ancho, H + 2), (0, H + 2)]
    return poli(lista), top

def trazar(mask, k=4, dx=0, dy=0, escala=1.0, alphamax=1.0, turd=8):
    """mask bool a ×k; devuelve d en coordenadas del lienzo."""
    if not mask.any():
        return ''
    bm = potrace.Bitmap(~mask)
    p = bm.trace(turdsize=turd, alphamax=alphamax, opticurve=True, opttolerance=0.4)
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

def poligonos(mask, eps=1.2, dx=0, dy=0, escala=1.0, area_min=30):
    cs, _ = cv2.findContours(mask.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in cs:
        if cv2.contourArea(c) < area_min:
            continue
        ap = cv2.approxPolyDP(c, eps, True).reshape(-1, 2)
        out.append(poli([(x * escala + dx, y * escala + dy) for x, y in ap]))
    return ''.join(out)

datos = {'w': W, 'h': H, 'fuente': {'invierno': 'INVIERNO-tonos-logo.jpg', 'primavera': 'primavera-tonos-logo.jpg'}}

# ================= INVIERNO =================
a = np.asarray(Image.open(WEB / 'INVIERNO-tonos-logo.jpg').convert('RGB')).astype(np.float32)
assert a.shape[:2] == (H, W)
b = cv2.GaussianBlur(a, (0, 0), 3)
R, G, B = b[..., 0], b[..., 1], b[..., 2]
t = (G + B) / 2 - R
L = (R + G + B) / 3
oscuro = L < 140
menta = (~oscuro) & (t > 11)
palido = (~oscuro) & (~menta) & (t > 2.2)
# el edificio (menta y rojo) no es monte: fuera de las máscaras (se dibuja aparte)
EDIF = (1725, 330, 1846, 440)
for m in (oscuro, menta, palido):
    m[EDIF[1]:EDIF[3], EDIF[0]:EDIF[2]] = False
palido = ndimage.binary_opening(palido, iterations=2)

lab, n = ndimage.label(oscuro)
objs = ndimage.find_objects(lab)
rocas = np.zeros_like(oscuro); arboles = np.zeros_like(oscuro); esquiadores = np.zeros_like(oscuro)
for i, sl in enumerate(objs, 1):
    comp = lab[sl] == i
    area = comp.sum()
    cy = (sl[0].start + sl[0].stop) / 2
    if area < 60:
        continue
    if area < 420 and cy < 640:
        esquiadores[sl] |= comp
    elif cy > 540:
        arboles[sl] |= comp
    else:
        rocas[sl] |= comp

# la roca negra de detrás del edificio sigue por detrás de él: se rellena la caja del edificio por debajo del tejado
monte_union = menta | rocas
top_nieve = perfil(palido | monte_union)
top_monte = perfil(monte_union)
# en la caja del edificio, el monte sigue la línea de sus vecinos
for top in (top_nieve, top_monte):
    x0, x1 = EDIF[0], EDIF[2]
    top[x0:x1] = np.interp(np.arange(x0, x1), [x0 - 1, x1], [top[x0 - 1], top[x1]])
d_nieve, _ = capa_perfil(top_nieve, 2.2, mediana=3)
d_monte, _ = capa_perfil(top_monte, 2.0, mediana=3)
# la ladera: el blanco que llega hasta abajo. Los abetos (y su halo de color) cuentan como ladera; se toma el
# perfil de ese blanco por debajo del monte, con racha larga para no hacer caso del grano
blanco = ~(menta | palido | oscuro)
# los abetos (con su halo) no cuentan: el borde de la ladera se mide entre ellos y una mediana ancha salta los troncos
blanco &= ~ndimage.binary_dilation(arboles, iterations=4)
blanco[EDIF[1]:EDIF[3], EDIF[0]:EDIF[2]] = False
blanco[EDIF[3]:, EDIF[0]:EDIF[2]] = True
for x in range(W):
    blanco[:int(top_monte[x]) + 4, x] = False
fondo_monte = perfil(blanco, racha=10)
fondo_monte = ndimage.median_filter(fondo_monte, size=41, mode='nearest')
fondo_monte = ndimage.uniform_filter1d(fondo_monte, 9)
d_ladera, top_ladera = capa_perfil(fondo_monte - 1.5, 2.0)
datos['ladera'] = {'invierno': d_ladera, 'perfilInvierno': [round(float(v), 1) for v in fondo_monte[::10]]}

# rocas, abetos y esquiadores: polígonos (sus recortes son rectos) y potrace para los esquiadores
d_rocas = poligonos(ndimage.binary_closing(rocas, iterations=2), eps=2.2, area_min=200)
d_arboles = poligonos(ndimage.binary_closing(arboles, iterations=1), eps=1.6, area_min=80)
K = 6
ys, xs = np.where(esquiadores)
esq = []
lab2, n2 = ndimage.label(ndimage.binary_dilation(esquiadores, iterations=3))
for i, sl in enumerate(ndimage.find_objects(lab2), 1):
    y0, y1, x0, x1 = sl[0].start - 3, sl[0].stop + 3, sl[1].start - 3, sl[1].stop + 3
    rec = a[y0:y1, x0:x1].astype(np.uint8)
    big = cv2.resize(rec, ((x1 - x0) * K, (y1 - y0) * K), interpolation=cv2.INTER_CUBIC)
    big = cv2.GaussianBlur(big.astype(np.float32), (0, 0), K * 0.7)
    m = big.mean(2) < 120
    esq.append(trazar(m, k=K, dx=x0, dy=y0, alphamax=0.9, turd=K * 4))
# las huellas de esquí: rectas medidas en el dibujo (dos líneas paralelas por esquiador)
huellas = [
    [(0, 556), (300, 600)], [(0, 563), (296, 606)],          # el de la izquierda, en diagonal suave
    [(1068, 486), (1224, 296)], [(1075, 489), (1230, 300)],  # el que baja la ladera del centro
    [(1092, 302), (1132, 322)], [(1094, 309), (1128, 326)],  # el de arriba (huella corta)
]
datos['invierno'] = {'nieve': d_nieve, 'monte': d_monte, 'rocas': d_rocas, 'arboles': d_arboles,
                     'esquiadores': ''.join(esq), 'huellas': [poli(h, False) for h in huellas]}

# el edificio: medido en el dibujo ampliado ×4 (ref/raw: crop 1700,320). Coordenadas del lienzo.
def E(px, py):
    return (1700 + px / 4, 320 + py / 4)
ed = {
    'hastial': poli([E(135, 200), E(170, 82), E(247, 134), E(247, 470), E(135, 470)]),
    'fachada': poli([E(247, 134), E(562, 166), E(562, 452), E(247, 470)]),
    'tejado': poli([E(114, 205), E(160, 66), E(492, 108), E(582, 163), E(562, 166), E(247, 132), E(170, 80), E(136, 200)]),
    'ventanas': ''.join(poli([E(cx - 20, cy - 20 + k), E(cx + 21, cy - 19 + k), E(cx + 21, cy + 21 + k), E(cx - 20, cy + 21 + k)])
                        for cy in (210, 318, 428) for cx, k in ((318, 0), (410, 1), (495, 2))),
    'rendijas': ''.join(poli([E(x, y0), E(x + 6, y0), E(x + 6, y1), E(x, y1)]) for x, y0, y1 in
                        ((165, 150, 190), (188, 150, 192), (165, 300, 340), (188, 300, 342), (165, 410, 450), (188, 410, 452))),
}
datos['edificio'] = ed
datos['edificioCaja'] = [1728, 336, 1846, 438]

# ================= PRIMAVERA =================
p = np.asarray(Image.open(WEB / 'primavera-tonos-logo.jpg').convert('RGB'))
ph, pw = p.shape[:2]
esc = W / pw
dyp = H - ph * esc
mp = cv2.GaussianBlur(cv2.medianBlur(p, 11).astype(np.float32), (0, 0), 3)
Lp = mp.mean(2)
rojo = (mp[..., 0] > 150) & (mp[..., 1] < 110)
CASA = (380, 535, 525, 645)        # casita (x0, y0, x1, y1) en px de la primavera
VACAS = (995, 620, 1180, 690)
bandas = []
Lfino = Lp
Lsuave = cv2.GaussianBlur(mp, (0, 0), 9).mean(2)
for umbral, eps in ((232, 1.0), (150, 1.0), (88, 1.0), (46, 1.0)):
    guia_m = Lsuave < umbral
    guia_m[CASA[1]:CASA[3], CASA[0]:CASA[2]] = False
    guia = perfil(guia_m, racha=30)
    guia = ndimage.median_filter(guia, size=21, mode='nearest')
    fino_m = Lfino < umbral + 10
    top = guia.copy()
    for x in range(len(guia)):
        g = int(guia[x])
        if g >= ph:
            continue
        a0, a1 = max(0, g - 14), min(ph, g + 10)
        col = fino_m[a0:a1, x]
        # el primer píxel de la banda con racha corta dentro de la ventana: el borde rasgado de verdad
        c = np.convolve(col.astype(np.int16), np.ones(4, np.int16), 'valid')
        i = np.where(c >= 4)[0]
        top[x] = a0 + i[0] if len(i) else g
    x0, x1 = CASA[0], CASA[2]
    top[x0:x1] = np.minimum(top[x0:x1], np.interp(np.arange(x0, x1), [x0 - 1, x1], [top[x0 - 1], top[x1]]))
    top = ndimage.median_filter(top, size=3, mode='nearest')
    # detrás del edificio (que en primavera y otoño se apoya en esta ladera) no asoma ningún pico suelto
    bx0, bx1 = int(1700 / esc), int(1870 / esc)
    if top[bx0] < ph and top[bx1] < ph:
        top[bx0:bx1] = np.maximum(top[bx0:bx1], np.interp(np.arange(bx0, bx1), [bx0, bx1], [top[bx0], top[bx1]]) - 6)
    d, _ = capa_perfil(top, eps, escala=esc, dy=dyp)
    bandas.append(d)
    ultima_banda = top
# la ladera de la primavera: el blanco de abajo, por debajo de la banda más oscura
blancoP = Lp > 205
for x in range(pw):
    blancoP[:int(min(ultima_banda[x], ph - 1)) + 4, x] = False
topP = perfil(blancoP, racha=10)
# las vacas son blancas como la ladera: en su tramo, la línea de la ladera se interpola entre sus vecinos
vx0, vx1 = VACAS[0] - 6, VACAS[2] + 6
topP[vx0:vx1] = np.interp(np.arange(vx0, vx1), [vx0 - 30, vx1 + 30], [np.median(topP[vx0 - 40:vx0 - 10]), np.median(topP[vx1 + 10:vx1 + 40])])
topP = ndimage.median_filter(topP, size=41, mode='nearest')
topP = ndimage.uniform_filter1d(topP, 9)
d_laderaP, _ = capa_perfil(topP - 1.5, 2.0, escala=esc, dy=dyp)
perfilP = np.interp(np.arange(0, W), np.arange(pw) * esc, topP * esc + dyp)
datos['ladera']['primavera'] = d_laderaP
datos['ladera']['perfilPrimavera'] = [round(float(v), 1) for v in perfilP[::10]]
# la casita: tejado rojo y pared (potrace ×4)
K = 4
x0, y0, x1, y1 = CASA
rec = p[y0:y1, x0:x1]
big = cv2.resize(rec, ((x1 - x0) * K, (y1 - y0) * K), interpolation=cv2.INTER_CUBIC).astype(np.float32)
big = cv2.GaussianBlur(big, (0, 0), 2.5)
tej = (big[..., 0] > 150) & (big[..., 1] < 120)
pared = (big.mean(2) > 150) & ~tej
pared = ndimage.binary_opening(pared, iterations=3)
lab3, _ = ndimage.label(pared)
if lab3.max():
    mayor = np.argmax(np.bincount(lab3.ravel())[1:]) + 1
    pared = ndimage.binary_fill_holes(lab3 == mayor)
casita = {'tejado': trazar(tej, k=K, dx=x0 * esc, dy=y0 * esc + dyp, escala=esc, alphamax=0.6),
          'pared': trazar(pared, k=K, dx=x0 * esc, dy=y0 * esc + dyp, escala=esc, alphamax=0.6)}
# las vacas: blanco sobre el verde oscuro (potrace ×6), apoyadas luego en la ladera común
K = 6
x0, y0, x1, y1 = VACAS
rec = p[y0:y1, x0:x1]
big = cv2.resize(rec, ((x1 - x0) * K, (y1 - y0) * K), interpolation=cv2.INTER_CUBIC).astype(np.float32)
big = cv2.GaussianBlur(big, (0, 0), K * 0.45)
vac = big.mean(2) > 150
# solo lo que está por encima de su ladera (la ladera de la primavera también es blanca)
filas = np.arange(vac.shape[0])[:, None]
# corte por la propia línea de su ladera, columna a columna (si no, el blanco de la ladera se pega a las patas)
cols = np.arange(vac.shape[1]) / K + x0
pie = (np.interp(cols, np.arange(pw), topP) - 2 - y0) * K
vac &= filas < pie[None, :]
vac = ndimage.binary_opening(vac, iterations=2)
labv, nv = ndimage.label(vac)
tam = np.bincount(labv.ravel())[1:]
vac = np.isin(labv, [i + 1 for i in np.argsort(-tam)[:2]])
# solo se rellenan los huecos pequeños (el grano); el hueco entre las patas se queda
huecos, nh = ndimage.label(ndimage.binary_fill_holes(vac) & ~vac)
if nh:
    th = np.bincount(huecos.ravel())[1:]
    vac |= np.isin(huecos, [i + 1 for i in range(nh) if th[i] < 900])
# ¿dónde pisa la ladera común a esa x? (las patas acaban en pie/K + y0, en px de la primavera)
xm = (x0 + x1) / 2 * esc
suelo = float(np.interp(xm, np.arange(0, W, 10), fondo_monte[::10]))
dy_vacas = 0  # en su sitio: pisan su propia ladera (la de la primavera)
datos['primavera'] = {'bandas': bandas, 'casita': casita,
                      'vacas': trazar(vac, k=K, dx=x0 * esc, dy=y0 * esc + dyp + dy_vacas, escala=esc, alphamax=0.9, turd=K * 6)}

# ================= dibujados en su estilo (no existen en sus ilustraciones) =================
def en_ladera(x):
    return float(np.interp(x, np.arange(0, W, 10), fondo_monte[::10]))

def senderista(x, base, s=1.0, mochila=True, palo=True):
    """silueta de pie, de perfil hacia la izquierda, a escala de los esquiadores (≈20 de alto)."""
    P = lambda pts: poli([(x + px * s, base + py * s) for px, py in pts])
    cuerpo = P([(-2.2, -14), (2.4, -14), (3.2, -6), (2.2, -6), (2.8, 0), (1.2, 0), (0.4, -5.4), (-0.8, 0), (-2.4, 0), (-1.4, -6), (-2.8, -6)])
    cabeza = P([(-1.4, -18.6), (1.2, -18.8), (1.6, -16.2), (0.6, -14.8), (-1.2, -15), (-1.8, -16.6)])
    d = {'cuerpo': cuerpo + cabeza}
    if mochila:
        d['mochila'] = P([(2.0, -14.6), (5.6, -14.2), (5.8, -7.6), (2.6, -7.4)])
    if palo:
        d['cuerpo'] += P([(-4.6, -9), (-4.0, -9.2), (-3.0, 0.4), (-3.6, 0.6)])
    return d

def huella_camino(pts):
    return poli(pts, False)

xs1, xs2 = 1140, 1166
sv = [senderista(xs1, en_ladera(xs1) - 66, 1.15), senderista(xs2, en_ladera(xs2) - 58, 1.1, palo=False)]
# en verano suben por los prados altos del monte central (encima de la ladera)
datos['verano'] = {'dibujado': True, 'senderistas': {'cuerpo': ''.join(s['cuerpo'] for s in sv), 'mochila': ''.join(s.get('mochila', '') for s in sv)},
                   'senda': [huella_camino([(1250, 470), (1200, 492), (1180, 500), (1150, 497), (1110, 510), (1070, 528)])]}

def ciervo(x, base, s=1.0):
    """ciervo de perfil mirando a la derecha, cuerpo rojo como el de su icono de caza y cuernas menta."""
    P = lambda pts: poli([(x + px * s, base + py * s) for px, py in pts])
    cuerpo = P([(-22, -27), (6, -29), (12, -33), (16, -42), (20, -44), (25, -42), (27, -39), (20, -37), (15, -27), (13, -16), (11, 0), (9, 0), (9, -14), (4, -16),
                (-10, -16), (-13, -14), (-14, 0), (-16, 0), (-17, -14), (-21, -17), (-25, -24), (-27, -27)])
    patas = P([(-6, -16), (-4, -16), (-3, 0), (-5, 0)]) + P([(4, -16), (6, -16), (6, 0), (4, 0)])
    cuernas = (P([(18, -44), (16, -54), (12, -60), (13, -61), (17, -56), (17, -62), (18, -62), (19, -55), (21, -50), (20, -45)]) +
               P([(21, -45), (23, -53), (27, -58), (28, -57), (25, -52), (30, -55), (30, -54), (24, -49), (22, -44)]))
    return {'cuerpo': cuerpo + patas, 'cuernas': cuernas}

# en otoño, el ciervo pisa la ladera de la primavera (las formas del otoño son las suyas), a la izquierda de las vacas
xc = 760
datos['otono'] = {'dibujado': True, 'ciervo': ciervo(xc, float(np.interp(xc, np.arange(W), perfilP)) + 2, 1.5)}

# dónde pisa el edificio en cada ladera (en su dibujo, la base está en y≈437 en x 1728-1846)
def base(perfil10):
    return round(max(np.interp(x, np.arange(0, W, 10), perfil10) for x in (1730, 1790, 1844)) + 1, 1)
datos['edificioBase'] = {'invierno': 437.5, 'primavera': base(datos['ladera']['perfilPrimavera'])}
(RAIZ / 'data').mkdir(exist_ok=True)
(RAIZ / 'data/escena.json').write_text(json.dumps(datos, ensure_ascii=False), encoding='utf-8')
print('data/escena.json', len(json.dumps(datos)) // 1024, 'KB')

# ================= comprobación: original | calco, lado a lado =================
def pintar(lienzo, d, color, alpha=255):
    if not d:
        return
    capa = Image.new('L', lienzo.size, 0)
    dr = ImageDraw.Draw(capa)
    for sub in re.findall(r'M[^M]+', d):
        toks = re.findall(r'[MLCZ]|-?[\d.]+', sub)
        pts = []; i = 0; cmd = None; cur = None
        while i < len(toks):
            tk = toks[i]
            if tk in 'MLCZ':
                cmd = tk; i += 1
                if tk == 'Z':
                    break
                continue
            if cmd in ('M', 'L'):
                cur = (float(toks[i]), float(toks[i + 1])); pts.append(cur); i += 2
            elif cmd == 'C':
                c1 = (float(toks[i]), float(toks[i + 1])); c2 = (float(toks[i + 2]), float(toks[i + 3])); e = (float(toks[i + 4]), float(toks[i + 5]))
                for nn in range(1, 7):
                    tt = nn / 6
                    pts.append(tuple((1 - tt) ** 3 * cur[j] + 3 * (1 - tt) ** 2 * tt * c1[j] + 3 * (1 - tt) * tt * tt * c2[j] + tt ** 3 * e[j] for j in range(2)))
                cur = e; i += 6
            else:
                i += 1
        if len(pts) > 2:
            m2 = Image.new('L', lienzo.size, 0)
            ImageDraw.Draw(m2).polygon(pts, fill=255)
            capa = Image.fromarray(np.bitwise_xor(np.asarray(capa), np.asarray(m2)))
    capa = capa.point(lambda v: alpha if v else 0)
    lienzo.paste(Image.new('RGB', lienzo.size, color), (0, 0), capa)

def linea(lienzo, d, color, ancho=2):
    dr = ImageDraw.Draw(lienzo)
    pts = [(float(x), float(y)) for x, y in re.findall(r'(-?[\d.]+) (-?[\d.]+)', d)]
    dr.line(pts, fill=color, width=ancho)

def escena(est):
    im = Image.new('RGB', (W, H), (254, 254, 254))
    I, P = datos['invierno'], datos['primavera']
    if est == 'invierno':
        pintar(im, I['nieve'], (240, 247, 246)); pintar(im, I['monte'], (200, 228, 225)); pintar(im, I['rocas'], (21, 44, 46))
        for h in I['huellas']:
            linea(im, h, (150, 170, 170))
        pintar(im, I['esquiadores'], (21, 44, 46))
    else:
        for d, c in zip(P['bandas'], [(155, 202, 189), (73, 129, 115), (40, 90, 75), (4, 41, 31)]):
            pintar(im, d, c)
        pintar(im, P['casita']['pared'], (172, 214, 206)); pintar(im, P['casita']['tejado'], (207, 52, 64))
    pintar(im, datos['ladera']['invierno' if est == 'invierno' else 'primavera'], (249, 249, 249))
    if est == 'invierno':
        pintar(im, I['arboles'], (21, 44, 46))
    else:
        pintar(im, P['vacas'], (246, 247, 247))
    dyE = 0 if est == 'invierno' else datos['edificioBase']['primavera'] - datos['edificioBase']['invierno']
    for k, c in (('hastial', (177, 216, 217)), ('fachada', (112, 173, 176)), ('tejado', (208, 79, 84)), ('ventanas', (255, 255, 255)), ('rendijas', (230, 245, 245))):
        pintar(im, re.sub(r'(-?[\d.]+) (-?[\d.]+)', lambda m: f'{m.group(1)} {float(m.group(2)) + dyE:.1f}', ed[k]), c)
    return im

hoja = Image.new('RGB', (W, H * 4 + 30), (255, 255, 255))
hoja.paste(Image.open(WEB / 'INVIERNO-tonos-logo.jpg').convert('RGB'), (0, 0))
hoja.paste(escena('invierno'), (0, H + 10))
hoja.paste(Image.open(WEB / 'primavera-tonos-logo.jpg').convert('RGB').resize((W, round(ph * esc))), (0, 2 * H + 20 + round(dyp)))
hoja.paste(escena('primavera'), (0, 3 * H + 30))
(RAIZ / 'ref/raw').mkdir(parents=True, exist_ok=True)
hoja.resize((W // 2, (H * 4 + 30) // 2), Image.LANCZOS).save(RAIZ / 'ref/raw/escena-comprobacion.png')
print('→ ref/raw/escena-comprobacion.png')
