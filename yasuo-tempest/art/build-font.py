"""从本机缓存的 Noto 字库裁出作品真实使用的汉字；不依赖调用者 cwd。"""
from pathlib import Path
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parent.parent
source = Path(sys.argv[1])
text = "".join(p.read_text() for p in (root / "game").rglob("*.js")
               if ".douyin-interact-bridge-cli" not in str(p) and ".dy" not in str(p)
               and "sdk" not in p.name)
chars = set(c for c in text if "\u4e00" <= c <= "\u9fff") | set("0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ%/.-+!·→：，。！ ")
font = TTFont(source)
if "fvar" in font:
    font = instantiateVariableFont(font, {"wght": 500}, inplace=True)
missing = chars - {chr(c) for c in font.getBestCmap()}
if missing:
    raise ValueError(f"字库缺字: {''.join(sorted(missing))}")
options = subset.Options()
options.layout_features = []
options.name_IDs = [1, 2, 4, 6]
tool = subset.Subsetter(options=options)
tool.populate(text="".join(sorted(chars)))
tool.subset(font)
out = root / "game" / "fonts" / "NotoSansSC-Subset.ttf"
font.save(out)
print(f"{len(chars)} characters, {out.stat().st_size} bytes: {out}")
