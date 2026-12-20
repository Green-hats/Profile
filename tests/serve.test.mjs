import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import {
  createPreviewServer,
  getMimeType,
  parseHeadersFile,
  resolveRequest,
} from "../scripts/serve.mjs";

describe("preview server helpers", () => {
  it("maps static extensions to accurate MIME types", () => {
    assert.equal(getMimeType("index.html"), "text/html; charset=utf-8");
    assert.equal(getMimeType("assets/img/doll.jpg"), "image/jpeg");
    assert.equal(getMimeType("assets/fonts/font.woff2"), "font/woff2");
    assert.equal(getMimeType("site.webmanifest"), "application/manifest+json; charset=utf-8");
    assert.equal(getMimeType("file.unknown"), "application/octet-stream");
  });

  it("parses _headers global rules and removes upgrade-insecure-requests for HTTP", () => {
    const parsed = parseHeadersFile(
      [
        "# comment",
        "/*",
        "  Content-Security-Policy: default-src 'self'; script-src 'self'; upgrade-insecure-requests",
        "  X-Content-Type-Options: nosniff",
      ].join("\n"),
    );
    assert.equal(parsed["Content-Security-Policy"], "default-src 'self'; script-src 'self'");
    assert.equal(parsed["X-Content-Type-Options"], "nosniff");
  });

  it("resolves valid files and rejects traversal, dotfiles, and null bytes", async () => {
    const rootRes = await resolveRequest("/");
    assert.equal(rootRes.status, 200);
    assert.ok(rootRes.filePath.endsWith("/index.html"));

    assert.equal((await resolveRequest("/assets/css/base/tokens.css")).status, 200);
    assert.equal((await resolveRequest("/assets/css/components/terminal.css")).status, 200);
    assert.equal((await resolveRequest("/assets/css/seasonal/christmas.css")).status, 200);
    assert.equal((await resolveRequest("//evil.com/index.html")).status, 400);
    assert.equal((await resolveRequest("/..%2f..%2fetc/passwd")).status, 403);
    assert.equal((await resolveRequest("/%2e%2e/etc/passwd")).status, 404);
    assert.equal((await resolveRequest("/.git/HEAD")).status, 403);
    assert.equal((await resolveRequest("/.gitignore")).status, 403);
    assert.equal((await resolveRequest("/%00")).status, 400);
    assert.equal((await resolveRequest("/does-not-exist.txt")).status, 404);
  });
});

describe("preview HTTP server", () => {
  let server;
  let baseUrl;

  before(async () => {
    server = await createPreviewServer();
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it("serves index.html with local CSP and security headers", async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type"), /^text\/html/);
    assert.match(res.headers.get("content-security-policy"), /script-src 'self'/);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    const html = await res.text();
    assert.match(html, /ghats\.foo/);
  });

  it("returns empty body for HEAD requests on both 200 and 404", async () => {
    const okRes = await fetch(`${baseUrl}/`, { method: "HEAD" });
    assert.equal(okRes.status, 200);
    assert.equal(await okRes.text(), "");

    const missRes = await fetch(`${baseUrl}/missing`, { method: "HEAD" });
    assert.equal(missRes.status, 404);
    assert.equal(await missRes.text(), "");
  });

  it("rejects unsupported methods with 405", async () => {
    const res = await fetch(`${baseUrl}/`, { method: "POST" });
    assert.equal(res.status, 405);
    assert.equal(res.headers.get("allow"), "GET, HEAD");
  });
});
