# 亚索·疾风狂潮

快节奏竖屏肉鸽：亚索持续追击挥刀，点击敌群踏前斩，第三刀放龙卷；刷怪吸经验、选技能，4级变成银甲觉醒形态，8级变成银发黑金龙刃。大招充满后点击狂风绝息斩，敌群击飞、空中连斩、落地风暴。

浪客、觉醒、天启分别使用独立画稿，每个形态含4帧跑动与4帧斩击。红忍者、鬼武者与鬼王也有逐帧动作。命中包含刀弧、残影、击退、闪白、伤害数字、短暂停顿、震屏与合成斩击音效。

从仓库根目录运行：

```bash
python3 -m http.server 8792 --bind 127.0.0.1 --directory yasuo-tempest/game
```

独立试玩：<http://127.0.0.1:8792/?standalone=1>。手机点按操作；PC点击战场或踏前斩按钮突进，R放大招、Space突进，WASD/方向键走位，详情页可按住拖动走位。

容器 Feed 保留宿主安全区，仅响应点按，滑动不触发斩击；通过宿主按钮进入详情，接续同一局。普通网页无宿主时，`standalone=1` 展示完整安全区和详情操作。

## 验证

```bash
node yasuo-tempest/tests/combat.mjs
douyin-interact-bridge-cli check yasuo-tempest/game --json
bash ~/.agents/skills/douyin-interact-bridge-skill/scripts/web-preview.sh selftest yasuo-tempest/game --scene feed --evidence /tmp/yasuo-feed
bash ~/.agents/skills/douyin-interact-bridge-skill/scripts/web-preview.sh selftest yasuo-tempest/game --scene detail --evidence /tmp/yasuo-detail
```

浏览器端到端测试需要 Playwright 和 Chrome；可用环境变量指定已有安装。证据默认写入 `/tmp/yasuo-browser`。

```bash
YASUO_PLAYWRIGHT_MODULE=file:///path/to/playwright/index.mjs \
YASUO_CHROME=/path/to/chrome \
node yasuo-tempest/tests/browser.mjs
```

## 资源重建

`art/` 保存动作母图；`game/assets/` 保存浪客、敌人与庭院；两个成长形态在 `game/detail/assets/` 动态分包。美术构建需要 Pillow、NumPy；字体构建需要 fontTools。

```bash
python3 yasuo-tempest/art/build-assets.py
python3 yasuo-tempest/art/build-font.py /path/to/NotoSansSC.ttf
```

单局技能、等级、血量在重开时重置；永久保留最好斩杀、胜场与已见形态，浏览器存本机，抖音容器接入云档。未验证真机跨设备同步。本轮未上传、未投稿。
