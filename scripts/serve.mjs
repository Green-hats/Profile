#!/usr/bin/env node
// Zero-dependency preview server for ghats.foo.
// Usage: npm run dev   (then open http://127.0.0.1:4173)

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));

export const MIME_TYPES = Object.freeze({
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
});

export function getMimeType(filePath) {
  return MIME_TYPES[extname(filePath).toLowerCase()] || "application/octet-stream";
}

/** Parse global (`/*`) headers from Cloudflare/Netlify `_headers` for local HTTP preview. */
export function parseHeadersFile(source) {
  const headers = {};
  let inGlobalBlock = false;

  for (const rawLine of source.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    if (!/^\s/.test(rawLine)) {
      inGlobalBlock = trimmed === "/*";
      continue;
    }

    if (!inGlobalBlock) continue;
    const colon = trimmed.indexOf(":");
    if (colon <= 0) continue;

    const name = trimmed.slice(0, colon).trim();
    let value = trimmed.slice(colon + 1).trim();

    if (name.toLowerCase() === "content-security-policy") {
      // Strip HTTPS upgrade directive on plain local HTTP while preserving strict CSP checks.
      value = value
        .split(";")
        .map((directive) => directive.trim())
        .filter((directive) => directive && directive.toLowerCase() !== "upgrade-insecure-requests")
        .join("; ");
    }

    if (value) headers[name] = value;
  }

  return headers;
}

async function loadSecurityHeaders(root) {
  try {
    const raw = await readFile(join(root, "_headers"), "utf8");
    return parseHeadersFile(raw);
  } catch {
    return { "X-Content-Type-Options": "nosniff" };
  }
}

export async function resolveRequest(rawUrl, root = ROOT) {
  if (typeof rawUrl === "string" && rawUrl.startsWith("//")) {
    return { status: 400 };
  }

  let pathname;
  try {
    // Prefix with single origin and reject scheme-relative //host paths.
    const url = new URL(rawUrl || "/", "http://127.0.0.1");
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return { status: 400 };
  }

  if (pathname.includes("\0")) return { status: 400 };

  const segments = pathname.split("/").filter(Boolean);
  if (segments.some((segment) => segment.startsWith("."))) {
    return { status: 403 };
  }

  const targetPath = pathname.endsWith("/") ? pathname + "index.html" : pathname;
  const filePath = resolve(root, "." + targetPath);
  if (filePath !== root && !filePath.startsWith(root + sep)) {
    return { status: 403 };
  }

  try {
    const info = await stat(filePath);
    if (info.isDirectory()) {
      const indexFile = join(filePath, "index.html");
      try {
        const indexInfo = await stat(indexFile);
        if (indexInfo.isFile()) {
          return { status: 301, location: pathname + "/" };
        }
      } catch {
        return { status: 404 };
      }
      return { status: 404 };
    }
    if (!info.isFile()) return { status: 404 };
    return { status: 200, filePath };
  } catch {
    return { status: 404 };
  }
}

function send(request, response, status, headers, body = null) {
  const isHead = request.method === "HEAD";
  const payload = body == null || Buffer.isBuffer(body) ? body : Buffer.from(body);
  const finalHeaders = {
    ...headers,
    ...(payload ? { "Content-Length": payload.length } : {}),
  };
  response.writeHead(status, finalHeaders);
  response.end(isHead ? undefined : payload);
}

export async function createPreviewServer({ root = ROOT } = {}) {
  const securityHeaders = await loadSecurityHeaders(root);

  return createServer(async (request, response) => {
    const method = request.method || "GET";
    if (method !== "GET" && method !== "HEAD") {
      return send(
        request,
        response,
        405,
        {
          ...securityHeaders,
          Allow: "GET, HEAD",
          "Content-Type": "text/plain; charset=utf-8",
        },
        "Method Not Allowed",
      );
    }

    const result = await resolveRequest(request.url || "/", root);

    if (result.status === 301 && result.location) {
      return send(request, response, 301, { ...securityHeaders, Location: result.location });
    }

    if (result.status !== 200 || !result.filePath) {
      return send(
        request,
        response,
        result.status,
        { ...securityHeaders, "Content-Type": "text/plain; charset=utf-8" },
        String(result.status),
      );
    }

    try {
      const body = await readFile(result.filePath);
      return send(
        request,
        response,
        200,
        {
          ...securityHeaders,
          "Content-Type": getMimeType(result.filePath),
          "Cache-Control": "no-store",
        },
        body,
      );
    } catch {
      return send(
        request,
        response,
        500,
        { ...securityHeaders, "Content-Type": "text/plain; charset=utf-8" },
        "Internal Server Error",
      );
    }
  });
}

const isEntryPoint =
  Boolean(process.argv[1]) && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntryPoint) {
  const host = process.env.HOST || "127.0.0.1";
  const port = Number(process.env.PORT ?? 4173);

  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    console.error(`Invalid PORT: ${process.env.PORT}`);
    process.exit(1);
  }

  const server = await createPreviewServer();

  server.listen(port, host, () => {
    const addr = server.address();
    const actualPort = typeof addr === "object" && addr ? addr.port : port;
    console.log(`ghats.foo is running at http://${host}:${actualPort}`);
  });

  server.on("error", (error) => {
    if (error.code === "EADDRINUSE") {
      console.error(`Port ${port} is busy. Try: PORT=4174 npm run dev`);
    } else {
      console.error(error);
    }
    process.exitCode = 1;
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
    server.closeIdleConnections?.();
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
