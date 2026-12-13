<div align="center">
  <img src="app/media/logo.png" width="72" alt="Mori 图标">
  <h1>Mori 音乐</h1>
  <p>用专辑封面翻阅本地曲库，跟着歌词听歌。为 Windows 桌面设计，无需登录。</p>
  <p>
    <a href="https://github.com/Kaelisth/Mori/releases/download/v1.1.0/Mori-1.1.exe"><strong>下载 Windows x64 版</strong></a>
    &nbsp;·&nbsp;
    <a href="https://github.com/Kaelisth/Mori/releases/tag/v1.1.0">版本说明与校验文件</a>
    &nbsp;·&nbsp;
    <a href="https://raw.githubusercontent.com/Kaelisth/Mori/v1.1.0/docs/preview.mp4">观看 22 秒动效演示</a>
  </p>
  <p>v1.1.0 &nbsp;·&nbsp; Windows 10 / 11 x64 &nbsp;·&nbsp; 单文件免安装 &nbsp;·&nbsp; MIT</p>
</div>

![Mori 专辑页，当前专辑展开，左右排列相邻的专辑书脊](docs/images/Albums.png)

## 第一次使用

1. 在 [Releases](https://github.com/Kaelisth/Mori/releases) 下载 `Mori-1.1.exe`（约 172.4 MiB），双击运行。启动时会解压到临时目录，建议预留至少 400 MB 可用空间。
2. 把音乐文件或文件夹拖进窗口，也可以按 `Ctrl + O` 添加文件，按 `Ctrl + Shift + O` 添加文件夹。Mori 保留原文件的位置，移动文件后需要重新导入。
3. 点击专辑书脊展开封面，点播放按钮开始听歌。点底栏的封面或按 `Enter` 进入播放页，按 `Esc` 返回曲库。

支持 MP3、FLAC、M4A、AAC、WAV、OGG、OGA、Opus 和 WebM。实际解码取决于文件使用的音频编码。

> 当前版本未做代码签名，Windows 可能显示未知发布者。请从本仓库的 Releases 获取文件，并核对 SHA-256。已在 Linux Electron 环境完成应用测试和 Windows 包解包校验，尚未完成 Windows 桌面启动实测。

<details>
<summary>用 PowerShell 核对下载文件</summary>

在下载目录中执行以下命令。

```powershell
Get-FileHash .\Mori-1.1.exe -Algorithm SHA256
```

v1.1.0 发布文件的 SHA-256 为 `9cec76b2685c4bc2a8e6f3985ba3edb3f129367197b9a348e498418e5b0f5cd0`。如果结果不同，请重新从 Releases 下载。

</details>

## 专辑与播放

- **翻阅专辑**　用滚轮、方向键或拖动底部刻度定位专辑。右上角依次提供「标题 A-Z」「常听音乐」「最近添加」，再次点击同一项可反转顺序。菜单里保留了「发行时间」。
- **整理曲库**　按歌曲、专辑和艺人浏览，搜索标题或歌手，自建歌单、收藏歌曲，或将选中的歌曲安排为下一首。
- **连续播放**　可切换顺序、随机、列表循环与单曲循环，设置自动切歌淡入淡出、0.5–2 倍播放和记住进度。迷你播放器可置顶。

![Mori 播放页，左侧为封面和控制区，右侧为当前歌词、译文及罗马音](docs/images/Player.png)

### 歌词怎么放

将歌词与音频放在同一文件夹。原文、译文和罗马音可分开保存，使用相同的时间戳对齐。

```text
春潮.flac
春潮.lrc
春潮.zh.lrc
春潮.romaji.lrc
```

播放页支持点击歌词跳转、滚动预览，以及按 0.5 秒调整歌词时间。可在「歌词设置」里更改字号，隐藏翻译、罗马音或非当前行的模糊效果。也可以直接拖入 `.lrc` 或 `.yrc` 文件。

## 个人主页

单击左下角头像可打开个人主页。在「编辑资料」中上传并裁剪头像，设置昵称、状态、颜色与个性签名。

![Mori 个人主页，展示听歌时长、常听歌曲、喜爱歌手和音乐风格](docs/images/Profile.png)

| 统计项目 | 计算方式 |
| --- | --- |
| 听歌时长 | 按实际播放时间累计。暂停、拖动跳过的部分不计入，倍速播放按实际耗时计算。可查看近 7 天或近 30 天的柱状图。 |
| 常听音乐 | 每遍听满 30 秒，或短曲听满一半，记为一次。曲库先按播放次数，再按累计时长排序。个人主页的常听歌曲按时长排列。 |
| 喜爱歌手 | 在艺人详情页点星标收藏。已收藏的歌手优先显示，其余按听歌时长排列。 |
| 音乐风格 | 读取歌曲的风格标签并按时长统计占比。缺少标签时，可在「歌曲信息」中编辑，改动仅保存在本地曲库。 |

### 数据和示例音乐

- 头像、资料、听歌记录、歌单和偏好保存在当前 Windows 用户的 `%APPDATA%\Mori` 下。备份时先退出播放器，再复制整个目录。音频原文件需另行备份。
- 内置 12 首器乐示例。封面、曲名、艺人信息和同步文字用于展示界面，试听音频由[合成脚本](tools/music/README.md)生成。
- 只想暂时隐藏示例时，在「设置」中关闭「显示内置试听专辑」。选择「删除全部示例音乐」会立即清除示例曲目及其相关记录，下次启动也会跳过示例音频。本地音乐和原文件都会保留。

## 常用快捷键

| 快捷键 | 操作 | 快捷键 | 操作 |
| --- | --- | --- | --- |
| `Space` | 播放或暂停 | `Enter` / `Esc` | 打开播放页或返回 |
| `←` / `→` | 专辑页翻阅专辑，播放页快退或快进 5 秒 | `Ctrl + ←` / `Ctrl + →` | 上一首或下一首 |
| `↑` / `↓` | 音量增减 | `M` | 静音 |
| `Ctrl + F` | 搜索曲库 | `Q` | 播放队列 |
| `L` | 喜欢或取消喜欢 | `F11` | 全屏 |
| `Ctrl + ,` | 设置 | `Home` / `End` | 定位首张或末张专辑 |

## 从源码运行

准备 Node.js 22.12 或更高版本、Python 3.9 或更高版本和 Git。推荐使用 Node.js 24。首次启动会下载并校验 Electron 45.7.0。

```sh
git clone https://github.com/Kaelisth/Mori.git
cd Mori
npm ci
npm run setup
npm start
```

安装 NSIS 3 和 7-Zip 后，执行 `npm run build` 生成 `pkg/Mori-1.1.exe`，再执行 `npm run verify` 校验打包结果。构建机可使用 Windows x64 或 Linux x64。

[构建与源码结构](docs/BUILD.md) · [运行测试](tests/README.md) · [合成示例音乐](tools/music/README.md) · [动效演示文件](docs/preview.mp4)

## 许可证

项目代码采用 [MIT 许可证](LICENSE)。Electron、Chromium 和其他第三方依赖遵循各自的许可证。
