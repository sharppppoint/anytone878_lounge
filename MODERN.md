# AnyTone 878 Kitchen · Modern V0.1.0

面向 **AT-D878UV II / D878UV2、V100、V4.00** 的实验性界面分支。V0.1.0 收录 Modern 03 RC2 源码、浏览器模拟器与离线测试。**实机停在 RC1，RC2 尚未刷机验收。** 本版仅发布源码。

[进展与已知问题](docs/modern/progress.md) · [开发路线与实机验收表](docs/modern/roadmap.md) · [构建和验证](docs/modern/build.md) · [模拟器操作手册](docs/modern/simulator.md)

## 先看什么

- 想体验交互，可以用 `node simulator/build.cjs` 生成本地网页。模拟器用示例数据，网页里的控制项可能还没有接入手台。
- 要改双频待机，先看 [modern.c](modern/src/modern.c) 中的 `idle_screen`、`modern_paint` 和缓存重绘条件。RC1 在上下键或旋钮换台后可能回到原厂界面，这是下一轮实测的首要问题。
- 要改菜单和字形，先看 [menu03.h](modern/src/menu03.h)、[font03.h](modern/src/font03.h) 和 [共享菜单核心](simulator/firmware/ui.c)。只有识别出的静态列表使用新绘制路径，动态分区列表仍由原厂绘制。
- 要改真实功能，先核对 [Kitchen 功能说明](docs/features.md) 和 [模块源码](patches/mods)。普通菜单、按键和信道上下文沿用原有入口。模拟器的 APRS 坐标、路径等交互需要逐项验证持久化与实际设备行为。

## 固件范围

`modern/build.sh` 从原厂镜像起步，依次加入 `tnc ais scope knobmenu fastscan scanstay snake modern`。保留原厂发射频段限制，不加入 USB 调试或免按键刷机。构建过程只读本地输入，不打开串口。上游通用构建流程使用不同基线，请按本分支的[构建说明](docs/modern/build.md)操作。

## 分支与版本

`modern` 为日常开发分支，基于 [madcamel/anytone878_kitchen 的 e40b885](https://github.com/madcamel/anytone878_kitchen/tree/e40b885ed623dddc2485a4ecc592a7fab8f3e467)。`main` 保留上游历史。引入上游更新时，请在独立分支复核模块地址、RAM、显示调用顺序和回归结果。固件内部的 Modern 模块版本 `4`、设备显示的 `V4.00` 和本仓库标签 `V0.1.0` 分别用于不同目的。

沿用上游 [MIT 许可](LICENSE)。请自行提供有权使用的原厂文件和字体。不要向仓库提交固件、字模、信道记录、设备标识、串口日志或手台备份。
