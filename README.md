# 抖音互动游戏仓库

按游戏组织源码、资源、设计资料和验证工具。每款游戏占一个顶层目录，可以独立开发、校验和打包。

## 游戏

| 目录 | 游戏 | 状态 |
|---|---|---|
| [stone-guardian/](stone-guardian/README.md) | 石像守卫战 | 已有可运行的十波塔防工程 |
| [yasuo-tempest/](yasuo-tempest/README.md) | 亚索·疾风狂潮 | 可试玩；峡谷大地图、野区与龙增益、每六级换肤 |

《一触满天》已删除。新作《亚索·疾风狂潮》使用独立目录 `yasuo-tempest/`。

## 统一目录

```text
<game-id>/
├── README.md       # 游戏介绍、运行和验证方法
├── game/           # 可运行工程；包含入口、源码和实际使用的资源
├── art/            # 美术母图、资产构建工具和图鉴
├── tests/          # 该游戏的验证脚本和测试说明
└── docs/           # 玩法、设计和验收记录
```

按实际需要添加子目录，不要求每款游戏创建空目录。目录名使用稳定的英文游戏标识，中文名称写在各游戏的 README 中。

**抖音 CLI 的目标必须是 `<game-id>/game/`。** 不对仓库根目录或整款游戏的外层目录打包，避免把母图、文档和测试脚本放入内容包。

## 石像守卫战

从仓库根目录执行：

```bash
douyin-interact-bridge-cli check stone-guardian/game --json
douyin-interact-bridge-cli preview stone-guardian/game
node stone-guardian/tests/mechanics.mjs
node stone-guardian/tests/art-evolution.mjs
node stone-guardian/tests/cloud.mjs
node stone-guardian/tests/simulation.mjs
```

完整说明见 [游戏 README](stone-guardian/README.md) 和 [测试说明](stone-guardian/tests/README.md)。

仓库辅助文件保存在 `.tools/`；本地生成的内容包、依赖和日志由 `.gitignore` 排除，临时截图和验证输出默认使用系统临时目录。
