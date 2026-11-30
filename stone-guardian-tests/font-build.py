"""按完整游戏文案生成字集，源字体留在工程外。依赖已安装的 fontTools。"""
import sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parent.parent / "stone-guardian"
text = "".join(p.read_text(encoding="utf-8") for p in root.rglob("*.js")
               if ".douyin-interact-bridge-cli" not in p.parts and ".dy" not in p.parts)
chars = set(text) | set("0123456789:/%×+-. IIVLv")
cjk = {ord(c) for c in chars if "\u3400" <= c <= "\u9fff"}
target = root / "fonts" / "NotoSansSC-Subset.ttf"
current = TTFont(target)
missing = cjk - current.getBestCmap().keys()
print("现有字体缺少游戏汉字", len(missing), "/", len(cjk))
current.close()
if len(sys.argv) > 1:
    font = TTFont(sys.argv[1])
    if "fvar" in font:
        font = instantiateVariableFont(font, {"wght": 400}, inplace=True)
    options = subset.Options()
    options.name_IDs = ["*"]
    options.name_legacy = True
    options.name_languages = ["*"]
    sub = subset.Subsetter(options=options)
    sub.populate(unicodes={ord(c) for c in chars})
    sub.subset(font)
    # SIL OFL：子集为修改版，使用独立字体家族名，不沿用保留名称。
    for entry in font["name"].names:
        if entry.nameID in (1, 4, 6, 16):
            entry.string = "StoneGuardianSans".encode(entry.getEncoding(), errors="replace")
    font.save(target)
    verified = TTFont(target)
    remaining = cjk - verified.getBestCmap().keys()
    print("裁剪后字体", target.stat().st_size, "bytes; 缺失汉字", len(remaining))
    assert not remaining
    assert target.stat().st_size <= 200_000
