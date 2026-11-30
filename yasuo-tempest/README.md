# 亚索·疾风狂潮

快节奏竖屏肉鸽刷怪。4800×4800峡谷大地图采用召唤师峡谷经典布局重绘：蓝方左下、红方右上、三路、斜向河道、上下野区及龙坑。地图跟随亚索移动，右下角小地图显示角色、视野、营地及导航目标。地图与人物素材均为重绘图集。

亚索连续追击附近怪物、挥刀、第三刀放龙卷。大虫子、大嘴、纳什男爵、蓝石像、红树怪、元素龙均有逐帧动作。野区可刷红蓝增益、四种元素龙及男爵，击杀吸经验、选肉鸽技能。角色在6/12/18/24/30级依次更换银甲、黑金龙刃、源计划、灵魂莲华、黑夜使者；36级起继续每六级轮换。每套角色含4帧跑动、4帧斩击，另有突进残影、击飞连斩、刀光、击退、震屏与合成斩击音效。

从仓库根目录运行：

```bash
python3 -m http.server 8792 --bind 127.0.0.1 --directory yasuo-tempest/game
```

独立试玩：<http://127.0.0.1:8792/?standalone=1>。

- 点地面移动，点怪物突进并追击；点右下小地图可自动寻路至营地。
- 底部Q斩钢闪、W风之障、E踏前斩、R绝息斩；大招能量充满后释放。
- PC使用QWER技能、方向键或IJKL走位；详情支持按住拖动走位。
- 升级三选一暂停战斗；清怪可持续成长，死亡或右上角重开结束本局。

Feed仅点按，保留宿主安全区；通过宿主详情按钮接续同一局。`standalone=1`为本机完整试玩布局。

## 野区

蓝BUFF缩短主动技能冷却并持续充能，红BUFF附加灼烧与回血；均持续60秒。四龙按火、水、土、风轮换，永久获得伤害、回血、护盾减伤、移动及突进成长。男爵12级开放，提供60秒伤害和经验加成。营地脱战回位回血，清理后倒计时刷新；击杀男爵后仍可继续探索。

## 验证

```bash
node yasuo-tempest/tests/combat.mjs
python3 yasuo-tempest/tests/art.py
douyin-interact-bridge-cli check yasuo-tempest/game --json
bash ~/.agents/skills/douyin-interact-bridge-skill/scripts/web-preview.sh selftest yasuo-tempest/game --scene feed --evidence /tmp/yasuo-rift-selftest-feed
bash ~/.agents/skills/douyin-interact-bridge-skill/scripts/web-preview.sh selftest yasuo-tempest/game --scene detail --evidence /tmp/yasuo-rift-selftest-detail
```

浏览器测试需要Playwright与Chrome；默认通过真实点击打蓝、红、龙、男爵，观察全部皮肤，验证重开和刷新存档。输入测试覆盖Feed滑动、详情拖动与技能按下即响应。

```bash
YASUO_PLAYWRIGHT_MODULE=file:///path/to/playwright/index.mjs \
YASUO_CHROME=/path/to/chrome \
node yasuo-tempest/tests/browser.mjs

YASUO_PLAYWRIGHT_MODULE=file:///path/to/playwright/index.mjs \
YASUO_CHROME=/path/to/chrome \
node yasuo-tempest/tests/input.mjs
```

## 资源重建

`art/`保存动画和地图母图。构建脚本读取`game/world.js`道路坐标，把可通行道路烘焙到地图，确保画面、碰撞和寻路一致。地图低清版、经典角色及虚空怪物放主包，高清版、五套成长皮肤与野怪图集放`detail/assets/`。首帧后异步加载。

```bash
# 需要Pillow、NumPy；字体构建另需fontTools。
python3 yasuo-tempest/art/build-assets.py
python3 yasuo-tempest/art/build-font.py /path/to/NotoSansSC.ttf
```

单局技能、等级、增益及地图位置重开时重置。长期保留最好斩杀与已见皮肤；浏览器本机保存，抖音容器接入云档。未验证真机跨设备同步。本轮未上传、未投稿。
