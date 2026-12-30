# V0.1.0 离线构建

目标为 D878UV II / V100 和 2025-07-25 版 V4.00。上游通用构建与 Modern 使用不同的基线。以下命令从仓库根目录运行，整个流程不需要连接手台。只体验网页可直接跳到[模拟器说明](../../simulator/README.md)。

## 1. 准备环境

使用 Linux 或 WSL、Bash、`flock`、Python 3.10+、venv 和 Clang 14。验证环境为 Ubuntu、Python 3.13、Clang 14.0.6。确保 `clang --version` 显示 14.0.x。如系统只有 `clang-14`，可以把 `/usr/lib/llvm-14/bin` 放在 PATH 最前。固件对比检查依赖编译器输出，不建议跳过断言。

```bash
git clone --branch modern https://github.com/sharppppoint/anytone878_kitchen.git
cd anytone878_kitchen
git switch --detach V0.1.0  # 仅复现该版本时执行
bash scripts/setup_venv.sh
.venv/bin/python -m pip install Pillow
.venv/bin/python -I scripts/get_firmware.py /path/to/UV-V400.zip /path/to/UVII-V400.zip
```

原厂文件需自行提供。`firmware/` 下应有 `D878UV_V4.00_20250725` 和 `D878UVII_V4.00_20250725` 两组三件套，每组包括 `.CDD`、`.CDI`、`.spi`。Kitchen 需要两个机型的材料做映射，仅为二代生成候选。无需 Ghidra、解锁基线或 USB 调试基线。

## 2. 生成本地字模

仅使用有权使用的字体。下例是 WSL 中访问已安装字体的路径，请按本机调整。原构建使用 Pillow 13.0.0。`--variable` 使用 Bahnschrift 的字重和字宽轴，若换成普通静态字体请省略。确保中文字体覆盖所需字符，并检查字形是否正确。

```bash
.venv/bin/python -I modern/build_type.py /mnt/c/Windows/Fonts/bahnschrift.ttf --variable
.venv/bin/python -I modern/fontbuild.py /mnt/c/Windows/Fonts/HarmonyOS_Sans_SC_Medium.ttf
```

默认生成 `.local/fonts/type.h` 和 `cjk.h`，包含 121 个中文及其他双字节字形。要扩充，给第二条命令添加 `--extra .local/extra.txt`，该文件仅需 UTF-8 编码的附加汉字，须能转为 GBK。每字约占 51 字节。无需提供信道记录。原本机 RC2 使用 165 个字形，默认构建与本机版本的镜像哈希会不同。未覆盖的汉字回退到原厂字体。字模不随代码发布。

## 3. 构建与回归

```bash
bash modern/build.sh
cat out/modern/candidate/verification.json
# 可选，使用 Node.js 将 LCD 总线回放转为 PNG
node modern/frame.cjs main step rx resume
```

构建时只在临时目录调整 AIS 绘制链和原厂基线加载，源码不在原地打补丁。`KITCHEN_VENV` 和 `MODERN_FONTS` 可指定已有的 Python 环境和字模目录。脚本会先重建七模块基准，再两次构建带 Modern 的镜像，比较输出、挂接范围、模块表、原厂向量和大小。随后用 Unicorn 执行以下检查。

| 脚本 | 覆盖内容 |
| --- | --- |
| [verify.py](../../modern/verify.py) | 原厂哈希、七模块二进制一致性、两处显示挂接、重复构建、空间余量 |
| [integrate.py](../../modern/integrate.py) | 二代包识别、DMR/TNC/AIS 的待机调用顺序与状态保护 |
| [menutest.py](../../modern/menutest.py) | 原厂菜单行映射、中英文列表、TNC 开关、LCD 窗口与回退 |
| [fulltest.py](../../modern/fulltest.py) | 从 UI 分派进入，换台、接收、恢复和重绘次数 |
| [replay.py](../../modern/replay.py) | 可选的历史设备快照回归，公共构建不依赖此步骤 |

以 `Verified candidate` 和本次退出码 0 为准。输出在 `out/modern/candidate/`，日志在 `out/modern/logs/`。失败时上一次成功产物可能仍在，请先核对哈希。脚本不写手台。若断言失败，先检查原厂包、工具链、模块顺序和字体大小，保留失败信息。

## 4. 参考值与私有回放

| 输入或产物 | SHA-256（CDD） |
| --- | --- |
| UV II 原厂 | `8f840cfcfc1bb9acab65429ced211481eeb80079725ec46cf225afce071afeeb` |
| 七模块基准 | `682f4e4402c7c9b69100592829dbd0e7b5a6afefb92676135aefead832240b68` |
| RC1 实机写入包 | `5f09688e2d5cd736e57734eaad8eac4fff4b62934f961496e7e6b1c4bd45bf71` |
| RC2 本机 165 字形 | `28903142087e684d6391e8de7e3ef1e95e0a77200af78b9f5011bf5362f0a883` |
| 121 字形参考构建 | `3550ce1710c5cf029125b629d7ed4acb6a0fd61dff6e0cf6185ca29aad5fccc5` |

最后两行取决于本机字体版本和光栅化环境。验证时使用相同输入比较，不能直接以不同字体的哈希判断失败。

历史回放使用固定布局的测试数据。`MODERN_REPLAY` 指向私有的 `02500000.block`、`00800000.block`、`01000000.block` 所在目录，`MODERN_RC1` 可指向原 RC1 的 CDD 和 `mods.map` 所在目录，均用绝对路径。回放对三分区配置和字库覆盖有特定假设，其他写频数据不一定适用。请勿提交这些文件、回放生成的图像或设备日志。
