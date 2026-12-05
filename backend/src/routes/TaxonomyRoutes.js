const express = require("express");
const router = express.Router();
const { obtenerTaxonomia, estado, refrescar } = require("../controllers/TaxonomyController");

// GET  /api/taxonomia?lang=es|en
router.get("/", obtenerTaxonomia);

// GET  /api/taxonomia/estado
router.get("/estado", estado);

// POST /api/taxonomia/refresh?token=...   (webhook desde Zoho Creator)
router.post("/refresh", refrescar);
router.get("/refresh", refrescar);

module.exports = router;
