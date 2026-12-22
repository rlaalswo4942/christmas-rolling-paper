# 렌더 결과를 사이트 그림으로 묶기: python pack.py <렌더 폴더(장식)> <렌더 폴더(배경)>
# 배경만 새로 뽑았으면 장식 폴더 자리에 - 를 쓴다
import sys, json, os
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
NF, COLS = 36, 6
def one(a):
    src, k, i = a
    fr = [Image.open(f'{src}/{k}{i}_{f:02d}.png').convert('RGBA') for f in range(NF)]; w = fr[0].width
    sheet = Image.new('RGBA', (w*COLS, w*(NF//COLS)))
    for f, im in enumerate(fr): sheet.paste(im, (w*(f % COLS), w*(f//COLS)))
    sheet.save(f'{OUT}/img/{k}{i}-open.webp', quality=78, method=6)
    bb = fr[0].getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
    fr[0].crop(bb).save(f'{OUT}/img/{k}{i}.webp', quality=88, method=6)
    return k, i, [round(v/w, 4) for v in bb]
# 불꽃 메모: 흑백 모양에 빛 번짐을 더하고 색을 입힌다. 색 차례는 app.js의 FIRE와 같다
FIRE = ['#ffd36b', '#ff5a5f', '#6fe3a1', '#7fb6ff', '#ff8fc7', '#ffae42']
def fire(src):
    from PIL import ImageFilter, ImageChops, ImageColor
    for i, col in enumerate(FIRE):
        g = Image.open(f'{src}/fire_{"abc"[i % 3]}.png').convert('L')
        for r, k in ((5, 1.5), (20, 1.3)): g = ImageChops.add(g, g.filter(ImageFilter.GaussianBlur(r)).point(lambda v: int(min(255, v*k*.6))))
        g = g.resize((560, 560), Image.LANCZOS); rgb = ImageColor.getrgb(col)
        ch = [g.point(lambda v, c=c: int(c+(255-c)*max(0, min(1, .85*(v-185)/70)))) for c in rgb]
        Image.merge('RGBA', (*ch, g)).save(f'{OUT}/img/fire{i}.webp', quality=82, method=6)
def pack_items(items):
    fire(items)
    bbox = {}
    with ProcessPoolExecutor(8) as ex:
        for k, i, b in ex.map(one, [(items, k, i) for k in ('gift', 'ball', 'bulb', 'star') for i in range(3)]): bbox[k] = b
    paper = {k: json.load(open(f'{items}/paper_{k}.json')) for k in ('gift', 'bulb', 'star')}
    for n in ('roll', 'fold'):  # 가운데가 어긋나지 않게 위아래·좌우 똑같이 자른다
        a = Image.open(f'{items}/{n}.png'); w = a.width; bb = a.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
        x, y = (max(w/2-bb[k], bb[k+2]-w/2) for k in (0, 1)); box = (int(w/2-x), int(w/2-y), int(w/2+x), int(w/2+y))
        a.crop(box).save(f'{OUT}/img/{n}.webp', quality=88, method=6)
        if n == 'roll': paper['ribbon'] = round(.50/(2*x/w*.80), 4)  # 말린 편지 폭을 1로 본 리본 한 칸의 폭(items.py의 RIB, 0.80은 그때 화면 폭)
    rib = [Image.open(f'{items}/ribbon_{f:02d}.png') for f in range(15)]; w = rib[0].width; sheet = Image.new('RGBA', (w*5, w*3))
    for f, a in enumerate(rib): sheet.paste(a, (w*(f % 5), w*(f//5)))
    sheet.save(f'{OUT}/img/ribbon.webp', quality=82, method=6)
    return bbox, paper
if __name__ == '__main__':
    items, scene = sys.argv[1:3]; old = json.load(open(OUT+'/layout.json')); bbox, paper = old['bbox'], old['paper']
    if items != '-': bbox, paper = pack_items(items)
    wide, tall = (Image.open(f'{scene}/{v}.png').convert('RGB') for v in ('wide', 'tall')); w, h = tall.size; m = int(h*.6)
    for name, im in (('scene', wide), ('scene-t', tall), ('scene-m', tall.crop(((w-m)//2, 0, (w+m)//2, h)))): im.save(f'{OUT}/img/{name}.webp', quality=84, method=6)  # -m은 -t의 가운데(휴대폰)
    json.dump({'slots': {v: json.load(open(f'{scene}/{v}.json')) for v in ('wide', 'tall')}, 'bbox': bbox, 'paper': paper}, open(OUT+'/layout.json', 'w'))
