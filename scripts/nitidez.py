# Nitidez real de sus fotos (memoria «portada nítida»): detalle fino a escala completa frente al de la mitad.
# Cociente ≲ 0,5 = foto ampliada o blanda (no aguanta grande). Escribe ref/raw/nitidez.json.
#   python -I -X utf8 scripts/nitidez.py
import json
from pathlib import Path
import numpy as np, cv2

RAIZ = Path(__file__).resolve().parent.parent
WEB = RAIZ / 'ref/origen/web'
def energia(g):
    return float(np.mean(np.abs(cv2.Laplacian(g, cv2.CV_32F, ksize=1))))
filas = []
for f in sorted(list(WEB.glob('*.jpg')) + list(WEB.glob('*.jpeg'))):
    if 'tonos-logo' in f.name or f.name == 'logo_estacion.jpg':
        continue
    g = cv2.imread(str(f), cv2.IMREAD_GRAYSCALE).astype(np.float32)
    h, w = g.shape
    e1 = energia(g); e2 = energia(cv2.resize(g, (w // 2, h // 2), interpolation=cv2.INTER_AREA))
    zonas = []
    for i in range(3):
        for j in range(3):
            z = g[i * h // 3:(i + 1) * h // 3, j * w // 3:(j + 1) * w // 3]
            zonas.append(energia(z) / max(1e-6, energia(cv2.resize(z, (z.shape[1] // 2, z.shape[0] // 2), interpolation=cv2.INTER_AREA))))
    filas.append({'foto': f.name, 'ancho': w, 'alto': h, 'cociente': round(e1 / e2, 3), 'zona_min': round(min(zonas), 3), 'zona_max': round(max(zonas), 3)})
filas.sort(key=lambda x: -x['cociente'])
for r in filas:
    print(f"{r['foto']:28} {r['ancho']:>5}x{r['alto']:<5} cociente {r['cociente']:.3f}  zonas {r['zona_min']:.2f}-{r['zona_max']:.2f}")
(RAIZ / 'ref/raw/nitidez.json').write_text(json.dumps(filas, indent=1), encoding='utf-8')
