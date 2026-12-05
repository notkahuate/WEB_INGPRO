const { pool } = require("../configures/db");

// �9�3 Obtener usuario
async function obtenerUsuario(id) {
  const [rows] = await pool.execute(
    `SELECT * FROM clientes WHERE id = ?`,
    [id]
  );

  return rows.length ? rows[0] : null;
}

// �9�4 Obtener TODAS las cotizaciones con c��digo
async function obtenerTodasCotizaciones() {
  const query = `
    SELECT * 
    FROM cotizaciones 
    WHERE codigo_oportunidad IS NOT NULL;
  `;

  const [rows] = await pool.execute(query);
  return rows;
}

// �9�4 Actualizar estado por c��digo
async function actualizarEstadoPorCodigo(codigo, estado) {
  const query = `
    UPDATE cotizaciones
    SET estado = ?
    WHERE codigo_oportunidad = ?;
  `;

  await pool.execute(query, [estado, codigo]);

  // �9�7 MySQL no tiene RETURNING �� hacemos otro SELECT
  const [rows] = await pool.execute(
    `SELECT * FROM cotizaciones WHERE codigo_oportunidad = ? LIMIT 1`,
    [codigo]
  );

  return rows[0] || null;
}

module.exports = {
  obtenerUsuario,
  obtenerTodasCotizaciones,
  actualizarEstadoPorCodigo
};