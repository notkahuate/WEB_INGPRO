// Sirve el configurador HTML subido en Strapi (campo "configurador") desde el
// mismo dominio de la web (/api/products/:id/configurador) e inyecta el puente
// /js/configurador-bridge.js, que envía el SKU a la página y abre el datasheet.
const http = require("http");
const https = require("https");
const { getProductById } = require("../models/ProductModel");

const STRAPI_BASE = String(
  process.env.STRAPI_PUBLIC_URL || process.env.STRAPI_URL || "https://sales.ingprosuppliers.com"
).replace(/\/$/, "");
const CACHE_MS = Number(process.env.CONFIGURADOR_CACHE_MS || 10 * 60 * 1000);
const BRIDGE_TAG = '<script src="/js/configurador-bridge.js?v=20261117"></script>';
const cache = new Map(); // url -> { at, html }

function parseJson(v) {
  if (!v) return null;
  if (typeof v === "object") return v;
  try { return JSON.parse(v); } catch { return null; }
}

function resolveConfiguradorUrl(product) {
  let url = product?.configurador_url;
  if (!url) {
    const cfg = parseJson(product?.config_options);
    url = cfg && (cfg.configurador_url || cfg.configurador);
  }
  if (!url || typeof url !== "string") return "";
  url = url.trim();
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  return `${STRAPI_BASE}${url.startsWith("/") ? "" : "/"}${url}`;
}

function download(url, redirects = 3) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith("https:") ? https : http;
    const req = lib.get(url, { headers: { "User-Agent": "INGPRO-web" } }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && redirects > 0) {
        res.resume();
        return resolve(download(new URL(res.headers.location, url).toString(), redirects - 1));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode} al descargar ${url}`));
      }
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
      res.on("error", reject);
    });
    req.setTimeout(30000, () => req.destroy(new Error("Tiempo de espera agotado")));
    req.on("error", reject);
  });
}

function injectBridge(html) {
  const i = html.toLowerCase().lastIndexOf("</body>");
  return i >= 0 ? html.slice(0, i) + BRIDGE_TAG + "\n" + html.slice(i) : html + "\n" + BRIDGE_TAG;
}

async function getConfigurador(req, res) {
  try {
    const product = await getProductById(req.params.id);
    if (!product) return res.status(404).send("Producto no encontrado");
    const url = resolveConfiguradorUrl(product);
    if (!url) return res.status(404).send("Este producto no tiene configurador HTML");

    let entry = cache.get(url);
    if (!entry || Date.now() - entry.at > CACHE_MS) {
      const raw = await download(url);
      entry = { at: Date.now(), html: injectBridge(raw) };
      cache.set(url, entry);
    }
    res.set("Content-Type", "text/html; charset=utf-8");
    res.set("Cache-Control", "public, max-age=300");
    res.set("X-Robots-Tag", "noindex");
    res.status(200).send(entry.html);
  } catch (error) {
    console.error("❌ Error sirviendo configurador:", error.message);
    res.status(502).send("No se pudo cargar el configurador");
  }
}

module.exports = { getConfigurador, resolveConfiguradorUrl };
