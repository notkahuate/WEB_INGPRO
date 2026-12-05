const express = require("express");
const router = express.Router();
const { listProducts } = require("../controllers/ProductController");
const { getProduct } = require("../controllers/ProductController");

// GET /api/products
router.get("/", listProducts);
const { getConfigurador } = require("../controllers/ConfiguradorController");
router.get("/:id/configurador", getConfigurador);
router.get("/:id", getProduct);

module.exports = router;
