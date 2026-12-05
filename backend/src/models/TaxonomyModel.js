/* ============================================================
   🗂️ TAXONOMÍA DESDE ZOHO CREATOR
   Categorías > Subcategorías > Sub-subcategorías > Familias
   App: Sistema de Clasificacion de Productos (reportes *_Report)

   - Cache en memoria + disco (backend/cache/taxonomia.json)
   - Se refresca solo cada ZOHO_TAXONOMY_TTL_MIN minutos
     (o al instante con POST /api/taxonomia/refresh)
   - Si Zoho falla, sirve el último cache o los archivos
     estáticos frontend/js/Categorias*.js (respaldo)
   ============================================================ */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { getAllReportRecords } = require("../configures/zohoCreator");

// Minutos entre actualizaciones automáticas (0 = sólo por webhook)
const TTL_MS = Number(process.env.ZOHO_TAXONOMY_TTL_MIN ?? 60) * 60 * 1000;
// Espera tras un webhook antes de consultar Zoho (agrupa ediciones masivas)
const DEBOUNCE_MS = Number(process.env.ZOHO_TAXONOMY_DEBOUNCE_SEG ?? 60) * 1000;
// Si Zoho falla, no reintentar antes de esto
const RETRY_MS = 5 * 60 * 1000;
// Un candado más viejo que esto se considera abandonado
const LOCK_STALE_MS = 3 * 60 * 1000;
// true = sólo mostrar registros con "Is Active" marcado en Zoho
const SOLO_ACTIVOS =
  String(process.env.ZOHO_TAXONOMY_SOLO_ACTIVOS || "false") === "true";

const REPORTS = {
  categorias: process.env.ZOHO_REPORT_CATEGORIAS || "category_Report",
  subcategorias: process.env.ZOHO_REPORT_SUBCATEGORIAS || "subcategory_Report",
  subsubcategorias:
    process.env.ZOHO_REPORT_SUBSUBCATEGORIAS || "subsubcategory_Report",
  familias: process.env.ZOHO_REPORT_FAMILIAS || "family_Report",
};

// Campos de cada formulario en "Sistema de Clasificacion de Productos"
// (padre = campo lookup hacia el nivel superior; nombreEs = campo opcional en español)
const CAMPOS = {
  categorias: { code: "category_code", name: "category_name", padre: null, codigoPadre: null },
  subcategorias: { code: "subcategory_code", name: "subcategory_name", padre: "category", codigoPadre: "category_code" },
  subsubcategorias: { code: "subsubcategory_code", name: "subsubcategory_name", padre: "subcategory", codigoPadre: "subcategory_code" },
  familias: { code: "family_code", name: "family_name", padre: "subsubcategory", codigoPadre: "subsubcategory_code" },
};
const CAMPOS_NOMBRE_ES = ["spanish_name", "nombre_es", "nombre_espanol", "Spanish_Name"];

const CACHE_DIR = path.join(__dirname, "..", "cache");
const CACHE_FILE = path.join(CACHE_DIR, "taxonomia.json");
const LOCK_FILE = path.join(CACHE_DIR, ".taxonomia.lock");
const PENDING_FILE = path.join(CACHE_DIR, ".taxonomia.pendiente");

// Rutas posibles del frontend (local y servidor)
const FRONTEND_CANDIDATES = [
  process.env.FRONTEND_DIR,
  path.join(__dirname, "../../frontend"),
  path.join(__dirname, "../../../frontend"),
].filter(Boolean);

const STATE = {
  data: null, // { updatedAt, source, es: [...], en: [...] }
  fetchedAt: 0, // momento en que se obtuvo de Zoho (de este u otro proceso)
  diskMtime: 0, // mtime del cache en disco ya cargado
  lastStat: 0,
  nextTryAt: 0, // backoff tras error
  refreshing: null,
  debounceTimer: null,
  lastError: null,
  jsCache: {}, // Categorias.js ya generado por idioma
};

/* ------------------------------------------------------------
   Builder compartido (se usa en el servidor y se inyecta
   tal cual en el Categorias.js que recibe el navegador)
   ------------------------------------------------------------ */
function _ingproBuildCategoriasFromTaxonomia(root) {
  const cats = Array.isArray(root) ? root : [];
  return cats.map((cat) => {
    const subs = cat.subcategorias || cat.subcategories || [];
    return {
      titulo: cat.name || '',
      code: cat.code || '',
      path: cat.path || cat.name || '',
      subcategorias: subs.map((sub) => {
        const subsubs = sub.subsubcategorias || sub.subsubcategories || [];
        const subsubcategorias = subsubs.map((ss) => {
          let familiasRaw = ss.familias || ss.families || [];
          // Sub-sub sin familias (ej. G206 Crimping tools): tratarla como hoja navegable
          if ((!familiasRaw || !familiasRaw.length) && ss.code) {
            familiasRaw = [{
              code: ss.code,
              name: ss.name || '',
              path: ss.path || '',
              productos: [],
              products: [],
            }];
          }
          const familias = [];
          const items = [];
          for (const f of familiasRaw) {
            const name = f && f.name ? String(f.name) : '';
            const code = f && f.code ? String(f.code) : '';
            const label = code ? (name + ' - ' + code) : name;
            if (label) items.push(label);
            familias.push({
              code: code,
              name: name,
              path: f.path || ss.path || '',
              label: label,
            });
            // Productos anidados bajo familia (ej. G205a- Manual saws)
            const nested = f.productos || f.products || [];
            for (const pr of nested) {
              const pn = pr && pr.name ? String(pr.name) : '';
              const pc = pr && pr.code ? String(pr.code) : '';
              const pl = pc ? (pn + ' - ' + pc) : pn;
              if (!pl) continue;
              items.push(pl);
              familias.push({
                code: pc,
                name: pn,
                path: pr.path || f.path || ss.path || '',
                label: pl,
              });
            }
          }
          return {
            code: ss.code || '',
            subtitulo: ss.name || '',
            name: ss.name || '',
            path: ss.path || '',
            items,
            familias,
          };
        });
        const items = subsubcategorias.reduce((acc, ss) => acc.concat(ss.items || []), []);
        return {
          code: sub.code || '',
          subtitulo: sub.name || '',
          name: sub.name || '',
          path: sub.path || '',
          items,
          subsubcategorias,
        };
      }),
    };
  });
}

/* ------------------------------------------------------------
   Helpers
   ------------------------------------------------------------ */
function txt(v) {
  return v == null ? "" : String(v).trim();
}

function esVerdadero(v) {
  return v === true || String(v).toLowerCase() === "true";
}

function estaActivo(r) {
  if (SOLO_ACTIVOS && !esVerdadero(r.is_active)) return false;
  return true;
}

/** Deduce el código del padre cuando el lookup viene vacío (A104h → A104 → A100 → A) */
function codigoPadreInferido(code, nivel) {
  if (nivel === "familias") return code.slice(0, 4);
  if (nivel === "subsubcategorias") return code.slice(0, 2) + "00";
  if (nivel === "subcategorias") return code.slice(0, 1);
  return "";
}

/** Convierte un registro de Zoho al formato común */
function normalizar(r, nivel) {
  const c = CAMPOS[nivel];
  const code = txt(r[c.code]);
  let spanish = "";
  for (const k of CAMPOS_NOMBRE_ES) if (txt(r[k])) { spanish = txt(r[k]); break; }

  let parent = { id: "", code: "" };
  if (c.padre) {
    const p = r[c.padre];
    const ref = Array.isArray(p) ? p[0] : p;
    if (ref && typeof ref === "object") {
      parent = { id: txt(ref.ID), code: txt(ref[c.codigoPadre] || ref.zc_display_value) };
    }
    if (!parent.id && !parent.code) parent.code = codigoPadreInferido(code, nivel);
  }

  return {
    ID: txt(r.ID),
    code,
    english_name: txt(r[c.name]),
    spanish_name: spanish,
    is_active: r.is_active,
    _parent: parent,
  };
}

function parentRef(r) {
  if (r._parent) return r._parent;
  const p = r.parent_code;
  if (Array.isArray(p) && p.length) {
    return { id: txt(p[0].ID), code: txt(p[0].code || p[0].zc_display_value) };
  }
  if (p && typeof p === "object") {
    return { id: txt(p.ID), code: txt(p.code || p.zc_display_value) };
  }
  return { id: "", code: txt(p) };
}

function ordenarPorCodigo(a, b) {
  return a.code.localeCompare(b.code, "en", { numeric: true });
}

/* ------------------------------------------------------------
   Respaldo: archivos estáticos actuales del frontend
   ------------------------------------------------------------ */
const STATIC_CACHE = {};

function rutaStatic(lang) {
  const file = lang === "en" ? "Categorias_us.js" : "Categorias.js";
  for (const dir of FRONTEND_CANDIDATES) {
    const p = path.join(dir, "js", file);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

const STATIC_RAW = {};

/** Lee el archivo estático UNA vez y lo guarda en memoria (evita leer 1 MB por visita) */
function leerStaticRaw(lang) {
  if (STATIC_RAW[lang] !== undefined) return STATIC_RAW[lang];
  const p = rutaStatic(lang);
  STATIC_RAW[lang] = p ? fs.readFileSync(p, "utf8") : null;
  return STATIC_RAW[lang];
}

function cargarStaticTaxonomia(lang) {
  if (STATIC_CACHE[lang]) return STATIC_CACHE[lang];
  const raw = leerStaticRaw(lang);
  if (!raw) return (STATIC_CACHE[lang] = []);
  try {
    const ctx = { window: {} };
    vm.runInNewContext(
      raw +
        "\n;this.__tax = (typeof taxonomia !== 'undefined') ? taxonomia : ((typeof taxonomy !== 'undefined') ? taxonomy : []);",
      ctx,
      { timeout: 5000 }
    );
    STATIC_CACHE[lang] = ctx.__tax || [];
  } catch (e) {
    console.error("⚠️ No se pudo leer taxonomía estática", lang, e.message);
    STATIC_CACHE[lang] = [];
  }
  return STATIC_CACHE[lang];
}

/** Mapa código -> nodo de la taxonomía estática (para nombres ES y productos anidados) */
function indiceStatic(lang) {
  const idx = new Map();
  const walk = (nodes) => {
    for (const n of nodes || []) {
      if (n && n.code) idx.set(String(n.code), n);
      walk(n.subcategorias || n.subcategories);
      walk(n.subsubcategorias || n.subsubcategories);
      walk(n.familias || n.families);
    }
  };
  walk(cargarStaticTaxonomia(lang));
  return idx;
}

/* ------------------------------------------------------------
   Construcción del árbol desde Zoho
   ------------------------------------------------------------ */
function nombreNodo(r, lang, staticIdxEs) {
  const en = txt(r.english_name);
  const es = txt(r.spanish_name);
  if (lang === "en") return en || es;

  // Español: campo en español de Zoho (si existe) → traducción actual del sitio → inglés
  if (es && es !== en) return es;
  const st = staticIdxEs.get(txt(r.code));
  if (st && st.name) return st.name;
  return es || en;
}

function construirArbol(raw, lang) {
  const esEn = lang === "en";
  const K = esEn
    ? { subs: "subcategories", subsubs: "subsubcategories", fams: "families", prods: "products" }
    : { subs: "subcategorias", subsubs: "subsubcategorias", fams: "familias", prods: "productos" };

  const staticIdxEs = indiceStatic("es");
  const staticIdxLang = esEn ? indiceStatic("en") : staticIdxEs;

  const mk = (r, level) => ({
    _id: txt(r.ID),
    _parent: parentRef(r),
    code: txt(r.code),
    name: nombreNodo(r, lang, staticIdxEs),
    level,
  });

  const prep = (lista, nivel) =>
    lista.filter(estaActivo).map((r) => normalizar(r, nivel)).filter((r) => r.code);

  const cats = prep(raw.categorias, "categorias").map((r) => mk(r, "Category"));
  const subs = prep(raw.subcategorias, "subcategorias").map((r) => mk(r, "Subcategory"));
  const subsubs = prep(raw.subsubcategorias, "subsubcategorias").map((r) => mk(r, "Sub-subcategory"));
  const fams = prep(raw.familias, "familias").map((r) => mk(r, "Family"));

  // Engancha hijos a padres por ID de lookup (o por código si no hay ID)
  const enganchar = (padres, hijos, key) => {
    const byId = new Map();
    const byCode = new Map();
    for (const p of padres) {
      p[key] = [];
      if (p._id) byId.set(p._id, p);
      if (p.code) byCode.set(p.code, p);
    }
    for (const h of hijos) {
      const padre = byId.get(h._parent.id) || byCode.get(h._parent.code);
      if (padre) padre[key].push(h);
    }
    for (const p of padres) p[key].sort(ordenarPorCodigo);
  };

  enganchar(cats, subs, K.subs);
  enganchar(subs, subsubs, K.subsubs);
  enganchar(subsubs, fams, K.fams);

  // Sólo los 4 niveles de Zoho (Categoría > Subcategoría > Sub-subcategoría > Familia).
  // No se mezclan "productos" de 5º nivel del archivo estático antiguo (causaban duplicados tipo "E006a-").
  for (const f of fams) f[K.prods] = [];

  cats.sort(ordenarPorCodigo);

  // Calcula "path" y limpia campos internos
  const limpiar = (n, parentPath) => {
    n.path = parentPath ? `${parentPath} > ${n.name}` : n.name;
    delete n._id;
    delete n._parent;
    for (const k of [K.subs, K.subsubs, K.fams, K.prods]) {
      if (Array.isArray(n[k])) n[k].forEach((c) => limpiar(c, n.path));
    }
    return n;
  };

  return cats.map((c) => limpiar(c, ""));
}

/* ------------------------------------------------------------
   Cache disco
   ------------------------------------------------------------ */
function leerCacheDisco() {
  try {
    if (!fs.existsSync(CACHE_FILE)) return null;
    const j = JSON.parse(fs.readFileSync(CACHE_FILE, "utf8"));
    if (j && Array.isArray(j.es) && j.es.length) return j;
  } catch (e) {
    console.warn("⚠️ Cache de taxonomía ilegible:", e.message);
  }
  return null;
}

function guardarCacheDisco(data) {
  try {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    const tmp = CACHE_FILE + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(data));
    fs.renameSync(tmp, CACHE_FILE);
    STATE.diskMtime = fs.statSync(CACHE_FILE).mtimeMs;
  } catch (e) {
    console.warn("⚠️ No se pudo guardar cache de taxonomía:", e.message);
  }
}

/* ------------------------------------------------------------
   Sincronización
   ------------------------------------------------------------ */
async function sincronizarDesdeZoho() {
  const t0 = Date.now();
  const [categorias, subcategorias, subsubcategorias, familias] =
    await Promise.all([
      getAllReportRecords(REPORTS.categorias),
      getAllReportRecords(REPORTS.subcategorias),
      getAllReportRecords(REPORTS.subsubcategorias),
      getAllReportRecords(REPORTS.familias),
    ]);

  const raw = { categorias, subcategorias, subsubcategorias, familias };
  const es = construirArbol(raw, "es");
  const en = construirArbol(raw, "en");

  if (!es.length) throw new Error("Zoho devolvió 0 categorías");

  const data = {
    updatedAt: new Date().toISOString(),
    source: "zoho-creator",
    counts: {
      categorias: categorias.length,
      subcategorias: subcategorias.length,
      subsubcategorias: subsubcategorias.length,
      familias: familias.length,
    },
    es,
    en,
  };

  STATE.data = data;
  STATE.fetchedAt = Date.now();
  STATE.lastError = null;
  STATE.compat = {};
  STATE.jsCache = {};
  guardarCacheDisco(data);

  console.log(
    `✅ [TAXONOMÍA] Sincronizada desde Zoho en ${Date.now() - t0} ms`,
    data.counts
  );
  return data;
}

/* ------------------------------------------------------------
   Coordinación entre procesos (Passenger puede tener varios)
   ------------------------------------------------------------ */
function mtime(file) {
  try {
    return fs.statSync(file).mtimeMs;
  } catch (_) {
    return 0;
  }
}

/** Si otro proceso ya actualizó el cache en disco, lo adopta (sin llamar a Zoho) */
function adoptarCacheDisco(force = false) {
  const now = Date.now();
  if (!force && now - STATE.lastStat < 20000) return; // máx. 1 stat cada 20 s
  STATE.lastStat = now;
  const m = mtime(CACHE_FILE);
  if (m && m > STATE.diskMtime) {
    const disco = leerCacheDisco();
    if (disco) {
      STATE.data = disco;
      STATE.diskMtime = m;
      STATE.fetchedAt = m;
      STATE.compat = {};
      STATE.jsCache = {};
    }
  }
}

function tomarCandado() {
  try {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    fs.writeFileSync(LOCK_FILE, String(process.pid), { flag: "wx" });
    return true;
  } catch (err) {
    if (err.code !== "EEXIST") return false;
    if (Date.now() - mtime(LOCK_FILE) > LOCK_STALE_MS) {
      try {
        fs.unlinkSync(LOCK_FILE);
        fs.writeFileSync(LOCK_FILE, String(process.pid), { flag: "wx" });
        return true;
      } catch (_) {
        return false;
      }
    }
    return false;
  }
}

function soltarCandado() {
  try {
    fs.unlinkSync(LOCK_FILE);
  } catch (_) {}
}

function hayPendiente() {
  const p = mtime(PENDING_FILE);
  return p > 0 && p > STATE.fetchedAt && Date.now() - p >= DEBOUNCE_MS;
}

function necesitaRefresco() {
  const now = Date.now();
  if (now < STATE.nextTryAt) return false;
  if (!STATE.data) return true;
  if (hayPendiente()) return true;
  return TTL_MS > 0 && now - STATE.fetchedAt > TTL_MS;
}

/**
 * Consulta Zoho UNA sola vez aunque haya varios procesos o muchas visitas:
 * - dentro del proceso: una sola promesa en curso
 * - entre procesos: candado en disco; quien no lo obtiene usa el cache
 */
function refrescarTaxonomia() {
  if (STATE.refreshing) return STATE.refreshing;

  if (!tomarCandado()) {
    adoptarCacheDisco(true);
    return STATE.data
      ? Promise.resolve(STATE.data)
      : Promise.reject(new Error("Otro proceso está sincronizando"));
  }

  STATE.refreshing = sincronizarDesdeZoho()
    .then((data) => {
      try {
        fs.unlinkSync(PENDING_FILE);
      } catch (_) {}
      STATE.nextTryAt = 0;
      return data;
    })
    .catch((err) => {
      STATE.lastError = err.message;
      STATE.nextTryAt = Date.now() + RETRY_MS;
      console.error("❌ [TAXONOMÍA] Error sincronizando:", err.message);
      throw err;
    })
    .finally(() => {
      soltarCandado();
      STATE.refreshing = null;
    });

  return STATE.refreshing;
}

/** Revisa (barato) si toca actualizar y, si sí, lo hace en segundo plano */
function quizasRefrescar() {
  adoptarCacheDisco();
  if (necesitaRefresco()) refrescarTaxonomia().catch(() => {});
}

/**
 * Webhook de Zoho: NO consulta Zoho de inmediato.
 * Marca "pendiente" y agrupa todas las ediciones de los próximos
 * DEBOUNCE_MS en UNA sola actualización (seguro ante importaciones masivas).
 */
function programarRefresco() {
  try {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    fs.writeFileSync(PENDING_FILE, String(Date.now()));
  } catch (_) {}

  if (!STATE.debounceTimer) {
    STATE.debounceTimer = setTimeout(() => {
      STATE.debounceTimer = null;
      STATE.nextTryAt = 0;
      quizasRefrescar();
    }, DEBOUNCE_MS + 1000);
    if (STATE.debounceTimer.unref) STATE.debounceTimer.unref();
  }
  return { programado: true, enSegundos: Math.round(DEBOUNCE_MS / 1000) };
}

/** Al arrancar: sólo lee el disco; consulta Zoho únicamente si hace falta */
function precargarTaxonomia() {
  adoptarCacheDisco(true);
  quizasRefrescar();
}

/**
 * Devuelve la taxonomía lo más rápido posible:
 * - cache vigente → al instante
 * - cache vencido → la sirve y refresca en segundo plano
 * - sin cache → espera a Zoho; si falla, usa archivo estático
 */
async function getTaxonomia() {
  quizasRefrescar();
  if (STATE.data) return STATE.data;

  try {
    if (STATE.refreshing) return await STATE.refreshing;
  } catch (_) {}

  return {
    updatedAt: null,
    source: "static-fallback",
    es: cargarStaticTaxonomia("es"),
    en: cargarStaticTaxonomia("en"),
  };
}

/** Versión síncrona para SEO (usa lo que haya en memoria/disco/estático) */
function getTaxonomiaSync(lang = "es") {
  quizasRefrescar();
  const arr = STATE.data && STATE.data[lang];
  return arr && arr.length ? arr : cargarStaticTaxonomia(lang);
}

/** Estructura legacy {titulo, subcategorias:[{subtitulo, items}]} para el SEO del server */
function getCategoriasCompatSync(lang = "es") {
  const tax = getTaxonomiaSync(lang);
  STATE.compat = STATE.compat || {};
  const c = STATE.compat[lang];
  if (c && c.src === tax) return c.value;
  const value = _ingproBuildCategoriasFromTaxonomia(tax);
  STATE.compat[lang] = { src: tax, value };
  return value;
}

/* ------------------------------------------------------------
   Genera el Categorias.js que consume el navegador
   (mismo formato que el archivo estático original)
   ------------------------------------------------------------ */
async function generarCategoriasJs(lang = "es") {
  const data = await getTaxonomia();

  // Si sólo tenemos el respaldo, entregar el archivo estático tal cual
  if (data.source === "static-fallback") {
    const raw = leerStaticRaw(lang);
    if (raw) return { js: raw, version: "static" };
  }

  // Reutiliza el JS ya generado (no re-serializar ~1 MB en cada visita)
  const cached = STATE.jsCache[lang];
  if (cached && cached.version === data.updatedAt) return cached;

  const varName = lang === "en" ? "taxonomy" : "taxonomia";
  const tax = lang === "en" ? data.en : data.es;

  const js = (
    `// INGPRO taxonomy — ${lang === "en" ? "English" : "Español"}\n` +
    `// Generado automáticamente desde Zoho Creator (${data.source}) — ${data.updatedAt || ""}\n` +
    `const ${varName} = ${JSON.stringify(tax)};\n\n` +
    `/* Compat UI legacy: titulo / subcategorias / items (+ subsubcategorias / familias) */\n` +
    _ingproBuildCategoriasFromTaxonomia.toString() +
    `\n\nconst _taxRoot = (typeof taxonomia !== 'undefined')\n` +
    `  ? taxonomia\n` +
    `  : ((typeof taxonomy !== 'undefined') ? taxonomy : []);\n` +
    `const categorias = _ingproBuildCategoriasFromTaxonomia(_taxRoot);\n` +
    `try {\n` +
    `  window.taxonomia = _taxRoot;\n` +
    `  window.taxonomy = _taxRoot;\n` +
    `  window.categorias = categorias;\n` +
    `  window.INGPRO_TAXONOMY_UPDATED_AT = ${JSON.stringify(data.updatedAt || null)};\n` +
    `} catch (_) {}\n`
  );

  const out = { js, version: data.updatedAt };
  STATE.jsCache[lang] = out;
  return out;
}

function estadoTaxonomia() {
  const zc = require("../configures/zohoCreator");
  return {
    version: "taxonomia-v4",
    zohoClientVersion: zc.VERSION || "antigua (sin Accept)",
    app: zc.APP,
    source: STATE.data ? STATE.data.source : null,
    updatedAt: STATE.data ? STATE.data.updatedAt : null,
    counts: STATE.data ? STATE.data.counts : null,
    ttlMin: TTL_MS / 60000,
    debounceSeg: DEBOUNCE_MS / 1000,
    pendiente: mtime(PENDING_FILE) > STATE.fetchedAt,
    proximoReintento: STATE.nextTryAt ? new Date(STATE.nextTryAt).toISOString() : null,
    refreshing: !!STATE.refreshing,
    lastError: STATE.lastError,
  };
}

module.exports = {
  getTaxonomia,
  getTaxonomiaSync,
  getCategoriasCompatSync,
  refrescarTaxonomia,
  programarRefresco,
  precargarTaxonomia,
  generarCategoriasJs,
  estadoTaxonomia,
};
