/* ============================================================
   🔌 ZOHO CREATOR API (v2.1) — lectura de reportes
   Usado para traer la taxonomía (categorías, subcategorías,
   sub-subcategorías y familias) desde la app
   "Sistema de Clasificacion de Productos".
   ============================================================ */
const axios = require("axios");
require("dotenv").config();

const ACCOUNTS_DOMAIN =
  process.env.ZOHO_CREATOR_ACCOUNTS_DOMAIN || "https://accounts.zoho.com";

const API_DOMAIN =
  process.env.ZOHO_CREATOR_API_DOMAIN || "https://www.zohoapis.com";

const OWNER = process.env.ZOHO_CREATOR_OWNER || "ingprosuppliers";
const APP = process.env.ZOHO_CREATOR_APP || "sistema-de-clasificacion-de-productos";

let accessToken = null;
let accessTokenExp = 0;

function credenciales() {
  // Credenciales propias de Creator; si no existen, usa las del set 2.
  return {
    client_id: process.env.ZOHO_CREATOR_CLIENT_ID || process.env.CLIENT_ID2,
    client_secret:
      process.env.ZOHO_CREATOR_CLIENT_SECRET || process.env.CLIENT_SECRET2,
    refresh_token:
      process.env.ZOHO_CREATOR_REFRESH_TOKEN || process.env.REFRESH_TOKEN2,
  };
}

async function refrescarToken() {
  const { client_id, client_secret, refresh_token } = credenciales();
  if (!client_id || !client_secret || !refresh_token) {
    throw new Error(
      "Faltan ZOHO_CREATOR_CLIENT_ID / ZOHO_CREATOR_CLIENT_SECRET / ZOHO_CREATOR_REFRESH_TOKEN en .env"
    );
  }

  const res = await axios.post(`${ACCOUNTS_DOMAIN}/oauth/v2/token`, null, {
    params: {
      refresh_token,
      client_id,
      client_secret,
      grant_type: "refresh_token",
    },
    timeout: 15000,
  });

  if (!res.data || !res.data.access_token) {
    throw new Error(
      "Zoho no devolvió access_token: " + JSON.stringify(res.data || {})
    );
  }

  accessToken = res.data.access_token;
  // Los tokens duran 1h; renovamos 5 min antes.
  accessTokenExp =
    Date.now() + (Number(res.data.expires_in || 3600) - 300) * 1000;
  console.log("🔄 [ZOHO CREATOR] Token refrescado");
  return accessToken;
}

async function getToken() {
  if (!accessToken || Date.now() >= accessTokenExp) {
    await refrescarToken();
  }
  return accessToken;
}

/**
 * Trae TODOS los registros de un reporte de Creator (pagina con record_cursor).
 * @param {string} reportLinkName  ej. "categories_Report"
 * @param {string} [criteria]      criterio opcional de Creator
 */
async function getAllReportRecords(reportLinkName, criteria) {
  const url = `${API_DOMAIN}/creator/v2.1/data/${OWNER}/${APP}/report/${reportLinkName}`;
  const all = [];
  let cursor = null;
  let retried = false;
  let guard = 0;

  while (guard++ < 100) {
    const token = await getToken();
    const headers = {
      Authorization: `Zoho-oauthtoken ${token}`,
      Accept: "application/json", // obligatorio en Creator API v2.1
    };
    if (cursor) headers.record_cursor = cursor;

    const params = { max_records: 1000 };
    if (criteria) params.criteria = criteria;

    let res;
    try {
      res = await axios.get(url, { headers, params, timeout: 30000 });
    } catch (err) {
      const status = err.response && err.response.status;
      const code = err.response && err.response.data && err.response.data.code;

      // 9280 = sin registros para el criterio
      if (code === 9280) break;

      if (status === 401 && !retried) {
        retried = true;
        accessToken = null;
        continue;
      }
      throw new Error(
        `[ZOHO CREATOR] ${reportLinkName}: ` +
          JSON.stringify((err.response && err.response.data) || err.message)
      );
    }

    retried = false;
    const data = (res.data && res.data.data) || [];
    all.push(...data);

    cursor = res.headers && res.headers["record_cursor"];
    if (!cursor || data.length === 0) break;
  }

  return all;
}

module.exports = { getAllReportRecords, OWNER, APP, VERSION: "v3-accept-json" };
