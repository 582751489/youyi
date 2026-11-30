"""验证运行图集的透明边界、独立姿态和六套独立皮肤，需Pillow。"""
from pathlib import Path
from PIL import Image, ImageChops
import json

game = Path(__file__).resolve().parent.parent / "game"
manifest = json.loads((game / "assets/atlas.json").read_text())
skins = ("hero", "awakened", "ascended", "project", "spirit", "nightbringer")
skin_pixels = []
frames = 0
for key, info in manifest.items():
    atlas = Image.open(game / info["path"]).convert("RGBA")
    cell, cols, rows = info["cell"], info["cols"], info["rows"]
    assert atlas.size == (cell * cols, cell * rows), key
    for row in range(rows):
        poses = []
        for col in range(cols):
            frame = atlas.crop((col * cell, row * cell, (col+1)*cell, (row+1)*cell))
            alpha = frame.getchannel("A")
            bounds = alpha.getbbox()
            assert bounds and bounds[0] > 0 and bounds[1] > 0 and bounds[2] < cell and bounds[3] < cell, (key,row,col)
            assert alpha.histogram()[0] > cell*cell*.2, (key,"白底必须透明")
            poses.append(frame)
            frames += 1
        for a, b in zip(poses, poses[1:]):
            assert ImageChops.difference(a,b).convert("RGB").getbbox(), (key,"不能重复静态帧")
    if key in skins:
        skin_pixels.append(atlas.tobytes())
assert len(set(skin_pixels)) == 6
print(json.dumps({"passed":True,"atlases":len(manifest),"frames":frames,"distinctSkins":len(set(skin_pixels))}))
