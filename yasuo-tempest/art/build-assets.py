"""白底母图 -> 透明、底线对齐的逐帧图集。路径由脚本位置确定。"""
from collections import deque
from pathlib import Path
import json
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

def sheet(source, dest, cols, rows, size):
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
    max_h = max(f.height for f in frames)
    max_w = max(f.width for f in frames)
    factor = min((size - 16) / max_h, (size - 10) / max_w)
    atlas = Image.new("RGBA", (cols * size, rows * size), (0, 0, 0, 0))
    for i, frame in enumerate(frames):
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
    "enemies": sheet("enemies-master.jpg", OUT / "enemies.png", 4, 3, 176),
}
arena = Image.open(ART / "ionia-arena-master.jpg").convert("RGB")
arena.resize((540, 960), Image.Resampling.LANCZOS).save(OUT / "arena.jpg", quality=78, optimize=True)
print("game/assets/arena.jpg", (OUT / "arena.jpg").stat().st_size, "bytes")
(OUT / "atlas.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

# 美术验收图在运行工程外，展示逐帧和三种确实不同的形态。
contact = Image.new("RGB", (960, 720), "#142434")
for row, key in enumerate(("hero", "awakened", "ascended")):
    info = manifest[key]
    image = Image.open(ROOT / "game" / info["path"]).convert("RGBA")
    for col in range(4):
        cell = info["cell"]
        pose = image.crop((col * cell, cell, (col + 1) * cell, cell * 2))
        contact.paste(pose, (col * 240 + 8, row * 240 + 8), pose)
contact.save(ART / "animation-review.png")
