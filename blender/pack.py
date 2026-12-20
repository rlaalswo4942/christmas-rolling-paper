# 렌더 결과를 사이트 그림으로 묶기: python pack.py <렌더 폴더(장식)> <렌더 폴더(배경)>
import sys, json, os
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
NF, COLS = 24, 6
def one(a):
    src, k, i = a
    fr = [Image.open(f'{src}/{k}{i}_{f:02d}.png').convert('RGBA') for f in range(NF)]; w = fr[0].width
    sheet = Image.new('RGBA', (w*COLS, w*(NF//COLS)))
    for f, im in enumerate(fr): sheet.paste(im, (w*(f % COLS), w*(f//COLS)))
    sheet.save(f'{OUT}/img/{k}{i}-open.webp', quality=78, method=6)
    bb = fr[0].getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
    fr[0].crop(bb).save(f'{OUT}/img/{k}{i}.webp', quality=88, method=6)
    return k, i, [round(v/w, 4) for v in bb]
if __name__ == '__main__':
    items, scene = sys.argv[1:3]
    bbox = {}
    with ProcessPoolExecutor(8) as ex:
        for k, i, b in ex.map(one, [(items, k, i) for k in ('gift', 'ball', 'bell', 'bulb', 'star') for i in range(3)]): bbox[k] = b
    im = Image.open(scene+'/scene.png').convert('RGB'); w, h = im.size
    im.save(OUT+'/img/scene.webp', quality=84, method=6)
    m = int(h*.6); im.crop(((w-m)//2, 0, (w+m)//2, h)).save(OUT+'/img/scene-m.webp', quality=84, method=6)
    slots = json.load(open(scene+'/slots.json')); json.dump({'slots': slots, 'bbox': bbox}, open(OUT+'/layout.json', 'w'))
    print('하늘 맨 위 색', '#%02x%02x%02x' % im.resize((1, h)).getpixel((0, 0)), im.size)
