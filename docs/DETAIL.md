# 梁文峰 / 梁文谷时段

在 DeepSeek Harness 的会话右上角，用两个原创 Q 版表情包头像显示当前 DeepSeek API 是高峰还是空闲时段：

- **梁文峰时段**：暖橙色太阳背景，黑框眼镜理工男的头发翘成小山峰，镜片后的眼睛亮晶晶。
- **梁文谷时段**：冷青色月亮背景，同一个角色头发塌成山谷，闭眼端着一杯冒热气的茶。

徽章上只显示简称「梁文峰」或「梁文谷」，旁边直接显示北京时间的当前时刻（如 `17:42:08`）和距下一次切换的倒计时（如 `距切换 00:17:52`）。倒计时每秒刷新；切回窗口时会立即重新校对。把鼠标停在徽章上，系统提示只保留精简的一行：`当前时间 17:42:08 · 距离梁文谷时段还有 00:17:52`（下一时段为峰时则显示「梁文峰时段」）。**点击徽章**（或用键盘聚焦后按 Enter / 空格）会展开一块说明浮层，写明完整的「梁文峰时段／梁文谷时段」、这是高峰还是空闲时段、北京时间、当前时刻、距切换的倒计时，以及下次切换的具体时间和切换后的状态。浮层可用 Esc、移开焦点或点击别处关闭。窄窗口下按剩余宽度逐级收起：先收起倒计时，再收起时间和分隔线，最窄只留下头像；完整信息仍保留在点击浮层和读屏名称里。跨时段时头像会轻弹一下；启用系统的“减少动态效果”时不播放动画。插件只在浏览器本地计算，不发起网络请求，不读取或上报会话内容。

## 判定规则

规则来自 [DeepSeek API 定价页](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/)（2026-12-23 查阅）：

- 全部按**北京时间（UTC+8）**判断，与电脑所在时区无关。
- 周一至周五（不含中国法定节假日）**09:00–12:00、14:00–18:00** 为高峰「梁文峰时段」。
- 其他时间，包括周末和中国法定节假日全天，为空闲「梁文谷时段」。调休上班的周末仍按周末算。
- 09:00、12:00、14:00、18:00 是切换点；例如 11:59:59 仍是梁文峰时段，12:00:00 起变成梁文谷时段。

## 内置节假日

包内只内置了国务院办公厅已公布的 2026、2027 年放假日期：

- [国务院办公厅关于 2026 年部分节假日安排的通知](https://www.gov.cn/zhengce/content/202511/content_7047090.htm)
- [国务院办公厅关于 2027 年部分节假日安排的通知](https://www.gov.cn/zhengce/content/202611/content_7085101.htm)

**限制：** 尚未公布或未收录的年份会按普通工作日处理，工作日恰逢法定节假日时可能误判为高峰。新一年安排公布后，需要更新 `client.js` 里的 `HOLIDAY_RANGES`。若 DeepSeek 修改计费规则，也需要同步更新插件。

## English

This bundle adds a small pill to the top-right session utilities. It shows an original cartoon portrait, the short name **Liang Wenfeng** or **Liang Wengu**, the current Beijing clock time, and a live countdown to the next switch. The values refresh every second and re-sync when the window regains focus. Hovering gives a short native tooltip with only the current time and the time until the next period. Clicking, tapping, or focusing the button and pressing Enter/Space opens a fuller panel with the full period name, the peak/off-peak meaning, Beijing time, current clock, countdown, and the next switch time. On narrow headers the countdown, then the clock, then the label are hidden in that order while the accessible name keeps the full message. Everything is computed locally in Beijing time; no network requests and no session content are read.

Peak is Monday–Friday (excluding Chinese statutory holidays) 09:00–12:00 and 14:00–18:00 Beijing time. All other times, including weekends and holidays, are off-peak. The embedded holiday calendar only covers the published 2026 and 2027 State Council schedules; later years are treated as ordinary workdays until the table is updated.
