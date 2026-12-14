// Sirve ./frontend como el servidor real y pide a la web real lo dinámico (API, fichas, Categorias)
import http from "node:http"; import https from "node:https"; import fs from "node:fs"; import path from "node:path";
const R = path.resolve("frontend"), WEB = "ingprosuppliers.com";
const T = {".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript",".css":"text/css; charset=utf-8",".json":"application/json",".glb":"model/gltf-binary",".png":"image/png",".webp":"image/webp",".jpg":"image/jpeg",".jpeg":"image/jpeg",".svg":"image/svg+xml",".gif":"image/gif",".ico":"image/x-icon",".woff2":"font/woff2",".woff":"font/woff",".pdf":"application/pdf"};
const ALIAS = {"/":"pages_us/Home_us.html","/es":"pages/index.html","/productos":"pages/productos.html","/products":"pages_us/productos_us.html"};
const WEBSIEMPRE = [/^\/api\//, /^\/js\/Categorias(_us)?\.js$/, /^\/sitemap/];
function web(q, s, ficha) {
  const h = { ...q.headers, host: WEB, "accept-encoding": "identity" }; delete h.origin; delete h.referer;
  const r = https.request({ host: WEB, path: q.url, method: q.method, headers: h }, (x) => {
    const hh = { ...x.headers }; delete hh["content-length"]; delete hh["content-encoding"]; delete hh["strict-transport-security"];
    if (hh.location) hh.location = hh.location.replace(/^https?:\/\/(www\.)?ingprosuppliers\.com/i, "");
    if (!ficha || !String(hh["content-type"]||"").includes("text/html")) { s.writeHead(x.statusCode, hh); return x.pipe(s); }
    // Ficha /producto/: HTML del servidor real pero con el compras.html local (mismos datos inyectados)
    const b = []; x.on("data", (c) => b.push(c)); x.on("end", () => {
      let html = Buffer.concat(b).toString("utf8");
      s.writeHead(x.statusCode, hh); s.end(localizarFicha(html, ficha));
    });
  });
  r.on("error", (e) => { s.writeHead(502); s.end(String(e)); }); r.end();
}
// Reemplaza el HTML de la ficha real por el compras.html local, conservando lo que el servidor inyecta en <head> (datos del producto)
function localizarFicha(html, idioma) {
  const local = fs.readFileSync(path.join(R, idioma === "en" ? "pages_us/compras_us.html" : "pages/compras.html"), "utf8");
  const boot = html.match(/<script>window\.__BOOTSTRAP_PRODUCT__=[\s\S]*?<\/script>/);
  if (!boot) return html;
  return local.replace("</head>", boot[0] + "\n</head>");
}
http.createServer((q, s) => {
  let u; try { u = decodeURIComponent(new URL(q.url, "http://x").pathname); } catch { u = "/"; }
  if (WEBSIEMPRE.some((r) => r.test(u))) return web(q, s);
  if (/^\/producto\//.test(u)) return web(q, s, "es");
  if (/^\/product\//.test(u)) return web(q, s, "en");
  const rel = ALIAS[u.replace(/\/+$/, "") || "/"];
  let f = rel ? path.join(R, rel) : path.join(R, u.replace(/^\/frontend\//, "/"));
  if (f.startsWith(R) && fs.existsSync(f) && fs.statSync(f).isFile()) { s.writeHead(200, { "Content-Type": T[path.extname(f).toLowerCase()] || "application/octet-stream" }); return fs.createReadStream(f).pipe(s); }
  return web(q, s);
}).listen(5530, "127.0.0.1", () => console.log("servidor listo"));
