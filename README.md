# ghats.foo

Greenhats 的单屏个人主页。**一个页面、不滚动；打开就是首页。**

整站只有黑白两色，唯一的例外是头像：首页的 ASCII 字符画里帽子是绿色，左上角的 logo 是一张彩色玩偶头像。默认跟随系统的白天 / 黑夜设置；右上角的 `AUTO / DAY / NIGHT` 可切换：`AUTO` 跟随系统，`DAY` / `NIGHT` 手动锁定。背景、文字、边框和字符画一起反色，字符画里的帽子绿也跟着换一档。

- 左侧：`GREENHATS` 的 ASCII 字标、一句正在学的东西（Agent、Go 后端和安卓开发，大量 vibecoding 中）、三个链接（GitHub / Blog / Email）
- 右侧：把圣诞玩偶头像画成 ASCII 字符画，铺满一个正方形边框（保留原图构图，没有圆形遮罩）
- 页头：一张方形玩偶头像 logo（`assets/img/doll-64.png`）+ `ghats.foo`，以及 `AUTO / DAY / NIGHT` 主题切换

![黑夜模式（桌面）](docs/preview-desktop.png)

![白天模式（桌面）](docs/preview-day.png)

<p>
  <img src="docs/preview-mobile.png" width="280" alt="ghats.foo 手机版预览">
</p>

## 设计

- **一屏封面**：整页固定为 `100svh` 并 `overflow: hidden`，不会出现滚动条。桌面左右两列，窄屏自动排成居中的单列。
- **黑白两色 + 一顶绿帽**：背景、文字、边框全部来自 `--bg` / `--fg`，取值只有 `#000000` 和 `#ffffff`；字符画的帽子用第三个变量 `--hat`（黑夜 `#30e88f`，白天 `#0e7a52`）。左上角的玩偶 logo 是唯一的彩色照片。没有灰色、渐变或阴影。
- **白天 / 黑夜**：默认 `AUTO` 跟随系统，也可用右上角的 `DAY` / `NIGHT` 手动锁定；选择存在 `localStorage` 的 `ghats-theme` 里，并同步 `theme-color`。没有 JS 时由 `prefers-color-scheme` 决定。
- **ASCII 头像**：由圣诞玩偶原图（去掉背景与后方胳膊后的方形裁切）按区域生成字符画，已预渲染进 `index.html`——帽子 `+` / `=`、白色帽檐 `@` / `#`、脸 `.` / `:`、头发和眼睛 `#` / `%`、腮红 `o`。同一个正方形框里放了三档分辨率：84 列、60 列、44 列，由框的宽度自动选择，字符始终看得清。帽子字符被包在 `<span class="hat">` 里，由 `--hat` 上色，其余字符保持黑白。
- **方形 logo**：页头、favicon、PWA 图标都用同一张圣诞玩偶图——页头是透明底的 `assets/img/doll-64.png`，favicon / apple-touch-icon / PWA 图标由 `assets/img/doll.jpg` 原图缩放导出。页头 logo 直接放在页面上，没有边框。
- **字体**：JetBrains Mono（ASCII 字标、英文标签）+ Noto Sans SC（中文），自托管并做了子集化。
- **ASCII 动效**：主字标交给 `ascii.rest` 的 `<ascii-banner>`（`block` 字体、双线阴影、`glint` 扫光），旧的 `<pre>` 字标留在同一个 `.ascii` 容器里做无 JS 兜底和布局占位；GSAP 3 负责舞台指针视差与按钮磁吸；主题切换使用 View Transitions API，不支持时退回即时切换。依赖都已本地化（`assets/js/vendor/`，不请求外网），在 `_headers` 的 CSP 下也能运行。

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

`npm run dev` 实际运行的是 [scripts/serve.mjs](scripts/serve.mjs)，一个无依赖的本地静态服务器。页面使用根路径资源（`/assets/...`），所以请不要用 `file://` 直接双击 `index.html`。

## 部署到 ghats.foo

站点是纯静态的。下面以 **GitHub Pages** 为例；仓库已经准备好 `CNAME` 和 `.nojekyll`。

1. 把整个目录推到一个公开的 GitHub 仓库，默认分支叫 `main`。
2. 打开仓库的 **Settings → Pages**，将 **Build and deployment → Source** 选为 **Deploy from a branch**，分支选 `main`，目录选 `/ (root)`，保存。
3. 到域名服务商处为 `ghats.foo` 添加 DNS 记录（GitHub Pages 官方推荐值）：

   | 类型 | 名称 | 值 |
   | --- | --- | --- |
   | A | `@` | `185.199.108.153` |
   | A | `@` | `185.199.109.153` |
   | A | `@` | `185.199.110.153` |
   | A | `@` | `185.199.111.153` |
   | AAAA | `@` | `2606:50c0:8000::153` |
   | AAAA | `@` | `2606:50c0:8001::153` |
   | AAAA | `@` | `2606:50c0:8002::153` |
   | AAAA | `@` | `2606:50c0:8003::153` |
   | CNAME | `www` | `Green-hats.github.io` |

   只配置 `ghats.foo` 时，前 8 条记录就够了；`www` 的 CNAME 是可选的。若同时使用，建议让 `www` 重定向到 apex，或反过来。
4. 等 GitHub Pages 的构建完成、DNS 检查通过后，在 **Settings → Pages** 勾选 **Enforce HTTPS**。证书签发可能需要几分钟到几小时。
5. 打开 `https://ghats.foo/` 检查：应该直接看到这一屏，不应该出现滚动条。

> 如果域名托管在 Cloudflare 并开启了代理（小橙云），请先将这些记录设为 **DNS only**，等 GitHub Pages 完成域名验证和 HTTPS 证书签发后再决定是否启用代理。若更想用 Cloudflare Pages 或 Netlify 部署，发布目录填根目录、构建命令留空即可；根目录的 `_headers` 会为它们加上 CSP 等安全响应头（GitHub Pages 会忽略该文件）。然后在托管平台里把自定义域名设为 `ghats.foo`。

## 文件地图

```text
.
├── index.html                 唯一页面（全部内容都在这里）
├── CNAME                      ghats.foo
├── favicon.ico / favicon-32.png
├── apple-touch-icon.png
├── icon-192.png / icon-512.png / icon-maskable-512.png
├── og.png                     1200×630 分享图（当前页面黑夜模式的截图）
├── site.webmanifest
├── robots.txt / sitemap.xml
├── _headers                   Cloudflare Pages / Netlify 的 CSP 等安全响应头
├── assets/
│   ├── css/styles.css         全部样式：颜色变量、布局、断点、字符画三档尺寸
│   ├── js/theme.js            AUTO / DAY / NIGHT 主题切换 + View Transition
│   ├── js/polish.js           GSAP 指针视差、磁吸按钮、banner 兜底
│   ├── js/vendor/ascii/       ascii.rest 运行时（MIT，本地副本）
│   ├── js/vendor/gsap/        GSAP 3.15.1（本地副本）
│   ├── img/doll-64.png        页头方形玩偶 logo（64×64）
│   ├── img/doll.jpg           圣诞玩偶原图（1024×1024，图标由它导出）
│   └── fonts/                 JetBrains Mono / Noto Sans SC 子集 + OFL 许可证
├── docs/
│   ├── preview-desktop.png    1440×900 黑夜
│   ├── preview-day.png        1440×900 白天
│   └── preview-mobile.png     390×844 黑夜
├── scripts/serve.mjs          本地预览服务器
├── package.json
└── README.md
```

## 想改点什么

- **改文案 / 链接**：编辑 `index.html`。页面只有页头、字标与 tagline、三个链接、ASCII 头像和页脚。
- **改颜色**：只有三个变量，都在 `assets/css/styles.css` 顶部。`--bg` / `--fg` 控制黑白互换，`--hat` 控制帽子绿（黑夜 / 白天各一个值）。
- **改主字标**：页面显示的是 `<ascii-banner>`（`ascii.rest`，`GREENHATS` 文字、`block` 字体、`glint` 动效）；同一个 `.ascii` 里的 `.ascii__wide`（桌面 76 列）和 `.ascii__compact`（手机 42 列）两个 `<pre>` 是隐藏的无 JS 兜底和布局占位，改文字时两处一起改。字号由 `100cqw / 常量` 控制，始终贴齐左栏宽度。
- **改 ASCII 头像**：`index.html` 里的三个 `<pre class="portrait__art">` 是预渲染好的文本，直接改即可；宽度由 `calc(N * 1ch)` 固定为 N 列，字号由 `100cqw / 常量` 决定。想换一张图，需要先把新图处理成去背景的透明方形裁切图（保留原图构图，不要加圆形遮罩），再按区域重新生成字符。
- **改 logo**：替换 `assets/img/doll-64.png` 和 `assets/img/doll.jpg`，并重新导出 favicon / PWA 图标。
- **改白天 / 黑夜逻辑**：`assets/js/theme.js`，约 70 行；指针 / 磁吸动效在 `assets/js/polish.js`。
- **改分享图**：`og.png` 就是当前页面在 1200×630 视口、黑夜模式下的截图；改完页面后用同样的视口重新截一张。
- **页面必须保持不滚动**：根元素和 `.page` 都固定了 `100svh` 且 `overflow: hidden`。增加内容或改字号后，请在 320×568、390×844、844×390、1440×900 下确认没有内容被裁掉。

### 关于字体

- **JetBrains Mono** — 可变字重 100–800，完整的拉丁字符与 ASCII 符号。
- **Noto Sans SC** — 可变字重 400–700，中文正文和 tagline。

两者都是 SIL OFL 1.1 授权，许可证文本在 `assets/fonts/`。中文按现有文案用 Google Fonts 的 `text=` 参数做了子集化；**如果新增了子集以外的中文，字会回退到系统的苹方 / 微软雅黑等，不会乱码，但字形可能略有差异**。想保持统一，可以重新生成包含新文案的子集，或直接删掉 `styles.css` 里的 Noto `@font-face` 规则，整体改用系统字体。

## 自测记录

- 单屏布局在以下视口下均无滚动条、无文字越界、头像框保持正方形且字符画完整落在框内：1440×900、1920×1080、1366×768、1280×720、1024×768、1024×600、820×1180、768×1024、820×760、820×600、768×600、900×760、650×600、390×844、375×667、360×640、320×568、320×640、390×600、844×390。
- 颜色审计：页面里所有文字、背景、边框、描边的计算值只有 `#000000` 和 `#ffffff`，帽子字符是 `--hat` 的两个绿色（`#30e88f` / `#0e7a52`）；左上角 logo 是彩色图片。
- 白天 / 黑夜：`AUTO` 跟随系统并实时响应系统切换，`DAY` / `NIGHT` 手动锁定，系统变化不覆盖手动选择，刷新后保持，键盘可操作，无 JS 时隐藏按钮并跟随系统——全部通过。
- `html-validate`：0 个错误。axe-core：0 个违规项。
- CSP：在 `_headers` 的生产 CSP 下，字体、样式、图片、脚本和 manifest 全部正常加载（含本地化的 ascii.rest 运行时，无内联样式、无外部请求）。
- 不改变布局：与美化前的 git 提交相比，1440×900、1366×768、1024×768、390×844、320×568、844×390 下所有关键组件的边界框保持一致。
- 交互：GSAP 指针视差与磁吸按钮在指针离开后归位；`prefers-reduced-motion: reduce` 时不启动；无 JS 时显示原来的 `<pre>` 字标，主题仍跟随系统。

## 许可

- 字体遵循各自的 SIL Open Font License 1.1（见 `assets/fonts/OFL-*.txt`）。
- 圣诞玩偶插画来自 Greenhats 提供的原始图片。
- [ascii.rest](https://github.com/bas3line/ascii)（MIT，Copyright © 2026 bas3line）运行时的本地副本在 `assets/js/vendor/ascii/`，许可证见同目录 `LICENSE.txt`。
- [GSAP](https://gsap.com) 3.15.1（GSAP Standard License）的本地副本在 `assets/js/vendor/gsap/`。
- 其余文案与代码用于 Greenhats 的个人站点，复用请注明来源。
