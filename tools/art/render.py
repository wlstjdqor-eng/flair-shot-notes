# 재료를 흑백 사진처럼 찍는다. python3 -m venv 환경에 bpy, numpy, pillow, scipy를 설치하고 이 폴더에서 실행한다
#   python render.py 580 <PNG 폴더> orange plum …    이름을 적지 않으면 names.txt의 재료 전부(하나에 1~3분)
#   python build.py <PNG 폴더>                        art/*.webp와 js/shapes.js를 고쳐 쓴다
# 재료를 더하려면 items*.py에 @item으로 모양을 만들고 names.txt와 js/art.js(FOOD, SIZE)에 이름을 적는다
import sys, os, time, traceback, items1, items2, items3
from lib import reset, shoot
ALL = {**items1.I, **items2.I, **items3.I}; res, out, names = int(sys.argv[1]), sys.argv[2], sys.argv[3:] or open('names.txt').read().split(); os.makedirs(out, exist_ok=True)
for n in names:
    t = time.time(); make, opt = ALL[n]; reset()
    try: make(); opt = dict(opt); opt['spp'] = int(opt.get('spp', 64) * (1 if res > 400 else .6)); shoot(f'{out}/{n}.png', res=res, **opt); print('ok', n, round(time.time() - t), flush=True)
    except Exception as e: traceback.print_exc(); print('FAIL', n, e, flush=True)
