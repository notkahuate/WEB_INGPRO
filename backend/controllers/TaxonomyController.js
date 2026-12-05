const {
  getTaxonomia,
  refrescarTaxonomia,
  programarRefresco,
  generarCategoriasJs,
  estadoTaxonomia,
} = require("../models/TaxonomyModel");
let enviarComprimido;
try {
  ({ enviarComprimido } = require("../configures/compresion"));
} catch (e) {
  // Sin compresion.js: enviar normal (el sitio no se cae)
  enviarComprimido = (req, res, { cuerpo, tipo }) => {
    if (tipo) res.set("Content-Type", tipo);
    return res.send(cuerpo);
  };
}

/** GET /api/taxonomia?lang=es|en  → JSON del árbol */
async function obtenerTaxonomia(req, res) {
  try {
    const lang = req.query.lang === "en" ? "en" : "es";
    const data = await getTaxonomia();
    res.set("Cache-Control", "public, max-age=120, stale-while-revalidate=600");
    res.json({
      updatedAt: data.updatedAt,
      source: data.source,
      lang,
      taxonomia: lang === "en" ? data.en : data.es,
    });
  } catch (err) {
    console.error("❌ /api/taxonomia:", err.message);
    res.status(500).json({ message: "Error obteniendo taxonomía", error: err.message });
  }
}

/** GET /api/taxonomia/estado → estado del cache */
function estado(req, res) {
  res.set("Cache-Control", "no-store");
  res.json(estadoTaxonomia());
}

/**
 * POST|GET /api/taxonomia/refresh?token=XXXX
 * Lo llama Zoho Creator (workflow) al crear/editar/borrar una categoría,
 * subcategoría, sub-subcategoría o familia.
 * Responde al instante y agrupa todas las llamadas en UNA sola consulta a Zoho.
 * Con &ahora=1 actualiza inmediatamente (uso manual).
 */
async function refrescar(req, res) {
  const esperado = process.env.ZOHO_TAXONOMY_WEBHOOK_TOKEN;
  const recibido =
    req.query.token || req.headers["x-webhook-token"] || (req.body && req.body.token);

  if (!esperado || recibido !== esperado) {
    return res.status(401).json({ message: "Token inválido" });
  }

  if (req.query.ahora === "1") {
    try {
      const data = await refrescarTaxonomia();
      return res.json({ ok: true, updatedAt: data.updatedAt, counts: data.counts });
    } catch (err) {
      return res.status(502).json({ ok: false, error: err.message });
    }
  }

  res.status(202).json({ ok: true, ...programarRefresco() });
}

/** Sirve /js/Categorias.js y /js/Categorias_us.js generados desde Zoho */
function servirCategoriasJs(lang) {
  return async (req, res, next) => {
    try {
      const { js, version } = await generarCategoriasJs(lang);
      const etag = `"tax-${lang}-${String(version || "0").replace(/[^0-9A-Za-z]/g, "")}"`;
      res.set("ETag", etag);
      res.set("Cache-Control", "public, max-age=300, stale-while-revalidate=900");
      if (req.headers["if-none-match"] === etag) return res.status(304).end();
      enviarComprimido(req, res, {
        clave: "categorias-" + lang,
        version: version + ":" + js.length,
        cuerpo: js,
        tipo: "application/javascript; charset=utf-8",
      });
    } catch (err) {
      console.error("❌ Categorias.js dinámico:", err.message);
      next(); // cae al archivo estático
    }
  };
}

module.exports = { obtenerTaxonomia, estado, refrescar, servirCategoriasJs };
