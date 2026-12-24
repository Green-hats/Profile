#!/usr/bin/env node
// Zero-dependency static integrity, CSP, module graph, DOM hook, data consistency, and syntax checker.
// Usage: npm run check

import { execFileSync } from "node:child_process";
import { access, readdir, readFile } from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { STORAGE_KEYS, THEME_COLORS } from "../assets/js/core/config.js";
import { SITE_LINKS } from "../assets/js/data/links.js";
import { PROJECTS, TECH_ICONS } from "../assets/js/data/projects.js";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const IMPORT_FROM_RE = /\b(?:import|export)\s+[^'"]*?\bfrom\s+["'](\.[^"']+)["']/g;
const SIDE_EFFECT_IMPORT_RE = /\bimport\s+["'](\.[^"']+)["']/g;
const DYNAMIC_IMPORT_RE = /\bimport\s*\(\s*["'](\.[^"']+)["']\s*\)/g;

const REQUIRED_HTML_HOOKS = [
  "data-bgm",
  "data-fx-toggle",
  "data-theme-choice",
  "data-term-window",
  "data-term-screen",
  "data-term-history",
  "data-term-input",
  "data-term-typed",
  "data-term-after",
  "data-term-ghost",
  "data-term-cwd",
  "data-term-form",
  "data-term-title",
  "data-term-dock",
  "data-term-action",
  "data-card-template",
  "data-term-exited",
  "data-term-respawn",
];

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
const relPath = (absPath) => absPath.slice(ROOT.length + 1);

function extractRelativeImports(source) {
  const specifiers = [];
  for (const [, spec] of source.matchAll(IMPORT_FROM_RE)) specifiers.push(spec);
  for (const [, spec] of source.matchAll(SIDE_EFFECT_IMPORT_RE)) specifiers.push(spec);
  for (const [, spec] of source.matchAll(DYNAMIC_IMPORT_RE)) specifiers.push(spec);
  return specifiers;
}

async function checkConfigFiles({ pkgRaw, manifestRaw, sitemapRaw, robotsRaw, cnameRaw }) {
  let manifest = null;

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
  check(
    robotsRaw.includes(`Sitemap: https://${domain}/sitemap.xml`),
    "robots.txt Sitemap URL matches CNAME",
  );

  return { domain, manifest };
}

function checkStrictCsp({ htmlRaw, headersRaw }) {
  check(!/<style\b/i.test(htmlRaw), "index.html has no inline <style> tags");
  check(!/\sstyle\s*=/i.test(htmlRaw), "index.html has no inline style attributes");
  check(!/\son[a-z]+\s*=/i.test(htmlRaw), "index.html has no inline on* event handlers");

  const scriptTags = [...htmlRaw.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  check(scriptTags.length > 0, "index.html declares external scripts");
  const scriptEntrypoints = [];
  for (const [, attrs, body] of scriptTags) {
    const srcMatch = attrs.match(/\bsrc\s*=\s*"([^"]+)"/i);
    check(Boolean(srcMatch) && body.trim() === "", "External-only <script> tag", attrs.trim());
    if (srcMatch) scriptEntrypoints.push(stripQuery(srcMatch[1]));
  }

  check(
    headersRaw.includes("script-src 'self'") &&
      headersRaw.includes("style-src 'self'") &&
      !headersRaw.includes("unsafe-inline"),
    "_headers enforces strict CSP without unsafe-inline",
  );

  return { scriptEntrypoints };
}

async function checkAssetReferences({ htmlRaw, readmeRaw, domain, manifest }) {
  const htmlLocalRefs = [...htmlRaw.matchAll(/\b(?:href|src)="(\/[^"]*)"/g)].map((m) =>
    stripQuery(m[1]),
  );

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
  const orphanCssFiles = [];
  const linkedRefs = new Set(htmlLocalRefs);

  for (const cssFile of cssFiles) {
    const webPath = `/${relPath(cssFile)}`;
    if (!linkedRefs.has(webPath)) orphanCssFiles.push(webPath);

    const css = await readFile(cssFile, "utf8");
    for (const [, rawTarget] of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
      if (/^(?:data:|https?:)/i.test(rawTarget)) continue;
      const clean = stripQuery(rawTarget);
      const resolved = clean.startsWith("/")
        ? join(ROOT, clean.slice(1))
        : resolve(dirname(cssFile), clean);
      if (!(await exists(resolved))) missingCssUrls.push(`${relPath(cssFile)}: ${rawTarget}`);
    }
  }
  check(
    missingCssUrls.length === 0,
    "All CSS url() references resolve to existing files",
    missingCssUrls.join(", "),
  );
  check(
    orphanCssFiles.length === 0,
    "All CSS files under assets/css are linked from index.html",
    orphanCssFiles.join(", "),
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
}

async function checkDesignAndDataSync({ htmlRaw, manifest }) {
  const [tokensCss, cardCss, bootJs] = await Promise.all([
    readFile(join(ROOT, "assets/css/base/tokens.css"), "utf8"),
    readFile(join(ROOT, "assets/css/views/card.css"), "utf8"),
    readFile(join(ROOT, "assets/js/boot.js"), "utf8"),
  ]);

  const { night: nightBg, day: dayBg } = THEME_COLORS;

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
    bootJs.includes(nightBg) && bootJs.includes(dayBg),
    "boot.js and core/config.js theme colors stay in sync",
  );
  check(
    bootJs.includes(`"${STORAGE_KEYS.THEME}"`) && bootJs.includes(`"${STORAGE_KEYS.FX}"`),
    "boot.js and core/config.js storage keys stay in sync",
  );
  check(
    tokensCss.includes("@layer reset, tokens, base, components, seasonal, responsive, overrides, a11y;"),
    "tokens.css declares deterministic CSS cascade layer order",
  );

  const lastMediaIdx = cardCss.lastIndexOf("@media (max-height: 550px)");
  const containerIdx = cardCss.indexOf("@container portrait (max-width: 343px)");
  check(
    lastMediaIdx !== -1 && containerIdx > lastMediaIdx,
    "card.css places @container portrait after @media breakpoints",
  );

  const missingHooks = REQUIRED_HTML_HOOKS.filter((hook) => !htmlRaw.includes(hook));
  check(
    missingHooks.length === 0,
    "All JS-required data-* DOM hooks exist in index.html",
    missingHooks.join(", "),
  );

  const linkIds = new Set();
  const linkHotkeys = new Set();
  const linkIssues = [];
  for (const link of SITE_LINKS) {
    if (linkIds.has(link.id)) linkIssues.push(`duplicate id "${link.id}"`);
    linkIds.add(link.id);
    if (linkHotkeys.has(link.hotkey)) linkIssues.push(`duplicate hotkey "${link.hotkey}"`);
    linkHotkeys.add(link.hotkey);
    if (!/^https:\/\//.test(link.url)) linkIssues.push(`non-HTTPS url for "${link.id}"`);
    const pattern = new RegExp(
      `data-hotkey="${link.hotkey}"[^>]*href="${link.url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`,
    );
    if (!pattern.test(htmlRaw)) {
      linkIssues.push(`HTML mismatch for ${link.id} (hotkey ${link.hotkey} -> ${link.url})`);
    }
  }
  check(
    linkIssues.length === 0,
    "data/links.js is valid and stays in sync with index.html",
    linkIssues.join(", "),
  );

  const projectIds = new Set();
  const projectIssues = [];
  for (const project of PROJECTS) {
    if (!project.id || project.id !== project.id.toLowerCase()) {
      projectIssues.push(`non-lowercase id "${project.id}"`);
    }
    if (projectIds.has(project.id)) projectIssues.push(`duplicate id "${project.id}"`);
    projectIds.add(project.id);
    if (!/^https:\/\//.test(project.repo)) {
      projectIssues.push(`non-HTTPS repo url for "${project.id}"`);
    }
    for (const tech of project.stack) {
      if (!TECH_ICONS[tech]) projectIssues.push(`missing TECH_ICONS glyph for "${tech}"`);
    }
  }
  check(
    projectIssues.length === 0,
    "data/projects.js catalog and TECH_ICONS mappings are valid",
    projectIssues.join(", "),
  );
}

async function checkJsIntegrity({ scriptEntrypoints }) {
  const clientJsFiles = await listFiles(join(ROOT, "assets/js"), new Set([".js", ".mjs"]));
  const allJsFiles = [
    ...clientJsFiles,
    ...(await listFiles(join(ROOT, "scripts"), new Set([".js", ".mjs"]))),
    ...(await listFiles(join(ROOT, "tests"), new Set([".js", ".mjs"]))),
  ];

  // Verify every relative static ES import/re-export resolves to an existing file.
  const brokenImports = [];
  const importsByFile = new Map();
  for (const file of allJsFiles) {
    const src = await readFile(file, "utf8");
    const resolvedTargets = [];
    for (const specifier of extractRelativeImports(src)) {
      const target = resolve(dirname(file), specifier);
      resolvedTargets.push(target);
      if (!(await exists(target))) {
        brokenImports.push(`${relPath(file)} -> ${specifier}`);
      }
    }
    importsByFile.set(file, resolvedTargets);
  }
  check(
    brokenImports.length === 0,
    "All relative ES module imports resolve to existing files",
    brokenImports.join(", "),
  );

  // Verify every client JS file under assets/js is reachable from index.html script tags.
  const reachable = new Set();
  const queue = scriptEntrypoints
    .filter((ref) => ref.startsWith("/"))
    .map((ref) => join(ROOT, ref.slice(1)));
  while (queue.length > 0) {
    const current = queue.pop();
    if (reachable.has(current)) continue;
    reachable.add(current);
    for (const dep of importsByFile.get(current) || []) {
      if (!reachable.has(dep)) queue.push(dep);
    }
  }
  const orphanJsFiles = clientJsFiles
    .filter((file) => !reachable.has(file))
    .map((file) => relPath(file));
  check(
    orphanJsFiles.length === 0,
    "All client JS files under assets/js are reachable from index.html",
    orphanJsFiles.join(", "),
  );

  // Guard against stray console.log / debugger statements in client code.
  const debugHits = [];
  for (const file of clientJsFiles) {
    const src = await readFile(file, "utf8");
    if (/\bconsole\.log\s*\(/.test(src) || /\bdebugger\b/.test(src)) {
      debugHits.push(relPath(file));
    }
  }
  check(
    debugHits.length === 0,
    "Client JS files contain no stray console.log or debugger statements",
    debugHits.join(", "),
  );

  for (const file of allJsFiles) {
    try {
      execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
      check(true, `JS syntax ok: ${relPath(file)}`);
    } catch (err) {
      check(false, `JS syntax ok: ${relPath(file)}`, err.stderr?.toString().trim());
    }
  }
}

const [pkgRaw, manifestRaw, sitemapRaw, robotsRaw, cnameRaw, headersRaw, htmlRaw, readmeRaw] =
  await Promise.all([
    readFile(join(ROOT, "package.json"), "utf8"),
    readFile(join(ROOT, "site.webmanifest"), "utf8"),
    readFile(join(ROOT, "sitemap.xml"), "utf8"),
    readFile(join(ROOT, "robots.txt"), "utf8"),
    readFile(join(ROOT, "CNAME"), "utf8"),
    readFile(join(ROOT, "_headers"), "utf8"),
    readFile(join(ROOT, "index.html"), "utf8"),
    readFile(join(ROOT, "README.md"), "utf8"),
  ]);

const { domain, manifest } = await checkConfigFiles({
  pkgRaw,
  manifestRaw,
  sitemapRaw,
  robotsRaw,
  cnameRaw,
});
const { scriptEntrypoints } = checkStrictCsp({ htmlRaw, headersRaw });
await checkAssetReferences({ htmlRaw, readmeRaw, domain, manifest });
await checkDesignAndDataSync({ htmlRaw, manifest });
await checkJsIntegrity({ scriptEntrypoints });

console.log(`Static checks: ${passed.length} passed, ${errors.length} failed.`);
if (errors.length > 0) {
  for (const error of errors) console.error(`  FAIL: ${error}`);
  process.exit(1);
}
