# ghats.foo

Greenhats 的单屏 ANSI 终端风格赛博名片。**一个页面、不滚动；打开就是首页。**

整站以 Ghostty 风格的极简平面终端窗口为核心，采用中性碳黑石墨暗色阶（黑夜）与浅纸灰（白天）两套配色，并以一抹翠绿（`--hat`）贯穿绿帽玩偶字符画、命令行提示符、光标和入口前缀。右上角提供 `FX` 动效开关与 `AUTO / DAY / NIGHT` 主题切换，均自动持久化且刷新无闪烁。

- **终端窗口**：左侧为 `GREENHATS` 76 列块状字标（每 30 秒间歇微亮一次白绿光）、两行 `$` 现状与闪烁绿光标、以及 `[ > Blog ]` / `[ > GitHub ]` / `[ > X ]` / `[ > Bilibili ]` 括弧虚线链接；右侧为无框三档分辨率（76 / 56 / 40 列）黑白+绿帽 ASCII 玩偶字符画（鼠标悬停时绿帽字符紧致发光）。
- **季节限定背景（可由 `FX` 一键开关）**：纯 CSS 飘雪、背景大型字符画圣诞树与四盒包装礼物、半透明终端窗口，以及窗口顶部基于元胞沙堆松弛算法逐格堆叠生长的 152 列 × 4 细行字符积雪。
- **静默快捷键**：`1`–`4` 打开对应链接，`T` 循环切换主题，`F` 开关 `FX` 季节背景与动效。

![黑夜模式（桌面）](docs/preview-desktop.png)

![白天模式（桌面）](docs/preview-day.png)

<p>
  <img src="docs/preview-mobile.png" width="280" alt="ghats.foo 手机版预览">
</p>

## 本地预览

需要 Node.js 18+，不需要 `npm install`。

```bash
npm run dev
# 打开 http://127.0.0.1:4173
```

换端口：

```bash
PORT=4174 npm run dev
```

`npm run dev` 实际运行的是 [scripts/serve.mjs](scripts/serve.mjs)，一个无依赖的本地静态服务器。页面使用根路径资源（`/assets/...`），请不要用 `file://` 直接双击 `index.html`。

## 文件结构

```text
.
├── index.html                 唯一页面（全部语义内容与字符画）
├── CNAME                      ghats.foo
├── favicon.ico / favicon-32.png
├── apple-touch-icon.png
├── icon-192.png / icon-512.png / icon-maskable-512.png
├── og.png                     1200×630 社交分享图
├── site.webmanifest
├── robots.txt / sitemap.xml
├── _headers                   Cloudflare Pages / Netlify 的严格 CSP 安全响应头
├── assets/
│   ├── css/
│   │   ├── tokens.css         字体声明与黑夜 / 白天全部颜色变量（单一数据源）
│   │   ├── base.css           核心布局、Ghostty 终端窗口、字符画与响应式断点
│   │   └── seasonal.css       圣诞背景树、飘雪、顶边积雪与 FX 开关样式（独立可插拔）
│   ├── js/
│   │   ├── theme-init.js      样式表前同步恢复 theme 与 fx 状态（防闪烁）
│   │   ├── theme.js           主题切换、FX 开关与键盘快捷键（1-4 / T / F）
│   │   └── snow.js            窗口顶部元胞积雪算法（逐格密度步进 + 沙堆松弛）
│   ├── img/
│   │   ├── doll-64.png        页头方形玩偶 logo（64×64 透明底）
│   │   └── doll.jpg           圣诞玩偶原图（1024×1024）
│   └── fonts/                 JetBrains Mono / Noto Sans SC 子集 + OFL 许可证
├── docs/
│   ├── preview-desktop.png    1440×900 黑夜
│   ├── preview-day.png        1440×900 白天
│   └── preview-mobile.png     390×844 黑夜
├── scripts/serve.mjs          无依赖本地静态预览服务器
├── package.json
└── README.md
```

## 维护与定制

- **改配色**：所有黑夜 / 白天颜色与发光参数集中在 [assets/css/tokens.css](assets/css/tokens.css)。
- **改季节限定效果**：全部隔离在 [assets/css/seasonal.css](assets/css/seasonal.css) 与 [assets/js/snow.js](assets/js/snow.js)，换季时可整体替换或移除而不影响核心名片。
- **改文案 / 链接**：直接编辑 [index.html](index.html)。中文使用 Google Fonts 子集化的 `Noto Sans SC`，新增子集外中文会平滑回退到系统无衬线字体；如需字形完全一致，可重新生成字体子集。
- **严格 CSP**：[_headers](_headers) 禁用 `unsafe-inline`，全站零内联样式、零内联脚本。

## 许可

- 字体遵循 SIL Open Font License 1.1（见 `assets/fonts/OFL-*.txt`）。
- 圣诞玩偶插画来自 Greenhats 提供的原始图片。
- 其余文案与代码用于 Greenhats 的个人站点，复用请注明来源。
