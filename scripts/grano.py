# La textura de papel propia (no la de sus dibujos): motas y rayitas horizontales, como de papel recortado impreso.
#   python -I -X utf8 scripts/grano.py → img/grano-claro.png (motas claras, para las capas de color) e
#                                        img/grano-oscuro.png (motas oscuras, muy flojas, para el papel claro)
# Tesela de 384 px que se repite sin costura (ruido periódico: se calcula en un toro). Semilla fija.
from pathlib import Path
import numpy as np, cv2
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
N = 384
rng = np.random.default_rng(1935)   # el año en que el tren llegó a Collanzo

def ruido(escala_x, escala_y, umbral):
    base = rng.random((N, N)).astype(np.float32)
    k = cv2.getGaussianKernel(31, escala_x) @ cv2.getGaussianKernel(31, escala_y).T
    k = k.T
    # convolución circular (sin costuras)
    b = cv2.filter2D(np.tile(base, (3, 3)), -1, k.astype(np.float32))[N:2 * N, N:2 * N]
    b = (b - b.mean()) / (b.std() + 1e-6)
    return b > umbral

claro = ruido(3.2, 0.7, 1.35) | ruido(1.0, 0.6, 2.2)
oscuro = ruido(1.6, 0.6, 2.0)
def guardar(mask, color, alfa, nombre):
    a = np.zeros((N, N, 4), np.uint8); a[..., :3] = color
    a[..., 3] = (mask * alfa).astype(np.uint8)
    Image.fromarray(a, 'RGBA').save(RAIZ / 'img' / nombre, optimize=True)
    print(nombre, round(mask.mean() * 100, 1), '% cubierto')
(RAIZ / 'img').mkdir(exist_ok=True)
guardar(claro, (255, 255, 255), 120, 'grano-claro.png')
guardar(oscuro, (60, 70, 66), 40, 'grano-oscuro.png')
