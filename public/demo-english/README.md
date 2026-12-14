# 双语英语示例教材源

在播放器打开「选课 → 在线教材 → 管理 → 添加教材源」。名称可填「每日英语」，地址填播放器站点根地址加 /demo-english/data.json。例如电脑本机开发地址为 http://127.0.0.1:5173/demo-english/data.json 。手机使用电脑的局域网 IP 或部署域名。

## 目录和文件

- data.json 列出两本书。key 是书籍唯一标识，title 是显示名称，path 是相对于 data.json 的目录，也可以是完整的 HTTP(S) 目录链接。
- daily/book.json 和 stories/book.json 按显示顺序列出课程。title 可以改名，filename 填文件名主体，不加扩展名。
- 每课使用一对同名的 .mp3 和 .lrc。音频由 Windows Microsoft Zira Desktop 英文语音逐句合成，字幕按合成时长生成，英文在前，中文在后，以竖线分隔。每个时间戳是该句的起点，下一句的起点也是上一句的参考终点。
- 每本书各有 001、002 两课，每课 8 句。文本文件用 UTF-8 保存。

## 如何扩充

1. 在 daily 里放入 003.mp3 和 003.lrc，在 daily/book.json 的 units 数组末尾追加一项，例如 `{"title":"003. At the Market","filename":"003"}`。用逗号分隔各项，最后一项后面不要加逗号。
2. 新增书籍时复制 daily 目录为 travel，换好课程文件和 book.json，在 data.json 的 books 里追加 `{"key":"travel","title":"旅行英语","path":"./travel"}`。
3. 更新后在播放器选择对应课本并点击「刷新目录」。已有课程的字幕有缓存，新版练习如需独立记录可使用新文件名。教材源地址、key、filename 决定进度归属，改这些值会产生新的记录。
4. 单独部署时上传整个 demo-english 目录，填写可直接访问的 data.json 地址。跨域托管时，JSON、LRC、MP3 都需要允许播放器站点跨域读取。HTTPS 页面请使用 HTTPS 地址。

当前播放器会将开头的问句视为课前提问，制作对话时建议首句用陈述句，以便全部内容进入听写和背诵。
