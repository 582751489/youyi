# 石像守卫战验证

测试在工程外，不进入互动内容包。工作目录为 `C:\Users\Administrator\Documents\Trae-CN\default`，Node 22+；中文字体工具使用 Python 3.13 + fontTools。

## 规则与平衡

```powershell
node stone-guardian-tests/mechanics.mjs
node stone-guardian-tests/simulation.mjs "$env:TEMP/sg-balance-v7.json"
node stone-guardian-tests/cloud.mjs
```

`mechanics` 检查护甲、标记、碎裂、灼烧帧率独立、有效伤害统计、首领狂怒/召唤/击杀、固定种子、滑动取消与热区。`simulation` 对八类策略、三档难度、十二种子运行 288 局，加一局 Feed 接续；`cloud` 检查旧档、读写竞态、勋章和非法记录。

## Windows 无头容器

官方 `preview --selftest-browser` 暂不支持 Windows。使用 chrome-headless-shell（已有本地安装）启动 CDP 9222：

```powershell
& "$env:LOCALAPPDATA/ms-playwright/chromium_headless_shell-1208/chrome-headless-shell-win64/chrome-headless-shell.exe" --remote-debugging-port=9222 --no-sandbox --user-data-dir="$env:TEMP/sg-mature-cdp" about:blank
```

另一个终端，在 CLI `check` 生成当前产物后：

```powershell
node stone-guardian-tests/preview-selftest.mjs feed --full
node stone-guardian-tests/preview-selftest.mjs detail
```

包装器在 CLI 的 30 秒握手窗口内立即接入，驱动官方手机容器，使用 CDP 原生 touchStart/touchEnd。它记录绘制的文字与坐标作为只读证据，不修改战斗数值、随机种子或时间。Feed 完整自检实际训练、选卡、释放技能、过三波、进入详情、切回 Feed、续局、击杀首领、十波通关、返回整备。详情冷启动另行验证。

模拟器会把短间隔同点触摸视为浏览器手势并抑制第二次 pointerdown；测试把暂停与继续隔开至少 500ms，按独立点按验证。设备上的双击/宿主手势仍需真机复验。

截图和 JSON 报告默认写到 `%TEMP%/sg-container-feed`、`%TEMP%/sg-container-detail`；CLI 全量日志写到 `%TEMP%/sg-art-preview-*.log`。每次断言失败退出非零；修改游戏后须重新 check。

## 美术与进化

```powershell
& 'C:\Program Files\nodejs\node.exe' stone-guardian-tests/art-evolution.mjs
& 'C:\Program Files\nodejs\node.exe' stone-guardian-tests/art-visual.mjs
```

前者验证真实训练的五阶、伤害成长、波间进化动画、波次怪物阶级以及首领半血更换外形。后者验证四张图片加载与五种阶级的战斗布局，输出 `%TEMP%/sg-art-visual/`。后者注入展示角色与怪物，只用于目检美术，不能当作实际通关。美术源图和构建脚本在 `../stone-guardian-art/`。

## 真实入口与后台验证

```powershell
node stone-guardian-tests/serve.mjs "C:/Users/Administrator/Documents/Trae-CN/default/stone-guardian" "C:/Users/Administrator/Documents/Trae-CN/default/stone-guardian-tests" 8899
node stone-guardian-tests/main-flow.mjs
```

`main-flow` 加载真实 index/main/SDK；仅宿主通信使用替身，以断言后台冻结和云档恰好写一次。它通过真实触摸实际通关，再运行无训练失败局并重开，不注入伤害或加快逻辑时间；使用游戏自身 2× 按钮。证据位于 `%TEMP%/sg-main-flow`。

字体复核：

```powershell
& "C:/Program Files/Python313/python.exe" stone-guardian-tests/font-build.py
```

有完整开源源字体时，可追加其路径裁剪。完整字体保留工程外，仅约 171KB 的修改版子集入包；OFL 许可证随包。
