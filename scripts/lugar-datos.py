# «Última parada» · datos del 3D de La Estación (la vía de FEVE de Moreda al tope de Collanzo).
# Antes: python -I -X utf8 scripts/lugar-via.py (hace data/lugar-via.json, la vía cada 5 m y baja el MDT).
# Salida: img/lugar/ (alturas en PNG, ortofotos y el mapa del plan B en WebP) y data/lugar-escena.json (la escena).
#
# Coordenadas locales en metros desde el centro de la caja de la vía: x al este, z al sur, y = altura del MDT sobre el
# nivel del mar, A ESCALA REAL (sin exagerar). Alturas en PNG RGB: (R*256 + G) / 10 − 100 = metros; en el relieve del
# valle, B = distancia a la vía en pasos de 4 m (255 = 1020 m o más), para fundir el relieve fino junto a la vía.
#
# Uso: python -I -X utf8 scripts/lugar-datos.py [carpeta-de-comprobación]
import contextlib, io, json, math, runpy, sys, time, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
R, CACHE, DATA, altura_geo = C['R'], C['CACHE'], C['DATA'], C['altura_geo']
OUT = R / 'img' / 'lugar'; OUT.mkdir(parents=True, exist_ok=True)
for f in OUT.iterdir():
    f.unlink()                                             # se rehace entero: nada de ficheros viejos
VIA = json.loads((DATA / 'lugar-via.json').read_text(encoding='utf-8'))
DEN = json.loads((CACHE / 'lugar-via-denso.json').read_text(encoding='utf-8'))
dk = np.array(DEN['km']); dla = np.array(DEN['lat']); dlo = np.array(DEN['lon']); dco = np.array(DEN['cota'])
LAT0 = round(float((dla.min() + dla.max()) / 2), 5); LON0 = round(float((dlo.min() + dlo.max()) / 2), 5)
KX = 111320 * math.cos(math.radians(LAT0)); KZ = 110950
def loc(lat, lon): return ((np.asarray(lon) - LON0) * KX, (LAT0 - np.asarray(lat)) * KZ)
def geo(x, z): return (LAT0 - np.asarray(z) / KZ, LON0 + np.asarray(x) / KX)
silencio = lambda: contextlib.redirect_stdout(io.StringIO())

rx, rz = loc(dla, dlo); S_TOT = float(dk[-1])
print(f'origen {LAT0}, {LON0} · vía de {S_TOT:.3f} km · x {rx.min():.0f}..{rx.max():.0f} · z {rz.min():.0f}..{rz.max():.0f}')
TES = 250.0; BL = 750.0
r7 = lambda v, f: f(v / BL) * BL
X0, X1 = r7(rx.min() - 1500, math.floor), r7(rx.max() + 1500, math.ceil)
Z0, Z1 = r7(rz.min() - 1500, math.floor), r7(rz.max() + 1500, math.ceil)
LEJOS = (X0 - 16000, X1 + 16000, Z0 - 16000, Z1 + 16000)
print(f'caja {X1 - X0:.0f} × {Z1 - Z0:.0f} m · lejos {LEJOS[1] - LEJOS[0]:.0f} m')


def alt_xz(x, z):
    x = np.asarray(x, np.float64); z = np.asarray(z, np.float64)
    la, lo = geo(x, z)
    return altura_geo(la, lo).reshape(x.shape)


def H(x, z): return float(alt_xz(np.array([x]), np.array([z]))[0])


def a_rgb(h, paso=0.1, b=None):
    h = np.round(h / paso) * paso
    v = np.clip(np.round((h + 100.0) * 10), 0, 65535).astype(np.uint16)
    return np.stack([(v >> 8).astype(np.uint8), (v & 255).astype(np.uint8), np.zeros_like(v, np.uint8) if b is None else b.astype(np.uint8)], -1)


# distancia a la vía (m) en una rejilla, por transformada de distancia (vía rasterizada a 4 m)
DP = 4.0
gx = np.arange(X0, X1 + DP, DP); gz = np.arange(Z0, Z1 + DP, DP)
via_m = np.ones((len(gz), len(gx)), bool)
d4 = np.arange(0, S_TOT, 0.002)
ix = np.clip(np.round((np.interp(d4, dk, rx) - X0) / DP).astype(int), 0, len(gx) - 1)
iz = np.clip(np.round((np.interp(d4, dk, rz) - Z0) / DP).astype(int), 0, len(gz) - 1)
via_m[iz, ix] = False
DIST = ndimage.distance_transform_edt(via_m) * DP
def dist_via(x, z):
    return ndimage.map_coordinates(DIST, [(np.asarray(z) - Z0) / DP, (np.asarray(x) - X0) / DP], order=1, mode='nearest')


rasters = {}
def raster(nombre, x0, x1, z0, z1, paso, prec=0.1, suav=0, con_dist=False):
    xs = np.linspace(x0, x1, int(round((x1 - x0) / paso)) + 1); zs = np.linspace(z0, z1, int(round((z1 - z0) / paso)) + 1)
    Xg, Zg = np.meshgrid(xs, zs)
    h = alt_xz(Xg, Zg)
    if suav: h = ndimage.gaussian_filter(h, suav)
    assert not np.isnan(h).any(), 'huecos en el MDT de ' + nombre
    b = np.clip(np.round(dist_via(Xg, Zg) / 4), 0, 255) if con_dist else None
    archivo = f'alturas-{nombre}.png'
    Image.fromarray(a_rgb(h, prec, b), 'RGB').save(OUT / archivo, optimize=True)
    rasters[nombre] = {'x0': x0, 'z0': z0, 'x1': x1, 'z1': z1, 'w': Xg.shape[1], 'h': Xg.shape[0], 'archivo': archivo}
    print('alturas', nombre, Xg.shape[1], 'x', Xg.shape[0], f'{h.min():.0f}-{h.max():.0f} m', (OUT / archivo).stat().st_size // 1024, 'KB')
    return h


# el relieve del valle a 20 m (con la distancia a la vía en B) y a 40 m (el móvil); lejos, MDT25 a 250 m
raster('valle', X0, X1, Z0, Z1, 20.0, con_dist=True)
raster('valle40', X0, X1, Z0, Z1, 40.0, suav=0.3, con_dist=True)
hl = raster('lejos', *LEJOS, 250.0, 0.5, suav=0.5)
a = int(math.floor((X0 - LEJOS[0]) / 250)) + 1; b = int(math.ceil((X1 - LEJOS[0]) / 250)) - 1
c = int(math.floor((Z0 - LEJOS[2]) / 250)) + 1; d = int(math.ceil((Z1 - LEJOS[2]) / 250)) - 1
rasters['lejos']['hueco'] = [a, c, b, d]

# el relieve fino junto a la vía: teselas de 250 m a menos de 260 m de la vía, a 5 m (y a 10 m para el móvil),
# en un atlas (cada tesela, 51 × 51 muestras con los dos bordes: las vecinas comparten las muestras del borde)
NTX, NTZ = int(round((X1 - X0) / TES)), int(round((Z1 - Z0) / TES))
dist_tes = np.zeros((NTZ, NTX))
for j in range(NTZ):
    for i in range(NTX):
        sub = DIST[int(j * TES / DP):int((j + 1) * TES / DP) + 1, int(i * TES / DP):int((i + 1) * TES / DP) + 1]
        dist_tes[j, i] = sub.min()
finas = [(i, j) for j in range(NTZ) for i in range(NTX) if dist_tes[j, i] < 260]
print('teselas finas junto a la vía:', len(finas), 'de', NTX * NTZ)
atlas = {}
for nombre, paso in (('via5', 5.0), ('via10', 10.0)):
    n = int(TES / paso) + 1; cols = int(math.ceil(math.sqrt(len(finas)))); filas = int(math.ceil(len(finas) / cols))
    lienzo = np.zeros((filas * n, cols * n, 3), np.uint8)
    for k, (i, j) in enumerate(finas):
        xs = X0 + i * TES + np.arange(n) * paso; zs = Z0 + j * TES + np.arange(n) * paso
        Xg, Zg = np.meshgrid(xs, zs); hh = alt_xz(Xg, Zg)
        assert not np.isnan(hh).any()
        r0, c0 = (k // cols) * n, (k % cols) * n
        lienzo[r0:r0 + n, c0:c0 + n] = a_rgb(hh)
    archivo = f'alturas-{nombre}.png'
    Image.fromarray(lienzo, 'RGB').save(OUT / archivo, optimize=True)
    atlas[nombre] = {'paso': paso, 'n': n, 'cols': cols, 'archivo': archivo, 'w': cols * n, 'h': filas * n}
    print('atlas', nombre, lienzo.shape[1], 'x', lienzo.shape[0], (OUT / archivo).stat().st_size // 1024, 'KB')
atlas['teselas'] = [[i, j] for i, j in finas]

# ------------------------------------------------------------------ ortofotos (WMTS del PNOA)
def wmts_caja(x0, x1, z0, z1, zoom, W, Hh, nombre):
    (N, O), (S, E) = geo(x0, z0), geo(x1, z1)
    with silencio():
        return C['wmts_geo'](float(N), float(S), float(O), float(E), zoom, W, Hh, nombre)


def webp(im, nombre, q):
    im.save(OUT / nombre, quality=q, method=6)


orto = {}
WB = 2048; HB = int(round(WB * (Z1 - Z0) / (X1 - X0)))
base = wmts_caja(X0, X1, Z0, Z1, 15, WB, HB, 'pnoa-base')
webp(base, 'orto-base.webp', 62); webp(base.resize((WB // 2, HB // 2), Image.LANCZOS), 'orto-base-1024.webp', 66)
orto['base'] = {'x0': X0, 'z0': Z0, 'x1': X1, 'z1': Z1, 'archivos': {'alta': 'orto-base.webp', 'baja': 'orto-base-1024.webp'}}
NBX, NBZ = int(round((X1 - X0) / BL)), int(round((Z1 - Z0) / BL))
bloques = []
for j in range(NBZ):
    for i in range(NBX):
        bx0, bz0 = X0 + i * BL, Z0 + j * BL
        sub = DIST[int(j * BL / DP):int((j + 1) * BL / DP) + 1, int(i * BL / DP):int((i + 1) * BL / DP) + 1]
        dd = float(sub.min())
        # km de la vía más cerca del bloque
        k = int(np.argmin(np.hypot(np.clip(rx, bx0, bx0 + BL) - rx, np.clip(rz, bz0, bz0 + BL) - rz)))
        bb = {'i': i, 'j': j, 'x0': bx0, 'z0': bz0, 'x1': bx0 + BL, 'z1': bz0 + BL, 'dist': round(dd), 'km': round(float(dk[k]), 2)}
        if dd < 420:
            im = wmts_caja(bx0, bx0 + BL, bz0, bz0 + BL, 18, 768, 768, f'pnoa-b{i}-{j}')
            webp(im, f'orto-b{i}-{j}-768.webp', 64); webp(im.resize((384, 384), Image.LANCZOS), f'orto-b{i}-{j}-384.webp', 68)
            bb['archivos'] = {'alta': f'orto-b{i}-{j}-768.webp', 'baja': f'orto-b{i}-{j}-384.webp'}
        bloques.append(bb)
print('bloques con ortofoto propia:', sum(1 for b_ in bloques if 'archivos' in b_), 'de', len(bloques), f'({NBX} × {NBZ})')
orto['bloques'] = bloques; orto['nbx'] = NBX; orto['nbz'] = NBZ
lej = wmts_caja(*LEJOS, 11, 768, int(round(768 * (LEJOS[3] - LEJOS[2]) / (LEJOS[1] - LEJOS[0]))), 'pnoa-lejos')
la_ = np.asarray(lej, np.float32); ba_ = np.asarray(base, np.float32)
la_ = (la_ - la_.reshape(-1, 3).mean(0)) / (la_.reshape(-1, 3).std(0) + 1e-3) * ba_.reshape(-1, 3).std(0) + ba_.reshape(-1, 3).mean(0)
g_ = la_.mean(-1, keepdims=True); la_ = g_ + (la_ - g_) * 0.82
webp(Image.fromarray(np.clip(la_, 0, 255).astype(np.uint8)), 'orto-lejos.webp', 64)
orto['lejos'] = {'x0': LEJOS[0], 'z0': LEJOS[2], 'x1': LEJOS[1], 'z1': LEJOS[3], 'archivo': 'orto-lejos.webp'}

# ------------------------------------------------------------------ la casa y Collanzo (Catastro)
CERCA = 170.0
casa_g = VIA['casa']; cx0, cz0 = (float(v) for v in loc(casa_g['lat'], casa_g['lon']))
bp = C['poligonos'](C['wfs_bu']('BU:BuildingPart', 43.1200, -5.5705, 43.1290, -5.5600, 'bu-pueblo-BuildingPart.xml'))
bu = C['poligonos'](C['wfs_bu']('BU:Building', 43.1200, -5.5705, 43.1290, -5.5600, 'bu-pueblo-Building.xml'))
RC = casa_g['catastro']
mia = next(b_ for b_ in bu if b_['id'] == RC)
pts = [tuple(float(t) for t in loc(la, lo)) for la, lo in mia['anillos'][0]][:-1]
rc_ = C['rect_orientado'](pts)
# las caras (comprobado con la ortofoto y la foto de Turismo): la cumbrera va de noroeste a sureste, paralela a la cara
# corta del suroeste; esa cara (la de las tres columnas de ventanas, al sol en la foto) mira al río y al puente, y el
# hastial es la cara larga del noroeste (en sombra en la foto, con el remate del tejado en pendiente). En el marco de
# la casa: −z local = la cara del suroeste (ancho = lado corto), los hastiales en ±x (fondo = lado largo).
ca, sa = math.cos(rc_['ang']), math.sin(rc_['ang'])
caras = [(np.array([-sa, ca]), 'larga'), (np.array([sa, -ca]), 'larga'), (np.array([ca, sa]), 'corta'), (np.array([-ca, -sa]), 'corta')]
so = np.array([-1.0, 1.0]) / math.sqrt(2)                                      # suroeste (x este, z sur)
n_rio = max([c_ for c_ in caras if c_[1] == 'corta'], key=lambda c_: float(c_[0] @ so))[0]
n_hast = max([c_ for c_ in caras if c_[1] == 'larga'], key=lambda c_: float(c_[0] @ np.array([-0.7, -0.7])))[0]
ry = math.atan2(-n_rio[0], -n_rio[1])                                                   # el −z local mira al suroeste
suelo = alt_xz(np.array([p[0] for p in pts]), np.array([p[1] for p in pts]))
ox, oz = rc_['cx'], rc_['cz']
delante = H(ox + n_rio[0] * (rc_['lu'] / 2 + 8), oz + n_rio[1] * (rc_['lu'] / 2 + 8))
xl = np.array([math.cos(ry), -math.sin(ry)])                                           # el +x local en el mundo
lado_hast = -1 if float(n_hast @ xl) < 0 else 1
casa = {'x': round(float(ox), 2), 'z': round(float(oz), 2), 'ry': round(ry, 4), 'ancho': rc_['lv'], 'fondo': rc_['lu'],
        'suelo': round(float(suelo.min()), 2), 'sueloMax': round(float(suelo.max()), 2), 'sueloDelante': round(delante, 2),
        'cara': [round(float(n_rio[0]), 4), round(float(n_rio[1]), 4)], 'hastial': lado_hast, 'catastro': RC,
        'pisos': max(p['pisos'] or 0 for p in bp if p['id'].startswith(RC)), 'bajo': max(p['bajo'] or 0 for p in bp if p['id'].startswith(RC)),
        'rumboCara': round((math.degrees(math.atan2(n_rio[0], -n_rio[1])) + 360) % 360, 1)}
print('casa', casa)
oc_im = wmts_caja(ox - CERCA, ox + CERCA, oz - CERCA, oz + CERCA, 19, 1024, 1024, 'pnoa-casa-z19')
oc = np.asarray(oc_im, np.float32); CW = oc_im.width
a_px = lambda x, z: ((np.asarray(x) - ox + CERCA) / (2 * CERCA) * CW, (np.asarray(z) - oz + CERCA) / (2 * CERCA) * CW)
mascara = Image.new('L', (CW, CW), 0); dm = ImageDraw.Draw(mascara)
edificios = []
for b_ in bu:
    if not b_['anillos']: continue
    pp = [tuple(float(t) for t in loc(la, lo)) for la, lo in b_['anillos'][0]]
    if pp[0] == pp[-1]: pp = pp[:-1]
    if len(pp) < 3: continue
    es_mia = b_['id'] == RC
    if C['area'](pp) < 8 and not es_mia: continue
    mx, mz = np.mean(pp, 0)
    if math.hypot(mx - ox, mz - oz) > 330: continue
    if abs(mx - ox) < CERCA and abs(mz - oz) < CERCA:
        dm.polygon([tuple(map(float, a_px(x, z))) for x, z in pp], fill=255)
    if es_mia: continue
    col = np.array([140, 98, 80], np.float32)
    if abs(mx - ox) < CERCA - 10 and abs(mz - oz) < CERCA - 10:
        mk = Image.new('L', (CW, CW), 0); ImageDraw.Draw(mk).polygon([tuple(map(float, a_px(x, z))) for x, z in pp], fill=255)
        mkA = ndimage.binary_erosion(np.asarray(mk) > 0, iterations=3)
        if mkA.sum() > 30: col = np.median(oc[mkA], 0)
    pisos = max([p['pisos'] or 0 for p in bp if p['id'].startswith(b_['id'])] or [1]) or 1
    sl = alt_xz(np.array([p[0] for p in pp]), np.array([p[1] for p in pp]))
    edificios.append({'id': b_['id'], 'pisos': pisos, 'anillo': [[round(x, 2), round(z, 2)] for x, z in pp],
                      'rect': {k: float(v) for k, v in C['rect_orientado'](pp).items()}, 'suelo': round(float(sl.min()), 2), 'sueloMax': round(float(sl.max()), 2),
                      'tejado': '#%02x%02x%02x' % tuple(int(v) for v in np.clip(col, 0, 255)), 'area': round(C['area'](pp), 1)})
m = ndimage.binary_dilation(np.asarray(mascara) > 0, iterations=3)
a2 = oc.copy(); peso = (~m).astype(np.float32)
for sigma in (3, 6, 12, 24):
    num = np.stack([ndimage.gaussian_filter(a2[..., k] * peso, sigma) for k in range(3)], -1)
    den = ndimage.gaussian_filter(peso, sigma)[..., None]
    hueco = m & (den[..., 0] > 0.15)
    a2[hueco] = (num / np.maximum(den, 1e-4))[hueco]; peso = np.maximum(peso, hueco.astype(np.float32)); m = m & ~hueco
im2 = Image.fromarray(np.clip(a2, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.35))
webp(im2, 'orto-casa-1024.webp', 70); webp(im2.resize((512, 512), Image.LANCZOS), 'orto-casa-512.webp', 72)
orto['casa'] = {'x0': ox - CERCA, 'z0': oz - CERCA, 'x1': ox + CERCA, 'z1': oz + CERCA, 'archivos': {'alta': 'orto-casa-1024.webp', 'baja': 'orto-casa-512.webp'}}
print('edificios de Collanzo en 3D:', len(edificios))

# ------------------------------------------------------------------ la vía en la escena
PASO = 6.0
sk = np.arange(0, S_TOT * 1000 + PASO, PASO) / 1000; sk[-1] = S_TOT
via = [[round(float(x), 2), round(float(z), 2), round(float(np.interp(k, dk, dco)), 2), round(float(k), 4)]
       for x, z, k in zip(np.interp(sk, dk, rx), np.interp(sk, dk, rz), sk)]
tramos = DEN['tramos']
hitos = []
for h in VIA['hitos']:
    x, z = (float(v) for v in loc(h['lat'], h['lon']))
    hk = {'nombre': h['nombre'], 'km': h['km'], 'tipo': h['tipo'], 'cota': h['cota'], 'x': round(x, 1), 'z': round(z, 1), 'y': round(H(x, z), 1)}
    for k_ in ('kmFin', 'largo', 'aMetros', 'detalle', 'otrosNombres'):
        if k_ in h: hk[k_] = h[k_]
    hitos.append(hk)
# andenes y edificios de viajeros de OpenStreetMap (railway=platform y building=train_station / railway=station con
# edificio): solo los que están en OSM; las paradas sin andén en OSM no llevan andén inventado
ENT = json.loads((CACHE / 'osm-entorno.json').read_text(encoding='utf-8'))['elements']
andenes, estaciones_ed = [], []
for e in ENT:
    t = e['tags']
    if e['type'] != 'way' or 'geometry' not in e: continue
    g = [tuple(float(v) for v in loc(p['lat'], p['lon'])) for p in e['geometry']]
    dmin = float(min(np.hypot(rx - x, rz - z).min() for x, z in g))
    if dmin > 40: continue
    if t.get('railway') == 'platform':
        if len(g) > 2 and g[0] == g[-1]:        # andén dibujado como área: su eje largo
            rr = C['rect_orientado'](g[:-1]); ca_, sa_ = math.cos(rr['ang']), math.sin(rr['ang'])
            g = [(rr['cx'] - ca_ * rr['lu'] / 2, rr['cz'] - sa_ * rr['lu'] / 2), (rr['cx'] + ca_ * rr['lu'] / 2, rr['cz'] + sa_ * rr['lu'] / 2)]
        andenes.append({'osm': f"way/{e['id']}", 'nombre': t.get('name'), 'eje': [[round(x, 1), round(z, 1)] for x, z in g],
                        'y': [round(H(x, z), 1) for x, z in g]})
    elif t.get('building') in ('train_station', 'yes') and (t.get('building') == 'train_station' or t.get('railway') == 'station'):
        pp = g[:-1] if g[0] == g[-1] else g
        if len(pp) < 3: continue
        sl = alt_xz(np.array([p[0] for p in pp]), np.array([p[1] for p in pp]))
        estaciones_ed.append({'osm': f"way/{e['id']}", 'nombre': t.get('name:es') or t.get('name'), 'anillo': [[round(x, 2), round(z, 2)] for x, z in pp],
                              'rect': {k: float(v) for k, v in C['rect_orientado'](pp).items()}, 'suelo': round(float(sl.min()), 2), 'sueloMax': round(float(sl.max()), 2),
                              'pisos': int(t.get('building:levels', 2))})
# los de Collanzo que ya están en el Catastro no se repiten
estaciones_ed = [s_ for s_ in estaciones_ed if not any(math.hypot(s_['rect']['cx'] - e['rect']['cx'], s_['rect']['cz'] - e['rect']['cz']) < 8 for e in edificios)]
print('andenes de OSM junto a la vía:', len(andenes), '· edificios de viajeros de OSM:', [s_['nombre'] for s_ in estaciones_ed])
tope = VIA['tope']; tx_, tz_ = (float(v) for v in loc(tope['lat'], tope['lon']))
est = VIA['estacionCollanzo']; ex_, ez_ = (float(v) for v in loc(est['lat'], est['lon']))

# ------------------------------------------------------------------ el raíl de la cámara: detrás del tren, por km
ds = 2.0
s = np.arange(-400, S_TOT * 1000 + 200 + ds, ds)
sx = np.interp(s, dk * 1000, rx); sz = np.interp(s, dk * 1000, rz)
def rumbo_medio(a_, b_):
    v = np.array([np.interp(b_, dk * 1000, rx) - np.interp(a_, dk * 1000, rx), np.interp(b_, dk * 1000, rz) - np.interp(a_, dk * 1000, rz)]); return v / np.hypot(*v)
d_ini = rumbo_medio(0, 200); d_fin = rumbo_medio(S_TOT * 1000 - 150, S_TOT * 1000)
antes = s < 0; desp = s > S_TOT * 1000
sx[antes] = rx[0] + d_ini[0] * s[antes]; sz[antes] = rz[0] + d_ini[1] * s[antes]
sx[desp] = rx[-1] + d_fin[0] * (s[desp] - S_TOT * 1000); sz[desp] = rz[-1] + d_fin[1] * (s[desp] - S_TOT * 1000)
gs = lambda v, sig: ndimage.gaussian_filter1d(v, sig / ds, mode='nearest')
ax_, az_ = gs(sx, 45), gs(sz, 45)
ii = np.arange(len(s)); cl = lambda k: np.clip(k, 0, len(s) - 1)
dxv = ax_[cl(ii + 25)] - ax_[cl(ii - 25)]; dzv = az_[cl(ii + 25)] - az_[cl(ii - 25)]
nn = np.hypot(dxv, dzv); dxv /= nn; dzv /= nn
ATRAS, ALTO, DELANTE = 70.0, 24.0, 110.0
camx = gs(ax_ - ATRAS * dxv, 40); camz = gs(az_ - ATRAS * dzv, 40)
k_del = int(DELANTE / ds)
mirx = ax_[cl(ii + k_del)]; mirz = az_[cl(ii + k_del)]
suelo_via = np.interp(s, dk * 1000, dco); suelo_via[antes] = dco[0]; suelo_via[desp] = dco[-1]
miry = gs(suelo_via, 40)[cl(ii + k_del)] + 3
tope_m = np.full(len(s), -1e9)
for ddx, ddz in [(0, 0)] + [(25 * math.cos(t), 25 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 8, endpoint=False)]:
    tope_m = np.maximum(tope_m, alt_xz(camx + ddx, camz + ddz))
camy = np.maximum(gs(suelo_via, 50) + ALTO, tope_m + 14)
# el tren (a 8 m del suelo de la vía, en su sitio) tiene que verse: si el monte lo tapa, la cámara sube
for vuelta in range(25):
    malo = np.zeros(len(s), bool)
    for t in np.linspace(0.06, 0.9, 24):
        lx = camx + (sx - camx) * t; lz = camz + (sz - camz) * t; ly = camy + (suelo_via + 3 - camy) * t
        malo |= alt_xz(lx, lz) > ly - 1
    en_tunel = np.zeros(len(s), bool)
    for t_ in tramos:
        if t_['tipo'] == 'tunel': en_tunel |= (s >= t_['k0'] * 1000 - 30) & (s <= t_['k1'] * 1000 + 30)
    malo &= (s >= 0) & (s <= S_TOT * 1000) & ~en_tunel
    if not malo.any(): break
    camy = camy + 5 * ndimage.maximum_filter1d(malo.astype(float), 25)
print('  raíl: puntos con el tren tapado tras subir la cámara:', int(malo.sum()), '(vueltas:', vuelta + 1, ')')
camy = gs(ndimage.maximum_filter1d(camy, 25), 40)
sel = np.arange(0, len(s), 5)                                        # una muestra cada 10 m
camara = {'s0': float(s[0] / 1000), 'paso': ds * 5 / 1000,
          'pos': [[round(float(camx[k]), 1), round(float(camy[k]), 1), round(float(camz[k]), 1)] for k in sel],
          'mira': [[round(float(mirx[k]), 1), round(float(miry[k]), 1), round(float(mirz[k]), 1)] for k in sel]}
alt_cam = camy - suelo_via
print(f'  cámara sobre la vía: {np.percentile(alt_cam[(s >= 0) & (s <= S_TOT * 1000)], [0, 50, 100]).round(0)} m (mín, mediana, máx)')

# el final: el tren para en el tope, la cámara sube por encima y gira hacia el edificio azul, y baja al río delante de él
# (como la foto de Turismo: desde la orilla, la cara larga a la derecha y el hastial a la izquierda)
kF = int(np.searchsorted(s, S_TOT * 1000))
def alrededor(rumbo_desde, dist, alto, mira_alto, y0=None):
    r = math.radians(rumbo_desde); x = casa['x'] + math.sin(r) * dist; z = casa['z'] - math.cos(r) * dist
    yb = casa['suelo'] if y0 is None else y0
    return [round(x, 1), round(yb + alto, 1), round(z, 1)], [round(casa['x'], 1), round(casa['suelo'] + mira_alto, 1), round(casa['z'], 1)]
rc = casa['rumboCara']
# la foto está hecha desde la orilla, mirando a la esquina del hastial: rumbo desde la casa un poco hacia el lado del hastial
rumbo_foto = rc + (-28 if casa['hastial'] < 0 else 28)
final = []
final.append({'t': 0.0, 'pos': camara['pos'][int(kF / 5)], 'mira': camara['mira'][int(kF / 5)]})
p1 = [round(tx_ - 40 * d_fin[0], 1), round(float(dco[-1]) + 55, 1), round(tz_ - 40 * d_fin[1], 1)]
final.append({'t': 0.35, 'pos': p1, 'mira': [round(casa['x'], 1), round(casa['suelo'] + 8, 1), round(casa['z'], 1)]})
pos_a, mira_a = alrededor(rumbo_foto, 95, 30, 9); final.append({'t': 0.7, 'pos': pos_a, 'mira': mira_a})
# la orilla: un punto a ~46 m en el rumbo de la foto, a 2,5 m del suelo (el MDT en la orilla)
r_ = math.radians(rumbo_foto); xo, zo = casa['x'] + math.sin(r_) * 46, casa['z'] - math.cos(r_) * 46
yo = H(xo, zo)
final.append({'t': 1.0, 'pos': [round(xo, 1), round(yo + 2.5, 1), round(zo, 1)], 'mira': [round(casa['x'], 1), round(casa['suelo'] + 8.5, 1), round(casa['z'], 1)]})
print('  final: orilla a', round(math.hypot(xo - casa['x'], zo - casa['z'])), 'm de la casa, rumbo', round(rumbo_foto), '°, suelo', round(yo, 1), 'm (casa', casa['suelo'], ')')
# ninguna cámara del final dentro de un edificio
def dentro_pol(x, z, an):
    c_ = False
    for i in range(len(an)):
        (x1, z1), (x2, z2) = an[i], an[i - 1]
        if (z1 > z) != (z2 > z) and x < (x2 - x1) * (z - z1) / (z2 - z1) + x1: c_ = not c_
    return c_
for v in final:
    assert not any(dentro_pol(v['pos'][0], v['pos'][2], e['anillo']) for e in edificios), ('cámara dentro de un edificio', v)

# ------------------------------------------------------------------ el mapa del plan B: ortofoto + sombreado del relieve
MX0, MX1 = math.floor((rx.min() - 600) / 250) * 250, math.ceil((rx.max() + 600) / 250) * 250
MZ0, MZ1 = math.floor((rz.min() - 700) / 250) * 250, math.ceil((rz.max() + 700) / 250) * 250
MW = 1600; MH = int(round(MW * (MZ1 - MZ0) / (MX1 - MX0)))
mapa = np.asarray(wmts_caja(MX0, MX1, MZ0, MZ1, 16, MW, MH, 'pnoa-mapa'), np.float32) / 255
xs = np.linspace(MX0, MX1, MW); zs = np.linspace(MZ0, MZ1, MH); Xg, Zg = np.meshgrid(xs, zs)
hm = ndimage.gaussian_filter(alt_xz(Xg, Zg), 1.0)
pz_, px_ = np.gradient(hm, (MZ1 - MZ0) / MH, (MX1 - MX0) / MW)
az_l, al_l = math.radians(315), math.radians(40)
nxm, nym, nzm = -px_, np.ones_like(hm), -pz_; nl = np.sqrt(nxm ** 2 + nym ** 2 + nzm ** 2)
lx, ly, lz = math.sin(az_l) * math.cos(al_l), math.sin(al_l), -math.cos(az_l) * math.cos(al_l)
som = np.clip((nxm * lx + nym * ly + nzm * lz) / nl, 0, 1)[..., None]
gris = mapa.mean(-1, keepdims=True); mapa = gris + (mapa - gris) * 0.5
mapa = np.clip(mapa * (0.36 + 0.86 * som) * 0.8, 0, 1)
im_m = Image.fromarray((mapa * 255).astype(np.uint8))
webp(im_m, 'mapa-via.webp', 72); webp(im_m.resize((MW // 2, MH // 2), Image.LANCZOS), 'mapa-via-800.webp', 74)
mapa_meta = {'x0': MX0, 'z0': MZ0, 'x1': MX1, 'z1': MZ1, 'w': MW, 'h': MH, 'archivos': {'alta': 'mapa-via.webp', 'baja': 'mapa-via-800.webp'}}
print('mapa del plan B:', MW, 'x', MH, (OUT / 'mapa-via.webp').stat().st_size // 1024, 'KB')

escena = {
    'caja': {'x0': X0, 'z0': Z0, 'x1': X1, 'z1': Z1}, 'tesela': TES, 'kx': round(KX, 2), 'kz': KZ, 'lat': LAT0, 'lon': LON0,
    'casa': casa, 'tope': {'x': round(tx_, 1), 'z': round(tz_, 1), 'y': round(float(dco[-1]), 1)}, 'estacion': {'x': round(ex_, 1), 'z': round(ez_, 1)},
    'kmTotal': VIA['kmTotal'], 'kmFinal': S_TOT, 'rasters': rasters, 'atlas': atlas, 'orto': orto, 'edificios': edificios, 'mapa': mapa_meta,
    'via': via, 'tramos': tramos, 'hitos': hitos, 'andenes': andenes, 'estacionesEd': estaciones_ed, 'camara': camara, 'final': final,
    'fuente': 'scripts/lugar-datos.py (agente Lugar 3D)', 'fecha': time.strftime('%Y-%m-%d'),
}
(DATA / 'lugar-escena.json').write_text(json.dumps(escena, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('escrito data/lugar-escena.json', (DATA / 'lugar-escena.json').stat().st_size // 1024, 'KB')
tot = sum(f.stat().st_size for f in OUT.iterdir())
print('img/lugar/:', len(list(OUT.iterdir())), 'ficheros ·', tot // 1024, 'KB')

if len(sys.argv) > 1:          # comprobación (no va a la web): la ortofoto de la casa con su rectángulo, la cara del río y las cámaras
    dst = pathlib.Path(sys.argv[1]); o = orto['casa']
    im = Image.open(OUT / o['archivos']['alta']).convert('RGB'); dr = ImageDraw.Draw(im)
    px = lambda x, z: ((x - o['x0']) / (o['x1'] - o['x0']) * im.width, (z - o['z0']) / (o['z1'] - o['z0']) * im.height)
    ry_ = casa['ry']; ux, uz = math.cos(ry_), -math.sin(ry_); vx, vz = math.sin(ry_), math.cos(ry_)
    w2, d2 = casa['ancho'] / 2, casa['fondo'] / 2
    q = [px(casa['x'] + ux * a_ + vx * b_, casa['z'] + uz * a_ + vz * b_) for a_, b_ in ((-w2, -d2), (w2, -d2), (w2, d2), (-w2, d2), (-w2, -d2))]
    dr.line(q, fill=(255, 60, 60), width=3); dr.line(q[:2], fill=(0, 255, 255), width=5)
    hx = casa['hastial'] * w2; hp = px(casa['x'] + ux * hx, casa['z'] + uz * hx); dr.ellipse((hp[0] - 7, hp[1] - 7, hp[0] + 7, hp[1] + 7), fill=(255, 0, 255))
    for v in final:
        x, y = px(v['pos'][0], v['pos'][2]); dr.ellipse((x - 6, y - 6, x + 6, y + 6), outline=(255, 255, 0), width=3)
    tp = px(tx_, tz_); dr.rectangle((tp[0] - 5, tp[1] - 5, tp[0] + 5, tp[1] + 5), outline=(255, 128, 0), width=3)
    im.save(dst / 'comp-casa.jpg', quality=88)
    print('comprobación en', dst)
