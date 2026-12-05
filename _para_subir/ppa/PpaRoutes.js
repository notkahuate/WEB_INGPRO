/**
 * Páginas privadas del PPA UVRP (Corredor Pamplona–Cúcuta)
 * --------------------------------------------------------
 *  /simulador/uvrp            Simulador para el cliente. Pide correo antes de mostrarlo
 *                             y registra quién lo abre.
 *  /interno/ppa-uvrp          Modelo financiero interno. Solo para los correos que estén en
 *                             la variable PPA_ADMIN_EMAILS del archivo .env (separados por coma),
 *                             con el mismo usuario y contraseña del panel Strapi
 *                             (sales.ingprosuppliers.com/admin). La contraseña no se guarda.
 *                             Si PPA_ADMIN_EMAILS está vacía, nadie entra.
 *  /interno/ppa-uvrp/accesos  Registro de correos que abrieron el simulador (+ CSV).
 *
 * Los HTML y el registro viven FUERA de public_html (por defecto /home/<usuario>/ppa_privado),
 * porque el servidor publica tal cual los archivos de public_html.
 *
 * Sin dependencias nuevas: usa solo módulos de Node (>= 18, fetch global).
 * Se monta en server.js con:  app.use(require("./routes/PpaRoutes"));  (antes del STATIC)
 */
"use strict";

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DIR = process.env.PPA_DIR || path.resolve(__dirname, "../../../../ppa_privado");
const FILE_CLIENTE = path.join(DIR, "simulador-cliente.html");
const FILE_INTERNO = path.join(DIR, "modelo-interno.html");
const FILE_LOG = path.join(DIR, "accesos-simulador.jsonl");
const FILE_LOG_ADMIN = path.join(DIR, "accesos-interno.jsonl");

const STRAPI_URL = (process.env.PPA_STRAPI_URL || "https://sales.ingprosuppliers.com").replace(/\/+$/, "");
const admins = () => String(process.env.PPA_ADMIN_EMAILS || "")
  .split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

const SECRET = crypto.createHash("sha256")
  .update("ppa-uvrp|" + (process.env.PPA_SECRET || process.env.JWT_SECRET || crypto.randomBytes(32).toString("hex")))
  .digest();

const P_CLI = "/simulador/uvrp";
const P_INT = "/interno/ppa-uvrp";
const CK_CLI = "ppa_cli";
const CK_INT = "ppa_int";
const DIAS_CLIENTE = 30;
const HORAS_INTERNO = 8;

// ---------------------------------------------------------------- utilidades
const esc = (s) => String(s == null ? "" : s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const b64u = (buf) => Buffer.from(buf).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
const unb64u = (s) => Buffer.from(String(s).replace(/-/g, "+").replace(/_/g, "/"), "base64");
const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/i;

function firmar(obj) {
  const body = b64u(JSON.stringify(obj));
  const mac = b64u(crypto.createHmac("sha256", SECRET).update(body).digest());
  return body + "." + mac;
}
function verificar(token) {
  if (!token || typeof token !== "string" || token.indexOf(".") < 0) return null;
  const [body, mac] = token.split(".");
  const ok = b64u(crypto.createHmac("sha256", SECRET).update(body).digest());
  const a = Buffer.from(mac || ""), b = Buffer.from(ok);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const o = JSON.parse(unb64u(body).toString("utf8"));
    if (!o || typeof o.exp !== "number" || o.exp < Date.now()) return null;
    return o;
  } catch (e) { return null; }
}
function leerCookies(req) {
  const out = {};
  String(req.headers.cookie || "").split(";").forEach((p) => {
    const i = p.indexOf("=");
    if (i > 0) {
      const k = p.slice(0, i).trim();
      try { out[k] = decodeURIComponent(p.slice(i + 1).trim()); } catch (e) { out[k] = p.slice(i + 1).trim(); }
    }
  });
  return out;
}
function cookie(name, value, { maxAge, path: p }) {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${p}`, "HttpOnly", "SameSite=Lax", "Secure"];
  if (maxAge != null) parts.push(`Max-Age=${Math.floor(maxAge)}`);
  return parts.join("; ");
}
function ipDe(req) {
  const xf = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return xf || req.headers["x-real-ip"] || (req.socket && req.socket.remoteAddress) || "";
}
function leerCuerpo(req, limite = 16 * 1024) {
  return new Promise((resolve) => {
    if (req.body && typeof req.body === "object" && Object.keys(req.body).length) return resolve(req.body);
    let data = "";
    req.on("data", (c) => { data += c; if (data.length > limite) { data = ""; req.destroy(); } });
    req.on("end", () => resolve(Object.fromEntries(new URLSearchParams(data))));
    req.on("error", () => resolve({}));
  });
}
function asegurarDir() { try { fs.mkdirSync(DIR, { recursive: true }); } catch (e) { /* ya existe */ } }
function registrar(file, entrada) {
  asegurarDir();
  try { fs.appendFileSync(file, JSON.stringify(entrada) + "\n", "utf8"); }
  catch (e) { console.error("PPA: no se pudo escribir el registro:", e.message); }
}
function leerRegistro(file) {
  try {
    return fs.readFileSync(file, "utf8").split("\n").filter(Boolean)
      .map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
  } catch (e) { return []; }
}
function enviar(res, status, html, extraHeaders = {}) {
  res.writeHead(status, Object.assign({
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store, private",
    "X-Robots-Tag": "noindex, nofollow",
    "X-Frame-Options": "SAMEORIGIN",
    "Referrer-Policy": "same-origin",
  }, extraHeaders));
  res.end(html);
}
function redirigir(res, to, cookies) {
  const h = { Location: to, "Cache-Control": "no-store" };
  if (cookies) h["Set-Cookie"] = cookies;
  res.writeHead(303, h);
  res.end();
}
function leerHtml(file) {
  try { return fs.readFileSync(file, "utf8"); } catch (e) { return null; }
}
function inyectarBarra(html, barra) {
  const m = /<body[^>]*>/i.exec(html);
  return m ? html.slice(0, m.index + m[0].length) + barra + html.slice(m.index + m[0].length) : barra + html;
}

// Límite de intentos de login por IP (en memoria)
const intentos = new Map();
function bloqueado(ip) {
  const r = intentos.get(ip);
  if (!r) return false;
  if (Date.now() - r.t > 15 * 60 * 1000) { intentos.delete(ip); return false; }
  return r.n >= 8;
}
function fallo(ip) {
  const r = intentos.get(ip);
  if (!r || Date.now() - r.t > 15 * 60 * 1000) intentos.set(ip, { n: 1, t: Date.now() });
  else r.n++;
}

// ---------------------------------------------------------------- plantillas
const LOGO = "https://ingprosuppliers.com/imagenes/logo_blanco.png";
function pantalla({ titulo, subtitulo, cuerpo, aviso }) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>${esc(titulo)} · INGPRO SUPPLIER</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;
font:15px/1.5 Arial,Helvetica,sans-serif;color:#13223a;background:#eef3f9 radial-gradient(900px 420px at 100% 0%,#dbe8fb 0%,rgba(219,232,251,0) 70%) no-repeat}
.card{width:100%;max-width:440px;background:#fff;border:1px solid #dce6f3;border-radius:22px;overflow:hidden;box-shadow:0 24px 50px -30px rgba(2,48,123,.55)}
.hd{padding:24px 28px;color:#fff;background:linear-gradient(120deg,#030917 0%,#001c56 34%,#02307b 70%,#004be4 100%)}
.hd img{height:40px;display:block;margin-bottom:14px}.hd small{font:600 11px monospace;letter-spacing:.14em;text-transform:uppercase;color:#9fd8ff}
.hd h1{margin:4px 0 2px;font-size:22px;line-height:1.2}
form,.bd{padding:22px 28px 26px}label{display:block;font-weight:600;font-size:13.5px;margin:12px 0 5px}
input{width:100%;padding:11px 12px;border:1px solid #cbdaf0;border-radius:10px;font:inherit}
input:focus{outline:2px solid #29b6f6;outline-offset:1px;border-color:#29b6f6}
button{width:100%;margin-top:18px;padding:12px;border:0;border-radius:12px;font:700 15px Arial,sans-serif;color:#fff;cursor:pointer;background:linear-gradient(120deg,#02307b,#004be4)}
.av{margin:0 0 6px;padding:10px 12px;border-radius:10px;font-size:13.5px;background:#fdecec;color:#a3262c;border:1px solid #f6c5c7}
.nt{margin-top:14px;font-size:12px;color:#5b667a}.op{font-weight:400;color:#8593ab}
</style></head><body><div class="card"><div class="hd"><img src="${LOGO}" alt="INGPRO SUPPLIER" onerror="this.remove()">
<small>${esc(subtitulo)}</small><h1>${esc(titulo)}</h1></div>${aviso ? `<div style="padding:18px 28px 0"><p class="av">${esc(aviso)}</p></div>` : ""}${cuerpo}</div></body></html>`;
}

function formCliente(aviso, valores = {}) {
  return pantalla({
    titulo: "Simulador PPA · Corredor Pamplona–Cúcuta",
    subtitulo: "INGPRO Solar · Acceso para clientes",
    aviso,
    cuerpo: `<form method="post" action="${P_CLI}" autocomplete="on">
<p style="margin:0 0 4px;color:#5b667a;font-size:13.5px">Para abrir el simulador de la oferta, escriba su correo electrónico.</p>
<label for="email">Correo electrónico</label><input id="email" name="email" type="email" required maxlength="160" value="${esc(valores.email || "")}" autofocus>
<label for="nombre">Nombre <span class="op">(opcional)</span></label><input id="nombre" name="nombre" maxlength="120" value="${esc(valores.nombre || "")}">
<label for="empresa">Empresa <span class="op">(opcional)</span></label><input id="empresa" name="empresa" maxlength="120" value="${esc(valores.empresa || "")}">
<button type="submit">Abrir simulador</button>
<p class="nt">Guardamos su correo para saber quién consultó esta oferta. No lo compartimos con terceros.</p></form>`,
  });
}

function formInterno(aviso, email = "") {
  return pantalla({
    titulo: "Modelo PPA · Uso interno",
    subtitulo: "INGPRO · Acceso restringido",
    aviso,
    cuerpo: `<form method="post" action="${P_INT}/login" autocomplete="on">
<p style="margin:0 0 4px;color:#5b667a;font-size:13.5px">Use su usuario y contraseña del panel Strapi (sales.ingprosuppliers.com).</p>
<label for="email">Correo</label><input id="email" name="email" type="email" required maxlength="160" value="${esc(email)}" autocomplete="username" autofocus>
<label for="password">Contraseña</label><input id="password" name="password" type="password" required maxlength="200" autocomplete="current-password">
<button type="submit">Entrar</button>
<p class="nt">Contenido confidencial de INGPRO. La contraseña se verifica con Strapi y no se guarda.</p></form>`,
  });
}

function barraInterna(email) {
  return `<div style="position:sticky;top:0;z-index:50;display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;justify-content:flex-end;
padding:8px 16px;margin:-16px -16px 12px;background:#030917;color:#c9d7f5;font:600 12.5px Arial,sans-serif">
<span>Sesión: ${esc(email)}</span>
<a href="${P_INT}/accesos" style="color:#9fd8ff">Quién abrió el simulador del cliente</a>
<a href="${P_INT}/salir" style="color:#ff9a52">Salir</a></div>`;
}

function paginaAccesos(email) {
  const filas = leerRegistro(FILE_LOG);
  const porCorreo = new Map();
  for (const r of filas) {
    const k = r.email;
    const a = porCorreo.get(k) || { email: k, nombre: "", empresa: "", primera: r.ts, ultima: r.ts, veces: 0 };
    a.veces++;
    if (r.ts < a.primera) a.primera = r.ts;
    if (r.ts > a.ultima) a.ultima = r.ts;
    if (r.nombre) a.nombre = r.nombre;
    if (r.empresa) a.empresa = r.empresa;
    porCorreo.set(k, a);
  }
  const lista = [...porCorreo.values()].sort((x, y) => (y.ultima > x.ultima ? 1 : -1));
  const f = (ts) => {
    try { return new Date(ts).toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "medium", timeStyle: "short" }); }
    catch (e) { return ts; }
  };
  const td = "padding:8px 10px;border-bottom:1px solid #dce6f3;text-align:left;vertical-align:top";
  const th = td + ";background:#eaf2ff;color:#02307b;font-size:12px;text-transform:uppercase;letter-spacing:.06em";
  const tabla = lista.length
    ? `<table style="width:100%;border-collapse:collapse;font-size:13.5px"><thead><tr>
<th style="${th}">Correo</th><th style="${th}">Nombre</th><th style="${th}">Empresa</th><th style="${th}">Primera vez</th><th style="${th}">Última vez</th><th style="${th}">Veces</th></tr></thead><tbody>
${lista.map((a) => `<tr><td style="${td}"><a href="mailto:${esc(a.email)}">${esc(a.email)}</a></td><td style="${td}">${esc(a.nombre)}</td><td style="${td}">${esc(a.empresa)}</td><td style="${td}">${esc(f(a.primera))}</td><td style="${td}">${esc(f(a.ultima))}</td><td style="${td}">${a.veces}</td></tr>`).join("")}
</tbody></table>`
    : `<p style="color:#5b667a">Todavía nadie ha abierto el simulador.</p>`;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Accesos al simulador UVRP</title></head>
<body style="margin:0;padding:16px;font:15px/1.5 Arial,Helvetica,sans-serif;color:#13223a;background:#eef3f9">${barraInterna(email)}
<div style="max-width:1100px;margin:0 auto;background:#fff;border:1px solid #dce6f3;border-radius:18px;padding:20px 22px">
<h1 style="margin:0 0 4px;font-size:22px;color:#02307b">Quién abrió el simulador del cliente</h1>
<p style="margin:0 0 14px;color:#5b667a">Enlace para el cliente: <b>https://ingprosuppliers.com${P_CLI}</b> · ${lista.length} correo(s), ${filas.length} apertura(s).
<a href="${P_INT}/accesos.csv">Descargar CSV</a> · <a href="${P_INT}">Volver al modelo</a></p>
<div style="overflow-x:auto">${tabla}</div></div></body></html>`;
}

function csvAccesos() {
  const q = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
  const filas = leerRegistro(FILE_LOG);
  return "\uFEFF" + ["fecha_utc,email,nombre,empresa,evento,ip,navegador"]
    .concat(filas.map((r) => [r.ts, r.email, r.nombre, r.empresa, r.evento, r.ip, r.ua].map(q).join(",")))
    .join("\r\n");
}

// ---------------------------------------------------------------- Strapi
async function validarConStrapi(email, password) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 12000);
  try {
    const r = await fetch(`${STRAPI_URL}/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email, password }),
      signal: ctrl.signal,
    });
    let j = null;
    try { j = await r.json(); } catch (e) { /* sin cuerpo */ }
    if (r.ok && j && j.data && j.data.token) {
      const u = j.data.user || {};
      if (u.isActive === false || u.blocked === true) return { ok: false, motivo: "inactivo" };
      return { ok: true, email: String(u.email || email).toLowerCase() };
    }
    if (r.status === 400 || r.status === 401) return { ok: false, motivo: "credenciales" };
    return { ok: false, motivo: "strapi" };
  } catch (e) {
    console.error("PPA: Strapi no respondió:", e.message);
    return { ok: false, motivo: "strapi" };
  } finally { clearTimeout(t); }
}

// ---------------------------------------------------------------- manejador
async function manejar(req, res, next) {
  const url = new URL(req.url, "http://x");
  const p = url.pathname.replace(/\/+$/, "") || "/";
  const metodo = req.method;
  const cks = leerCookies(req);
  const ip = ipDe(req);
  const ua = String(req.headers["user-agent"] || "").slice(0, 250);

  // ---------- simulador del cliente
  if (p === P_CLI) {
    if (metodo === "POST") {
      const b = await leerCuerpo(req);
      const email = String(b.email || "").trim().toLowerCase().slice(0, 160);
      const nombre = String(b.nombre || "").trim().slice(0, 120);
      const empresa = String(b.empresa || "").trim().slice(0, 120);
      if (!EMAIL_RE.test(email)) return enviar(res, 400, formCliente("Escriba un correo electrónico válido.", { email, nombre, empresa }));
      registrar(FILE_LOG, { ts: new Date().toISOString(), email, nombre, empresa, evento: "registro", ip, ua });
      const tk = firmar({ e: email, exp: Date.now() + DIAS_CLIENTE * 864e5 });
      return redirigir(res, P_CLI, [
        cookie(CK_CLI, tk, { maxAge: DIAS_CLIENTE * 86400, path: P_CLI }),
        cookie("ppa_cli_v", String(Date.now()), { maxAge: 30 * 60, path: P_CLI }),
      ]);
    }
    if (metodo !== "GET" && metodo !== "HEAD") return next();
    const s = verificar(cks[CK_CLI]);
    if (!s) return enviar(res, 200, formCliente());
    const html = leerHtml(FILE_CLIENTE);
    if (!html) return enviar(res, 503, pantalla({ titulo: "Simulador no disponible", subtitulo: "INGPRO", cuerpo: `<div class="bd">Inténtelo más tarde.</div>` }));
    // Cada apertura queda registrada (como máximo una vez cada 30 min por navegador)
    const ultimo = Number(cks.ppa_cli_v || 0);
    const extra = {};
    if (!ultimo || Date.now() - ultimo > 30 * 60 * 1000) {
      registrar(FILE_LOG, { ts: new Date().toISOString(), email: s.e, evento: "apertura", ip, ua });
      extra["Set-Cookie"] = [cookie("ppa_cli_v", String(Date.now()), { maxAge: 30 * 60, path: P_CLI })];
    }
    return enviar(res, 200, html, extra);
  }

  // ---------- modelo interno
  if (p === P_INT || p.startsWith(P_INT + "/")) {
    const sub = p.slice(P_INT.length) || "/";
    const ADMINS = admins();
    const s = verificar(cks[CK_INT]);
    const sesion = s && s.r === "admin" && ADMINS.includes(String(s.e).toLowerCase()) ? s : null;

    if (sub === "/login" && metodo === "POST") {
      const b = await leerCuerpo(req);
      const email = String(b.email || "").trim().toLowerCase().slice(0, 160);
      const password = String(b.password || "");
      if (bloqueado(ip)) return enviar(res, 429, formInterno("Demasiados intentos. Espere 15 minutos.", email));
      if (!email || !password) return enviar(res, 400, formInterno("Escriba correo y contraseña.", email));
      if (!ADMINS.includes(email)) {
        fallo(ip);
        registrar(FILE_LOG_ADMIN, { ts: new Date().toISOString(), email, evento: "rechazado_no_autorizado", ip, ua });
        return enviar(res, 403, formInterno("Este correo no tiene acceso al modelo interno.", email));
      }
      const v = await validarConStrapi(email, password);
      if (!v.ok) {
        if (v.motivo === "strapi") return enviar(res, 502, formInterno("No se pudo verificar con Strapi en este momento. Intente de nuevo.", email));
        fallo(ip);
        registrar(FILE_LOG_ADMIN, { ts: new Date().toISOString(), email, evento: "rechazado_" + v.motivo, ip, ua });
        return enviar(res, 401, formInterno("Correo o contraseña incorrectos.", email));
      }
      if (!ADMINS.includes(v.email)) return enviar(res, 403, formInterno("Este correo no tiene acceso al modelo interno.", email));
      intentos.delete(ip);
      registrar(FILE_LOG_ADMIN, { ts: new Date().toISOString(), email: v.email, evento: "ingreso", ip, ua });
      const tk = firmar({ e: v.email, r: "admin", exp: Date.now() + HORAS_INTERNO * 3600e3 });
      return redirigir(res, P_INT, [cookie(CK_INT, tk, { maxAge: HORAS_INTERNO * 3600, path: P_INT })]);
    }
    if (sub === "/salir") {
      return redirigir(res, P_INT, [cookie(CK_INT, "", { maxAge: 0, path: P_INT })]);
    }
    if (metodo !== "GET" && metodo !== "HEAD") return next();
    if (!sesion) {
      if (sub !== "/") return redirigir(res, P_INT);
      return enviar(res, 200, formInterno());
    }
    if (sub === "/") {
      const html = leerHtml(FILE_INTERNO);
      if (!html) return enviar(res, 503, pantalla({ titulo: "Modelo no disponible", subtitulo: "INGPRO", cuerpo: `<div class="bd">Falta el archivo del modelo en el servidor.</div>` }));
      return enviar(res, 200, inyectarBarra(html, barraInterna(sesion.e)));
    }
    if (sub === "/accesos") return enviar(res, 200, paginaAccesos(sesion.e));
    if (sub === "/accesos.csv") {
      res.writeHead(200, {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="accesos-simulador-uvrp.csv"',
        "Cache-Control": "no-store, private",
        "X-Robots-Tag": "noindex, nofollow",
      });
      return res.end(csvAccesos());
    }
    return redirigir(res, P_INT);
  }

  return next();
}

module.exports = function ppaRoutes(req, res, next) {
  Promise.resolve(manejar(req, res, next)).catch((e) => {
    console.error("PPA: error", e);
    if (!res.headersSent) enviar(res, 500, "Error interno");
  });
};
module.exports._internos = { firmar, verificar, DIR, P_CLI, P_INT };
