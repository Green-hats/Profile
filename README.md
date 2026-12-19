# ghats.foo

Greenhats 的个人主页。**首屏是一屏封面，向下是精选项目与联系方式。**

整站只有黑白两色，唯一的例外是头像：首页的 ASCII 字符画里帽子是绿色，左上角的 logo 是一张彩色玩偶头像。默认跟随系统的白天 / 黑夜设置；右上角的 `AUTO / DAY / NIGHT` 可切换：`AUTO` 跟随系统，`DAY` / `NIGHT` 手动锁定（当前选项带下划线）。背景、文字、边框和字符画一起反色，字符画里的帽子绿也跟着换一档。

- 首屏左侧：`GREENHATS` 的 ASCII 字标、终端里两行近况（正在学 Agent、Go 后端和 Android 开发；大量 vibecoding 中）、两个外链（Blog / GitHub）
- 首屏右侧：把圣诞玩偶头像画成 ASCII 字符画，铺满一个正方形边框（保留原图构图，没有圆形遮罩）
- 页头：一张方形玩偶头像 logo（`assets/img/doll-64.png`）+ `ghats.foo`，以及 `AUTO / DAY / NIGHT` 主题切换
- 首屏底部 `SCROLL ↓`：通向 `01 SELECTED WORK`（QuietSpeak / ToGo / LittleStar / AniGo 四个项目，带技术栈、简介与仓库外链）和 `02 GET IN TOUCH`（邮箱、X、GitHub、Blog）
- 页脚：版权与 VPS 探针入口（`https://vps.ghats.foo/`）

![黑夜模式（桌面）](docs/preview-desktop.png)

![白天模式（桌面）](docs/preview-day.png)

![完整页面：首屏、精选项目、联系方式与页脚（黑夜模式）](docs/preview-full.png)

<p>
  <img src="docs/preview-mobile.png" width="280" alt="ghats.foo 手机版预览">
</p>

## 设计

- **一屏封面 + 可滚动正文**：`.page > .wrap` 的 `min-height: 100svh` 让首屏铺满视口（桌面左右两列，窄屏自动排成居中的单列）；下方作品与联系方式随内容自然增长。页面不再用 `overflow: hidden` 锁死，`body` 只保留 `overflow-x: clip`，终端文案也不强制 `nowrap`，所以手机横屏、矮窗口和系统大字体下都能正常滚动阅读。
- **黑白两色 + 一顶绿帽**：背景、文字、边框全部来自 `--bg` / `--fg`，取值只有 `#000000` 和 `#ffffff`；字符画的帽子用第三个变量 `--hat`（黑夜 `#30e88f`，白天 `#0e7a52`）。左上角的玩偶 logo 是唯一的彩色照片。没有灰色、渐变或阴影。
- **白天 / 黑夜**：默认 `AUTO` 跟随系统，也可用右上角的 `DAY` / `NIGHT` 手动锁定；选择存在 `localStorage` 的 `ghats-theme` 里，并同步 `theme-color`。当前选项用下划线标出（三个按钮仍是同一套填充，没有整块反色高亮）。`assets/js/theme-init.js` 在样式表之前同步写好 `data-theme`，手动选择的主题刷新时不会先闪一下系统主题。没有 JS 时由 `prefers-color-scheme` 决定。
- **ASCII 头像**：由圣诞玩偶原图（去掉背景与后方胳膊后的方形裁切）按区域生成字符画，已预渲染进 `index.html`——帽子 `+` / `=`、白色帽檐 `@` / `#`、脸 `.` / `:`、头发和眼睛 `#` / `%`、腮红 `o`。同一个正方形框里放了三档分辨率：76 列、56 列、40 列，由框的宽度自动选择，字符始终看得清。帽子字符被包在 `<span class="hat">` 里，由 `--hat` 上色，其余字符保持黑白。
- **方形 logo**：页头、favicon、PWA 图标都用同一张抠好的圣诞玩偶裁切——页头是透明底的 `assets/img/doll-64.png`；`favicon.ico` / `favicon-32.png` 也是透明底；apple-touch-icon、icon-192 / icon-512 和 maskable 图标用同一张裁切放在纯黑底上，不再有白色方底。页头 logo 直接放在页面上，没有边框。
- **作品与联系方式**：`SELECTED WORK` 每行有编号、项目名、技术栈、一句话简介和仓库链接，整行可点，hover 反色；`GET IN TOUCH` 列出邮件、X、GitHub、Blog，项目列表下方还有一条 LoopX 开源贡献注记。
- **字体**：JetBrains Mono（ASCII 字标、英文标签）+ Noto Sans SC（中文），自托管并做了子集化（覆盖当前页面的全部中文）。
- **几乎零依赖**：一个 `index.html`、一个 `styles.css`、两个小脚本（`theme.js`、`theme-init.js`）；没有框架和构建步骤，运行时只请求自己的静态文件。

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

目前线上由 **GYStack_HK** 的 Caddy 提供：文件在 `/var/www/ghats.foo`，`Caddyfile` 中配置 `ghats.foo` 与 `www.ghats.foo`（301 到 apex），HTTPS 证书由 Caddy 自动申请；HTML 响应带 `Cache-Control: no-cache`，并设置了 CSP、HSTS 等响应头。平时的改动只需把变更文件上传到 `/var/www/ghats.foo`；只有改 `Caddyfile` 才需要 `systemctl reload caddy`。

站点是纯静态的，也可以用 **GitHub Pages** 托管；仓库已经准备好 `CNAME` 和 `.nojekyll`。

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
5. 打开 `https://ghats.foo/` 检查：首屏之后应该能看到项目与联系方式，所有链接和图标都正常。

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
│   ├── js/theme.js            AUTO / DAY / NIGHT 主题切换
│   ├── js/theme-init.js       首帧前恢复已保存主题（防闪）
│   ├── img/doll-64.png        页头方形玩偶 logo（64×64）
│   ├── img/doll.jpg           圣诞玩偶原图（1024×1024，图标由透明裁切导出）
│   └── fonts/                 JetBrains Mono / Noto Sans SC 子集 + OFL 许可证
├── docs/
│   ├── preview-desktop.png    1440×900 黑夜首屏
│   ├── preview-day.png        1440×900 白天首屏
│   ├── preview-full.png       1440×1771 完整页面（黑夜）
│   └── preview-mobile.png     390×844 黑夜首屏
├── scripts/serve.mjs          本地预览服务器
├── package.json
└── README.md
```

## 想改点什么

- **改文案 / 链接**：编辑 `index.html`。首屏有页头、字标与终端近况、两个链接和 ASCII 头像；下面是 `#work` 的作品列表与 `#contact` 的联系方式，页脚右下角是 VPS 探针（`https://vps.ghats.foo/`）的入口。
- **改项目 / 联系方式**：作品在 `<ol class="projects">` 里，每条 `.project__link` 只需改 href、项目名、技术栈和一句话简介；联系方式在 `<ul class="contact-list">`，四个 `.contact-link` 分别对应邮箱、X、GitHub、Blog。
- **改颜色**：只有三个变量，都在 `assets/css/styles.css` 顶部。`--bg` / `--fg` 控制黑白互换，`--hat` 控制帽子绿（黑夜 / 白天各一个值）。
- **改主字标**：`index.html` 里 `.ascii__wide`（桌面 76 列）和 `.ascii__compact`（手机 42 列）两个 `<pre>`。字号由 `100cqw / 常量` 控制，始终贴齐左栏宽度。
- **改 ASCII 头像**：`index.html` 里的三个 `<pre class="portrait__art">` 是预渲染好的文本，直接改即可；宽度由 `calc(N * 1ch)` 固定为 N 列，字号由 `100cqw / 常量` 决定。想换一张图，需要先把新图处理成去背景的透明方形裁切图（保留原图构图，不要加圆形遮罩），再按区域重新生成字符。
- **改 logo**：替换 `assets/img/doll-64.png` 和 `assets/img/doll.jpg`，并重新导出 favicon / PWA 图标。
- **改白天 / 黑夜逻辑**：`assets/js/theme.js` 负责状态与 `aria-pressed`，`assets/js/theme-init.js` 负责首帧前恢复手动主题（约 10 行，必须放在样式表之前）；选中样式在 `styles.css` 的 `.theme-toggle__option[aria-pressed="true"]`。
- **改分享图**：`og.png` 就是当前页面在 1200×630 视口、黑夜模式下的截图；改完页面后用同样的视口重新截一张。
- **首屏与滚动**：首屏由 `.page > .wrap` 的 `min-height: 100svh` 撑满，下面自动接 `#work` / `#contact`。不要给 `body` 或 `.page` 再加 `overflow: hidden` 或固定高度；改字号或增加内容后，请在 320×568、390×844、844×390、1440×900，以及根字号 125% / 150% 下确认没有横向滚动且所有区块都能滚到。

### 关于字体

- **JetBrains Mono** — 可变字重 100–800，完整的拉丁字符与 ASCII 符号。
- **Noto Sans SC** — 可变字重 400–700，中文正文和 tagline。

两者都是 SIL OFL 1.1 授权，许可证文本在 `assets/fonts/`。中文按现有文案用 Google Fonts 的 `text=` 参数做了子集化；**如果新增了子集以外的中文，字会回退到系统的苹方 / 微软雅黑等，不会乱码，但字形可能略有差异**。想保持统一，可以重新生成包含新文案的子集，或直接删掉 `styles.css` 里的 Noto `@font-face` 规则，整体改用系统字体。

## 自测记录

- 首屏 + 可滚动正文在以下 20 个视口下均无横向溢出，头像框保持正方形且字符画完整落在框内，作品与联系方式能正常滚动到达：1440×900、1920×1080、1366×768、1280×720、1024×768、1024×600、820×1180、768×1024、820×760、820×600、768×600、900×760、650×600、390×844、375×667、360×640、320×568、320×640、390×600、844×390。
- 大字体：根字号 115% / 125% / 150% 下，320×568、390×844、1440×900 均无横向溢出，页面可以滚动读完；顶部主题栏在放不下时会自动换行。
- 颜色审计：页面里所有文字、背景、边框、描边的计算值只有 `#000000` 和 `#ffffff`，帽子字符是 `--hat` 的两个绿色（`#30e88f` / `#0e7a52`）；左上角 logo 是彩色图片。
- 白天 / 黑夜：`AUTO` 跟随系统并实时响应系统切换，`DAY` / `NIGHT` 手动锁定，系统变化不覆盖手动选择，刷新后保持，键盘可操作，无 JS 时隐藏按钮并跟随系统——全部通过。选中项有下划线，且三个按钮的填充色保持一致。把 `theme.js` 请求拦截掉模拟延迟后，保存的 `DAY` 仍能在首次绘制前生效——不会闪回系统主题。
- `html-validate`：0 个错误。axe-core：0 个违规项。
- CSP：在 `_headers` 的生产 CSP 下，字体、样式、图片、脚本和 manifest 全部正常加载。

## 许可

- 字体遵循各自的 SIL Open Font License 1.1（见 `assets/fonts/OFL-*.txt`）。
- 圣诞玩偶插画来自 Greenhats 提供的原始图片。
- 其余文案与代码用于 Greenhats 的个人站点，复用请注明来源。
