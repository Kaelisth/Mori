# Mori 测试与动效预览

以下命令都在仓库根目录执行。请先按[项目说明](../README.md)安装依赖。测试夹具随源码提供，不需要访问自己的音乐库。

## 单元测试

```sh
npm test
```

只用 Node.js 即可运行。歌词测试覆盖 LRC 时间戳、偏移量、增强时间标记、多语言时间对齐和三万行长文本。文件测试覆盖九种格式、封面优先级、非法文件、重复路径、分批扫描及多种文本编码。

## Linux 界面测试

在 Linux x64 上安装 Xvfb、xauth、Electron 所需的系统库以及中日文字体，例如 Noto Sans CJK。推荐使用单独的虚拟显示器，避免鼠标、键盘焦点和复制歌词的剪贴板测试影响桌面。测试会实际播放短音频。

```sh
npm run runtime:linux
npm run generate
xvfb-run -a -s "-screen 0 1920x1200x24" npm run test:ui -- --source
```

若已经构建 Windows 便携包，去掉 `--source` 即可测试 `pkg/Mori/resources/app.asar` 和旁边的 `app.asar.unpacked`。以下命令执行全部九组界面测试。

```sh
xvfb-run -a -s "-screen 0 1920x1200x24" npm run test:ui -- --full
```

界面测试通过 Playwright 控制 Linux Electron。它们验证应用层代码，Windows 启动器、系统音频驱动和窗口管理行为仍需在目标电脑验证。默认运行时路径为 `.cache/linux/electron`，也可以用 `MORI_ELECTRON` 指向本地 Linux Electron。运行期间每组测试拥有独立的本地资料目录。生成的 `testprofiles/` 和 `logs/` 已加入忽略列表。

| 范围 | 脚本 | 主要检查 |
| --- | --- | --- |
| 核心 | `library.cjs` | 选专辑、队列、歌单、迷你模式、搜索、导入与实际解码 |
| 核心 | `regression.cjs` | 进度拖动、切歌、循环、收藏、重启和拖放。在打包模式下同时验证 ASAR 路径变化 |
| 核心 | `personal-test.cjs` | 编辑头像与资料、听歌计时、排序、删除示例曲目及保留个人歌单 |
| 核心 | `motion-tests.cjs` | 专辑间距、切换方向、封面过渡、歌词间距和动画结束状态 |
| 扩展 | `gestures.cjs` | 鼠标拖动、歌词预览、多种窗口比例、长句和减少动态效果 |
| 扩展 | `behavior.cjs` | 淡入淡出、后台播放、快速切歌、随机播放、歌词导入及播放状态恢复 |
| 扩展 | `listening-test.cjs` | 风格标签、收藏歌手、倍速计时和最近添加 |
| 扩展 | `chart-check.cjs` | 近 7 天与近 30 天的柱高、日期、百分比及长昵称布局 |
| 扩展 | `large.cjs` | 用一万条模拟记录检查专辑、搜索、队列和歌曲列表的滚动定位 |

`tests/fixtures/formats/` 包含合成单音、封面图片和用于验证跳过无效输入的文件。`media/` 与 `tags/` 是附带不同元数据的试音片段，另有同名的原文、译文与读音歌词。无需另外安装转码器即可运行以上测试。

## 预览与兼容性

单独运行下列脚本时也请使用独立显示器。动画采样仅记录当前测试环境的结果，不设固定帧率门槛。

```sh
# 专辑、播放页和歌词滚动截图
xvfb-run -a -s "-screen 0 1920x1200x24" node tests/compare.cjs 1600 946 preview pkg/Mori/resources/app.asar

# 专辑展开和播放页切换的分时截图，直接加载 app/
xvfb-run -a -s "-screen 0 1920x1200x24" node tests/frames.cjs

# 实际播放六首试听曲的片段，再截取个人主页
xvfb-run -a -s "-screen 0 1920x1200x24" node tests/profile-preview.cjs

# 逐帧导出至 logs/demo.mp4，需额外安装带有 libx264、AAC 编码器的 FFmpeg
xvfb-run -a -s "-screen 0 1920x1200x24" node tests/movie.cjs 1600 946 60 demo

# 可选的 1.0 升级验证，需要本地已有且可信的旧版 ASAR
xvfb-run -a -s "-screen 0 1920x1200x24" node tests/upgrade-check.cjs pkg/Mori/resources/app.asar /path/to/1.0/app.asar
```

视频脚本在测试进程中控制播放时钟和动画时间，渲染实际界面并按时间对齐配乐。输出的 60 帧视频用于查看动画细节，实时帧间隔请查看 `motion-tests.cjs` 的终端采样结果。
