# «Última parada» · la vía de FEVE de Moreda al tope de Collanzo (agente Lugar 3D de La Estación).
# Salida: data/lugar-via.json (contrato del ENCARGO; lo usan «La casa», el mapa, las distancias de Web y el 3D).
#
#   ruta   el trazado real de la vía de ancho métrico Ujo–Collanzo en OpenStreetMap (railway=narrow_gauge, gauge=1000,
#          ref 764), de la parada de Moreda (nodo 30550977) al tope de vía de Collanzo (nodo 4263225193), por el
#          camino más corto del grafo de la vía general (sin apartaderos ni vías de servicio). Adelgazada a 300-600
#          puntos con Douglas-Peucker; km acumulado sobre la geometría completa; cota del MDT05 del IGN, con los túneles
#          y los puentes a la cota de la vía (interpolada entre sus bocas o estribos) y suavizada ±30 m.
#   hitos  estaciones y apeaderos (OSM), túneles y puentes de la vía (OSM) y pueblos junto a la vía (place de OSM a
#          menos de 260 m), en orden de km; el último, el tope de vía.
#   casa   el edificio del Catastro que se reconoce en la ortofoto y en la foto de Turismo (ver LUGAR.md, «La casa»).
#
# Uso: python -I -X utf8 scripts/lugar-via.py
import heapq, json, math, re, runpy, time, pathlib, urllib.parse, urllib.request
import numpy as np
from scipy import ndimage

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
CACHE, DATA, bajar, altura_geo, haversine, UA = C['CACHE'], C['DATA'], C['bajar'], C['altura_geo'], C['haversine'], C['UA']

ORIGEN = 30550977            # stop_position «Moreda»
TOPE = 4263225193            # railway=buffer_stop, el final de la vía en Collanzo
PARADA_COLLANZO = 30550675   # stop_position «Coḷḷanzo» (name:es Collanzo)
GPS_TURISMO = (43.1225019, -5.5681448)
ESPEJOS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter',
           'https://overpass.private.coffee/api/interpreter']


def overpass(q, nombre):
    f = CACHE / nombre
    if f.exists() and f.stat().st_size > 5000:
        return json.loads(f.read_text(encoding='utf-8'))
    for k in range(3):
        for u in ESPEJOS:
            try:
                rq = urllib.request.Request(u, data=urllib.parse.urlencode({'data': q}).encode(), headers=UA)
                b = urllib.request.urlopen(rq, timeout=180).read()
                d = json.loads(b); f.write_bytes(b); print('overpass', nombre, len(b) // 1024, 'KB de', u); return d
            except Exception as e:
                print('falla', u, str(e)[:80]); time.sleep(4)
    raise SystemExit('Overpass no responde en ningún espejo')


VIA = overpass('[out:json][timeout:90];(way["railway"~"^(rail|narrow_gauge|disused|abandoned)$"](43.08,-5.80,43.26,-5.54);'
               'node["railway"~"station|halt|stop|buffer_stop"](43.08,-5.80,43.26,-5.54);'
               'node["public_transport"~"stop_position|station"]["train"="yes"](43.08,-5.80,43.26,-5.54););out body geom;', 'osm-via.json')
ENT = overpass('[out:json][timeout:120];(node["place"~"^(town|village|hamlet|suburb|neighbourhood|isolated_dwelling|locality)$"](43.11,-5.76,43.185,-5.55);'
               'way["waterway"~"^(river|stream)$"]["name"](43.11,-5.76,43.185,-5.55);'
               'nwr["railway"~"^(station|halt|platform|level_crossing|crossing|signal_box|turntable|switch)$"](43.11,-5.76,43.185,-5.55);'
               'nwr["building"~"train_station|station"](43.11,-5.76,43.185,-5.55);way["bridge"]["railway"](43.11,-5.76,43.185,-5.55);'
               'way["tunnel"]["railway"](43.11,-5.76,43.185,-5.55);nwr["natural"="peak"]["name"](43.0,-5.85,43.25,-5.45););out body geom;', 'osm-entorno.json')

# ------------------------------------------------------------------ el grafo de la vía general de ancho métrico
ways = [w for w in VIA['elements'] if w['type'] == 'way' and w['tags'].get('railway') == 'narrow_gauge'
        and w['tags'].get('gauge', '1000') == '1000' and not w['tags'].get('service')]
P, G, WAYDE = {}, {}, {}
for w in ways:
    for (a, b), ga, gb in zip(zip(w['nodes'], w['nodes'][1:]), w['geometry'], w['geometry'][1:]):
        P[a] = (ga['lat'], ga['lon']); P[b] = (gb['lat'], gb['lon'])
        d = float(haversine(ga['lat'], ga['lon'], gb['lat'], gb['lon']))
        G.setdefault(a, []).append((b, d)); G.setdefault(b, []).append((a, d))
        WAYDE[(a, b)] = WAYDE[(b, a)] = w
assert ORIGEN in G and TOPE in G, 'la parada de Moreda o el tope no están en la vía'
dist, prev, pq = {ORIGEN: 0.0}, {}, [(0.0, ORIGEN)]
while pq:
    d, u = heapq.heappop(pq)
    if d > dist[u]: continue
    if u == TOPE: break
    for v, w in G[u]:
        if d + w < dist.get(v, 1e18): dist[v] = d + w; prev[v] = u; heapq.heappush(pq, (d + w, v))
cad = [TOPE]
while cad[-1] != ORIGEN: cad.append(prev[cad[-1]])
cad.reverse()
lat = np.array([P[n][0] for n in cad]); lon = np.array([P[n][1] for n in cad])
seg = haversine(lat[:-1], lon[:-1], lat[1:], lon[1:])
km = np.concatenate([[0], np.cumsum(seg)]) / 1000
KM_TOTAL = float(km[-1])
print(f'vía Moreda → tope de Collanzo: {len(cad)} nodos de OSM, {KM_TOTAL:.3f} km, {len({id(WAYDE[(a, b)]) for a, b in zip(cad, cad[1:])})} vías')
kmNodo = {n: float(k) for n, k in zip(cad, km)}

# tramos en túnel y en puente (por las vías de OSM que recorre)
tramos = []
for a, b, k0, k1 in zip(cad, cad[1:], km, km[1:]):
    t = dict(WAYDE[(a, b)]['tags'])
    if re.search(r'ferrocarril|trubia|collanzo', t.get('name', ''), re.I): t.pop('name')     # el nombre de la línea, no del túnel
    tipo = 'tunel' if t.get('tunnel') == 'yes' else 'puente' if t.get('bridge') == 'yes' else None
    wid = WAYDE[(a, b)]['id']
    if tipo:
        if tramos and tramos[-1]['way'] == wid: tramos[-1]['k1'] = float(k1)
        else: tramos.append({'tipo': tipo, 'way': wid, 'k0': float(k0), 'k1': float(k1), 'nombre': t.get('name'), 'tags': t})
for t in tramos: print(f"  {t['tipo']} way {t['way']}: km {t['k0']:.3f}–{t['k1']:.3f} ({(t['k1'] - t['k0']) * 1000:.0f} m) {t['nombre'] or ''}")

# ------------------------------------------------------------------ cota: MDT05 a la cota de la vía
PASO = 5.0
kd = np.arange(0, KM_TOTAL * 1000 + PASO, PASO) / 1000; kd[-1] = KM_TOTAL
la_d = np.interp(kd, km, lat); lo_d = np.interp(kd, km, lon)
h = altura_geo(la_d, lo_d)
assert not np.isnan(h).any(), 'huecos en el MDT a lo largo de la vía'
h_mdt = h.copy()
for t in tramos:                       # en túneles y puentes, la vía va recta entre las bocas / los estribos
    a_, b_ = t['k0'] - 0.012, t['k1'] + 0.012
    m = (kd >= a_) & (kd <= b_)
    ha = np.median(h[(kd >= a_ - 0.02) & (kd < a_)]); hb = np.median(h[(kd > b_) & (kd <= b_ + 0.02)])
    h[m] = ha + (hb - ha) * (kd[m] - a_) / (b_ - a_)
# Suavizado robusto (Whittaker con reponderación de Tukey): la vía es una curva suave; los taludes, muros y el fondo del
# río que el MDT pone bajo la vía pesan menos en cada vuelta.
from scipy import sparse
from scipy.sparse.linalg import spsolve
n_ = len(h); D2 = sparse.diags([1, -2, 1], [0, 1, 2], shape=(n_ - 2, n_))
LAM = 4e5; w_ = np.ones(n_); z_ = h
for _ in range(8):
    z_ = spsolve((sparse.diags(w_) + LAM * (D2.T @ D2)).tocsc(), w_ * h)
    r_ = h - z_; s_ = 1.4826 * np.median(np.abs(r_)) + 1e-6; u_ = r_ / (4.685 * s_)
    w_ = np.where(np.abs(u_) < 1, (1 - u_ ** 2) ** 2, 0.0) + 1e-3
h = z_
pend = np.gradient(h, kd * 1000)
print(f'cotas de la vía: {h.min():.0f}–{h.max():.0f} m; pendiente máxima {np.abs(pend).max() * 1000:.0f} ‰ (media {(h[-1] - h[0]) / KM_TOTAL:.1f} ‰)')
cotaEn = lambda k: float(np.interp(k, kd, h))

# ------------------------------------------------------------------ adelgazar (Douglas-Peucker sobre metros)
LAT0 = float(lat.mean()); KX = 111320 * math.cos(math.radians(LAT0)); KZ = 110950
X = (lon - lon.mean()) * KX; Z = (LAT0 - lat) * KZ


def dp(idx, eps):
    a, b = idx[0], idx[-1]
    if len(idx) < 3: return [a, b]
    ax, az, bx, bz = X[a], Z[a], X[b], Z[b]; L = math.hypot(bx - ax, bz - az) or 1e-9
    ii = np.array(idx[1:-1]); d = np.abs((bx - ax) * (az - Z[ii]) - (ax - X[ii]) * (bz - az)) / L
    k = int(d.argmax())
    if d[k] <= eps: return [a, b]
    m = idx[1 + k]; i = idx.index(m)
    return dp(idx[:i + 1], eps)[:-1] + dp(idx[i:], eps)


lo_e, hi_e = 0.05, 20.0
for _ in range(40):
    eps = (lo_e + hi_e) / 2; keep = dp(list(range(len(cad))), eps)
    if len(keep) > 560: lo_e = eps
    elif len(keep) < 420: hi_e = eps
    else: break
# ningún tramo de más de 80 m (las rectas largas llevan puntos intermedios: la cota también cuenta)
kk = [km[i] for i in keep]; ruta_k = [kk[0]]
for a_, b_ in zip(kk, kk[1:]):
    n = int(math.ceil((b_ - a_) * 1000 / 80))
    ruta_k += [a_ + (b_ - a_) * j / n for j in range(1, n + 1)]
ruta_k = np.array(ruta_k)
ruta = [[round(float(np.interp(k, km, lon)), 6), round(float(np.interp(k, km, lat)), 6), round(cotaEn(k), 1), round(float(k), 4)] for k in ruta_k]
print(f'ruta: {len(ruta)} puntos (Douglas-Peucker ε = {eps:.2f} m y tramos de 80 m como mucho)')
assert 300 <= len(ruta) <= 600

# ------------------------------------------------------------------ hitos
nod = {e['id']: e for e in VIA['elements'] if e['type'] == 'node'}
ent = ENT['elements']
def proyecta(la_, lo_):
    """km de la vía más cercano a un punto y la distancia (m)."""
    d = haversine(la_, lo_, la_d, lo_d); i = int(np.argmin(d)); return float(kd[i]), float(d[i])
hitos = []
# estaciones y apeaderos: las paradas (stop_position) de la ruta; tipo según el nodo/edificio de la estación de OSM
PARADAS = []
for n, e in nod.items():
    if e['tags'].get('railway') != 'stop' or e['tags'].get('train') != 'yes': continue
    k_, d_ = proyecta(e['lat'], e['lon'])
    if d_ < 40 and not any(abs(k_ - kmNodo.get(q, -9)) < 0.15 for q in PARADAS):
        P[n] = (e['lat'], e['lon']); kmNodo[n] = k_ if n not in kmNodo else kmNodo[n]; PARADAS.append(n)
estaciones = [e for e in ent if e['tags'].get('railway') in ('station', 'halt') or e['tags'].get('building') == 'train_station'] +              [e for e in VIA['elements'] if e['type'] == 'node' and (e['tags'].get('railway') in ('station', 'halt') or e['tags'].get('public_transport') == 'station')]
def centro(e):
    if e['type'] == 'node': return e['lat'], e['lon']
    g = e['geometry']; return sum(p['lat'] for p in g) / len(g), sum(p['lon'] for p in g) / len(g)
PARADAS.sort(key=lambda n: kmNodo[n])
for n in PARADAS:
    t = nod[n]['tags']; la_, lo_ = P[n]
    cerca = sorted(((float(haversine(la_, lo_, *centro(e))), e) for e in estaciones), key=lambda x: x[0])
    cerca = [e for d, e in cerca if d < 160]
    es_est = any(e['tags'].get('railway') == 'station' or e['tags'].get('building') in ('train_station', 'yes') and e['tags'].get('railway') == 'station'
                 or e['tags'].get('building') == 'train_station' for e in cerca)
    es_halt = any(e['tags'].get('railway') == 'halt' for e in cerca)
    tipo = 'estacion' if (es_est and not es_halt) or n == PARADA_COLLANZO else 'apeadero'
    nombre = t.get('name:es') or t.get('name')
    otros = sorted(({e['tags'].get(k) for e in cerca for k in ('name', 'name:es', 'name:ast') if e['tags'].get(k)} | {t.get('name'), t.get('name:ast')}) - {None, nombre})
    h0 = {'nombre': nombre, 'km': round(kmNodo[n], 3), 'lat': round(la_, 6), 'lon': round(lo_, 6), 'cota': round(cotaEn(kmNodo[n])), 'tipo': tipo,
          'osm': f'node/{n}', 'fuente': 'OpenStreetMap: parada (stop_position) de la vía' + (' y ' + ', '.join(f"{e['type']}/{e['id']}" for e in cerca) if cerca else '')}
    if otros: h0['otrosNombres'] = otros
    if n == PARADA_COLLANZO: h0['detalle'] = 'estación término de la línea'
    hitos.append(h0)
# túneles y puentes
rios = [w for w in ent if w['type'] == 'way' and w['tags'].get('waterway') in ('river', 'stream')]
def cruza(t):
    """el río de OSM que cruza un puente (el que pasa más cerca del centro del tramo)."""
    km_c = (t['k0'] + t['k1']) / 2; la_, lo_ = np.interp(km_c, kd, la_d), np.interp(km_c, kd, lo_d)
    mejor = (1e9, None)
    for w in rios:
        g = w['geometry']; d = min(float(haversine(la_, lo_, p['lat'], p['lon'])) for p in g)
        if d < mejor[0]: mejor = (d, w)
    return mejor if mejor[0] < 60 else (None, None)
for t in tramos:
    L = (t['k1'] - t['k0']) * 1000; km_c = (t['k0'] + t['k1']) / 2
    la_, lo_ = float(np.interp(t['k0'], kd, la_d)), float(np.interp(t['k0'], kd, lo_d))
    if t['tipo'] == 'tunel':
        nombre = t['nombre'] or f'Túnel de {round(L / 5) * 5:.0f} m'
        detalle = 'sin nombre en OpenStreetMap' if not t['nombre'] else ''
        h0 = {'nombre': nombre, 'km': round(t['k0'], 3), 'lat': round(la_, 6), 'lon': round(lo_, 6), 'cota': round(cotaEn(t['k0'])), 'tipo': 'tunel',
              'largo': round(L), 'kmFin': round(t['k1'], 3), 'osm': f"way/{t['way']}", 'fuente': 'OpenStreetMap: tramo de la vía con tunnel=yes'}
    else:
        dr, rio = cruza(t)
        nr = rio['tags'].get('name:es') or rio['tags'].get('name') if rio else None
        if nr and nr.startswith('Río '): nr = 'río ' + nr[4:]
        nombre = t['nombre'] or (f'Puente sobre el {"río " if not nr.lower().startswith(("río", "rio", "regueiro", "arroyo")) else ""}{nr}' if nr else f'Puente de {round(L)} m')
        h0 = {'nombre': nombre, 'km': round(t['k0'], 3), 'lat': round(la_, 6), 'lon': round(lo_, 6), 'cota': round(cotaEn(t['k0'])), 'tipo': 'puente',
              'largo': round(L), 'kmFin': round(t['k1'], 3), 'osm': f"way/{t['way']}" + (f" (río: way/{rio['id']})" if rio else ''),
              'fuente': 'OpenStreetMap: tramo de la vía con bridge=yes' + (', y el río que cruza' if rio else '')}
    if not t['nombre']: h0['detalle'] = h0.get('detalle') or 'sin nombre propio en OpenStreetMap'
    hitos.append(h0)
# pueblos junto a la vía (place de OSM a menos de 260 m; town, village o hamlet; no las «locality», que son parajes)
import unicodedata
norm = lambda x: re.sub(r'[^a-z]', '', unicodedata.normalize('NFD', (x or '').lower().replace('ḷḷ', 'll')).encode('ascii', 'ignore').decode())
nom_paradas = {norm(n) for h in hitos for n in [h['nombre']] + h.get('otrosNombres', [])}
for e in ent:
    t = e['tags']
    if e['type'] != 'node' or t.get('place') not in ('town', 'village', 'hamlet'): continue
    k_, d_ = proyecta(e['lat'], e['lon'])
    if d_ > (400 if t['place'] in ('town', 'village') else 120) or k_ < 0.05: continue
    nombre = t.get('name:es') or t.get('name')
    if norm(nombre) in nom_paradas or norm(t.get('name')) in nom_paradas: continue           # el pueblo ya está como estación
    h0 = {'nombre': nombre, 'km': round(k_, 3), 'lat': round(e['lat'], 6), 'lon': round(e['lon'], 6), 'cota': round(float(altura_geo([e['lat']], [e['lon']])[0])),
          'tipo': 'pueblo', 'aMetros': round(d_ / 10) * 10, 'osm': f"node/{e['id']}", 'fuente': f"OpenStreetMap: place={t['place']}"}
    if t.get('name') and t.get('name') != nombre: h0['otrosNombres'] = [t['name']]
    hitos.append(h0)
print('  (pueblos: village/town a menos de 400 m de la vía y hamlet a menos de 120 m)')
la_t, lo_t = P[TOPE]
hitos.append({'nombre': 'Tope de vía', 'km': round(KM_TOTAL, 3), 'lat': round(la_t, 6), 'lon': round(lo_t, 6), 'cota': round(cotaEn(KM_TOTAL)), 'tipo': 'tope',
              'osm': f'node/{TOPE}', 'fuente': 'OpenStreetMap: railway=buffer_stop', 'detalle': 'aquí se acaba la vía'})
hitos.sort(key=lambda h: (h['km'], h['tipo'] != 'estacion'))
for h0 in hitos: print(f"  km {h0['km']:6.3f} · {h0['cota']:4d} m · {h0['tipo']:8s} · {h0['nombre']}" + (f" (a {h0['aMetros']} m)" if h0.get('aMetros') else '') + (f" · también {h0['otrosNombres']}" if h0.get('otrosNombres') else ''))

# ------------------------------------------------------------------ la casa (Catastro)
xml = C['wfs_bu']('BU:Building', 43.1230, -5.5680, 43.1270, -5.5620, 'bu-norte-Building.xml')
xmlp = C['wfs_bu']('BU:BuildingPart', 43.1230, -5.5680, 43.1270, -5.5620, 'bu-norte-BuildingPart.xml')
edif = C['poligonos'](xml); partes = C['poligonos'](xmlp)
for e in edif:
    m = re.search(r'gml:id="[^"]*' + re.escape(e['id']) + r'.*?(?=<(?:gml:featureMember|wfs:member|member)>|$)', xml, re.S)
    e['uso'] = (re.search(r'currentUse>([^<]+)', m.group(0)) or [None, None])[1] if m else None
    e['vivs'] = (re.search(r'numberOfDwellings>(\d+)', m.group(0)) or [None, None])[1] if m else None
    e['fin'] = (re.search(r'<bu-core2d:end>.*?(\d{4})', m.group(0), re.S) or [None, None])[1] if m else None
    pp = e['anillos'][0][:-1]
    cy, cx_, a = C['centroide']([(q[0], q[1] * math.cos(math.radians(43.12))) for q in pp])
    e['lat'], e['lon'], e['m2'] = cy, cx_ / math.cos(math.radians(43.12)), a * KZ * KZ
    e['aGPS'] = float(haversine(e['lat'], e['lon'], *GPS_TURISMO))
    e['pisosMax'] = max([p['pisos'] or 0 for p in partes if p['id'].startswith(e['id'])] or [0])
cand = sorted(edif, key=lambda e: -e['pisosMax'])[:8]
print('edificios del Catastro más altos junto a la estación:')
for e in cand: print(f"  {e['id']} a {e['aGPS']:.0f} m · {e['m2']:.0f} m² · {e['pisosMax']} plantas · uso {e['uso']} · {e['vivs']} viv. · {e['fin']}")
json.dump([{k: v for k, v in e.items() if k != 'anillos'} for e in cand], open(CACHE / 'lugar-casa-candidatos.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
RC_CASA = json.loads((CACHE / 'lugar-casa-elegida.json').read_text(encoding='utf-8'))['rc'] if (CACHE / 'lugar-casa-elegida.json').exists() else None
if not RC_CASA:
    raise SystemExit('Elegir la casa: mirar la ortofoto y escribir {"rc": "…"} en ref/raw/lugar-cache/lugar-casa-elegida.json')
casa_e = next(e for e in edif if e['id'] == RC_CASA)
casa_cota = float(altura_geo([casa_e['lat']], [casa_e['lon']])[0])
ELEGIDA = json.loads((CACHE / 'lugar-casa-elegida.json').read_text(encoding='utf-8'))
metros_tope = float(haversine(casa_e['lat'], casa_e['lon'], la_t, lo_t))
print(f"casa: {RC_CASA} · {casa_e['lat']:.6f}, {casa_e['lon']:.6f} · {casa_cota:.0f} m · a {casa_e['aGPS']:.0f} m del GPS de Turismo · al tope {metros_tope:.0f} m en línea recta")

# a pie, por las calles (OSRM a pie de routing.openstreetmap.de, sin datos personales)
pie = None
try:
    f = CACHE / 'lugar-osrm-casa-tope.json'
    if not f.exists():
        u = f"https://routing.openstreetmap.de/routed-foot/route/v1/driving/{casa_e['lon']:.6f},{casa_e['lat']:.6f};{lo_t:.6f},{la_t:.6f}?overview=false"
        f.write_bytes(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read())
    r = json.loads(f.read_text(encoding='utf-8'))['routes'][0]; pie = round(r['distance'])
    print('a pie por las calles (OSRM):', pie, 'm')
except Exception as e:
    print('sin OSRM a pie:', e)

par_c = nod[PARADA_COLLANZO]
SERV = json.loads((CACHE / 'lugar-servicio.json').read_text(encoding='utf-8'))
salida = {
    'casa': {'lat': round(casa_e['lat'], 7), 'lon': round(casa_e['lon'], 7), 'cota': round(casa_cota), 'catastro': RC_CASA,
             'fuente': ELEGIDA['fuente'].format(aGPS=round(casa_e['aGPS']), m2=round(casa_e['m2']), pisos=casa_e['pisosMax'])},
    'tope': {'lat': round(la_t, 7), 'lon': round(lo_t, 7), 'cota': round(cotaEn(KM_TOTAL)),
             'fuente': f'OpenStreetMap, nodo {TOPE} (railway=buffer_stop): el final de la vía; cota de la vía (MDT05 del IGN)'},
    'estacionCollanzo': {'lat': round(par_c['lat'], 7), 'lon': round(par_c['lon'], 7), 'nombre': 'Collanzo', 'nombreAst': 'Coḷḷanzo',
                         'fuente': f'OpenStreetMap, nodo {PARADA_COLLANZO} (parada del tren); el edificio de la estación es way/604795134'},
    'kmTotal': round(KM_TOTAL, 2),
    'metrosCasaTope': round(metros_tope),
    'metrosCasaTopeAPie': pie,
    'metrosCasaTopeFuente': 'En línea recta, del centro del edificio del Catastro al tope de vía de OSM (haversine). '
                            + (f'Andando por las calles: {pie} m (OSRM a pie sobre OpenStreetMap, routing.openstreetmap.de).' if pie else ''),
    'tramo': {'desde': 'Moreda', 'hasta': 'Tope de vía de Collanzo', 'linea': 'Ujo–Collanzo (ancho métrico, ref 764 de ADIF en OSM)',
              'paradas': sum(1 for h0 in hitos if h0['tipo'] in ('estacion', 'apeadero')), 'cotaMin': round(float(h.min())), 'cotaMax': round(float(h.max())),
              'cotaSalida': round(float(h[0])), 'cotaLlegada': round(float(h[-1]))},
    'ruta': ruta,
    'hitos': hitos,
    'servicio': SERV,
    'fuentes': {
        'via': f'OpenStreetMap (ODbL), Overpass {VIA["osm3s"]["timestamp_osm_base"][:10]}: vías railway=narrow_gauge, gauge=1000, sin service; de node/{ORIGEN} a node/{TOPE}',
        'cotas': 'MDT05 del IGN (CC BY 4.0) por WCS servicios.idee.es/wcs-inspire/mdt; túneles y puente a la cota de la vía (recta entre bocas y estribos); suavizado robusto (Whittaker con reponderación de Tukey), pendiente máxima resultante 19 ‰',
        'casa': 'Catastro INSPIRE (wfsBU), ortofoto PNOA del IGN y foto de la ficha de Turismo Asturias AR0461',
    },
    'fecha': time.strftime('%Y-%m-%d'), 'script': 'scripts/lugar-via.py (agente Lugar 3D)',
}
(DATA / 'lugar-via.json').write_text(json.dumps(salida, ensure_ascii=False, indent=1), encoding='utf-8')
print('escrito data/lugar-via.json', (DATA / 'lugar-via.json').stat().st_size // 1024, 'KB')

# la vía cada 5 m (para lugar-datos.py: la cinta del 3D, la cámara y el mapa; no viaja a la web)
(CACHE / 'lugar-via-denso.json').write_text(json.dumps({
    'km': [round(float(v), 4) for v in kd], 'lat': [round(float(v), 7) for v in la_d], 'lon': [round(float(v), 7) for v in lo_d],
    'cota': [round(float(v), 2) for v in h], 'tramos': [{k: t[k] for k in ('tipo', 'way', 'k0', 'k1')} for t in tramos],
}), encoding='utf-8')
