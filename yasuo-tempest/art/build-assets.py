"""白底母图 -> 透明、底线对齐的逐帧图集。路径由脚本位置确定。"""
from collections import deque
from pathlib import Path
import json
import ast
import re
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art"
OUT = ROOT / "game" / "assets"
DETAIL = ROOT / "game" / "detail" / "assets"
OUT.mkdir(parents=True, exist_ok=True)
DETAIL.mkdir(parents=True, exist_ok=True)

def matte(image):
    pixels = np.array(image.convert("RGB"))
    hi = pixels.max(axis=2).astype(np.int16)
    lo = pixels.min(axis=2).astype(np.int16)
    candidate = (lo > 211) & ((hi - lo) < 25)
    h, w = candidate.shape
    outside = np.zeros((h, w), dtype=bool)
    queue = deque()
    for x in range(w):
        for y in (0, h - 1):
            if candidate[y, x]:
                outside[y, x] = True
                queue.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if candidate[y, x] and not outside[y, x]:
                outside[y, x] = True
                queue.append((x, y))
    while queue:
        x, y = queue.popleft()
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and candidate[ny, nx] and not outside[ny, nx]:
                outside[ny, nx] = True
                queue.append((nx, ny))
    # 发束和围巾形成的封闭空洞也属于纯白背景；银发与白围巾本身有色调和阴影。
    holes = (lo > 243) & ((hi - lo) < 12)
    alpha = np.where(outside | holes, 0, 255).astype(np.uint8)
    # 图框线与格子边沿必须完全透明。
    alpha[:5] = 0
    alpha[-5:] = 0
    alpha[:, :5] = 0
    alpha[:, -5:] = 0
    rgba = Image.fromarray(np.dstack((pixels, alpha)))
    return rgba

def sheet(source, dest, cols, rows, size, row_scale=False):
    master = Image.open(ART / source).convert("RGB")
    frames = []
    for row in range(rows):
        for col in range(cols):
            box = (round(col * master.width / cols), round(row * master.height / rows),
                   round((col + 1) * master.width / cols), round((row + 1) * master.height / rows))
            frame = matte(master.crop(box))
            bbox = frame.getbbox()
            if not bbox:
                raise ValueError(f"空动画帧 {source}:{row},{col}")
            frames.append(frame.crop(bbox))
    atlas = Image.new("RGBA", (cols * size, rows * size), (0, 0, 0, 0))
    for i, frame in enumerate(frames):
        group = frames[i // cols * cols:(i // cols + 1) * cols] if row_scale else frames
        factor = min((size - 16) / max(f.height for f in group), (size - 10) / max(f.width for f in group))
        scaled = frame.resize((round(frame.width * factor), round(frame.height * factor)), Image.Resampling.LANCZOS)
        x = i % cols * size + (size - scaled.width) // 2
        y = i // cols * size + size - 6 - scaled.height
        atlas.alpha_composite(scaled, (x, y))
    # 有限调色板保留画面层次、压低包体，同时保留真正透明背景。
    indexed = atlas.quantize(colors=192, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    indexed.save(dest, optimize=True)
    print(dest.relative_to(ROOT), dest.stat().st_size, "bytes")
    return {"path": str(dest.relative_to(ROOT / "game")), "cell": size, "cols": cols, "rows": rows, "frames": len(frames)}

manifest = {
    "hero": sheet("yasuo-animation-master.jpg", OUT / "yasuo.png", 4, 2, 224),
    "awakened": sheet("yasuo-awakened-master.jpg", DETAIL / "yasuo-awakened.png", 4, 2, 224),
    "ascended": sheet("yasuo-ascended-master.jpg", DETAIL / "yasuo-ascended.png", 4, 2, 224),
    "project": sheet("yasuo-project-master.jpg", DETAIL / "yasuo-project.png", 4, 2, 224),
    "spirit": sheet("yasuo-spirit-master.jpg", DETAIL / "yasuo-spirit.png", 4, 2, 224),
    "nightbringer": sheet("yasuo-nightbringer-master.jpg", DETAIL / "yasuo-nightbringer.png", 4, 2, 224),
    "enemies": sheet("void-monsters-master.jpg", OUT / "enemies.png", 4, 3, 176, True),
    "jungle": sheet("jungle-monsters-master.jpg", DETAIL / "jungle.png", 4, 3, 176, True),
}
# 森林母图上烘焙与碰撞、寻路完全一致的三路和野区通路。
from PIL import ImageFilter
world = (ROOT / "game" / "world.js").read_text()
nodes = ast.literal_eval(re.search(r"export const NODES = (\[[\s\S]*?\]);", world).group(1))
edges = ast.literal_eval(re.search(r"export const EDGES = (\[[\s\S]*?\]);", world).group(1))
terrain = Image.open(ART / "summoners-rift-master.jpg").convert("RGB").resize((2048, 2048), Image.Resampling.LANCZOS)
# 用同一母图中无文字的河面纹理修整右下角，避免母图角标被镜头放大。
river = terrain.crop((1850, 1480, 2030, 1760)).resize((630, 260), Image.Resampling.LANCZOS)
repair = terrain.copy()
repair.paste(river, (1418, 1788))
repair_mask = Image.new("L", terrain.size)
ImageDraw.Draw(repair_mask).rectangle((1440, 1810, 2048, 2048), fill=255)
terrain = Image.composite(repair, terrain, repair_mask.filter(ImageFilter.GaussianBlur(9)))
scale = 2048 / 4800
rng = np.random.default_rng(42)
for lane in (False, True):
    mask = Image.new("L", terrain.size)
    draw = ImageDraw.Draw(mask)
    for i, (a, b) in enumerate(edges):
        if (i < 20) != lane:
            continue
        # 中路与河道在母图中已存在，保留原有石路、桥梁与水面。
        if 7 <= i <= 12 or 20 <= i <= 26:
            continue
        xy = [(round(nodes[n][0]*scale), round(nodes[n][1]*scale)) for n in (a, b)]
        width = 300 if lane else 245
        draw.line(xy, fill=235 if lane else 220, width=round(width*scale))
        for x, y in xy:
            r=round(width/2*scale); draw.ellipse((x-r,y-r,x+r,y+r), fill=235 if lane else 220)
    # 保留基地建筑和营地圆形石壁，通路从周边接入。
    for x,y,radius in [(640,4140,520),(4140,640,520),(1550,1560,320),(3200,2830,330)]:
        x,y,r=round(x*scale),round(y*scale),round(radius*scale)
        draw.ellipse((x-r,y-r,x+r,y+r),fill=0)
    mask = mask.filter(ImageFilter.GaussianBlur(7 if lane else 12))
    noise = rng.integers(-12, 13, (2048, 2048, 1))
    base = np.array([109, 116, 94] if lane else [111, 103, 68])
    road = Image.fromarray(np.clip(base + noise + np.zeros((2048,2048,3)), 0, 255).astype(np.uint8))
    if lane:
        paving = ImageDraw.Draw(road)
        for y in range(0,2048,21):
            for x in range(-20,2048,32):
                offset=16 if (y//21)%2 else 0
                paving.line((x+offset,y,x+offset+31,y), fill=(73,85,68), width=2)
                paving.line((x+offset,y,x+offset,y+20), fill=(78,87,70), width=1)
    terrain = Image.composite(road, terrain, mask)
terrain.resize((720,720),Image.Resampling.LANCZOS).save(OUT / "rift.jpg",quality=78,optimize=True)
terrain.save(DETAIL / "rift-hd.jpg",quality=84,optimize=True)
for path in (OUT / "rift.jpg", DETAIL / "rift-hd.jpg"):
    print(path.relative_to(ROOT),path.stat().st_size,"bytes")
(OUT / "atlas.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

# 美术验收图在运行工程外，展示逐帧和三种确实不同的形态。
contact = Image.new("RGB", (960, 1440), "#142434")
for row, key in enumerate(("hero", "awakened", "ascended", "project", "spirit", "nightbringer")):
    info = manifest[key]
    image = Image.open(ROOT / "game" / info["path"]).convert("RGBA")
    for col in range(4):
        cell = info["cell"]
        pose = image.crop((col * cell, cell, (col + 1) * cell, cell * 2))
        contact.paste(pose, (col * 240 + 8, row * 240 + 8), pose)
contact.save(ART / "animation-review.png")
