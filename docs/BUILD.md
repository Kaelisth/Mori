# 从源码运行和打包 Mori

Mori 使用 Electron 45.7.0，曲库扫描由 `music-metadata` 读取本地标签。开发与打包在仓库根目录操作。用户直接下载 [Windows 单文件版](https://github.com/Kaelisth/Mori/releases/tag/v1.1.0) 即可，无需安装本文中的工具。

## 准备环境

| 工具 | 用途 |
| --- | --- |
| Node.js 22.12+ 与 npm | 安装依赖、运行构建命令。发布时使用 Node.js 24 |
| Python 3.9+ | 合并渲染层代码、下载并校验 Electron。基础构建只用标准库 |
| NSIS 3 Unicode | 生成 Windows x64 便携包。发布时使用 3.11 |
| 7-Zip（`7z` 或 `7zz`） | 解包校验 EXE。推荐 25.01 或更高版本 |

Windows 在默认安装目录中可以自动找到 NSIS 和 7-Zip。使用其他路径时，分别设置 `MAKENSIS` 和 `SEVEN_ZIP` 为可执行文件的完整路径。Windows 默认运行 `python`，Linux 默认运行 `python3`，也可以通过 `PYTHON` 指定解释器。

在 Debian 或 Ubuntu 上，可通过 `sudo apt install python3 nsis 7zip` 安装构建工具。旧发行版中的 7-Zip 包名为 `p7zip-full`。图形界面测试另见[测试说明](../tests/README.md)。

## 安装与运行

```sh
git clone https://github.com/Kaelisth/Mori.git
cd Mori
npm ci
npm run setup
npm start
```

根目录的锁文件固定打包和测试工具版本，`npm run setup` 根据 `app/package-lock.json` 安装播放器的运行依赖。`npm start` 会生成应用脚本，并在当前平台启动开发版 Electron。支持的下载目标是 Windows x64 和 Linux x64。可通过 `MORI_ELECTRON` 指定本地 Electron 路径。

在已使用正式版的电脑上调试时，建议指定独立的用户数据目录，避免开发操作改动已有歌单或统计。例如在 PowerShell 中执行以下命令。

```powershell
npm start -- "--user-data-dir=$PWD\testprofiles\dev"
```

## 构建和校验

```sh
npm run build
npm run verify
npm test
```

1. `merge.py` 从 `scripts/` 生成 `app/ui.js` 和 `app/app.css`，然后逐个检查应用脚本语法。
2. `tools/electron.py` 下载官方 Windows x64 运行时，核对 SHA-256 并解压到 `.cache/windows/`。`runtime.mjs` 写入图标和版本信息，关闭生产包的 Node 命令行调试入口。
3. `pack.mjs` 生成 `pkg/Mori/resources/app.asar`。12 首示例音频单独放在相邻的 `app.asar.unpacked` 中，便于根据用户选择跳过解压。
4. `pkg/mori.nsi` 将运行时与应用打包成 `pkg/Mori-1.1.exe`。普通用户权限即可启动，退出后清理临时运行目录。
5. `npm run verify` 用 7-Zip 在单独的临时目录中解包，逐一比对运行时文件、应用源码与试听曲目，打印 ASAR 和 EXE 的 SHA-256。

构建对应版本之后，也可以用 `npm run verify -- "下载文件的路径"` 对照本地打包目录检查已下载的 EXE。重打包时文件时间和 NSIS 版本可能影响外层 EXE 的哈希。核对正式下载的完整性时，应使用 [Releases](https://github.com/Kaelisth/Mori/releases) 随附的 `SHA256SUMS.txt`。

### 缓存 Electron

下载受限时，可从 [Electron v45.7.0](https://github.com/electron/electron/releases/tag/v45.7.0) 获取对应压缩包，按原文件名放入根目录下的 `.cache/`，无需手动解压。校验值固定在 [tools/electron.py](../tools/electron.py) 中。

- `electron-v45.7.0-win32-x64.zip` 用于构建 Windows EXE 和 Windows 开发运行。
- `electron-v45.7.0-linux-x64.zip` 用于 Linux 开发和图形测试，可执行 `npm run runtime:linux` 提前准备。

## 修改源码

| 位置 | 内容 |
| --- | --- |
| `app/main.cjs`、`app/preload.cjs` | 窗口、系统文件对话框、单实例、页面与主进程的通信 |
| `app/files.cjs`、`app/lyrics.js` | 扫描、元数据、封面、歌词读取及多语言时间对齐 |
| `app/local.cjs` | 个人资料、听歌统计和删除示例音乐的持久化 |
| `app/demo.js`、`app/media/` | 演示曲目、封面、歌词、图标及音频 |
| `scripts/00.js` 至 `05.js` | 动画基础、音频和队列、曲库渲染、播放页、菜单与事件 |
| `scripts/shelf.*`、`player.*`、`word.*`、`wash.js` | 专辑展开、封面过渡、歌词滚动和动态背景 |
| `scripts/profile.*`、`stats.js` | 资料编辑、图表、时长和排序 |
| `scripts/input.js`、`rows.js` | 鼠标与键盘交互、长列表渲染 |
| [tests/](../tests/README.md) | 单元测试、回归测试、夹具和预览脚本 |
| [tools/music/](../tools/music/README.md) | 12 首试听器乐的合成工具及音频校验方法 |

修改渲染层时编辑 `scripts/` 下的源文件，运行 `npm run generate`，把有变化的 `app/ui.js` 和 `app/app.css` 一起提交。`npm start` 和 `npm run build` 也会自动生成这两个文件。不要把本地用户目录、试听测试记录、依赖缓存和 EXE 提交到 Git 历史中。
