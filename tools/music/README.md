# 合成示例音乐

Mori 1.1 随附 12 首器乐示例。播放器直接读取 [app/media](../../app/media)，运行或打包时都无需安装 Python 的音乐合成依赖。想修改旋律、编配或音色时，可以用这里的脚本重新生成音频。

## 运行

在仓库根目录执行以下命令。推荐 Python 3.12，并提前将带有 FLAC 和 `libvorbis` 编码器的 FFmpeg 加入 PATH。

```sh
python -m venv tools/music/.venv
```

在 Windows PowerShell 中执行 `.\tools\music\.venv\Scripts\Activate.ps1` 激活虚拟环境。在 Linux 或 macOS 中使用 `source tools/music/.venv/bin/activate`。

```sh
python -m pip install -r tools/music/requirements.txt
python tools/music/compose.py --check
```

脚本会依次生成全部曲目，保存到 `tools/music/rendered/`。指定编号可以只生成部分曲目，例如以下命令生成两首长曲。

```sh
python tools/music/compose.py 2 10 --out tools/music/rendered/long
```

`--out` 接受相对于当前工作目录的路径或绝对路径。目标目录必须是新目录，脚本会拒绝写入已有目录和项目的 `app/` 目录。试听文件不会替换播放器的内置文件。

## 曲目和编配

编号对应 [app/demo.js](../../app/demo.js) 中的曲目次序，从 0 开始。全部音频为 44.1 kHz 立体声。曲名和艺人用于演示界面，音频由代码合成。

| 编号 | 编配 | 格式 |
| --- | --- | --- |
| 2 | 96 小节，78 BPM，5 分 00 秒 | 16 位 FLAC |
| 10 | 76 小节，84 BPM，3 分 41 秒 | Ogg Vorbis，质量 4.25 |
| 0、1、3 至 9、11 | 16 至 24 小节的短曲 | Ogg Vorbis，质量 3.3 |

- `scores` 定义音高偏移、和弦、短曲旋律、乐器和节奏。旋律中每个字符占一个八分音符，`-` 延音，`.` 休止。
- `panels`、`form` 和 `section_instruments` 决定两首长曲的四小节段落、排列和动态变化。
- `voice` 和 `drums` 用振荡器、包络和滤波噪声生成乐器音色。混音时加入立体声回声和卷积混响。
- `render` 根据曲目编号固定随机种子，`encode` 调用 FFmpeg 编码。

## 校验

`--check` 分别解码生成文件和内置文件，再比较 32 位浮点 PCM 的 SHA-256。这样可以排除 Ogg 流序列号等容器信息对结果的影响。任一曲目不同，脚本会列出相应文件名并以非零状态退出。修改乐谱后可省略 `--check`，直接试听新编曲。

用于对照的环境是 Python 3.12、NumPy 2.3.5、SciPy 1.17.0 和 FFmpeg 7.1.5。其他平台、处理器或编解码器版本可能产生细微的数值差异。
