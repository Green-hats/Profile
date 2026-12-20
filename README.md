# ghats.foo

Greenhats 的单屏 ANSI 交互式终端个人主页。**一个页面、不滚动；打开就是 Ghostty 风格终端。**

整站以 Ghostty 极简平面终端窗口为核心，采用中性碳黑石墨暗色阶（黑夜）与浅纸灰（白天）两套配色，并以一抹翠绿（`--hat`）贯穿命令行提示符、光标、绿帽玩偶字符画与入口图标。右上角提供 `FX` 动效开关与 `AUTO / DAY / NIGHT` 主题切换，均自动持久化、支持跨标签页同步且刷新无闪烁。

- **交互式终端（`~`）**：自上而下的真实 TTY 命令流，支持 `cd card`（个人名片）、`cd projects`（`~/projects` ANSI 树状开源项目列表）、`ls`、`open <目标|项目>`、`new [目录]`（桌面端支持多窗口与拖拽标题栏）、`theme`、`fx`、`shake`、`clear` / `Ctrl+L`、`quit` / `Ctrl+D`、`Tab` / `→` 幽灵补全与 `↑↓` 历史记录（保留未发送草稿）；移动端底部额外提供按当前目录动态切换的一键快捷命令栏。
- **个人名片（`~/card`）**：左侧为 `GREENHATS` 76 列块状字标（每 30 秒间歇微亮一次白绿光）、两行 `$` 现状以及带 Nerd Font 图标的 `[ Blog ]` / `[ GitHub ]` / `[ X ]` / `[ Bilibili ]` 括弧虚线链接；右侧为无框三档分辨率（76 / 56 / 40 列）黑白 + 绿帽 ASCII 玩偶字符画（悬停绿帽紧致发光）。
- **季节限定背景（可由 `FX` 一键开关）**：纯 CSS 飘雪、背景大型字符画圣诞树与四盒包装礼物、半透明终端窗口，以及窗口顶部基于元胞沙堆松弛算法逐格堆叠生长的 152 列 × 4 细行字符积雪（支持 `shake` 命令、点击标题栏黄点或桌面端拖拽标题栏快速左右晃动，抖落顶边积雪并触发 ASCII 雪粒飘散掉落后重新堆雪）。
- **静默快捷键**：`1`–`4` 打开对应链接，`T` 循环切换主题，`F` 开关 `FX` 季节背景与动效，`/` 或 `:` 聚焦命令行，全部窗口退出后按 `Enter` 重新打开终端。

![黑夜模式（桌面）](docs/preview-desktop.png)

![白天模式（桌面）](docs/preview-day.png)

<p>
  <img src="docs/preview-mobile.png" width="280" alt="ghats.foo 手机版预览">
</p>

## 本地预览与校验

需要 Node.js 18+，零第三方依赖，不需要 `npm install`。

```bash
npm run dev
# 打开 http://127.0.0.1:4173
```

换端口：

```bash
PORT=4174 npm run dev
```

静态完整性、严格 CSP、模块可达性、DOM 钩子、数据一致性与单元测试：

```bash
npm run verify
# 或分别运行：npm run check / npm test
```

`npm run dev` 运行 [scripts/serve.mjs](scripts/serve.mjs)，一个无依赖的本地静态服务器，会自动应用 [_headers](_headers) 中的安全与 CSP 规则。页面使用根路径资源（`/assets/...`），请不要用 `file://` 直接双击 `index.html`。

## 文件结构

```text
.
├── index.html                           唯一页面（语义外壳、终端模板与字符画）
├── CNAME                                ghats.foo
├── favicon.ico                          根路径浏览器默认图标
├── og.png                               1200×630 社交分享图
├── site.webmanifest                     PWA 清单
├── robots.txt / sitemap.xml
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
│   ├── preview-desktop.png              1440×900 黑夜
│   ├── preview-day.png                  1440×900 白天
│   └── preview-mobile.png               390×844 黑夜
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

## 维护与定制

- **改配色**：核心黑夜 / 白天颜色、阴影与发光参数集中在 [assets/css/base/tokens.css](assets/css/base/tokens.css)；季节主题色集中在 [assets/css/seasonal/christmas.css](assets/css/seasonal/christmas.css)。
- **改项目清单**：直接编辑 [assets/js/data/projects.js](assets/js/data/projects.js)，`~/projects` 渲染与 `open` 补全自动生效。
- **改核心外链**：同步更新 [assets/js/data/links.js](assets/js/data/links.js) 与 [index.html](index.html)，`npm run check` 会自动校验二者一致。
- **改路由与命令**：路由元信息集中在 [assets/js/terminal/routes.js](assets/js/terminal/routes.js)，命令解析与分发分别位于 [assets/js/terminal/shell.js](assets/js/terminal/shell.js) 与 [assets/js/terminal/commands.js](assets/js/terminal/commands.js)。
- **改季节限定效果**：全部隔离在 [assets/css/seasonal/christmas.css](assets/css/seasonal/christmas.css) 与 `assets/js/seasonal/`，换季时可直接移除或替换而不影响核心终端与名片。
- **改文案 / 字符画**：直接编辑 [index.html](index.html)。中文使用 Google Fonts 子集化的 `Noto Sans SC`，新增子集外中文会平滑回退到系统无衬线字体；如需字形完全一致，可重新生成字体子集。
- **严格 CSP**：[_headers](_headers) 禁用 `unsafe-inline`，全站零内联样式、零内联脚本，可通过 `npm run check` 自动校验。

## 许可

- 字体遵循 SIL Open Font License 1.1（见 `assets/fonts/OFL-*.txt`）。
- 圣诞玩偶插画来自 Greenhats 提供的原始图片。
- 其余文案与代码用于 Greenhats 的个人站点，复用请注明来源。
