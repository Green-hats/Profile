<div align="center">

<img src="assets/img/doll-64.png" width="76" height="76" alt="ghats.foo">

# ghats.foo

**Greenhats 的单屏 ANSI 交互式终端个人主页**

一个页面、不滚动；打开即是一台 Ghostty 风格的极简交互终端。

<p>
  <a href="https://ghats.foo">
    <img src="https://img.shields.io/badge/Live-ghats.foo-38f296?style=flat-square&labelColor=121418" alt="Live Site">
  </a>
  <img src="https://img.shields.io/badge/Dependencies-0-38f296?style=flat-square&labelColor=121418" alt="Zero Dependencies">
  <img src="https://img.shields.io/badge/CSP-strict%20(no%20unsafe--inline)-e4e7ec?style=flat-square&labelColor=121418" alt="Strict CSP">
  <img src="https://img.shields.io/badge/Node-%3E%3D18-e4e7ec?style=flat-square&labelColor=121418" alt="Node >= 18">
  <img src="https://img.shields.io/badge/Checks-59%20static%20%7C%2039%20tests-38f296?style=flat-square&labelColor=121418" alt="Verification Suite">
</p>

<p>
  <a href="https://ghats.foo">在线访问</a>
  &nbsp;·&nbsp;
  <a href="#界面预览">界面预览</a>
  &nbsp;·&nbsp;
  <a href="#核心特性">核心特性</a>
  &nbsp;·&nbsp;
  <a href="#命令与快捷键">命令与快捷键</a>
  &nbsp;·&nbsp;
  <a href="#快速开始">快速开始</a>
  &nbsp;·&nbsp;
  <a href="#架构设计">架构设计</a>
  &nbsp;·&nbsp;
  <a href="#定制指南">定制指南</a>
</p>

<br>

<a href="https://ghats.foo">
  <img src="docs/preview-desktop.png" alt="ghats.foo 黑夜模式桌面端预览 — ~/card 个人名片">
</a>

</div>

---

## 简介

**ghats.foo** 是一个零框架、零构建、零第三方依赖的静态个人主页，以 Ghostty 平面终端窗口为核心载体，将个人名片、精选开源项目与季节限定氛围融入真实的自上而下 TTY 交互体验中。

整站采用碳黑石墨（黑夜）与浅纸灰（白天）两套低噪配色，以标志性的翠绿（`--hat`）串联命令行提示符、块状光标、绿帽玩偶 ASCII 字符画与 Nerd Font 图标。支持自动持久化、跨标签页同步与首屏零闪烁切换。

## 界面预览

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/preview-projects.png" alt="桌面端 — ~/projects 开源项目树">
      <br>
      <sub><b>开源项目树（<code>~/projects</code>）</b> · ANSI 树形结构与 Nerd Font 技术栈芯片</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/preview-day.png" alt="桌面端 — 白天模式 ~/card">
      <br>
      <sub><b>白天模式（<code>~/card</code>）</b> · 浅纸灰日间配色与柔和多窗口阴影</sub>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="docs/preview-mobile.png" width="290" alt="移动端 — 黑夜模式与底部快捷命令栏">
      <br>
      <sub><b>移动端适配（390×844）</b> · 安全区适配、容器查询三档字符画与动态底部快捷命令栏</sub>
    </td>
  </tr>
</table>

## 核心特性

- **真实 TTY 命令流** — 自上而下输出历史与回显，支持 POSIX 相对/绝对路径路由（`~`、`~/card`、`~/projects`）、`Tab` / `→` 幽灵补全与带未发送草稿保留的有界命令历史。
- **桌面多窗口体验** — `new` 最多并行打开 3 个级联终端窗口，支持拖拽标题栏移动、智能空闲槽位排布、焦点层级置顶与浏览器缩放视口边界自动约束。
- **三档自适应字符画名片** — `~/card` 呈现 76 列 `GREENHATS` 块状字标（每 30 秒微亮白绿光）、带 Nerd Font 图标的括弧虚线链接，以及基于 CSS 容器查询自动切换 76 / 56 / 40 列的黑白 + 绿帽 ASCII 玩偶画。
- **可插拔圣诞限定层** — 一键 `FX` 开关纯 CSS 飘雪、背景 ASCII 圣诞树与四盒礼物，以及窗口顶边基于元胞沙堆松弛算法逐格堆叠生长的 152 × 4 细行积雪；支持 `shake` 命令、点击黄点或左右快晃标题栏抖落积雪后重新堆雪。
- **移动端触控优先** — 支持 `viewport-fit=cover`、`100dvh` 视口适配、按当前目录动态切换的一键快捷命令栏、iOS 16px 输入防缩放与软键盘聚焦定位。
- **零依赖工程质量** — 样式表前同步恢复主题防闪烁（`boot.js`），严格 CSP 零内联脚本/样式，完整遵循 `prefers-reduced-motion` 与无障碍语义，内置 59 项静态检查与 39 条单元测试。

## 命令与快捷键

### 终端内置命令

| 命令 | 功能说明 | 示例 |
| :--- | :--- | :--- |
| `cd <目录>` | 切换虚拟目录（支持 `..`、`.`、`~`、`../card`、`~/projects`） | `cd card` · `cd ../projects` |
| `ls` | 列出当前目录项 | `ls` |
| `open <目标\|项目>` | 打开核心外链（`blog` / `github` / `x` / `bilibili`）或项目仓库（支持前缀匹配） | `open github` · `open anigo` |
| `new [目录]` | 桌面端新开级联终端窗口（上限 3 个）；移动端在当前窗口内切换 | `new` · `new projects` |
| `theme [模式]` | 切换或循环主题（`night` / `day` / `auto`） | `theme day` · `theme` |
| `fx [状态]` | 开关季节雪景与动效（`on` / `off`） | `fx off` · `fx` |
| `shake` | 抖动窗口清除顶边积雪，触发雪粒飘落并重新堆雪 | `shake` |
| `clear` / `cls` | 清空当前终端输出缓冲区 | `clear` |
| `quit` / `exit` / `q` | 关闭当前终端窗口（全部关闭后按 <kbd>Enter</kbd> 重开） | `quit` |
| `help` / `?` | 打印全部内置命令与快捷提示 | `help` |

### 快捷键与窗口交互

| 场景 | 按键 / 操作 | 行为 |
| :--- | :--- | :--- |
| **命令行内** | <kbd>Tab</kbd> / 末尾 <kbd>→</kbd> | 接受行内幽灵补全建议 |
| **命令行内** | <kbd>↑</kbd> / <kbd>↓</kbd> | 浏览历史命令（自动保留未发送草稿） |
| **命令行内** | <kbd>Ctrl</kbd> + <kbd>L</kbd> | 清屏 |
| **命令行内** | <kbd>Ctrl</kbd> + <kbd>C</kbd> | 中断当前输入行（选中文本时保留原生复制） |
| **命令行内** | <kbd>Ctrl</kbd> + <kbd>D</kbd> / <kbd>Esc</kbd> | 空行退出当前窗口 / 取消输入聚焦 |
| **全局静默** | <kbd>1</kbd> – <kbd>4</kbd> | 打开对应核心链接（`Blog` / `GitHub` / `X` / `Bilibili`） |
| **全局静默** | <kbd>T</kbd> / <kbd>F</kbd> | 循环主题（`NIGHT → DAY → AUTO`）/ 开关 `FX` |
| **全局静默** | <kbd>/</kbd> 或 <kbd>:</kbd> / <kbd>Enter</kbd> | 聚焦命令行 / 全部窗口退出后重新打开终端 |
| **标题栏控制** | 红点 / 黄点 / 绿点 / 拖拽晃动 | 关闭窗口 / 抖落积雪 / 重置居中 / 移动窗口并触发晃动清雪 |

## 快速开始

仅需 **Node.js 18+**，无需 `npm install`：

```bash
git clone https://github.com/Green-hats/Profile.git
cd Profile
npm run dev
```

启动后访问 `http://127.0.0.1:4173`（支持通过 `PORT=4174 npm run dev` 自定义端口）。

> [!NOTE]
> 页面资源采用根路径引用（`/assets/...`），且本地预览服务器会自动应用 [_headers](_headers) 中的严格 CSP 规则，请通过 `npm run dev` 访问，避免使用 `file://` 直接打开 `index.html`。

### 可用脚本

| 命令 | 用途 |
| :--- | :--- |
| `npm run dev` | 启动无依赖本地静态预览服务器（[scripts/serve.mjs](scripts/serve.mjs)） |
| `npm run check` | 运行 59 项静态检查：CSP、资源路径、JS 可达性图、DOM 钩子、数据同步与语法检查 |
| `npm test` | 运行 11 套件 39 条零依赖单元测试（核心控制器、终端引擎、积雪模拟、预览服务器） |
| `npm run verify` | 依次执行 `npm run check` 与 `npm test` |

## 架构设计

整个站点遵循 **无构建、分层隔离、可单测** 原则：

- **确定性 CSS 级联层**：在 [tokens.css](assets/css/base/tokens.css) 显式声明 `@layer reset, tokens, base, components, seasonal, responsive, overrides, a11y`，将样式划分为 `base/`、`components/`、`views/`、`seasonal/` 四个目录并行加载。
- **纯逻辑与 DOM 控制器分离**：虚拟文件系统路由（`routes.js`）、Shell 解析补全（`shell.js`）、命令历史（`history.js`）、命令分发（`commands.js`）与元胞沙堆积雪算法（`snow-engine.js`）均零 DOM 依赖，可直接在 Node 环境下进行确定性单元测试。
- **无耦合季节插件机制**：圣诞背景树、飘雪与屋顶积雪完全隔离在 [christmas.css](assets/css/seasonal/christmas.css) 与 `assets/js/seasonal/` 中，通过自定义事件（`ghats:fx`、`ghats:term-open`、`ghats:term-close`、`ghats:term-shake`）与核心解耦，换季时可整体替换或移除。
- **首屏防闪烁与严格安全**：同步脚本 [boot.js](assets/js/boot.js) 在样式表前恢复 `data-theme`、`theme-color` 与 `data-fx`；配合 [_headers](_headers) 全面禁用 `unsafe-inline`。

<details>
<summary><b>展开查看完整文件结构</b></summary>

```text
.
├── index.html                           唯一页面（语义外壳、终端模板与字符画）
├── CNAME                                自定义域名（ghats.foo）
├── favicon.ico                          根路径浏览器默认图标
├── og.png                               1200×630 社交分享图
├── site.webmanifest                     PWA 清单
├── robots.txt / sitemap.xml             搜索引擎索引配置
├── _headers                             Cloudflare Pages / Netlify 严格 CSP 安全响应头
├── .editorconfig                        统一缩进与换行规则（保留 HTML 内 <pre> 尾随空格）
├── assets/
│   ├── css/
│   │   ├── base/
│   │   │   ├── tokens.css               @layer 级联顺序、字体声明与黑夜 / 白天设计变量
│   │   │   └── shell.css                重置、无障碍工具类、单屏壳层、页头页脚与共享按钮原语
│   │   ├── components/
│   │   │   └── terminal.css             Ghostty 窗口壳、TTY 屏幕、实时提示符、快捷栏与退出态
│   │   ├── views/
│   │   │   ├── card.css                 ~/card 名片布局、字标、状态行、三档字符画与容器查询
│   │   │   └── projects.css             ~/projects ANSI 树状项目列表与技术栈图标样式
│   │   └── seasonal/
│   │       └── christmas.css            独立可插拔圣诞层（季节配色、背景树、飘雪与顶边积雪）
│   ├── js/
│   │   ├── boot.js                      样式表前同步恢复 theme、theme-color 与 fx（防首屏闪烁）
│   │   ├── main.js                      核心 ES Module 入口
│   │   ├── core/
│   │   │   ├── config.js                共享常量、自定义事件、媒体查询与安全 localStorage 封装
│   │   │   ├── dom.js                   DOM 构建原语、无障碍括弧链接与安全外链打开封装
│   │   │   ├── theme.js                 AUTO / DAY / NIGHT 主题状态机（OS + 跨标签页同步）
│   │   │   ├── fx.js                    FX 开关状态控制、自定义事件与跨标签页同步
│   │   │   └── shortcuts.js             全局快捷键（1-4 / T / F / / / Enter，含输入法防误触）
│   │   ├── data/
│   │   │   ├── links.js                 主页核心外链单一数据源（按钮、快捷键、open 共用）
│   │   │   └── projects.js              ~/projects 精选开源项目清单与 Nerd Font 图标映射
│   │   ├── terminal/
│   │   │   ├── routes.js                声明式虚拟文件系统路由表与 POSIX 路径解析
│   │   │   ├── shell.js                 纯命令解析器、Tab 补全与行内幽灵建议
│   │   │   ├── history.js               有界命令历史与草稿保留
│   │   │   ├── views.js                 TTY 视图渲染器（首页注释、~/card、~/projects、快捷栏）
│   │   │   ├── drag.js                  桌面多窗口标题栏拖拽、视口边界限制与快速晃动检测
│   │   │   ├── prompt.js                实时提示符镜像光标、幽灵补全与键盘事件控制
│   │   │   ├── commands.js              纯命令分发器（映射解析动作到窗口与应用控制器）
│   │   │   ├── window.js                单终端窗口实例控制器（滚动流、路由、工具栏与交互）
│   │   │   └── manager.js               Ghostty 多窗口生命周期、级联排布与焦点栈管理器
│   │   └── seasonal/
│   │       ├── snow-engine.js           纯元胞沙堆积雪模拟引擎与抖落清雪逻辑（无 DOM 依赖）
│   │       └── snow.js                  积雪 rAF 渲染、抖落粒子动画与多窗口自动绑定
│   ├── icons/                           favicon-32 / apple-touch-icon / PWA 图标集
│   ├── img/
│   │   ├── doll-64.png                  页头方形玩偶 logo（64×64 透明底）
│   │   └── doll.jpg                     圣诞玩偶原图（1024×1024）
│   └── fonts/                           JetBrains Mono / Noto Sans SC / Nerd Icons 子集 + OFL 许可
├── docs/
│   ├── preview-desktop.png              1440×900 黑夜（~/card）
│   ├── preview-projects.png             1440×900 黑夜（~/projects）
│   ├── preview-day.png                  1440×900 白天（~/card）
│   └── preview-mobile.png               390×844 黑夜（移动端与快捷命令栏）
├── scripts/
│   ├── serve.mjs                        无依赖本地静态预览服务器（复现 _headers CSP）
│   └── check.mjs                        零依赖静态完整性、严格 CSP、可达性图、DOM 钩子与数据校验
├── tests/
│   ├── helpers/
│   │   └── dom-mock.mjs                 零依赖 DOM / EventTarget / Storage / Window 测试夹具
│   ├── core.test.mjs                    存储、DOM 原语、主题、FX 与全局快捷键单元测试
│   ├── terminal.test.mjs                路由、解析、历史、视图、提示符、拖拽与多窗口管理器测试
│   ├── snow.test.mjs                    元胞积雪模拟引擎与季节积雪 DOM 控制器测试
│   └── serve.test.mjs                   预览服务器 MIME、路径安全与 HTTP 行为测试
├── package.json
└── README.md
```

</details>

## 定制指南

| 定制需求 | 编辑位置 | 说明 |
| :--- | :--- | :--- |
| **修改主题配色 / 阴影** | [assets/css/base/tokens.css](assets/css/base/tokens.css) | 同步维护黑夜与白天变量；若改动 `--bg`，请一并同步 [config.js](assets/js/core/config.js)、[boot.js](assets/js/boot.js) 与 [site.webmanifest](site.webmanifest) |
| **增删开源项目** | [assets/js/data/projects.js](assets/js/data/projects.js) | `~/projects` 树形渲染、`ls` 与 `open` 自动补全即时生效 |
| **更新核心外链** | [assets/js/data/links.js](assets/js/data/links.js) + [index.html](index.html) | 运行 `npm run check` 自动校验数据源与 HTML 保持一致 |
| **扩展虚拟目录 / 命令** | [assets/js/terminal/routes.js](assets/js/terminal/routes.js) + [shell.js](assets/js/terminal/shell.js) + [commands.js](assets/js/terminal/commands.js) | 路由元信息、命令解析与动作分发各自解耦 |
| **替换或移除季节特效** | [assets/css/seasonal/christmas.css](assets/css/seasonal/christmas.css) + `assets/js/seasonal/` | 从 [index.html](index.html) 移除对应 `<link>` 与 `<script>` 即可无损切换 |
| **修改文案与字符画** | [index.html](index.html) | 中文采用子集化 `Noto Sans SC`，新增子集外字形会自动回退至系统无衬线字体 |

### 部署说明

仓库为纯静态站点，可直接部署至 **Cloudflare Pages**、**Netlify** 或 **GitHub Pages**（无需构建命令，发布根目录 `.` 即可；Cloudflare Pages / Netlify 会自动启用 [_headers](_headers) 中的严格安全响应头）。

## 许可与致谢

- **字体**：[JetBrains Mono](assets/fonts/OFL-JetBrainsMono.txt)、[Noto Sans SC](assets/fonts/OFL-NotoCJK.txt) 与 Symbols Nerd Font Mono 均遵循 SIL Open Font License 1.1。
- **插画**：圣诞绿帽玩偶插画来自 Greenhats 提供的原始图片。
- **站点代码**：用于 Greenhats 个人主页（[ghats.foo](https://ghats.foo)），欢迎参考学习，复用请注明来源。
