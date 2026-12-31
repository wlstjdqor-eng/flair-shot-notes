# 찍은 PNG를 앱에서 쓰는 흑백 WebP로 바꾼다. 밝기를 고르게 하고 여백을 자르고, 서로 겹치지 않게 놓을 때 쓰는 동그라미 몇 개로 모양을 어림한다
import sys, os, json, re
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, binary_closing
SRC, ROOT = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
SHAPES, HEAD = os.path.join(ROOT, 'js', 'shapes.js'), '// 재료 사진의 모양: [너비, 높이, [[x, y, 반지름]…]]. 긴 쪽을 1로 본다. tools/art/build.py가 적은 값이라 손으로 고치지 않는다\nexport const SHAPES = '
names = set(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'names.txt')).read().split())
old = json.loads(re.search(r'\{.*\}', open(SHAPES).read()).group(0)) if os.path.exists(SHAPES) else {}; os.makedirs(os.path.join(ROOT, 'art'), exist_ok=True)
def tone(p):  # 가장 어두운 곳과 밝은 곳을 맞추고 대비를 조금 준다
    m = np.asarray(Image.open(p).convert('RGBA')).astype(float) / 255; a = m[..., 3]; g = m[..., :3] @ [.3, .59, .11]; k = a > .5
    lo, hi = np.percentile(g[k], [2, 99.2]); lo = min(lo, .10); g = np.clip((g - lo * .9) / (max(hi, .25) - lo * .9), 0, 1) ** 1.08; g = .55 * g + .45 * g * g * (3 - 2 * g)
    return Image.fromarray((np.dstack([g * .97, a]) * 255).round().astype('uint8'), 'LA')
def circles(a):
    M = np.pad(a > 110, 2); f = M.mean()
    if f <= .42: M = binary_closing(np.pad(M, 24), iterations=14 if f > .25 else 22)[24:-24, 24:-24] | M  # 가늘거나 흩어진 재료는 부풀린 모양에서 찾는다
    H, W = M.shape; big = max(H, W); left = M.copy(); Y, X = np.mgrid[:H, :W]; D = distance_transform_edt(M); out = []
    for i in range(6):
        cover = distance_transform_edt(left) if i else D; y, x = np.unravel_index(cover.argmax(), M.shape); r = D[y, x] if i == 0 else min(D[y, x], cover[y, x] * 1.35)
        if i and r < big * .045: break
        out.append([round(float((x - W / 2) / big), 3), round(float((y - H / 2) / big), 3), round(float(r / big), 3)]); left &= (X - x) ** 2 + (Y - y) ** 2 > r * r
        if left.sum() < M.sum() * .10: break
    return big, out
total = 0
for f in sorted(os.listdir(SRC)):
    n = f[:-4]
    if not f.endswith('.png') or n not in names: continue
    m = tone(f'{SRC}/{f}'); a = np.asarray(m.getchannel(1)); ys, xs = np.where(a > 40)
    m = m.crop((max(0, xs.min() - 2), max(0, ys.min() - 2), min(m.width, xs.max() + 3), min(m.height, ys.max() + 3))); k = 500 / max(m.size); m = m.resize((round(m.width * k), round(m.height * k)), Image.LANCZOS)
    g = np.asarray(m); big, c = circles(g[..., 1]); old[n] = [round(g.shape[1] / big, 3), round(g.shape[0] / big, 3), c]
    p = os.path.join(ROOT, 'art', n + '.webp'); Image.fromarray(np.dstack([g[..., 0]] * 3 + [g[..., 1]]), 'RGBA').save(p, quality=78, alpha_quality=85, method=6); total += os.path.getsize(p)
open(SHAPES, 'w').write(HEAD + json.dumps({k: old[k] for k in sorted(old) if k in names}, separators=(',', ':')) + ';\n'); print(round(total / 1024), 'KB')
