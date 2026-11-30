# 石像守卫战

原创竖屏 Canvas 2D 肉鸽塔防互动内容，使用抖音互动内容 SDK。

## 内容

- Feed 试玩三波，进入详情接续完整十波。
- 四职业英雄五阶形态，三阶和五阶觉醒职业能力。
- 升级三选一、金币训练、索敌、补给与星陨技能。
- 怪物三阶异化，首领狂怒蓄力与技能打断。
- 三档难度、勋章、最高分与云存档。

## 目录

- `game/`：可校验、打包和预览的游戏工程，含源码、运行资源、字体和 SDK。
- `art/`：原创美术母图、图集构建脚本、进化图鉴和美术验收说明。
- `tests/`：规则、平衡和浏览器容器验证脚本。
- `docs/`：玩法汇总与历史成熟度记录。

## 运行

先安装官方 `douyin-interact-bridge-cli`，然后在仓库根目录（`youyi/`）执行：

```powershell
douyin-interact-bridge-cli check stone-guardian/game --json
douyin-interact-bridge-cli preview stone-guardian/game
```

`preview` 会打开本地模拟器。工程不依赖 npm 安装；开发和验证脚本需要 Node.js 22 或更高版本。字体裁剪与美术构建脚本需要 Python、fontTools、Pillow 和 NumPy。

## 验证

```powershell
node stone-guardian/tests/mechanics.mjs
node stone-guardian/tests/art-evolution.mjs
node stone-guardian/tests/cloud.mjs
node stone-guardian/tests/simulation.mjs
```

容器验证方法见 [tests/README.md](tests/README.md)。生成产物、CLI 本地状态、日志和测试输出不属于源码提交。

字体许可见 [game/fonts/OFL-NotoSansSC.txt](game/fonts/OFL-NotoSansSC.txt)。SDK 的使用遵循其官方平台规则；美术来源与处理流程见 [art/ART-DIRECTION.md](art/ART-DIRECTION.md)。

玩法详见 [docs/玩法汇总.md](docs/玩法汇总.md)，历史验收记录见 [docs/MATURITY.md](docs/MATURITY.md)。
