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
  <a href="#快速开始">快速开始</a>
  &nbsp;·&nbsp;
  <a href="#许可与致谢">许可与致谢</a>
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
      <img src="docs/preview-mobile.png" width="180" alt="移动端 — 黑夜模式与底部快捷命令栏">
      <br>
      <sub><b>移动端适配（390×844）</b> · 安全区适配、容器查询三档字符画与动态底部快捷命令栏</sub>
    </td>
  </tr>
</table>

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

## 许可与致谢

- **字体**：[JetBrains Mono](assets/fonts/OFL-JetBrainsMono.txt)、[Noto Sans SC](assets/fonts/OFL-NotoCJK.txt) 与 Symbols Nerd Font Mono 均遵循 SIL Open Font License 1.1。
- **插画**：圣诞绿帽玩偶插画来自 Greenhats 提供的原始图片。
- **站点代码**：用于 Greenhats 个人主页（[ghats.foo](https://ghats.foo)），欢迎参考学习，复用请注明来源。
