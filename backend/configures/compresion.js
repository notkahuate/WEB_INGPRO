/* ============================================================
   🗜️ COMPRESIÓN GZIP + CACHÉ DE NAVEGADOR (sin dependencias)
   - Comprime HTML/JS/CSS/JSON/SVG una sola vez y guarda el
     resultado en memoria (no gasta CPU en cada visita).
   - Ej.: Categorias.js 1 MB → ~65 KB
   ============================================================ */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const COMPRIMIBLES = new Set([".html", ".htm", ".js", ".css", ".json", ".svg", ".txt", ".xml", ".map"]);
const MAX_ARCHIVO = 5 * 1024 * 1024; // no comprimir archivos > 5 MB
const MAX_CACHE = 60 * 1024 * 1024; // máx. 60 MB en memoria

const cache = new Map(); // ruta -> { mtime, size, gz }
let cacheBytes = 0;

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".map": "application/json; charset=utf-8",
};

function aceptaGzip(req) {
  return /\bgzip\b/.test(req.headers["accept-encoding"] || "");
}

/** Comprime un Buffer/String con caché por clave (para respuestas dinámicas) */
const cacheDinamico = new Map();
function gzipCacheado(clave, version, contenido) {
  const c = cacheDinamico.get(clave);
  if (c && c.version === version) return c.gz;
  const gz = zlib.gzipSync(Buffer.isBuffer(contenido) ? contenido : Buffer.from(contenido), { level: 6 });
  cacheDinamico.set(clave, { version, gz });
  return gz;
}

/** Envía texto/JSON comprimido si el navegador lo acepta */
function enviarComprimido(req, res, { clave, version, cuerpo, tipo }) {
  res.set("Vary", "Accept-Encoding");
  if (tipo) res.set("Content-Type", tipo);
  if (aceptaGzip(req)) {
    const gz = gzipCacheado(clave, version, cuerpo);
    res.set("Content-Encoding", "gzip");
    res.set("Content-Length", String(gz.length));
    return res.end(gz);
  }
  return res.send(cuerpo);
}

function maxAgePara(ext) {
  if ([".html", ".htm"].includes(ext)) return 0;
  if ([".js", ".css", ".json"].includes(ext)) return 3600; // 1 hora
  return 7 * 24 * 3600; // imágenes, fuentes: 7 días
}

/** Cabeceras de caché para express.static */
function setHeadersStatic(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const max = maxAgePara(ext);
  res.setHeader(
    "Cache-Control",
    max ? `public, max-age=${max}` : "no-cache"
  );
}

/**
 * Middleware: sirve archivos estáticos de texto ya comprimidos.
 * Si algo falla, deja pasar a express.static (sin romper nada).
 */
function staticGzip(rootDir) {
  const root = path.resolve(rootDir);

  return (req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (!aceptaGzip(req)) return next();

    let rel;
    try {
      rel = decodeURIComponent(req.path);
    } catch (_) {
      return next();
    }
    if (rel.endsWith("/")) rel += "index.html";

    const ext = path.extname(rel).toLowerCase();
    if (!COMPRIMIBLES.has(ext)) return next();

    const file = path.resolve(root, "." + rel);
    if (!file.startsWith(root + path.sep)) return next(); // seguridad

    fs.stat(file, (err, st) => {
      if (err || !st.isFile() || st.size > MAX_ARCHIVO || st.size < 1024) return next();

      const etag = `"gz-${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
      res.setHeader("Vary", "Accept-Encoding");
      setHeadersStatic(res, file);
      res.setHeader("ETag", etag);
      if (req.headers["if-none-match"] === etag) {
        res.statusCode = 304;
        return res.end();
      }

      const enviar = (gz) => {
        res.setHeader("Content-Type", TIPOS[ext] || "application/octet-stream");
        res.setHeader("Content-Encoding", "gzip");
        res.setHeader("Content-Length", String(gz.length));
        if (req.method === "HEAD") return res.end();
        res.end(gz);
      };

      const c = cache.get(file);
      if (c && c.mtime === st.mtimeMs && c.size === st.size) return enviar(c.gz);

      fs.readFile(file, (err2, buf) => {
        if (err2) return next();
        zlib.gzip(buf, { level: 6 }, (err3, gz) => {
          if (err3) return next();
          if (c) cacheBytes -= c.gz.length;
          if (cacheBytes + gz.length <= MAX_CACHE) {
            cache.set(file, { mtime: st.mtimeMs, size: st.size, gz });
            cacheBytes += gz.length;
          }
          enviar(gz);
        });
      });
    });
  };
}

module.exports = { staticGzip, setHeadersStatic, enviarComprimido, aceptaGzip };
