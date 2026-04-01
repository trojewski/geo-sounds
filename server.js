const http = require("http");
const fs = require("fs");
const path = require("path");

const rootDir = __dirname;
const soundsDir = path.join(rootDir, "sounds");

const uiDir = path.join(soundsDir, "ui");
const ambientDir = path.join(soundsDir, "ambient");

const PORT = process.env.PORT || 8000;

const AUDIO_EXTENSIONS = new Set([".wav", ".mp3", ".ogg", ".m4a", ".webm"]);

function listAudioFiles(dir) {
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    return entries
      .filter((e) => e.isFile())
      .map((e) => e.name)
      .filter((name) => AUDIO_EXTENSIONS.has(path.extname(name).toLowerCase()))
      .sort();
  } catch {
    return [];
  }
}

function sendJson(res, obj) {
  const json = JSON.stringify(obj);
  res.writeHead(200, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(json),
  });
  res.end(json);
}

function sendNotFound(res) {
  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not found");
}

function sendFile(res, filePath) {
  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      sendNotFound(res);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const audioType =
      ext === ".mp3"
        ? "audio/mpeg"
        : ext === ".m4a"
          ? "audio/mp4"
          : ext === ".wav"
            ? "audio/wav"
            : ext === ".ogg"
              ? "audio/ogg"
              : ext === ".webm"
                ? "audio/webm"
                : null;
    const type =
      ext === ".html"
        ? "text/html; charset=utf-8"
        : ext === ".css"
          ? "text/css; charset=utf-8"
          : ext === ".js"
            ? "application/javascript; charset=utf-8"
            : audioType
              ? audioType
              : "application/octet-stream";

    res.writeHead(200, { "Content-Type": type });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  // API endpoints for sounds
  if (pathname === "/api/sounds/ui") {
    return sendJson(res, { files: listAudioFiles(uiDir) });
  }
  if (pathname === "/api/sounds/ambient") {
    return sendJson(res, { files: listAudioFiles(ambientDir) });
  }

  // Static files
  if (pathname === "/" || pathname === "/index.html") {
    return sendFile(res, path.join(rootDir, "index.html"));
  }

  if (pathname.startsWith("/sounds/")) {
    const rel = pathname.replace(/^\/+/, "");
    const filePath = path.normalize(path.join(rootDir, rel));
    if (!filePath.startsWith(soundsDir)) {
      return sendNotFound(res);
    }
    return sendFile(res, filePath);
  }

  if (pathname === "/style.css") {
    return sendFile(res, path.join(rootDir, "style.css"));
  }

  if (pathname === "/script.js") {
    return sendFile(res, path.join(rootDir, "script.js"));
  }

  sendNotFound(res);
});

server.listen(PORT, () => {
  console.log(`Geo Sounds server running at http://localhost:${PORT}`);
});

