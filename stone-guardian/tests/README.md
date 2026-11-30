# 石像守卫战验证

运行工程在 `../game/`，测试在本目录，不进入互动内容包。以下命令从仓库根目录（`youyi/`）执行，Node.js 22+。测试的模块导入、默认静态服务和容器包装器均根据脚本自身位置定位文件，不依赖仓库的绝对路径。

## 规则与平衡

```bash
node stone-guardian/tests/mechanics.mjs
node stone-guardian/tests/art-evolution.mjs
node stone-guardian/tests/cloud.mjs
node stone-guardian/tests/simulation.mjs
```

`mechanics` 检查护甲、标记、碎裂、灼烧帧率独立、有效伤害统计、首领狂怒/召唤/击杀、固定种子、滑动取消与热区。`art-evolution` 检查真实五阶训练、满阶上限、波间进化动画、怪物阶级与首领换形。`simulation` 对八类策略、三档难度、十二种子运行288局，加一局Feed接续。`cloud` 检查旧档、读写竞态、勋章和非法记录。

模拟可以追加JSON输出路径，例如 macOS 的 `/tmp/sg-balance.json`，Windows PowerShell 的 `"$env:TEMP/sg-balance.json"`。不将临时结果写入 `game/`。

## 官方校验与预览

```bash
douyin-interact-bridge-cli check stone-guardian/game --json
douyin-interact-bridge-cli preview stone-guardian/game
```

自动预览的无头自检优先使用已安装 `douyin-interact-bridge-skill` 中的官方 `scripts/web-preview.sh`，分别验证Feed往返和详情独立冷启动。给脚本传入 `stone-guardian/game` 的绝对路径，证据目录使用系统临时目录。

## Windows 旧版CDP容器包装器

`preview-selftest.mjs` 保留原Windows验收方式，要求官方CLI安装在 `%LOCALAPPDATA%/Programs/douyin-interact-bridge-cli/`，并先启动可用的Chrome CDP服务（端口9222）。

```powershell
& "$env:LOCALAPPDATA/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe" --remote-debugging-port=9222 --no-sandbox --user-data-dir="$env:TEMP/sg-mature-cdp" about:blank
node stone-guardian/tests/preview-selftest.mjs feed --full
node stone-guardian/tests/preview-selftest.mjs detail
```

浏览器安装位置是历史环境示例，须替换成实际安装路径。包装器自动定位 `../game/` 和同目录 `container.mjs`，在CLI握手窗口内接入官方手机容器，用CDP原生触摸验证。

完整自检实际训练、选卡、释放技能、过三波、进入详情、返回Feed、续局、首领、十波通关和返回整备。探针仅记录绘制文字，不修改战斗数值或时间。模拟器可能抑制短间隔同点触摸，暂停与继续间隔至少500ms。真机宿主手势仍需实际设备复验。

截图和JSON默认写到系统临时目录中的 `sg-container-feed`、`sg-container-detail`；CLI完整日志写到 `sg-art-preview-<scene>.log`。修改游戏后重新check。

## 真实入口与后台验证

```bash
node stone-guardian/tests/serve.mjs
node stone-guardian/tests/main-flow.mjs
```

第一条在127.0.0.1:8899提供 `game/` 的真实入口，并在 `/__harness/` 下挂载本测试目录；第二条在另一个终端执行，要求CDP9222已启动。服务可显式指定游戏目录、夹具目录与端口，但 `main-flow.mjs` 的默认地址仍为8899。

`main-flow` 加载真实index/main/SDK；仅宿主通信使用替身，实际触摸通关后运行失败与重开流程，核对后台冻结和结算一次。证据默认写到系统临时目录 `sg-main-flow`。

`browser.mjs` 是历史独立夹具测试，其默认依赖的 `detail-harness.html` 未包含在当前仓库；不能将其直接运行视为可用的完整验收入口。当前优先使用真实入口的 `main-flow.mjs` 或官方容器自检。

## 美术与字体

在上述静态服务和CDP服务已启动时：

```bash
node stone-guardian/tests/art-visual.mjs
python3 stone-guardian/tests/font-build.py
```

`art-visual` 注入展示角色与怪物，仅用于美术目检，不能作为实际通关证据。截图默认写到系统临时目录 `sg-art-visual`。

`font-build.py` 需要fontTools；不追加参数时只检查现有字体的汉字覆盖。追加完整源字体路径才重新裁剪。字体目标自动定位 `../game/fonts/`。

美术母图和图集构建脚本在 `../art/`，构建脚本输出到 `../game/assets/`。原图构建依赖Python、Pillow、NumPy，图鉴字体使用历史Windows字体路径，macOS运行前需指定实际可用字体；目录整理不重新生成现有图集。
