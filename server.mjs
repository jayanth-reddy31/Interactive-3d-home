import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3030);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

const server = http.createServer((req, res) => {
  try {
    const rawUrl = decodeURIComponent((req.url || "/").split("?")[0]);
    let targetPath;
    if (rawUrl.startsWith("/moodboard/")) {
      const rel = rawUrl.slice("/moodboard/".length);
      const parentDir = path.resolve(__dirname, "..");
      targetPath = path.resolve(parentDir, rel);
      if (!targetPath.startsWith(parentDir)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
    } else {
      const clean = rawUrl === "/" ? "/index.html" : rawUrl;
      targetPath = path.resolve(__dirname, "." + clean);
      if (!targetPath.startsWith(__dirname)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
    }

    fs.stat(targetPath, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not found: " + rawUrl);
        return;
      }
      const ext = path.extname(targetPath).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME[ext] || "application/octet-stream",
        "Cache-Control": "no-cache",
      });
      fs.createReadStream(targetPath).pipe(res);
    });
  } catch (e) {
    res.writeHead(500);
    res.end("Server error");
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Vaastu 3D Home Server running at http://localhost:${PORT}`);
});
