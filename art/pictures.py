# Turns the rendered pictures into the ones the page loads. uv run --no-project --with pillow python art/pictures.py <folder with one folder for each floor> [floor ...]
import sys, os
from PIL import Image
src, out = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/floors/')
for f in sys.argv[2:] or sorted(os.listdir(src)):
    for name, size, q in (('map', (1040, 520), 72), ('tall', (780, 1688), 66), ('wide', (1600, 1000), 68)):
        p = f'{src}/{f}/{name}.png'
        if not os.path.exists(p): continue
        im = Image.open(p); im = im.convert('RGBA' if im.mode == 'RGBA' and im.getextrema()[3][0] < 255 else 'RGB')
        if im.mode == 'RGBA': im.putalpha(im.getchannel('A').point(lambda a: max(0, a - 16) * 255 // 239)) # no veil of light at the picture's edge
        k = max(size[0] / im.width, size[1] / im.height); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        x, y = (im.width - size[0]) // 2, (im.height - size[1]) // 2; im.crop((x, y, x + size[0], y + size[1])).save(f'{out}{f}-{name}.webp', quality=q, method=6)
        print(f, name, os.path.getsize(f'{out}{f}-{name}.webp') // 1024, 'KB')
