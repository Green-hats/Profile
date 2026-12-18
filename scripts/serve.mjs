#!/usr/bin/env node
// Zero-dependency preview server for ghats.foo.
// Usage: npm run dev   (then open http://127.0.0.1:4173)

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 4173);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

function send(response, status, headers, body = null) {
  response.writeHead(status, headers);
  response.end(body);
}

async function resolveRequest(rawUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(rawUrl, "http://localhost").pathname);
  } catch {
    return { status: 400 };
  }

  if (pathname.includes("\0")) return { status: 400 };
  if (pathname.endsWith("/")) pathname += "index.html";

  const filePath = resolve(join(ROOT, "." + pathname));
  if (filePath !== ROOT && !filePath.startsWith(ROOT + sep)) return { status: 403 };

  try {
    const info = await stat(filePath);
    if (info.isDirectory()) {
      return resolveRequest(pathname + "/");
    }
    return { status: 200, filePath };
  } catch {
    return { status: 404 };
  }
}

const server = createServer(async (request, response) => {
  if (!["GET", "HEAD"].includes(request.method || "GET")) {
    return send(response, 405, { Allow: "GET, HEAD" }, "Method Not Allowed");
  }

  const result = await resolveRequest(request.url || "/");
  const { status, filePath } = result;

  if (status !== 200 || !filePath) {
    return send(response, status, { "Content-Type": "text/plain; charset=utf-8" }, String(status));
  }

  try {
    const body = await readFile(filePath);
    const headers = {
      "Content-Type": TYPES[extname(filePath).toLowerCase()] || "application/octet-stream",
      "Content-Length": body.length,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    };
    response.writeHead(status, headers);
    response.end(request.method === "HEAD" ? undefined : body);
  } catch {
    send(response, 500, { "Content-Type": "text/plain; charset=utf-8" }, "Internal Server Error");
  }
});

server.listen(PORT, HOST, () => {
  console.log(`ghats.foo is running at http://${HOST}:${PORT}`);
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is busy. Try: PORT=4174 npm run dev`);
  } else {
    console.error(error);
  }
  process.exitCode = 1;
});
