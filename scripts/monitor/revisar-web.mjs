/**
 * ============================================================
 *  🩺 REVISIÓN AUTOMÁTICA DE ingprosuppliers.com
 * ============================================================
 *  Revisa que funcionen:
 *    1. Categorías (Zoho Creator → /api/taxonomia y /js/Categorias.js)
 *    2. Registro  (endpoint /api/users/register + búsqueda de empresa en Zoho CRM)
 *    3. Inicio de sesión con la cuenta de prueba
 *    4. Envío de cotización (Zoho CRM) + guardado en la base de datos
 *
 *  Se ejecuta con GitHub Actions (.github/workflows/revision-web.yml)
 *  dos veces por semana. Si algo falla, el proceso termina con código 1,
 *  GitHub marca la ejecución en rojo y envía el correo de alerta.
 *
 *  Variables de entorno (secrets de GitHub):
 *    MONITOR_BASE_URL        (opcional, por defecto https://ingprosuppliers.com)
 *    MONITOR_EMAIL           correo de la cuenta de prueba (ya registrada)
 *    MONITOR_PASSWORD        contraseña de la cuenta de prueba
 *    MONITOR_REGISTRO_NUEVO  "true" para crear además un usuario nuevo en cada
 *                            revisión (por defecto no, para no llenar la BD)
 *    MONITOR_ALERT_WEBHOOK   (opcional) URL de webhook (Zoho Cliq, Slack, etc.)
 *                            que recibe un POST {text} cuando algo falla
 *
 *  Uso local:  node scripts/monitor/revisar-web.mjs
 * ============================================================
 */

const BASE = (process.env.MONITOR_BASE_URL || "https://ingprosuppliers.com").replace(/\/$/, "");
const EMAIL = process.env.MONITOR_EMAIL || "";
const PASSWORD = process.env.MONITOR_PASSWORD || "";
const REGISTRO_NUEVO = String(process.env.MONITOR_REGISTRO_NUEVO || "").toLowerCase() === "true";
const WEBHOOK = process.env.MONITOR_ALERT_WEBHOOK || "";

// Producto de prueba: se ve claramente en Zoho CRM como prueba.
const PRODUCTO_PRUEBA = {
  name: "PRUEBA MONITOR WEB - NO COTIZAR",
  partNumber: "MONITOR-TEST",
  quantity: 1,
  categoria: "PRUEBA",
  precio: 0,
};

const resultados = [];

function registrar(nombre, ok, detalle = "") {
  resultados.push({ nombre, ok, detalle });
  console.log(`${ok ? "✅" : "❌"} ${nombre}${detalle ? " — " + detalle : ""}`);
}

async function pedir(ruta, { method = "GET", body, token, timeoutMs = 60000 } = {}) {
  const headers = { Accept: "application/json" };
  if (body) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = "Bearer " + token;
  const res = await fetch(BASE + ruta, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const texto = await res.text();
  let json = null;
  try {
    json = JSON.parse(texto);
  } catch {
    /* no es JSON */
  }
  return { status: res.status, ok: res.ok, json, texto };
}

function corto(x) {
  const s = typeof x === "string" ? x : JSON.stringify(x);
  return (s || "").slice(0, 300);
}

async function paso(nombre, fn) {
  try {
    const detalle = await fn();
    registrar(nombre, true, detalle || "");
    return true;
  } catch (err) {
    registrar(nombre, false, err.message);
    return false;
  }
}

/* ------------------------------------------------------------ */
/* 1. CATEGORÍAS                                                 */
/* ------------------------------------------------------------ */
async function revisarCategorias() {
  await paso("Página principal carga", async () => {
    const r = await pedir("/");
    if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
  });

  await paso("Categorías: estado de Zoho Creator", async () => {
    const r = await pedir("/api/taxonomia/estado");
    if (!r.ok || !r.json) throw new Error(`HTTP ${r.status} ${corto(r.texto)}`);
    const e = r.json;
    if (e.lastError) throw new Error("Último error al consultar Zoho Creator: " + corto(e.lastError));
    if (!e.counts || !(e.counts.categorias > 0 || e.counts.categories > 0 || Object.values(e.counts).some((n) => n > 0)))
      throw new Error("Sin categorías cargadas: " + corto(e.counts));
    const horas = e.updatedAt ? (Date.now() - Date.parse(e.updatedAt)) / 3.6e6 : Infinity;
    if (horas > 48) throw new Error(`La taxonomía no se actualiza desde hace ${Math.round(horas)} h (posible fallo del token de Creator)`);
    return `fuente=${e.source}, actualizada hace ${horas.toFixed(1)} h, ${corto(e.counts)}`;
  });

  for (const lang of ["es", "en"]) {
    await paso(`Categorías: API /api/taxonomia (${lang})`, async () => {
      const r = await pedir(`/api/taxonomia?lang=${lang}`);
      if (!r.ok || !r.json) throw new Error(`HTTP ${r.status} ${corto(r.texto)}`);
      const t = r.json.taxonomia;
      const n = Array.isArray(t) ? t.length : t && typeof t === "object" ? Object.keys(t).length : 0;
      if (!n) throw new Error("La taxonomía llegó vacía");
      return `${n} categorías`;
    });
  }

  for (const archivo of ["/js/Categorias.js", "/js/Categorias_us.js"]) {
    await paso(`Categorías: archivo ${archivo}`, async () => {
      const r = await pedir(archivo);
      if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
      if (r.texto.length < 5000) throw new Error(`Archivo demasiado pequeño (${r.texto.length} bytes)`);
      return `${Math.round(r.texto.length / 1024)} KB`;
    });
  }
}

/* ------------------------------------------------------------ */
/* 2. REGISTRO                                                   */
/* ------------------------------------------------------------ */
async function revisarRegistro() {
  // Es exactamente la consulta que falló cuando se dañó el token de Zoho CRM.
  await paso("Registro: búsqueda de empresa en Zoho CRM", async () => {
    const r = await pedir("/api/buscar_empresa_por_correo", {
      method: "POST",
      body: { email: "monitor@ingpro.com" }, // busca "ingpro" → cuentas INGPRO en Zoho CRM
    });
    if (!r.ok || !r.json || !Array.isArray(r.json.empresas))
      throw new Error(`HTTP ${r.status} ${corto(r.texto)}`);
    if (r.json.empresas.length === 0)
      throw new Error("Zoho CRM no devolvió las cuentas INGPRO (¿token de Zoho dañado?)");
    return `${r.json.empresas.length} empresa(s) encontrada(s)`;
  });

  if (!EMAIL) {
    registrar("Registro: endpoint /api/users/register", false, "Falta el secret MONITOR_EMAIL");
    return;
  }

  // Sin crear usuarios: registrar el correo de prueba que ya existe debe dar 409.
  await paso("Registro: endpoint /api/users/register responde", async () => {
    const r = await pedir("/api/users/register", {
      method: "POST",
      body: datosRegistro(EMAIL),
    });
    if (r.status === 409) return "responde bien (correo de prueba ya registrado)";
    if (r.status === 201) return "creó la cuenta de prueba (no existía)";
    throw new Error(`HTTP ${r.status} ${corto(r.texto)}`);
  });

  if (REGISTRO_NUEVO) {
    await paso("Registro: crear usuario nuevo de prueba", async () => {
      const [usuario, dominio] = EMAIL.split("@");
      const nuevo = `${usuario}+monitor${Date.now()}@${dominio}`;
      const r = await pedir("/api/users/register", { method: "POST", body: datosRegistro(nuevo) });
      if (r.status !== 201) throw new Error(`HTTP ${r.status} ${corto(r.texto)}`);
      return nuevo;
    });
  }
}

function datosRegistro(email) {
  return {
    nombre: "Monitor",
    apellido: "Prueba Web",
    email,
    password: PASSWORD || "Monitor-" + Date.now(),
    telefono: "+57 3000000000",
    pais: "Colombia",
    estado_provincia: "Santander",
    direccion: "PRUEBA AUTOMATICA - NO USAR",
    nombreEmpresa: "PRUEBA MONITOR WEB",
    codigo_postal: "680001",
    ciudad: "Bucaramanga",
  };
}

/* ------------------------------------------------------------ */
/* 3 y 4. LOGIN + COTIZACIÓN                                     */
/* ------------------------------------------------------------ */
async function revisarLoginYCotizacion() {
  if (!EMAIL || !PASSWORD) {
    registrar("Inicio de sesión", false, "Faltan los secrets MONITOR_EMAIL / MONITOR_PASSWORD");
    return;
  }

  let token = null;
  let userId = null;

  const loginOk = await paso("Inicio de sesión con cuenta de prueba", async () => {
    const r = await pedir("/api/auth/login", { method: "POST", body: { email: EMAIL, password: PASSWORD } });
    if (!r.ok || !r.json?.token) throw new Error(`HTTP ${r.status} ${corto(r.json?.mensaje || r.texto)}`);
    token = r.json.token;
    userId = r.json.usuario?.id;
    if (!userId) throw new Error("La respuesta no trae usuario.id");
    return `usuario id ${userId}`;
  });
  if (!loginOk) return;

  // Igual que hace la página al iniciar sesión con productos en el carrito
  let codigo = null;
  const crmOk = await paso("Cotización: envío a Zoho CRM", async () => {
    const r = await pedir("/api/cotizacion/cotizacion", {
      method: "POST",
      token,
      body: { userId, cartItems: [PRODUCTO_PRUEBA] },
      timeoutMs: 120000,
    });
    if (!r.ok || !r.json?.codigo) throw new Error(`HTTP ${r.status} ${corto(r.json?.error || r.json?.mensaje || r.texto)}`);
    codigo = r.json.codigo;
    return `oportunidad ${codigo} creada (dealId ${r.json.zoho?.dealId || "?"})`;
  });
  if (!crmOk) return;

  await paso("Cotización: guardado en la base de datos", async () => {
    const r = await pedir("/api/cotizaciones", {
      method: "POST",
      token,
      body: {
        user_id: userId,
        total_productos: 1,
        productos: [{ nombre: PRODUCTO_PRUEBA.name, cantidad: 1, categoria: PRODUCTO_PRUEBA.categoria }],
        estado: "pendiente",
        codigo_oportunidad: codigo,
      },
    });
    if (r.status !== 201) throw new Error(`HTTP ${r.status} ${corto(r.texto)}`);
    return `cotización ${r.json?.id ?? ""} guardada`;
  });

  await paso("Cotización: aparece en el panel del usuario", async () => {
    const r = await pedir(`/api/cotizaciones/usuario/${userId}`, { token });
    if (!r.ok || !Array.isArray(r.json)) throw new Error(`HTTP ${r.status} ${corto(r.texto)}`);
    if (!r.json.some((c) => c.codigo_oportunidad === codigo)) throw new Error(`No aparece la cotización ${codigo}`);
    return `${r.json.length} cotizaciones en el panel`;
  });
}

/* ------------------------------------------------------------ */
async function alertar(texto) {
  if (!WEBHOOK) return;
  try {
    await fetch(WEBHOOK, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: texto }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (e) {
    console.error("No se pudo enviar el webhook de alerta:", e.message);
  }
}

async function main() {
  console.log(`🩺 Revisando ${BASE} — ${new Date().toISOString()}\n`);
  await revisarCategorias();
  await revisarRegistro();
  await revisarLoginYCotizacion();

  const fallos = resultados.filter((r) => !r.ok);
  const resumen =
    (fallos.length ? `🚨 ${BASE}: ${fallos.length} revisión(es) fallaron` : `✅ ${BASE}: todo funciona`) +
    "\n" +
    resultados.map((r) => `${r.ok ? "✅" : "❌"} ${r.nombre}${r.detalle ? " — " + r.detalle : ""}`).join("\n");

  console.log("\n" + resumen);

  if (process.env.GITHUB_STEP_SUMMARY) {
    const fs = await import("node:fs");
    fs.appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      "## Revisión ingprosuppliers.com\n\n| | Revisión | Detalle |\n|---|---|---|\n" +
        resultados.map((r) => `| ${r.ok ? "✅" : "❌"} | ${r.nombre} | ${String(r.detalle).replace(/\|/g, "/")} |`).join("\n") +
        "\n"
    );
  }

  if (fallos.length) {
    await alertar(resumen);
    process.exit(1);
  }
}

main().catch(async (err) => {
  console.error("Error inesperado en la revisión:", err);
  await alertar(`🚨 La revisión de ${BASE} no pudo ejecutarse: ${err.message}`);
  process.exit(1);
});
