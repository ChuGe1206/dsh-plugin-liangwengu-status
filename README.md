# DSH 插件：梁文峰 / 梁文谷时段

一个给 [DeepSeek Harness](https://deepseek-harness.github.io/deepseek-harness/) 用的 Web 插件：在会话右上角用两个原创 Q 版表情包头像，显示当前是「梁文峰」还是「梁文谷」计费时段，并直接给出北京时间和切换倒计时。

![DSH Plugin](https://img.shields.io/badge/DSH-Plugin-blue)
![DeepSeek Harness](https://img.shields.io/badge/DeepSeek-Harness-4d6bfe)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](LICENSE)

## 功能

- **梁文峰**：黑框眼镜理工男，山形翘发，暖橙太阳背景，精神饱满。
- **梁文谷**：同一位角色，谷形垂发，冷青月亮背景，闭眼端着一杯冒热气的茶。
- 徽章直接显示简称（不含“时段”）、北京时间时钟和距下一次切换的倒计时，每秒刷新。
- 悬停只显示一行：`当前时间 17:42:08 · 距离梁文谷时段还有 00:17:52`（按下一时段显示梁文峰或梁文谷）。
- 左键点击（键盘聚焦后按 Enter / 空格）会打开完整说明浮层：完整时段名、高峰/空闲、当前时间、倒计时与下次切换时间。
- 窄栏按剩余宽度依次收起倒计时、时钟和文字，最窄只保留头像。
- 跨时段时头像轻弹一下；遵守系统“减少动态效果”设置。
- 纯本地计算，无网络请求，不读取或上报会话内容。

## 插件标记

- 仓库 topics：`dsh-plugin`、`dsh`、`deepseek-harness`、`deepseek`、`ui-plugin`、`plugin`、`countdown`
- 包名：`dsh-plugin-liangwengu-status`
- 清单：`package.json` 中的 `dsh.bundle` 与 `dsh.client`
- 宿主版本兼容范围：`^0.3.0-rc.5 || ^0.4.0-rc.1`

## 安装

适配 DeepSeek Harness 0.4.0-rc.1，并保留对 0.3.0-rc.5 的兼容。

### 通过 `dsh plugin` 命令安装（CLI profile）

在安装了 `dsh` CLI 的机器上，对 CLI 使用的 profile 直接安装本仓库 GitHub Release 的预构建包：

```sh
dsh plugin --profile web add https://github.com/ChuGe1206/dsh-plugin-liangwengu-status/releases/download/v1.1.0/dsh-plugin-liangwengu-status-1.1.0.tgz
```

把 `web` 换成你实际使用的 CLI profile，然后重启或刷新 DSH。`desktop` profile 由 Electron 桌面应用独占管理，CLI 会拒绝操作它；桌面端请使用下面的方法。升级时把 URL 里的版本号换成新 Release 的版本号重新执行即可。

### 在桌面端安装

在 DeepSeek Harness Desktop 中打开 **插件 / Plugins → 添加插件**，粘贴同一个 GitHub Release tarball URL 即可（支持包名、Git 地址、tarball 和本地目录）。安装 `dshmarket` 后，经过插件市场审核收录也可以直接在市场里一键安装。

包名已经使用未占用的 npm 名称 `dsh-plugin-liangwengu-status`，并移除了 `private` 限制，后续也可以发布到 npm；当前版本以 GitHub Release tarball 为安装来源。

## 时段规则

规则来自 [DeepSeek API 定价页](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/)（2026-12-23 查阅）：

- 全部按北京时间（UTC+8）判断。
- 周一至周五（不含中国法定节假日）09:00–12:00、14:00–18:00 为高峰「梁文峰时段」。
- 其他时间，包括周末和中国法定节假日全天，为空闲「梁文谷时段」。调休上班的周末仍按周末算。
- 内置国务院办公厅公布的 2026、2027 年放假安排；未收录年份暂按普通工作日处理，详见 [docs/DETAIL.md](docs/DETAIL.md)。

## 测试

需要 Node.js 18+：

```powershell
node tests/schedule.test.mjs
node tests/ui.test.mjs
node tests/package.test.mjs
```

21 项测试覆盖：峰谷边界、2026/2027 法定节假日、调休周末、UTC 输入、下一次切换、时钟与倒计时格式、每秒刷新、图标、点击浮层、读屏文案、窄栏断点、对比度、包清单、打包安装文档和 MITNC-1.0 许可证元数据。

## 文件

| 文件 | 作用 |
| --- | --- |
| `client.js` | Client 端时段判定、头像 SVG、时钟/倒计时、悬浮与点击浮层 |
| `index.js` | 空 Host 半边 |
| `package.json` | bundle 清单与 DSH 版本约束 |
| `cordis.patch.yml` | 插件行 |
| `locale/` | 中英文插件元数据 |
| `docs/DETAIL.md` | 插件详情与限制 |
| `icon.svg` | 插件行图标 |
| `LICENSE` | MITNC-1.0 许可证原文 |
| `tests/` | Node 测试 |

## License

[MITNC-1.0](LICENSE)（MIT + NO CLAUDE）© 2026 ChuGe1206。

除 Anthropic, PBC 及其关联方等“除外方”外，本作品按 MIT 风格条款供使用、修改、分发与商用；对除外方不授予任何权利，并保留文本与数据挖掘权。完整条款见 [LICENSE](LICENSE)，协议原文来自 [the-shop/mitnc](https://github.com/the-shop/mitnc)。该协议不是 OSI 认证的开源许可证，而是 source-available；GitHub 会把它归类为 `Other`。
