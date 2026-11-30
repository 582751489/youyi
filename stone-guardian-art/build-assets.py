"""Reusable art pipeline: generated masters -> keyed, trimmed, compact runtime atlases."""
from pathlib import Path
import json
from collections import deque
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
OUT = ROOT.parent / "stone-guardian" / "assets"
OUT.mkdir(exist_ok=True)
LANCZOS = Image.Resampling.LANCZOS


def isolate(image, hero=False, prop=False):
    data = np.array(image.convert("RGB")).astype(np.int16)
    r, g, b = (data[:, :, i] for i in range(3))
    key = (np.minimum(r-g, b-g) > 48) & (r > b * .84)
    flood = Image.fromarray((key * 255).astype(np.uint8))
    for p in [(0, 0), (image.width-1, 0), (0, image.height-1), (image.width-1, image.height-1)]:
        if flood.getpixel(p) == 255:
            ImageDraw.floodfill(flood, p, 128, thresh=0)
    outside = np.array(flood) == 128
    # Remove pure background islands within bowstrings / between limbs without keying purple materials.
    bg = np.median(data[:12, :12].reshape(-1, 3), axis=0)
    near_bg = np.max(np.abs(data-bg), axis=2) < 32
    alpha = np.where(outside | near_bg, 0, 255).astype(np.uint8)
    if hero:
        alpha[(np.minimum(r-g, b-g) > 22) & (r > b*.60)] = 0
    if prop:
        # 道具背景的粉色投影与 JPEG 色边，保留蓝紫传送门的真实材质。
        alpha[(r-g > 28) & (b-g > 18) & (r > b*.92)] = 0
    # Discard neighboring sprite fragments / JPEG flecks, retain meaningful satellites.
    live = alpha > 0
    visited = np.zeros_like(live)
    components = []
    for yy, xx in zip(*np.nonzero(live)):
        if visited[yy, xx]:
            continue
        points, queue = [], deque([(int(xx), int(yy))])
        visited[yy, xx] = True
        while queue:
            x, y = queue.popleft()
            points.append((x, y))
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = x+dx, y+dy
                if 0 <= nx < image.width and 0 <= ny < image.height and live[ny, nx] and not visited[ny, nx]:
                    visited[ny, nx] = True
                    queue.append((nx, ny))
        components.append(points)
    biggest = max(map(len, components), default=0)
    for component in components:
        if len(component) < max(30, biggest*.035):
            for x, y in component:
                alpha[y, x] = 0
    rgba = np.dstack([data.astype(np.uint8), alpha])
    result = Image.fromarray(rgba)
    bbox = result.getbbox()
    if not bbox:
        raise ValueError("Empty sprite")
    return result.crop(bbox)


def atlas(name, source, cols, rows, cw, ch, cuts_y=None, boxes=None):
    master = Image.open(ROOT / source).convert("RGB")
    image = Image.new("RGBA", (cols*cw, rows*ch))
    result, subjects = [], []
    for row in range(rows):
        for col in range(cols):
            x0, x1 = round(master.width*col/cols), round(master.width*(col+1)/cols)
            y0, y1 = (cuts_y[row], cuts_y[row+1]) if cuts_y else (
                round(master.height*row/rows), round(master.height*(row+1)/rows))
            crop_box = boxes[row*cols+col] if boxes else (x0, y0, x1, y1)
            cut = isolate(master.crop(crop_box), hero=name=="heroes", prop=name=="props")
            # Stage growth is preserved and accentuated; don't normalize every tier to identical size.
            stage = col if name == "heroes" else row if name == "monsters" else 0
            target_h = ch - 12 if name == "props" else (ch-24) * (.78+.055*stage) if name == "heroes" else (ch-18) * (.85+.075*stage)
            factor = min((cw-12)/cut.width, target_h/cut.height)
            size = (max(1, round(cut.width*factor)), max(1, round(cut.height*factor)))
            cut = cut.resize(size, LANCZOS)
            x, y = col*cw + (cw-size[0])//2, (row+1)*ch-size[1]-6
            image.alpha_composite(cut, (x, y))
            subjects.append(cut)
            result.append({"x": col*cw, "y": row*ch, "w": cw, "h": ch})
    # Palette preserves alpha, while staying inside a light Feed package.
    compact = image.quantize(colors=192, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    compact.save(OUT / (name+".png"), optimize=True)
    assert (OUT / (name+".png")).stat().st_size < 230000
    print(name, image.size, (OUT / (name+".png")).stat().st_size, "bytes", len(result), "frames")
    return result, subjects


heroes, hero_subjects = atlas("heroes", "heroes-master.jpg", 5, 4, 112, 144,
                              boxes=[
    (50,150,380,500),(410,150,740,500),(760,150,1110,500),(1115,120,1480,500),(1480,55,1915,500),
    (50,550,380,945),(400,525,745,945),(755,585,1105,945),(1105,525,1475,945),(1475,500,1915,945),
    (75,1040,355,1410),(415,1025,730,1410),(765,985,1110,1410),(1135,985,1485,1410),(1485,945,1915,1410),
    (40,1585,350,1820),(370,1530,730,1840),(740,1480,1110,1850),(1110,1470,1470,1850),(1470,1395,1915,1870),
])
monsters, monster_subjects = atlas("monsters", "monsters-master.jpg", 5, 3, 104, 128,
    boxes=[(col*384, y0, (col+1)*384, y1)
           for y0, y1 in [(0,655),(655,1205)] for col in range(5)] +
          [(0,1205,384,1740),(384,1205,768,1740),(768,1205,1130,1740),
           (1130,1205,1470,1740),(1470,1205,1920,1740)])
props, prop_subjects = atlas("props", "props-master.jpg", 2, 2, 144, 176)
forest = Image.open(ROOT/"forest-master.jpg").convert("RGB")
# Keep the actual game area; the complete master remains available alongside the pipeline.
forest = forest.crop((0, 0, forest.width, round(forest.height*.90))).resize((480, 576), LANCZOS)
forest.save(OUT/"forest.jpg", quality=67, optimize=True)
manifest = {"heroes": heroes, "monsters": monsters, "props": props,
            "heroTypes": ["archer", "mage", "frost", "cannon"],
            "monsterTypes": ["grunt", "swift", "armored", "elite", "boss"]}
(OUT/"atlas.json").write_text(json.dumps(manifest, separators=(",", ":")), encoding="utf-8")
print("Total runtime art bytes", sum(p.stat().st_size for p in OUT.iterdir()))

# Reviewable evolution sheet, not bundled in Feed.
sheet = Image.new("RGB", (1120, 1160), "#10231f")
draw = ImageDraw.Draw(sheet)
font_path = Path("C:/Windows/Fonts/msyh.ttc")
font = ImageFont.truetype(str(font_path), 22)
small = ImageFont.truetype(str(font_path), 17)
draw.text((30, 20), "石像守卫战 · 英雄五阶进化 / 怪物三阶异化", font=font, fill="#edca85")
names = ["游侠", "炎术", "霜卫", "重炮"]
for row, name in enumerate(names):
    yy = 72+row*163
    draw.text((25, yy+45), name, font=font, fill="#eeeedc")
    for col in range(5):
        sprite = hero_subjects[row*5+col]
        xx = 148+col*186
        sheet.paste(sprite, (xx+(144-sprite.width)//2, yy+138-sprite.height), sprite)
        draw.text((xx+40, yy+141), str(col+1)+" 阶", font=small, fill="#b5c3a2")
draw.text((30, 747), "怪物随波次进阶 · 首领半血触发最终狂怒形态", font=font, fill="#edca85")
for row in range(3):
    yy = 788+row*117
    draw.text((25, yy+43), str(row+1)+" 阶", font=font, fill="#eeeedc")
    for col in range(5):
        sprite = monster_subjects[row*5+col]
        xx = 148+col*186
        sheet.paste(sprite, (xx+(144-sprite.width)//2, yy+110-sprite.height), sprite)
sheet.save(ROOT/"evolution-overview.png", optimize=True)
