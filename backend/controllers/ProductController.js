const { getLocalProducts } = require("../models/ProductModel");
const { getProductById } = require("../models/ProductModel");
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

// JSON ya serializado por lista de productos (se recalcula sólo cuando cambia el cache)
const jsonPorLista = new WeakMap();
let versionLista = 0;

async function listProducts(req, res) {
  try {
    res.set(
      "Cache-Control",
      "public, max-age=300, stale-while-revalidate=600"
    );
    const products = await getLocalProducts();
    let entry = jsonPorLista.get(products);
    if (!entry) {
      entry = { json: JSON.stringify(products), version: ++versionLista };
      jsonPorLista.set(products, entry);
    }
    res.status(200);
    enviarComprimido(req, res, {
      clave: "productos",
      version: entry.version,
      cuerpo: entry.json,
      tipo: "application/json; charset=utf-8",
    });
  } catch (error) {
    console.error("❌ Error obteniendo productos desde la base de datos local:", error.message);
    res.status(500).json({
      message: "Error obteniendo productos desde la base de datos local",
      error: error.message,
    });
  }
}

async function getProduct(req, res) {
  try {
    const { id } = req.params;
    const product = await getProductById(id);

    if (!product) {
      return res.status(404).json({ message: "Producto no encontrado" });
    }

    res.status(200).json(product);
  } catch (error) {
    console.error("❌ Error obteniendo producto:", error.message);
    res.status(500).json({
      message: "Error obteniendo producto desde la base de datos local",
      error: error.message,
    });
  }
}

module.exports = { listProducts, getProduct };