#!/usr/bin/env node
// Zero-dependency static integrity, CSP, token consistency, and syntax checker.
// Usage: npm run check

import { execFileSync } from "node:child_process";
import { access, readdir, readFile } from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const errors = [];
const passed = [];

function check(condition, label, detail = "") {
  if (condition) {
    passed.push(label);
  } else {
    errors.push(detail ? `${label}: ${detail}` : label);
  }
}

async function exists(absPath) {
  try {
    await access(absPath);
    return true;
  } catch {
    return false;
  }
}

async function listFiles(dir, extensions) {
  const out = [];
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...(await listFiles(full, extensions)));
    } else if (extensions.has(extname(entry.name).toLowerCase())) {
      out.push(full);
    }
  }
  return out;
}

const stripQuery = (ref) => ref.split(/[?#]/)[0];

// 1. JSON & XML config validation
const [pkgRaw, manifestRaw, sitemapRaw, cnameRaw, headersRaw, htmlRaw, readmeRaw] =
  await Promise.all([
    readFile(join(ROOT, "package.json"), "utf8"),
    readFile(join(ROOT, "site.webmanifest"), "utf8"),
    readFile(join(ROOT, "sitemap.xml"), "utf8"),
    readFile(join(ROOT, "CNAME"), "utf8"),
    readFile(join(ROOT, "_headers"), "utf8"),
    readFile(join(ROOT, "index.html"), "utf8"),
    readFile(join(ROOT, "README.md"), "utf8"),
  ]);

let manifest;
try {
  JSON.parse(pkgRaw);
  check(true, "package.json is valid JSON");
} catch (err) {
  check(false, "package.json is valid JSON", err.message);
}

try {
  manifest = JSON.parse(manifestRaw);
  check(true, "site.webmanifest is valid JSON");
} catch (err) {
  check(false, "site.webmanifest is valid JSON", err.message);
}

const domain = cnameRaw.trim();
check(domain === "ghats.foo", "CNAME matches expected domain", `found "${domain}"`);
check(
  sitemapRaw.includes(`<loc>https://${domain}/</loc>`),
  "sitemap.xml canonical URL matches CNAME",
);

// 2. Strict CSP verification (zero inline styles/scripts/event handlers)
check(!/<style\b/i.test(htmlRaw), "index.html has no inline <style> tags");
check(!/\sstyle\s*=/i.test(htmlRaw), "index.html has no inline style attributes");
check(!/\son[a-z]+\s*=/i.test(htmlRaw), "index.html has no inline on* event handlers");

const scriptTags = [...htmlRaw.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
check(scriptTags.length > 0, "index.html declares external scripts");
for (const [, attrs, body] of scriptTags) {
  const hasSrc = /\bsrc\s*=\s*"[^"]+"/i.test(attrs);
  check(hasSrc && body.trim() === "", "External-only <script> tag", attrs.trim());
}

check(
  headersRaw.includes("script-src 'self'") &&
    headersRaw.includes("style-src 'self'") &&
    !headersRaw.includes("unsafe-inline"),
  "_headers enforces strict CSP without unsafe-inline",
);

// 3. Asset reference integrity (index.html, site.webmanifest, CSS url(), README.md)
const htmlLocalRefs = [
  ...htmlRaw.matchAll(/\b(?:href|src)="(\/[^"]*)"/g),
].map((m) => stripQuery(m[1]));

const missingHtmlRefs = [];
for (const ref of new Set(htmlLocalRefs)) {
  if (ref === "/") continue;
  if (!(await exists(join(ROOT, ref.slice(1))))) missingHtmlRefs.push(ref);
}
check(
  missingHtmlRefs.length === 0,
  "All local href/src paths in index.html exist",
  missingHtmlRefs.join(", "),
);

// Verify OG/Twitter same-origin image URLs exist
const ogImages = [...htmlRaw.matchAll(new RegExp(`https://${domain}(/[^"\\s]+)`, "g"))]
  .map((m) => stripQuery(m[1]))
  .filter((p) => p !== "/");
const missingOgFiles = [];
for (const ref of new Set(ogImages)) {
  if (!(await exists(join(ROOT, ref.slice(1))))) missingOgFiles.push(ref);
}
check(
  missingOgFiles.length === 0,
  "All same-origin meta URLs in index.html exist",
  missingOgFiles.join(", "),
);

if (manifest?.icons) {
  const missingIcons = [];
  for (const icon of manifest.icons) {
    const clean = stripQuery(icon.src || "").replace(/^\//, "");
    if (!(await exists(join(ROOT, clean)))) missingIcons.push(icon.src);
  }
  check(
    missingIcons.length === 0,
    "All icon paths in site.webmanifest exist",
    missingIcons.join(", "),
  );
}

const cssFiles = await listFiles(join(ROOT, "assets/css"), new Set([".css"]));
const missingCssUrls = [];
for (const cssFile of cssFiles) {
  const css = await readFile(cssFile, "utf8");
  for (const [, rawTarget] of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
    if (/^(?:data:|https?:)/i.test(rawTarget)) continue;
    const clean = stripQuery(rawTarget);
    const resolved = clean.startsWith("/")
      ? join(ROOT, clean.slice(1))
      : resolve(dirname(cssFile), clean);
    if (!(await exists(resolved))) missingCssUrls.push(`${cssFile}: ${rawTarget}`);
  }
}
check(
  missingCssUrls.length === 0,
  "All CSS url() references resolve to existing files",
  missingCssUrls.join(", "),
);

const readmeLocalLinks = [
  ...readmeRaw.matchAll(/\]\(([^)#\s]+)\)/g),
  ...readmeRaw.matchAll(/\bsrc="([^"?\s]+)"/g),
]
  .map((m) => m[1])
  .filter((ref) => !/^(?:https?:|mailto:|#)/i.test(ref));

const missingReadmeRefs = [];
for (const ref of new Set(readmeLocalLinks)) {
  if (!(await exists(join(ROOT, ref)))) missingReadmeRefs.push(ref);
}
check(
  missingReadmeRefs.length === 0,
  "All local file links and images in README.md exist",
  missingReadmeRefs.join(", "),
);

// 4. Cross-file theme tokens, storage keys, and CSS cascade guards
const [tokensCss, componentsCss, bootJs, configJs] = await Promise.all([
  readFile(join(ROOT, "assets/css/tokens.css"), "utf8"),
  readFile(join(ROOT, "assets/css/components.css"), "utf8"),
  readFile(join(ROOT, "assets/js/boot.js"), "utf8"),
  readFile(join(ROOT, "assets/js/config.js"), "utf8"),
]);

const nightBg = "#090a0d";
const dayBg = "#f2f4f7";

check(
  tokensCss.includes(`--bg: ${nightBg};`) && tokensCss.includes(`--bg: ${dayBg};`),
  "tokens.css defines expected night & day --bg tokens",
);
check(
  htmlRaw.includes(`<meta name="theme-color" content="${nightBg}">`),
  "index.html theme-color meta matches night --bg",
);
check(
  manifest?.background_color === nightBg && manifest?.theme_color === nightBg,
  "site.webmanifest colors match night --bg",
);
check(
  bootJs.includes(nightBg) &&
    bootJs.includes(dayBg) &&
    configJs.includes(nightBg) &&
    configJs.includes(dayBg),
  "boot.js and config.js theme colors stay in sync",
);
check(
  bootJs.includes('"ghats-theme"') &&
    bootJs.includes('"ghats-fx"') &&
    configJs.includes('"ghats-theme"') &&
    configJs.includes('"ghats-fx"'),
  "boot.js and config.js storage keys stay in sync",
);
check(
  tokensCss.includes("@layer reset, tokens, base, components, seasonal, responsive, overrides, a11y;"),
  "tokens.css declares deterministic CSS cascade layer order",
);

const lastMediaIdx = componentsCss.lastIndexOf("@media (max-height: 550px)");
const containerIdx = componentsCss.indexOf("@container portrait (max-width: 343px)");
check(
  lastMediaIdx !== -1 && containerIdx > lastMediaIdx,
  "components.css places @container portrait after @media breakpoints",
);

// 5. JS syntax check across all JS/MJS files
const jsFiles = [
  ...(await listFiles(join(ROOT, "assets/js"), new Set([".js", ".mjs"]))),
  ...(await listFiles(join(ROOT, "scripts"), new Set([".js", ".mjs"]))),
  ...(await listFiles(join(ROOT, "tests"), new Set([".js", ".mjs"]))),
];

for (const file of jsFiles) {
  try {
    execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
    check(true, `JS syntax ok: ${file.slice(ROOT.length + 1)}`);
  } catch (err) {
    check(false, `JS syntax ok: ${file.slice(ROOT.length + 1)}`, err.stderr?.toString().trim());
  }
}

console.log(`Static checks: ${passed.length} passed, ${errors.length} failed.`);
if (errors.length > 0) {
  for (const error of errors) console.error(`  FAIL: ${error}`);
  process.exit(1);
}
