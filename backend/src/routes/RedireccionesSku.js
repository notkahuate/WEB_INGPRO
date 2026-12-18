/**
 * Redirecciones 301 de SKUs antiguos del sitio (cambio de SKU al formato de Zoho, 2026-11-27).
 * La dirección de una ficha es /producto/<marca>/<sku>/<familia>; al cambiar el SKU cambia la URL.
 * Si alguien entra por la dirección vieja, se busca el producto por su SKU nuevo y se envía a su
 * dirección actual. Para agregar más: "sku-viejo-en-minusculas": "sku-nuevo-en-minusculas".
 * Se monta en server.js antes de las rutas /producto y /product.
 */
"use strict";

const { findLocalProductBySlug, buildProductSlug } = require("../models/ProductModel");

const MAPA = {
  "p026cum-gdrive": "e005a-cum-gdrive",
  "d005ler-tal-lsa": "d005b-ler-tal-lsa",
  "d005sta-uc-p7": "d005b-sta-uc-p7",
  "d005ing-fpa-ts": "d005b-ing-fpa-ts",
  "d004com-nt": "c005a-com-nt",
  "d004dee-6120-7320": "c005a-dee-6120-7320",
  "d004sma-hgm4020n": "c005a-sma-hgm4020n",
  "x506bal-fuel-so": "e006f-bal-fuel-so",
  "x506bal-lube-so": "e006f-bal-lube-so",
  "t135mos-": "b109k-mos-aclb",
};

const RE = /^\/(producto|product)\/(?:([^/]+)\/)?([^/]+)(?:\/[^/]*)?\/?$/i;

module.exports = function redireccionesSku(req, res, next) {
  if (req.method !== "GET" && req.method !== "HEAD") return next();
  const ruta = String(req.url || "").split("?")[0];
  const m = RE.exec(ruta);
  if (!m) return next();
  let modelo;
  try { modelo = decodeURIComponent(m[3]).toLowerCase(); } catch (e) { return next(); }
  const nuevo = MAPA[modelo];
  if (!nuevo) return next();
  const prefijo = m[1].toLowerCase();
  Promise.resolve(findLocalProductBySlug(nuevo))
    .then((producto) => {
      const destino = producto ? `/${prefijo}/${buildProductSlug(producto)}` : `/${prefijo}/${nuevo}`;
      res.writeHead(301, { Location: destino, "Cache-Control": "public, max-age=3600" });
      res.end();
    })
    .catch(() => next());
};
module.exports.MAPA = MAPA;
