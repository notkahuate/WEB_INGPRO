// --- UTILIDADES ---
function getImageUrl(product) {
  if (!product) return '/img/no-image.png';

  if (product.imagen_url && product.imagen_url.trim() !== '') return product.imagen_url;
  if (product.image_name && product.image_name.trim() !== '') return product.image_name;

  if (product.imagenes_url) {
    try {
      if (typeof product.imagenes_url === 'string') {
        const parsed = JSON.parse(product.imagenes_url);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed[0];
        if (typeof parsed === 'string' && parsed.length > 0) return parsed;
      } else if (Array.isArray(product.imagenes_url) && product.imagenes_url.length > 0) {
        return product.imagenes_url[0];
      }
    } catch (err) {
      console.warn('⚠️ No se pudo parsear imagenes_url:', err);
      return product.imagenes_url;
    }
  }

  return '/img/no-image.png';
}

function normalizar(texto) {
  return String(texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[”"]/g, '"')
    .replace(/®/g, "")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .trim();
}

function isOpaqueProductToken(value) {
  const token = String(value || "").trim();
  if (!token) return true;
  return /^[a-f0-9]{10,}$/i.test(token) || /^\d{8,}$/.test(token);
}

function extractModelFromName(name) {
  const cleaned = String(name || "")
    .replace(/[™®©]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";

  const patterns = [
    /\b(\d{1,4}(?:-[A-Za-z][A-Za-z0-9]{0,9}){1,4})\b/,
    /\b([A-Za-z]{1,8}-?\d{2,6}[A-Za-z0-9-]{0,16})\b/,
    /\b(\d{3,6}[A-Za-z]{1,6}\d{0,4}[A-Za-z0-9-]{0,12})\b/,
  ];

  for (const re of patterns) {
    const match = cleaned.match(re);
    if (match && match[1] && match[1].length >= 3 && match[1].length <= 28) {
      return match[1];
    }
  }

  const token = cleaned
    .split(/[\s,/|]+/)
    .map((t) => t.replace(/[^A-Za-z0-9-]/g, ""))
    .find((t) => /[A-Za-z]/.test(t) && /\d/.test(t) && t.length >= 3 && t.length <= 28);

  return token || "";
}

function extractProductModel(product) {
  if (!product) return "modelo";
  const explicit = product.modelo || product.model || product.cf_modelo;
  if (explicit && String(explicit).trim()) return String(explicit).trim();

  const fromName = extractModelFromName(product.name);
  if (fromName) return fromName;

  const code = String(
    product.sku || product.cf_codigo || product.codigo || product.code || ""
  ).trim();
  if (code && !isOpaqueProductToken(code)) return code;

  return String(product.item_id || product.id || "modelo");
}

function stripCategoryTaxonomyCode(label) {
  return String(label || "")
    .replace(/[\s\-_/]*[(\[]?\s*[A-Za-z]{1,3}\d{2,5}[A-Za-z]{0,2}\s*[)\]]?\s*$/g, "")
    .replace(/\s*[|–—-]\s*[A-Za-z]{1,3}\d{2,5}[A-Za-z]{0,2}\s*$/g, "")
    .trim();
}

function slugifyCategorySegment(label) {
  let slug = slugify(stripCategoryTaxonomyCode(label));
  slug = slug.replace(/-[a-z]{1,3}\d{2,5}[a-z]{0,2}$/i, "");
  return slug || "general";
}

function buildProductPathSegments(product) {
  const brand = slugify(
    product?.brand || product?.cf_marca || product?.marca || "marca"
  ) || "marca";
  const model = slugify(extractProductModel(product)) || "modelo";
  const category = slugifyCategorySegment(
    product?.categoria ||
      product?.cf_categoria ||
      product?.cf_category ||
      product?.category ||
      "general"
  );
  return { brand, model, category };
}

function buildProductSlug(product) {
  if (!product) return "";
  if (product.slug && String(product.slug).includes("/")) {
    return String(product.slug)
      .split("/")
      .map((p) => slugify(p))
      .filter(Boolean)
      .join("/");
  }
  const { brand, model, category } = buildProductPathSegments(product);
  return `${brand}/${model}/${category}`;
}

function legacySlugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "");
}

function legacyBuildProductSlug(product) {
  if (!product) return "";
  const nameSlug = legacySlugify(product.name);
  const code = String(
    product.sku ||
      product.cf_codigo ||
      product.codigo ||
      product.code ||
      ""
  ).trim();
  const codeSlug = legacySlugify(code);

  if (nameSlug && codeSlug && !isOpaqueProductToken(code)) {
    if (nameSlug === codeSlug || nameSlug.endsWith(`-${codeSlug}`)) {
      return nameSlug;
    }
    return `${nameSlug}-${codeSlug}`;
  }

  return nameSlug || codeSlug || legacySlugify(product.item_id || product.id || "");
}

function buildProductUrl(product) {
  const prefix = COMPRAS_IS_ENGLISH ? "product" : "producto";
  return `/${prefix}/${buildProductSlug(product)}`;
}

/** Evita cortar códigos tipo D-48 a mitad del guion. */
function wrapTitleKeepTogetherHtml(text) {
  const raw = String(text || "");
  const re = /[A-Za-z0-9]+(?:-[A-Za-z0-9]+)+/g;
  let html = "";
  let cursor = 0;
  let match;
  while ((match = re.exec(raw))) {
    html += escapeHtml(raw.slice(cursor, match.index));
    html += `<span class="title-keep">${escapeHtml(match[0])}</span>`;
    cursor = match.index + match[0].length;
  }
  html += escapeHtml(raw.slice(cursor));
  return html;
}

/** Título: texto negro; marca y referencia/modelo en azul INGPRO. */
function formatHeroProductTitleHtml(name, product) {
  const raw = String(name || "").trim() || "Producto sin nombre";
  const tokens = [
    product?.brand,
    product?.cf_marca,
    product && extractProductModel(product),
    extractModelFromName(raw),
    product?.sku,
    product?.cf_codigo,
  ]
    .map((value) => String(value || "").trim())
    .filter((value) => value.length >= 3 && !isOpaqueProductToken(value));

  const unique = [];
  const seen = new Set();
  for (const token of tokens) {
    const key = token.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(token);
  }
  unique.sort((a, b) => b.length - a.length);

  const lower = raw.toLowerCase();
  const used = new Array(raw.length).fill(false);
  const matches = [];

  for (const token of unique) {
    const needle = token.toLowerCase();
    let from = 0;
    while (from <= lower.length - needle.length) {
      const idx = lower.indexOf(needle, from);
      if (idx < 0) break;
      const overlaps = used.slice(idx, idx + needle.length).some(Boolean);
      if (!overlaps) {
        matches.push({
          idx,
          len: needle.length,
          text: raw.slice(idx, idx + needle.length),
        });
        for (let i = idx; i < idx + needle.length; i += 1) used[i] = true;
      }
      from = idx + 1;
    }
  }

  matches.sort((a, b) => a.idx - b.idx);
  if (!matches.length) return wrapTitleKeepTogetherHtml(raw);

  let html = "";
  let cursor = 0;
  for (const match of matches) {
    html += wrapTitleKeepTogetherHtml(raw.slice(cursor, match.idx));
    html += `<span class="accent">${escapeHtml(match.text)}</span>`;
    cursor = match.idx + match.len;
  }
  html += wrapTitleKeepTogetherHtml(raw.slice(cursor));
  return html;
}

function getProductLeadText(product, maxLen = 260) {
  let text = "";
  const parsed = parseProductJsonField(product?.description);
  const data = parsed || product?.description;

  if (data && typeof data === "object" && Array.isArray(data.secciones)) {
    for (const section of data.secciones) {
      const content = resolveLocalizedText(section && section.contenido);
      if (content) {
        text = content;
        break;
      }
    }
  } else if (typeof product?.description === "string") {
    text = product.description;
  }

  text = String(text || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!text) return "";
  if (text.length <= maxLen) return text;

  const sliced = text.slice(0, maxLen);
  const lastStop = Math.max(
    sliced.lastIndexOf(". "),
    sliced.lastIndexOf("! "),
    sliced.lastIndexOf("? ")
  );
  if (lastStop > 90) return sliced.slice(0, lastStop + 1).trim();
  return `${sliced.replace(/\s+\S*$/, "").trim()}…`;
}

function renderProductLead(product) {
  const leadEl = document.getElementById("product-lead");
  if (!leadEl) return;
  const lead = getProductLeadText(product);
  if (!lead) {
    leadEl.hidden = true;
    leadEl.textContent = "";
    return;
  }
  leadEl.hidden = false;
  leadEl.textContent = lead;
}

function applyProductTitleScale(nameElement, displayName) {
  if (!nameElement) return;

  nameElement.classList.remove("is-title-md", "is-title-sm", "is-title-xs");
  nameElement.style.fontSize = "";

  const len = String(displayName || nameElement.textContent || "").trim().length;
  if (len > 130) nameElement.classList.add("is-title-xs");
  else if (len > 85) nameElement.classList.add("is-title-sm");
  else if (len > 48) nameElement.classList.add("is-title-md");

  requestAnimationFrame(() => {
    const maxHeight = Math.min(240, Math.round(window.innerHeight * 0.32));
    let size = parseFloat(window.getComputedStyle(nameElement).fontSize);
    const minSize = 18;
    let guard = 24;
    while (nameElement.scrollHeight > maxHeight && size > minSize && guard > 0) {
      size -= 1;
      nameElement.style.fontSize = `${size}px`;
      guard -= 1;
    }
  });
}

function renderProductHeroChrome(product, displayName) {
  const nameElement = document.getElementById("product-name");
  if (nameElement) {
    const titleText = displayName || product?.name;
    nameElement.innerHTML = formatHeroProductTitleHtml(titleText, product);
    applyProductTitleScale(nameElement, titleText);
  }

  const eyebrow = document.getElementById("product-eyebrow");
  if (!eyebrow) return;

  const pills = [];
  const category =
    product?.categoria ||
    product?.cf_categoria ||
    product?.cf_category ||
    product?.category ||
    "";
  const brand = product?.cf_marca || product?.brand || "";
  const model = extractProductModel(product);

  if (category) pills.push(String(category).trim());
  if (brand) pills.push(String(brand).trim());
  if (model && !isOpaqueProductToken(model)) pills.push(String(model).trim());

  const unique = [...new Set(pills.filter(Boolean))];
  if (!unique.length) {
    eyebrow.hidden = true;
    eyebrow.innerHTML = "";
    return;
  }

  eyebrow.hidden = false;
  eyebrow.innerHTML = unique
    .slice(0, 4)
    .map((label) => `<span class="pill">${escapeHtml(label)}</span>`)
    .join("");
}

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function parseProductJsonField(value) {
  if (value == null || value === "") return null;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch (err) {
    return null;
  }
}

/** Extrae texto localizado desde string plano o { es, en }. */

/** Nombre visible según idioma: description.nombre {es,en} (o tablas.nombre) y, si no, el campo name. */
function productDisplayName(product) {
  if (!product) return "";
  try {
    let d = product.description;
    if (typeof d === "string") d = JSON.parse(d);
    const n = d && typeof d === "object" && d.nombre;
    const t = n ? resolveLocalizedText(n).trim() : "";
    if (t) return t;
  } catch (_) {}
  try {
    const tn = readTablasPayloadObject(product).nombre;
    const t2 = tn ? resolveLocalizedText(tn).trim() : "";
    if (t2) return t2;
  } catch (_) {}
  if (typeof COMPRAS_IS_ENGLISH !== "undefined" && COMPRAS_IS_ENGLISH) {
    const en = String(product.cf_item || product.nameEn || "").trim();
    if (en) return en;
  }
  return String(product.name || "").trim();
}

function resolveLocalizedText(value, preferEnglish) {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  if (typeof value !== "object") return "";

  const useEnglish =
    typeof preferEnglish === "boolean"
      ? preferEnglish
      : typeof COMPRAS_IS_ENGLISH !== "undefined" && COMPRAS_IS_ENGLISH;

  const primary = useEnglish ? value.en : value.es;
  const fallback = useEnglish ? value.es : value.en;

  if (primary != null && String(primary).trim() !== "") return String(primary);
  if (fallback != null && String(fallback).trim() !== "") return String(fallback);
  return "";
}

/** Evita duplicar el H2 de la sección (Description / Descripción). */
function setDescriptionSubtitle(titleEl, title) {
  if (!titleEl) return;
  const clean = String(title || "").trim();
  const isGeneric = /^(product\s+)?description$|descripcion(\s+del\s+producto)?$/i.test(normalizar(clean));
  if (!clean || isGeneric) {
    titleEl.textContent = "";
    titleEl.hidden = true;
    return;
  }
  titleEl.hidden = false;
  titleEl.textContent = clean;
}

function resolveSpecifications(product) {
  const raw = parseProductJsonField(product && product.especificaciones);
  if (!raw) return [];

  const items = [];

  function pushItem(label, value, group, highlight) {
    const cleanLabel = resolveLocalizedText(label).trim();
    const cleanValue = resolveLocalizedText(value).trim();
    if (!cleanLabel && !cleanValue) return;
    items.push({ label: cleanLabel, value: cleanValue, group: group || "", highlight: !!highlight });
  }

  function parseEntry(entry, group) {
    if (entry == null) return;

    if (typeof entry === "string") {
      const match = entry.match(/^([^:]+):\s*(.+)$/);
      if (match) pushItem(match[1], match[2], group);
      else pushItem("", entry, group);
      return;
    }

    if (typeof entry !== "object") return;

    const label =
      entry.label ||
      entry.nombre ||
      entry.name ||
      entry.key ||
      entry.titulo ||
      entry.caracteristica ||
      "";
    const value =
      entry.value ||
      entry.valor ||
      entry.contenido ||
      entry.text ||
      entry.descripcion ||
      "";
    const ownGroup = resolveLocalizedText(entry.grupo || entry.group || "").trim();

    pushItem(label, value, ownGroup || group, isTruthyFlag(entry.destacado) || isTruthyFlag(entry.highlight));
  }

  if (Array.isArray(raw)) {
    raw.forEach((entry) => parseEntry(entry, ""));
    return items;
  }

  if (typeof raw === "object") {
    // Especificaciones por grupos: { "grupos": [ { "titulo": {es,en}, "items": [...] } ] }
    const groups = raw.grupos || raw.groups;
    if (Array.isArray(groups)) {
      groups.forEach((g) => {
        if (!g || typeof g !== "object") return;
        const title = resolveLocalizedText(g.titulo || g.title || g.nombre || "").trim();
        (g.items || g.especificaciones || []).forEach((entry) => parseEntry(entry, title));
      });
    }
    if (Array.isArray(raw.items)) {
      raw.items.forEach((entry) => parseEntry(entry, ""));
      return items;
    }
    if (Array.isArray(raw.especificaciones)) {
      raw.especificaciones.forEach((entry) => parseEntry(entry, ""));
      return items;
    }
    if (Array.isArray(groups)) return items;

    Object.entries(raw).forEach(([key, value]) => {
      if (value == null || value === "") return;
      if (/^(kpis|destacados|nota|note|titulo|intro)$/i.test(key)) return;
      // Permite valores bilingües { es, en } en formato plano clave→valor
      if (typeof value === "object" && value.es == null && value.en == null) return;
      pushItem(key, value);
    });
  }

  return items;
}

/** Datos extra de especificaciones: KPIs de la franja azul, nota e introducción. */
function resolveSpecsMeta(product) {
  const raw = parseProductJsonField(product && product.especificaciones);
  const meta = { kpis: [], nota: "", intro: "" };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return meta;
  const kpis = raw.kpis || raw.destacados;
  if (Array.isArray(kpis)) {
    meta.kpis = kpis
      .map((k, index) => {
        if (!k || typeof k !== "object") return null;
        const value = resolveLocalizedText(k.valor || k.value || "").trim();
        const label = resolveLocalizedText(k.etiqueta || k.label || k.nombre || "").trim();
        if (!value && !label) return null;
        const icon = String(k.icono || k.icon || "").trim();
        return { value: value || "—", label, icon: icon || getSpecKpiIcon(label, index) };
      })
      .filter(Boolean);
  }
  meta.nota = resolveLocalizedText(raw.nota || raw.note || "").trim();
  meta.intro = resolveLocalizedText(raw.intro || "").trim();
  return meta;
}

function formatSpecsPreview(specs, limit = 5) {
  return specs
    .slice(0, limit)
    .map((spec) => (spec.label ? `${spec.label}: ${spec.value}` : spec.value))
    .join(" | ");
}

function toggleSpecsTabVisibility(hasSpecs) {
  document.querySelectorAll(".js-specs-tab").forEach((btn) => {
    btn.hidden = !hasSpecs;
  });

  const specsSection = document.getElementById("specs");
  if (specsSection) {
    specsSection.hidden = !hasSpecs;
    if (!hasSpecs) specsSection.classList.remove("active");
  }
  updateActiveProductTabOnScroll();
}

function getSpecKpiIcon(label, index = 0) {
  const key = normalizar(label || "");

  if (/eficiencia|efficiency/.test(key)) return "fa-leaf";
  if (/voltaje|voltage|tension/.test(key)) return "fa-bolt";
  if (/proteccion|protection|ip\b/.test(key)) return "fa-shield-halved";
  if (/\bex\b|explosion|marcad|certific/.test(key)) return "fa-certificate";
  if (/temperatura|temperature|ambiente|ambient/.test(key)) return "fa-temperature-half";
  if (/frecuencia|frequency|hz/.test(key)) return "fa-wave-square";
  if (/confiabilidad|reliability/.test(key)) return "fa-shield-heart";
  if (/aplicacion|application/.test(key)) return "fa-chart-column";
  if (/potencia|power|kw/.test(key)) return "fa-gauge-high";
  if (/polo|pole/.test(key)) return "fa-circle-nodes";
  if (/enfriamiento|cooling/.test(key)) return "fa-fan";
  if (/montaje|mounting/.test(key)) return "fa-industry";
  if (/color/.test(key)) return "fa-palette";
  if (/termic|thermal|clase/.test(key)) return "fa-fire";

  if (/tipo de equipo|equipment type|tipo equipo/.test(key)) return "fa-screwdriver-wrench";
  if (/tipo de motor|motor type|tipo motor|\bmotor\b/.test(key)) return "fa-gears";
  if (/marca|brand/.test(key)) return "fa-trademark";
  if (/modelo|model/.test(key)) return "fa-tag";
  if (/componente|component|parts|piezas/.test(key)) return "fa-puzzle-piece";
  if (/capacidad de elevacion|lifting capacity|capacidad elevacion/.test(key)) return "fa-arrow-up-from-bracket";
  if (/capacidad de traccion|pulling capacity|capacidad traccion|traccion/.test(key)) return "fa-link";
  if (/altura|lifting height|height|altura de elevacion/.test(key)) return "fa-ruler-vertical";
  if (/velocidad|lifting speed|speed|velocidad de elevacion/.test(key)) return "fa-gauge";
  if (/capacidad|capacity|carga|load/.test(key)) return "fa-weight-hanging";
  if (/garantia|warranty/.test(key)) return "fa-award";
  if (/material|cast iron|steel|hierro|acero|construccion/.test(key)) return "fa-cubes";
  if (/engranaje|gear|pinion|caja|gearbox/.test(key)) return "fa-gears";
  if (/brazo|arm|cutting|corte|doblado|bending/.test(key)) return "fa-scissors";
  if (/hoist|winch|capstan|polipasto|malacate|cabrestante/.test(key)) return "fa-truck-ramp-box";
  if (/freno|brake|autorenante|self-braking/.test(key)) return "fa-hand";
  if (/control|panel|pendant|mando/.test(key)) return "fa-sliders";
  if (/peso|weight|mass/.test(key)) return "fa-weight-scale";
  if (/dimension|size|tamano|medida/.test(key)) return "fa-ruler-combined";
  if (/serie|series|sku|codigo|code/.test(key)) return "fa-barcode";
  if (/presion|pressure/.test(key)) return "fa-gauge-simple-high";
  if (/caudal|flow/.test(key)) return "fa-water";
  if (/ruido|noise|db/.test(key)) return "fa-volume-high";

  const fallbackIcons = [
    "fa-microchip",
    "fa-gears",
    "fa-industry",
    "fa-cubes",
    "fa-screwdriver-wrench",
    "fa-sliders",
    "fa-compass-drafting",
    "fa-layer-group",
  ];
  return fallbackIcons[Math.abs(Number(index) || 0) % fallbackIcons.length];
}

function resolveProductIndustryKpi(product) {
  if (!product || typeof resolveIndustry !== "function") return null;
  const raw =
    product.cf_categoria ||
    product.industryName ||
    product.industry ||
    "";
  const industry = resolveIndustry(raw);
  if (!industry) return null;

  const value =
    typeof getIndustryLabel === "function"
      ? getIndustryLabel(industry, COMPRAS_IS_ENGLISH)
      : COMPRAS_IS_ENGLISH
        ? industry.en
        : industry.es;

  return {
    label: COMPRAS_IS_ENGLISH ? "Industry" : "Industria",
    value,
    icon:
      typeof getIndustryIconClass === "function"
        ? getIndustryIconClass(industry)
        : "fa-industry",
  };
}

function renderSpecsPreview(product) {
  const preview = document.getElementById("product-specs-preview");
  if (!preview) return;

  const MAX_KPI = 6;
  const industryKpi = resolveProductIndustryKpi(product);
  const specs = resolveSpecifications(product).filter((spec) => {
    if (!spec.label && !spec.value) return false;
    // Evitar duplicar industria si también viene en especificaciones
    const label = normalizar(spec.label || "");
    return !/^(industria|industry)$/.test(label);
  });

  if (!specs.length && !industryKpi) {
    preview.hidden = true;
    preview.innerHTML = "";
    return;
  }

  const kpiItems = [];
  const specsMeta = resolveSpecsMeta(product);
  const highlighted = specs.filter((spec) => spec.highlight);
  if (specsMeta.kpis.length || highlighted.length) {
    // KPIs elegidos en Strapi ("kpis" o "destacado": true) mandan sobre los automáticos.
    (specsMeta.kpis.length
      ? specsMeta.kpis
      : highlighted.map((spec, index) => ({ value: spec.value || "—", label: spec.label, icon: getSpecKpiIcon(spec.label, index) }))
    ).forEach((item) => kpiItems.push(item));
    specs.length = 0;
  }
  if (industryKpi && !kpiItems.length) kpiItems.push(industryKpi);

  // Con industria: máximo 6 specs (7 total). Sin industria: máximo 7 specs.
  const specsLimit = Math.max(0, MAX_KPI - kpiItems.length);
  specs.slice(0, specsLimit).forEach((spec, index) => {
    kpiItems.push({
      label: spec.label || (COMPRAS_IS_ENGLISH ? "Spec" : "Dato"),
      value: spec.value || "—",
      icon: getSpecKpiIcon(spec.label, index),
    });
  });

  const items = kpiItems
    .slice(0, MAX_KPI)
    .map((item) => {
      return (
        `<div class="specs-kpi-item">` +
        `<i class="fa-solid ${item.icon} specs-kpi-icon" aria-hidden="true"></i>` +
        `<div class="specs-kpi-text">` +
        `<strong class="specs-kpi-value">${escapeHtml(item.value)}</strong>` +
        `<span class="specs-kpi-label">${escapeHtml(item.label)}</span>` +
        `</div>` +
        `</div>`
      );
    })
    .join("");

  preview.hidden = false;
  preview.innerHTML = `<div class="specs-kpi-bar" role="list">${items}</div>`;
}

function renderSpecsSection(product) {
  const container = document.getElementById("specsContainer");
  if (!container) return;

  const specs = resolveSpecifications(product);
  toggleSpecsTabVisibility(specs.length > 0);

  if (!specs.length) {
    container.innerHTML = "";
    return;
  }

  const labelHeader = COMPRAS_IS_ENGLISH ? "Characteristic" : "Característica";
  const valueHeader = COMPRAS_IS_ENGLISH ? "Value" : "Valor";
  const meta = resolveSpecsMeta(product);

  // Bloques: por grupo si los hay; si no, la lista se parte en dos columnas (> 6 datos).
  let blocks = [];
  if (specs.some((spec) => spec.group)) {
    const byGroup = new Map();
    specs.forEach((spec) => {
      const key = spec.group || (COMPRAS_IS_ENGLISH ? "General" : "General");
      if (!byGroup.has(key)) byGroup.set(key, []);
      byGroup.get(key).push(spec);
    });
    blocks = [...byGroup.entries()].map(([title, items]) => ({ title, items }));
  } else if (specs.length > 6) {
    const half = Math.ceil(specs.length / 2);
    blocks = [
      { title: "", items: specs.slice(0, half) },
      { title: "", items: specs.slice(half) },
    ];
  } else {
    blocks = [{ title: "", items: specs }];
  }

  const blockHtml = (block) =>
    `<div class="ip-specs-block">` +
    (block.title ? `<h3 class="ip-specs-block__title">${escapeHtml(block.title)}</h3>` : "") +
    `<div class="table-wrap specs-table-wrap">` +
    `<table class="spec-data-table specs-data-table">` +
    `<thead><tr><th>${labelHeader}</th><th>${valueHeader}</th></tr></thead>` +
    `<tbody>${block.items
      .map(
        (spec) =>
          `<tr><td><b>${escapeHtml(spec.label || "—")}</b></td><td>${escapeHtml(spec.value || "—")}</td></tr>`
      )
      .join("")}</tbody>` +
    `</table></div></div>`;

  ensureRelatedStyles();
  // La introducción de Strapi reemplaza el texto fijo de la pestaña.
  const staticIntro = document.querySelector("#specs .specs-tab-intro");
  if (staticIntro && meta.intro) staticIntro.textContent = meta.intro;
  container.innerHTML =
    `<div class="ip-specs-grid${blocks.length > 1 ? " ip-specs-grid--multi" : ""}">${blocks.map(blockHtml).join("")}</div>` +
    (meta.nota ? `<p class="ip-specs-note">${escapeHtml(meta.nota)}</p>` : "");
}

function splitPackageText(value) {
  return String(value || "")
    .split(/\s*,\s*|\n+|•|·|;/)
    .map((part) => part.replace(/^[-–—]\s*/, "").trim())
    .filter(Boolean);
}

function getPackageProductLabel(product) {
  return String((product && productDisplayName(product)) || product?.sku || product?.item_id || "").trim();
}

function packageItemIcon(item, isProduct) {
  if (isProduct) return "fa-box-open";
  const key = normalizar(item);
  if (/cable|arnes|harness|plug|conector/.test(key)) return "fa-plug";
  if (/manual|guia|guide/.test(key)) return "fa-book";
  if (/control|panel|ats/.test(key)) return "fa-sliders";
  if (/bateria|battery/.test(key)) return "fa-car-battery";
  if (/tanque|tank|combustible|fuel/.test(key)) return "fa-oil-can";
  if (/filtro|filter/.test(key)) return "fa-filter";
  if (/silenci|muffler|exhaust/.test(key)) return "fa-volume-xmark";
  if (/alternador|alternator/.test(key)) return "fa-bolt";
  if (/motor|engine/.test(key)) return "fa-gears";
  if (/rueda|wheel/.test(key)) return "fa-circle";
  return "fa-cube";
}

function collectPackageExtras(product) {
  const extras = [];
  const directFields = [
    "cf_en_el_paquete",
    "en_el_paquete",
    "in_the_box",
    "package_contents",
    "contenido_paquete",
  ];

  directFields.forEach((field) => {
    const value = product[field];
    if (!value) return;

    if (Array.isArray(value)) {
      extras.push(...value);
      return;
    }

    const parsed = parseProductJsonField(value);
    if (Array.isArray(parsed)) {
      extras.push(...parsed);
      return;
    }

    if (typeof parsed === "object" && parsed !== null && Array.isArray(parsed.items)) {
      extras.push(...parsed.items);
      return;
    }

    if (typeof value === "string") {
      extras.push(...splitPackageText(value));
    }
  });

  return extras;
}

function resolvePackageItems(product) {
  const extras = collectPackageExtras(product);
  const productLabel = getPackageProductLabel(product);
  const seen = new Set();
  const items = [];

  const push = (value) => {
    const clean = String(value || "").trim();
    const key = normalizar(clean);
    if (!clean || seen.has(key)) return;
    seen.add(key);
    items.push(clean);
  };

  push(productLabel);
  extras.forEach(push);
  return items;
}

function renderInboxContent(product) {
  const container = document.getElementById("inbox-content");
  if (!container) return;

  container.classList.remove("ip-pk");
  const richPackage = resolveRichPackage(product);
  if (richPackage && renderRichPackage(container, product, richPackage)) return;

  const items = resolvePackageItems(product);
  const emptyMessage = COMPRAS_IS_ENGLISH
    ? "Package contents are not available for this product."
    : "No hay contenido del paquete disponible para este producto.";

  container.classList.remove("info-card", "info-card--package");
  container.classList.add("package-card-grid");

  if (!items.length) {
    container.classList.remove("package-card-grid");
    container.classList.add("info-card", "info-card--package");
    container.innerHTML = `<p class="info-card-empty">${emptyMessage}</p>`;
    return;
  }

  const productTag = COMPRAS_IS_ENGLISH ? "Product" : "Producto";
  const includedTag = COMPRAS_IS_ENGLISH ? "Included" : "Incluido";

  container.innerHTML = items
    .map((item, index) => {
      const isProduct = index === 0;
      const icon = packageItemIcon(item, isProduct);
      return (
        `<article class="package-card${isProduct ? " package-card--product" : ""}">` +
        `<span class="package-card-icon" aria-hidden="true"><i class="fa-solid ${icon}"></i></span>` +
        `<span class="package-card-copy">` +
        `<strong class="package-card-title">${escapeHtml(item)}</strong>` +
        `<span class="package-card-tag">${isProduct ? productTag : includedTag}</span>` +
        `</span>` +
        `</article>`
      );
    })
    .join("");
}

function parseDocUrls(value) {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === "string" ? item : item && item.url))
      .map((url) => String(url || "").trim())
      .filter(Boolean);
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return [];
    try {
      return parseDocUrls(JSON.parse(trimmed));
    } catch {
      return [trimmed];
    }
  }
  return [];
}

function renderManualsSection(product) {
  // v3: tarjetas automáticas (datasheet / configurador / tablas / documentos). La versión
  // anterior queda abajo como respaldo si algo falla.
  try {
    renderManualsSectionV3(product);
    return;
  } catch (error) {
    console.warn("Manuales v3 falló, se usa la versión anterior:", error);
  }
  const container = document.getElementById("manualsContainer");
  if (!container) return;

  const extraManuals = parseDocUrls(product.manuales_url);
  const primaryManual = String(product.user_manual || extraManuals[0] || "").trim();
  const moreManuals = extraManuals.filter((url) => url !== primaryManual);

  const docs = [
    {
      key: "datasheet",
      label: COMPRAS_IS_ENGLISH ? "Data Sheet" : "Hoja de datos",
      url: product.datasheet_url,
      icon: "fa-file-pdf"
    },
    {
      key: "manual",
      label: COMPRAS_IS_ENGLISH ? "User Manual" : "Manual de usuario",
      url: primaryManual,
      icon: "fa-book"
    },
    ...moreManuals.map((url, index) => ({
      key: `manual-${index + 2}`,
      label: COMPRAS_IS_ENGLISH
        ? `User Manual ${index + 2}`
        : `Manual de usuario ${index + 2}`,
      url,
      icon: "fa-book"
    })),
    {
      key: "quickstart",
      label: COMPRAS_IS_ENGLISH ? "Quick Start Guide" : "Guía de inicio rápido",
      url: product.quickstart_url || product.quick_start_url,
      icon: "fa-bolt"
    }
  ];

  container.innerHTML = docs
    .map((doc) => {
      const available = !!(doc.url && String(doc.url).trim());
      const status = available
        ? (COMPRAS_IS_ENGLISH ? "Available" : "Disponible")
        : (COMPRAS_IS_ENGLISH ? "Not available" : "No disponible");

      if (available) {
        return (
          `<a class="doc-card doc-card--available" href="${escapeHtml(doc.url)}" target="_blank" rel="noopener noreferrer">` +
          `<span class="doc-card-icon" aria-hidden="true"><i class="fa-solid ${doc.icon}"></i></span>` +
          `<span class="doc-card-body"><strong>${escapeHtml(doc.label)}</strong><span class="doc-card-status doc-card-status--ok">${status}</span></span>` +
          `<span class="doc-card-action" aria-hidden="true"><i class="fa-solid fa-arrow-up-right-from-square"></i></span>` +
          `</a>`
        );
      }

      return (
        `<div class="doc-card doc-card--unavailable">` +
        `<span class="doc-card-icon" aria-hidden="true"><i class="fa-solid ${doc.icon}"></i></span>` +
        `<span class="doc-card-body"><strong>${escapeHtml(doc.label)}</strong><span class="doc-card-status">${status}</span></span>` +
        `</div>`
      );
    })
    .join("");
}

const COMPRAS_IS_ENGLISH =
  typeof document !== "undefined" &&
  (document.documentElement.lang === "en" ||
    /pages_us|_us\.html|compras_us|^\/product(\/|$)|^\/products(\/|$)/i.test(
      String(window.location.pathname || "")
    ));

const COMPRAS_COUNTRY_FLAGS = {
  'united states': { flag: '🇺🇸', es: 'Estados Unidos', en: 'United States' },
  'germany': { flag: '🇩🇪', es: 'Alemania', en: 'Germany' },
  'switzerland': { flag: '🇨🇭', es: 'Suiza', en: 'Switzerland' },
  'japan': { flag: '🇯🇵', es: 'Japón', en: 'Japan' },
  'sweden': { flag: '🇸🇪', es: 'Suecia', en: 'Sweden' },
  'france': { flag: '🇫🇷', es: 'Francia', en: 'France' },
  'italy': { flag: '🇮🇹', es: 'Italia', en: 'Italy' },
  'united kingdom': { flag: '🇬🇧', es: 'Reino Unido', en: 'United Kingdom' },
  'china': { flag: '🇨🇳', es: 'China', en: 'China' },
  'south korea': { flag: '🇰🇷', es: 'Corea del Sur', en: 'South Korea' },
  'denmark': { flag: '🇩🇰', es: 'Dinamarca', en: 'Denmark' },
  'netherlands': { flag: '🇳🇱', es: 'Países Bajos', en: 'Netherlands' },
  'canada': { flag: '🇨🇦', es: 'Canadá', en: 'Canada' },
  'brazil': { flag: '🇧🇷', es: 'Brasil', en: 'Brazil' },
  'mexico': { flag: '🇲🇽', es: 'México', en: 'Mexico' },
  'taiwan': { flag: '🇹🇼', es: 'Taiwán', en: 'Taiwan' },
  'austria': { flag: '🇦🇹', es: 'Austria', en: 'Austria' },
  'belgium': { flag: '🇧🇪', es: 'Bélgica', en: 'Belgium' },
  'slovenia': { flag: '🇸🇮', es: 'Eslovenia', en: 'Slovenia' },
  'spain': { flag: '🇪🇸', es: 'España', en: 'Spain' },
  'liechtenstein': { flag: '🇱🇮', es: 'Liechtenstein', en: 'Liechtenstein' },
  'unknown/international': { flag: '🌍', es: 'Internacional', en: 'International' }
};

const _marcasPaisesLookup = (() => {
  const map = new Map();
  if (typeof marcasPaises === 'object' && marcasPaises) {
    Object.keys(marcasPaises).forEach((key) => {
      map.set(normalizar(key), marcasPaises[key]);
    });
  }
  return map;
})();

function normalizeCountryKey(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9/ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveCountryFromBrand(brandName) {
  if (!brandName) return null;
  const countryName = _marcasPaisesLookup.get(normalizar(brandName));
  if (!countryName) return null;

  const key = normalizeCountryKey(countryName);
  if (COMPRAS_COUNTRY_FLAGS[key]) {
    const entry = COMPRAS_COUNTRY_FLAGS[key];
    return {
      flag: entry.flag,
      name: COMPRAS_IS_ENGLISH ? entry.en : entry.es
    };
  }

  return {
    flag: '🌍',
    name: countryName
  };
}

function renderProductCountry(brandName) {
  const country = resolveCountryFromBrand(brandName);
  const row = document.getElementById('product-origin-row');
  const badge = document.getElementById('product-country');
  if (!row || !badge) return;

  if (!country) {
    row.hidden = true;
    badge.innerHTML = '';
    return;
  }

  row.hidden = false;
  badge.innerHTML =
    `<span class="product-country-flag" aria-hidden="true">${country.flag}</span>` +
    `<span class="product-country-name">${country.name}</span>`;
}

const PRODUCT_TAB_ORDER = [
  "specs",
  "inbox",
  "manuals",
  "cms-secciones",
  "tablas",
];

function syncTabButtonStates(activeTabName) {
  document.querySelectorAll('.tab-button[data-target], .sticky-tab-btn[data-target]').forEach((btn) => {
    const isActive = btn.dataset.target === activeTabName;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  });
}

function isProductSectionVisible(section) {
  if (!section) return false;
  if (section.hidden || section.hasAttribute('hidden')) return false;
  const style = window.getComputedStyle(section);
  if (style.display === 'none' || style.visibility === 'hidden') return false;
  const rect = section.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function getVisibleProductTabIds() {
  return PRODUCT_TAB_ORDER.filter((id) => {
    const btn = document.querySelector(
      `.sticky-tab-btn[data-target="${id}"], .tabs-header .tab-button[data-target="${id}"]`
    );
    if (!btn || btn.hidden || btn.hasAttribute('hidden')) return false;
    return isProductSectionVisible(document.getElementById(id));
  });
}

function scrollToProductTab(tabName) {
  const tabEl = document.getElementById(tabName);
  if (!tabEl) return;

  const navbar = document.querySelector('.navbar');
  const stickyTabs = document.getElementById('stickyTabs');
  const navbarHeight = navbar ? navbar.offsetHeight : 0;
  const stickyActive = stickyTabs && stickyTabs.classList.contains('active');
  const stickyHeight = stickyActive ? stickyTabs.offsetHeight : 0;
  const offset = navbarHeight + stickyHeight + 20;
  const y = tabEl.getBoundingClientRect().top + window.pageYOffset - offset;

  window.scrollTo({ top: y, behavior: 'smooth' });
}

function updateStickyProductTabs() {
  const tabsTrigger = document.getElementById('tabsTrigger');
  const stickyTabs = document.getElementById('stickyTabs');
  if (!tabsTrigger || !stickyTabs) return;

  const navbar = document.querySelector('.navbar');
  const navbarHeight = navbar ? navbar.offsetHeight : 0;
  stickyTabs.style.top = `${navbarHeight}px`;
  const isActive = tabsTrigger.getBoundingClientRect().top <= navbarHeight;
  stickyTabs.classList.toggle('active', isActive);
  stickyTabs.setAttribute('aria-hidden', isActive ? 'false' : 'true');
  document.body.classList.toggle('compras-sticky-tabs-visible', isActive);
}

function updateActiveProductTabOnScroll() {
  const tabIds = getVisibleProductTabIds();
  if (!tabIds.length) return;

  const navbar = document.querySelector('.navbar');
  const stickyTabs = document.getElementById('stickyTabs');
  const navbarHeight = navbar ? navbar.offsetHeight : 0;
  const stickyHeight =
    stickyTabs && stickyTabs.classList.contains('active') ? stickyTabs.offsetHeight : 0;
  const probeY = navbarHeight + stickyHeight + 48;

  let current = tabIds[0];

  for (let i = 0; i < tabIds.length; i++) {
    const id = tabIds[i];
    const section = document.getElementById(id);
    if (!isProductSectionVisible(section)) continue;

    const rect = section.getBoundingClientRect();
    const next = document.getElementById(tabIds[i + 1]);
    const nextTop = next && isProductSectionVisible(next)
      ? next.getBoundingClientRect().top
      : Number.POSITIVE_INFINITY;

    // Activo mientras la sonda esté dentro de esta sección
    if (rect.top <= probeY && nextTop > probeY) {
      current = id;
      break;
    }
    if (rect.top <= probeY) current = id;
  }

  syncTabButtonStates(current);
}

function initStickyProductTabs() {
  document.querySelectorAll('.tabs-header .tab-button[data-target]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      openTab(event, btn.dataset.target);
    });
  });

  document.querySelectorAll('.sticky-tab-btn[data-target]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      openTab(event, btn.dataset.target);
    });
  });

  document.querySelectorAll('.js-goto-tablas').forEach((btn) => {
    btn.addEventListener('click', () => {
      openTab({ currentTarget: document.querySelector('.tab-button[data-target="tablas"]') }, 'tablas');
    });
  });

  updateStickyProductTabs();
  updateActiveProductTabOnScroll();
}

// --- EVENTOS GLOBALES ---

window.addEventListener('scroll', function() {
  const navbar = document.querySelector('.navbar');
  if (navbar) {
    const offsetTop = navbar.offsetTop;
    if (window.scrollY > offsetTop + 100) {
      navbar.classList.add('fixed');
    } else {
      navbar.classList.remove('fixed');
    }
  }

  updateStickyProductTabs();
  updateActiveProductTabOnScroll();
});

// --- FUNCIONES PRINCIPALES ---
function openTab(evt, tabName) {
  const tabButtons = document.getElementsByClassName("tab-button");

  for (let i = 0; i < tabButtons.length; i++) {
    tabButtons[i].classList.remove("active");
  }

  const currentTab = document.getElementById(tabName);
  if (currentTab) currentTab.classList.add("active");
  if (evt && evt.currentTarget) {
    evt.currentTarget.classList.add("active");
  }

  syncTabButtonStates(tabName);
  scrollToProductTab(tabName);
}

function setupThumbnails() {
  const thumbnails = document.querySelectorAll('.thumbnail');
  const frame = document.querySelector('.main-image');
  const mainImage = document.querySelector('.main-image img');

  thumbnails.forEach(thumbnail => {
    thumbnail.addEventListener('click', function() {
      thumbnails.forEach(t => t.classList.remove('active'));
      this.classList.add('active');
      const imgSrc = this.querySelector('img').src;
      if (mainImage) {
        mainImage.src = imgSrc;
        mainImage.style.transform = '';
        mainImage.style.transformOrigin = 'center center';
      }
      if (frame) frame.classList.remove('is-zooming');
    });
  });

  setupImageZoom();
}

function setupImageZoom() {
  const frame = document.querySelector('.main-image');
  const img = frame && frame.querySelector('img');
  if (!frame || !img) return;
  if (frame.dataset.zoomInit === '1') return;
  frame.dataset.zoomInit = '1';

  const isFinePointer = () =>
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const resetZoom = () => {
    frame.classList.remove('is-zooming');
    img.style.transform = '';
    img.style.transformOrigin = 'center center';
  };

  const updateZoom = (event) => {
    if (!isFinePointer()) {
      resetZoom();
      return;
    }
    if (!img.src || img.src.includes('no-image')) {
      resetZoom();
      return;
    }

    const rect = frame.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    const originX = Math.min(100, Math.max(0, x));
    const originY = Math.min(100, Math.max(0, y));

    frame.classList.add('is-zooming');
    img.style.transformOrigin = `${originX}% ${originY}%`;
    img.style.transform = 'scale(2.35)';
  };

  frame.addEventListener('mouseenter', updateZoom);
  frame.addEventListener('mousemove', updateZoom);
  frame.addEventListener('mouseleave', resetZoom);

  window.addEventListener('resize', () => {
    if (!isFinePointer()) resetZoom();
  }, { passive: true });
}

function updateCartCount() {
  const cartCountEl = document.getElementById("cartCount");
  if (!cartCountEl) return;

  const cartItems = JSON.parse(sessionStorage.getItem("cartItems")) || [];
  const totalItems = cartItems.reduce((acc, p) => acc + p.quantity, 0);
  cartCountEl.textContent = `Carrito (${totalItems})`;
}

async function fetchFullProduct(productOrId) {
  const id =
    typeof productOrId === "string" || typeof productOrId === "number"
      ? productOrId
      : productOrId?.item_id || productOrId?.id || productOrId?.product_id;
  if (!id) return productOrId && typeof productOrId === "object" ? productOrId : null;

  try {
    const res = await fetch(`/api/products/${encodeURIComponent(id)}`);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const full = await res.json();
    if (full && (full.item_id || full.name)) return full;
  } catch (err) {
    console.warn("No se pudo hidratar producto completo:", err.message || err);
  }
  return productOrId && typeof productOrId === "object" ? productOrId : null;
}

function productNeedsHydration(product) {
  if (!product) return false;
  const hasGallery =
    (Array.isArray(product.imagenes_url) && product.imagenes_url.length > 0) ||
    (typeof product.imagenes_url === "string" && product.imagenes_url.trim()) ||
    (product.imagen_url && String(product.imagen_url).trim());
  const hasDetails =
    product.description != null ||
    product.especificaciones != null ||
    product.tablas != null;
  return !hasGallery || !hasDetails;
}

async function cargarProductoPorSlug() {
  if (window.__BOOTSTRAP_PRODUCT__) {
    const full = await fetchFullProduct(window.__BOOTSTRAP_PRODUCT__);
    localStorage.setItem("selectedProduct", JSON.stringify(full || window.__BOOTSTRAP_PRODUCT__));
    return true;
  }

  const params = new URLSearchParams(window.location.search);
  let slug = params.get("slug");

  if (!slug) {
    const shortMatch = window.location.pathname.match(
      /^\/product(?:o)?\/(.+?)\/?$/
    );
    if (shortMatch) slug = decodeURIComponent(shortMatch[1]);
  }

  if (!slug) return false;

  try {
    const res = await fetch("/api/products");
    const products = await res.json();
    const parts = String(slug)
      .split("/")
      .filter(Boolean)
      .map((p) => decodeURIComponent(p));

    let product = null;

    if (parts.length >= 3) {
      const brand = slugify(parts[0]);
      const model = slugify(parts[1]);
      const category = slugifyCategorySegment(parts.slice(2).join("-"));
      product =
        products.find((p) => {
          const segs = buildProductPathSegments(p);
          return (
            segs.brand === brand &&
            segs.model === model &&
            segs.category === category
          );
        }) ||
        products.find((p) => {
          const segs = buildProductPathSegments(p);
          return segs.brand === brand && segs.model === model;
        }) ||
        null;
    }

    if (!product) {
      const normalizedSlug = slugify(parts.length === 1 ? parts[0] : parts[parts.length - 1]);
      product = products.find((p) => {
        const canonicalSlug = buildProductSlug(p);
        const legacySlug = legacyBuildProductSlug(p);
        const nameSlug = slugify(p.name);
        const skuSlug = slugify(p.sku);
        const modelSlug = slugify(extractProductModel(p));
        const codeSlug = slugify(p.codigo || p.code || p.id);

        return (
          canonicalSlug === parts.join("/") ||
          canonicalSlug ===
            `${slugify(parts[0] || "")}/${slugify(parts[1] || "")}/${slugifyCategorySegment(parts.slice(2).join("-") || "")}` ||
          legacySlug === normalizedSlug ||
          nameSlug === normalizedSlug ||
          skuSlug === normalizedSlug ||
          modelSlug === normalizedSlug ||
          codeSlug === normalizedSlug ||
          String(p.sku || "").toLowerCase() === normalizedSlug
        );
      });
    }

    if (product) {
      const full = await fetchFullProduct(product);
      localStorage.setItem("selectedProduct", JSON.stringify(full || product));
      return true;
    }
  } catch (err) {
    console.error("Error cargando producto por slug:", err);
  }

  return false;
}

function loadSelectedProduct() {
  const selectedProduct = JSON.parse(localStorage.getItem("selectedProduct"));

  if (!selectedProduct) {
    console.error("No se encontró ningún producto en localStorage");
    return;
  }

  // Nombre (hero estilo TEHMA)
  renderProductHeroChrome(
    selectedProduct,
    productDisplayName(selectedProduct) || "Producto sin nombre"
  );
  renderProductLead(selectedProduct);

  const itemIdElement = document.getElementById("product-item-id");
  if (itemIdElement) {
    itemIdElement.textContent =
      selectedProduct.id != null && selectedProduct.id !== ""
        ? String(selectedProduct.id)
        : "—";
  }

  // Marca
  const brandElement = document.getElementById("product-brand");
  if (brandElement) brandElement.textContent = selectedProduct.cf_marca || selectedProduct.brand || "Sin marca";

  // SKU
  const skuElement = document.getElementById("product-sku");
  if (skuElement) skuElement.textContent = selectedProduct.sku || "Sin SKU";

  // Stock display hidden by design

  // Proveedor
  const brandContainer = document.getElementById("product-supplier-meta");
  if (brandContainer) brandContainer.innerHTML = "";
  if (brandContainer && selectedProduct.proveedor) {
    const supplierSpan = document.createElement("span");
    supplierSpan.innerHTML = `Proveedor: <strong>${selectedProduct.proveedor}</strong>`;
    brandContainer.appendChild(supplierSpan);
  }

  renderProductCountry(selectedProduct.cf_marca || selectedProduct.brand);
  renderSpecsPreview(selectedProduct);
  renderSpecsSection(selectedProduct);
  renderInboxContent(selectedProduct);
  renderManualsSection(selectedProduct);
  try {
    renderProductFaq(selectedProduct);
  } catch (error) {
    console.warn("No se pudieron pintar las preguntas frecuentes:", error);
  }
  hideProductDescriptionTab();

  // Imagen principal y miniaturas
  const mainImage = document.querySelector(".main-image img");
  const thumbnailsContainer = document.querySelector(".thumbnail-gallery");

  let images = [];
  try {
    if (typeof selectedProduct.imagenes_url === "string") {
      images = JSON.parse(selectedProduct.imagenes_url);
    } else if (Array.isArray(selectedProduct.imagenes_url)) {
      images = selectedProduct.imagenes_url;
    }
  } catch (e) {
    console.warn("Error parseando imagenes_url:", e);
    images = [];
  }
  if (!Array.isArray(images)) images = [];
  if (!images.length) {
    const fallback = getImageUrl(selectedProduct);
    if (fallback && fallback !== "/img/no-image.png") images = [fallback];
  }

  if (mainImage) {
    mainImage.src = images[0] || getImageUrl(selectedProduct) || "/img/no-image.png";
    mainImage.alt = productDisplayName(selectedProduct) || "Producto";
  }

  if (thumbnailsContainer) {
    thumbnailsContainer.innerHTML = "";
    if (images.length <= 1) {
      thumbnailsContainer.hidden = true;
    } else {
      thumbnailsContainer.hidden = false;
      images.forEach((imgUrl, index) => {
        const thumb = document.createElement("div");
        thumb.classList.add("thumbnail");
        if (index === 0) thumb.classList.add("active");
        thumb.innerHTML = `<img src="${imgUrl}" alt="Thumbnail ${index + 1}">`;
        thumbnailsContainer.appendChild(thumb);
      });
    }
  }

  setTimeout(setupThumbnails, 0);

  renderProductTables(selectedProduct);
  try {
    renderProductGuide(selectedProduct);
  } catch (error) {
    console.warn("No se pudo pintar la guía de selección:", error);
  }
  renderProductDespiece(selectedProduct);
  setTimeout(focusTableRowFromHash, 700);

  console.log("✅ Producto cargado correctamente:", selectedProduct);
}

/* =========================================================
   FICHA v3 (2026-11-24): paquete armable, manuales y guías,
   datasheet (configurador o PDF generado) y preguntas frecuentes.
   Todo se configura en el campo `tablas` del producto (Strapi):

   "paquete": {
     "titulo": {es,en}, "intro": {es,en}, "nota": {es,en},
     "resumen": [ {es,en}, "..." ],                         // chips bajo el título
     "grupos": [ { "titulo": {es,en}, "items": [
         "Texto simple (incluido)",
         { "texto": {es,en}, "tipo": "producto|componente|incluido|opcion",
           "etiqueta": {es,en} | "OP-AT", "ref": "1173" } ] } ],
     "variantes": [ { "nombre": {es,en}, "detalle": {es,en},   // botones (ej. Abierto / Cabinado)
                      "grupos": [ ...mismo formato; si el título coincide se suma al grupo común ] } ]
   },
   "documentos": [ { "titulo": {es,en}, "url": "https://...", "nota": {es,en}, "icono": "fa-book" } ],
   "faq": [ { "p": {es,en}, "r": {es,en} } ]

   Datasheet: si el producto tiene configurador (configurador_url o config_options)
   la tarjeta lleva al configurador; si tiene datasheet_url se descarga; si no,
   se genera en el momento un datasheet imprimible (Guardar como PDF).
========================================================= */

function readTablasPayloadObject(product) {
  const raw = parseProductJsonField(product && product.tablas);
  return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
}

function productHasConfigurator(product) {
  if (!product) return false;
  if (product.configurador_url && String(product.configurador_url).trim()) return true;
  const cfg = parseProductJsonField(product.config_options);
  return !!(cfg && typeof cfg === "object" && (cfg.configurador_url || cfg.configurador));
}

function configuratorPageUrl() {
  return COMPRAS_IS_ENGLISH ? "/pages_us/Opciones_us.html" : "/pages/opciones.html";
}

/* ---------- En el paquete ---------- */

function normalizePackageItem(item) {
  if (item == null) return null;
  if (typeof item === "string" || typeof item === "number") {
    const text = relatedText(String(item)).trim();
    return text ? { text, type: "incluido", label: "", ref: "" } : null;
  }
  if (typeof item !== "object") return null;
  const text = relatedText(item.texto || item.text || item.nombre || item.name || "").trim();
  if (!text) return null;
  const type = normalizar(item.tipo || item.type || "incluido");
  return {
    text,
    type: /opci|option/.test(type) ? "opcion" : /comp/.test(type) ? "componente" : /produc|unit|equipo/.test(type) ? "producto" : "incluido",
    label: relatedText(item.etiqueta || item.label || "").trim(),
    ref: String(item.ref || item.producto || "").trim(),
    qty: String(item.cantidad || item.qty || "").trim(),
  };
}

function normalizePackageGroups(groups) {
  return (Array.isArray(groups) ? groups : [])
    .map((g) => {
      if (!g || typeof g !== "object") return null;
      const items = (Array.isArray(g.items) ? g.items : []).map(normalizePackageItem).filter(Boolean);
      if (!items.length) return null;
      return { title: relatedText(g.titulo || g.title || "").trim(), items };
    })
    .filter(Boolean);
}

function resolveRichPackage(product) {
  let pk = readTablasPayloadObject(product).paquete;
  if (!pk) {
    const fromField = parseProductJsonField(product && product.cf_en_el_paquete);
    if (fromField && typeof fromField === "object" && !Array.isArray(fromField) && (fromField.grupos || fromField.variantes)) pk = fromField;
  }
  if (!pk || typeof pk !== "object") return null;
  const groups = normalizePackageGroups(pk.grupos);
  const variants = (Array.isArray(pk.variantes) ? pk.variantes : [])
    .map((v) => (v && typeof v === "object" ? {
      name: relatedText(v.nombre || v.name || "").trim(),
      detail: relatedText(v.detalle || v.detail || "").trim(),
      groups: normalizePackageGroups(v.grupos),
    } : null))
    .filter((v) => v && v.name);
  if (!groups.length && !variants.length) return null;
  return {
    title: relatedText(pk.titulo || "").trim(),
    intro: relatedText(pk.intro || "").trim(),
    note: relatedText(pk.nota || "").trim(),
    summary: (Array.isArray(pk.resumen) ? pk.resumen : []).map((x) => relatedText(x).trim()).filter(Boolean),
    groups,
    variants,
  };
}

function mergePackageGroups(base, extra) {
  const out = base.map((g) => ({ title: g.title, items: g.items.slice() }));
  (extra || []).forEach((g) => {
    const same = out.find((o) => normalizar(o.title) === normalizar(g.title));
    if (same) same.items.push(...g.items);
    else out.push({ title: g.title, items: g.items.slice() });
  });
  return out;
}

function packageBadge(item) {
  const L = COMPRAS_IS_ENGLISH
    ? { incluido: "Included", opcion: "Option", producto: "× 1" }
    : { incluido: "Incluido", opcion: "Opción", producto: "× 1" };
  if (item.type === "producto") return `<b class="ip-pk-badge ip-pk-badge--unit">${escapeHtml(item.qty ? `× ${item.qty}` : L.producto)}</b>`;
  if (item.type === "opcion") return `<b class="ip-pk-badge ip-pk-badge--opt">${escapeHtml(item.label || L.opcion)}</b>`;
  if (item.type === "componente") return `<b class="ip-pk-badge ip-pk-badge--comp">${escapeHtml(item.label || "—")}</b>`;
  return `<b class="ip-pk-badge ip-pk-badge--inc">${escapeHtml(item.label || L.incluido)}</b>`;
}

function renderRichPackage(container, product, pk) {
  ensureRelatedStyles();
  const EN = COMPRAS_IS_ENGLISH;
  const quoteHref = (document.querySelector(".add-to-cart-btn") || {}).getAttribute
    ? document.querySelector(".add-to-cart-btn").getAttribute("href") || configuratorPageUrl()
    : configuratorPageUrl();
  const hasCfg = productHasConfigurator(product);
  let variantIndex = 0;

  container.classList.remove("package-card-grid", "info-card", "info-card--package");
  container.classList.add("ip-pk");

  function listHtml() {
    const variant = pk.variants[variantIndex];
    const groups = variant ? mergePackageGroups(pk.groups, variant.groups) : pk.groups;
    return groups
      .map(
        (g) =>
          (g.title ? `<div class="ip-pk-grp">${escapeHtml(g.title)}${g.items.length > 3 ? ` · ${g.items.length}` : ""}</div>` : "") +
          g.items
            .map(
              (it) =>
                `<div class="ip-pk-row ip-pk-row--${it.type}"><span>${
                  it.ref
                    ? `<a class="ip-ref-link" href="#" data-product-ref="${escapeHtml(it.ref)}">${escapeHtml(it.text)}</a>`
                    : escapeHtml(it.text)
                }</span>${packageBadge(it)}</div>`
            )
            .join("")
      )
      .join("");
  }

  container.innerHTML =
    `<div class="ip-pk-info">` +
    `<h3>${escapeHtml(pk.title || (EN ? "What's included" : "Qué incluye"))}</h3>` +
    (pk.intro ? `<p>${escapeHtml(pk.intro)}</p>` : "") +
    (pk.variants.length
      ? `<div class="ip-pk-lbl">${EN ? "Choose a version" : "Elija la versión"}</div><div class="ip-pk-seg">${pk.variants
          .map((v, i) => `<button type="button" data-v="${i}" class="${i === 0 ? "on" : ""}">${escapeHtml(v.name)}${v.detail ? `<small>${escapeHtml(v.detail)}</small>` : ""}</button>`)
          .join("")}</div>`
      : "") +
    (pk.summary.length ? `<div class="ip-pk-sum">${pk.summary.map((s) => `<span>${escapeHtml(s)}</span>`).join("")}</div>` : "") +
    (pk.note ? `<p class="ip-pk-note">${escapeHtml(pk.note)}</p>` : "") +
    `<div class="ip-pk-cta">` +
    `<a class="ip-pk-btn ip-pk-btn--main" href="${escapeHtml(quoteHref)}">${
      hasCfg ? (EN ? "Configure and quote" : "Configurar y cotizar") : EN ? "Request a quote" : "Solicitar cotización"
    }</a>` +
    `</div></div>` +
    `<div class="ip-pk-wrap is-collapsed"><div class="ip-pk-list"></div><button type="button" class="ip-pk-more"></button></div>`;

  const wrap = container.querySelector(".ip-pk-wrap");
  const list = container.querySelector(".ip-pk-list");
  const more = container.querySelector(".ip-pk-more");

  function paint() {
    list.innerHTML = listHtml();
    hydrateProductRefLinks(list);
    const n = list.querySelectorAll(".ip-pk-row").length;
    const collapsed = wrap.classList.contains("is-collapsed");
    more.hidden = n <= 8;
    if (n <= 8) wrap.classList.remove("is-collapsed");
    more.innerHTML = collapsed
      ? `${EN ? "Show more" : "Ver más"} · ${n} ${EN ? "items" : "elementos"} <span aria-hidden="true">▾</span>`
      : `${EN ? "Show less" : "Ver menos"} <span aria-hidden="true">▴</span>`;
  }
  more.addEventListener("click", () => {
    wrap.classList.toggle("is-collapsed");
    paint();
  });
  container.querySelectorAll(".ip-pk-seg button").forEach((b) =>
    b.addEventListener("click", () => {
      variantIndex = Number(b.dataset.v);
      container.querySelectorAll(".ip-pk-seg button").forEach((x) => x.classList.toggle("on", x === b));
      paint();
    })
  );
  const cta = container.querySelector(".ip-pk-btn--main");
  if (cta) {
    cta.addEventListener("click", () => {
      try {
        localStorage.setItem("productoSeleccionado", JSON.stringify({ nombre: product.name || "" }));
      } catch (_) {}
    });
  }
  paint();
  return true;
}

/* ---------- Datasheet generado (cuando no hay configurador ni PDF) ---------- */

function openGeneratedDatasheet(product) {
  const EN = COMPRAS_IS_ENGLISH;
  const win = window.open("", "_blank");
  if (!win) {
    alert(EN ? "Allow pop-ups to open the datasheet." : "Permita las ventanas emergentes para abrir el datasheet.");
    return;
  }
  win.document.open();
  win.document.write(buildDatasheetHtml(product));
  win.document.close();
}

/* Datasheet v2 (2026-11-25). Opcional en `tablas`:
   "datasheet": { "tabla": 2, "columnas": [0,1,2,3,4,5,7,8,9], "max_filas": 40, "titulo": {es,en}, "nota": {es,en} } */
function buildDatasheetHtml(product) {
  const EN = COMPRAS_IS_ENGLISH;
  const e = escapeHtml;
  const payload = readTablasPayloadObject(product);
  const dcfg = payload.datasheet && typeof payload.datasheet === "object" ? payload.datasheet : {};
  const specs = resolveSpecifications(product);
  const meta = resolveSpecsMeta(product);
  const pk = resolveRichPackage(product);
  const { tablas } = parseProductTablasPayload(product && product.tablas);
  const strip = (s) => String(s == null ? "" : s).replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  const cell = (v) => strip(v && typeof v === "object" ? relatedText(v) : v).trim();
  const isUrl = (s) => /^(https?:)?\/\//i.test(s) || /\.pdf($|\?)/i.test(s);
  const img = (() => {
    const imgs = Array.isArray(product.imagenes_url) ? product.imagenes_url : parseProductJsonField(product.imagenes_url) || [];
    return imgs[0] || product.imagen_url || "";
  })();
  const lead = (typeof getProductLeadText === "function" ? getProductLeadText(product, 520) : "") || meta.intro;
  const brand = productBrand(product);
  const today = new Date().toLocaleDateString(EN ? "en-US" : "es-CO", { year: "numeric", month: "long", day: "numeric" });
  const docCode = `DS-${String(product.item_id || product.sku || "").replace(/[^\w-]/g, "")}`;

  // Especificaciones por grupo
  const groups = new Map();
  specs.forEach((s) => {
    const k = s.group || (EN ? "General" : "General");
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(s);
  });

  // Paquete
  const pkVariant = pk && pk.variants[0];
  const pkGroups = pk ? (pkVariant ? mergePackageGroups(pk.groups, pkVariant.groups) : pk.groups) : [];

  // Tabla de modelos: la indicada en "datasheet.tabla" o la mejor candidata
  let table = null;
  const list = (tablas || []).filter((t) => Array.isArray(t.filas) && t.filas.length && Array.isArray(t.columnas));
  if (dcfg.tabla != null && list[Number(dcfg.tabla)]) table = (tablas || [])[Number(dcfg.tabla)];
  if (!table) {
    const score = (t) => {
      const urls = t.filas.slice(0, 20).flat().filter((c) => isUrl(cell(c))).length;
      const firsts = t.filas.map((r) => cell(r[0]));
      const dupes = firsts.length - new Set(firsts).size;
      return (isModelColumn((t.columnas || [])[0]) ? 50 : 0) + Math.min(t.filas.length, 60) - urls * 3 - dupes * 2 - Math.max(0, t.columnas.length - 10) * 4;
    };
    table = list.slice().sort((a, b) => score(b) - score(a))[0] || null;
  }
  let tCols = [];
  let tRows = [];
  const maxRows = Number(dcfg.max_filas) || 45;
  if (table) {
    const all = table.columnas.map((c, i) => i);
    tCols = Array.isArray(dcfg.columnas) && dcfg.columnas.length
      ? dcfg.columnas.filter((i) => i < table.columnas.length)
      : all.filter((i) => {
          const vals = table.filas.map((r) => cell(r[i])).filter(Boolean);
          if (!vals.length) return false;
          return vals.filter(isUrl).length / vals.length < 0.3;
        }).slice(0, 10);
    tRows = table.filas.slice(0, maxRows).map((r) => tCols.map((i) => cell(r[i]).replace(/\n+/g, " · ")));
  }
  const tTitle = relatedText(dcfg.titulo) || (table ? strip(relatedText(table.pestana) || relatedText(table.titulo) || "") : "");

  // Documentos
  const docs = (Array.isArray(payload.documentos) ? payload.documentos : [])
    .filter((d) => d && d.url)
    .map((d) => ({ t: relatedText(d.titulo || d.title || d.url), n: relatedText(d.nota || d.note || ""), u: String(d.url) }));

  const L = EN
    ? { doc: "Technical datasheet", specs: "Specifications", pk: "What's included", models: "Models", docs: "Documents and links", incl: "Included", opt: "Option", print: "Save as PDF / Print", more: (n) => `${n} more models on the website.`, contact: "Request your quote", legal: "Data subject to confirmation in the quotation. Specifications may change without notice." }
    : { doc: "Ficha técnica", specs: "Especificaciones", pk: "En el paquete", models: "Modelos", docs: "Documentos y enlaces", incl: "Incluido", opt: "Opción", print: "Guardar PDF / Imprimir", more: (n) => `${n} modelos más en la web.`, contact: "Solicite su cotización", legal: "Datos sujetos a confirmación en la cotización. Las especificaciones pueden cambiar sin previo aviso." };
  let sec = 0;
  const head = (t) => `<div class="sh"><span>${String(++sec).padStart(2, "0")}</span><h2>${e(t)}</h2></div>`;
  const pageUrl = (() => { try { return window.location.origin + window.location.pathname; } catch (_) { return "https://ingprosuppliers.com"; } })();

  return `<!DOCTYPE html><html lang="${EN ? "en" : "es"}"><head><meta charset="utf-8"><title>${e(L.doc)} · ${e(productDisplayName(product))}</title>
<style>
@page{size:Letter;margin:12mm 12mm 14mm}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:"Segoe UI",Arial,sans-serif;color:#1e293b;margin:0;font-size:11px;background:#e9eef6}
.page{max-width:820px;margin:24px auto;background:#fff;box-shadow:0 10px 40px rgba(2,48,123,.15);border-radius:14px;overflow:hidden}
.band{background:linear-gradient(120deg,#02307b,#004be4);color:#fff;padding:16px 26px;display:flex;justify-content:space-between;align-items:center}
.band img{height:30px}.band .brandtxt{font-weight:800;letter-spacing:1px;font-size:16px}
.band .r{text-align:right;font-size:10.5px;line-height:1.5;opacity:.95}.band .r b{display:block;font-size:13px;letter-spacing:.5px;text-transform:uppercase}
.hero{display:grid;grid-template-columns:1fr 230px;gap:22px;padding:22px 26px 6px}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}.chip{background:#eef4ff;color:#02307b;border:1px solid #d3e2fb;border-radius:999px;padding:2px 10px;font-size:10px;font-weight:700}
.chip.o{background:#fff1e6;color:#c2410c;border-color:#fed7aa}
h1{font-size:22px;line-height:1.2;color:#061d43;margin:0 0 8px}
.lead{color:#475569;font-size:11.5px;line-height:1.55;margin:0}
.photo{border:1px solid #dce6f3;border-radius:14px;background:#f8fbff;display:flex;align-items:center;justify-content:center;height:180px;padding:8px}
.photo img{max-width:100%;max-height:100%;object-fit:contain}
.kpis{display:grid;gap:8px;padding:12px 26px 4px}
.kpi{border:1px solid #dce6f3;border-left:4px solid #004be4;border-radius:10px;padding:8px 10px;background:#fbfdff}
.kpi b{display:block;font-size:14px;color:#02307b;line-height:1.2}.kpi small{color:#64748b;font-size:9.5px;text-transform:uppercase;letter-spacing:.4px}
.body{padding:6px 26px 20px}
.sh{display:flex;align-items:center;gap:10px;margin:18px 0 10px;break-after:avoid}
.sh span{background:#004be4;color:#fff;font-weight:800;font-size:11px;border-radius:7px;padding:3px 7px}
.sh h2{margin:0;font-size:14px;color:#02307b;text-transform:uppercase;letter-spacing:.6px;flex:1;border-bottom:2px solid #e3ebf7;padding-bottom:4px}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.card{border:1px solid #e3ebf7;border-radius:12px;overflow:hidden;break-inside:avoid;page-break-inside:avoid}
.card h3{margin:0;background:#f1f6ff;color:#02307b;font-size:11px;padding:7px 10px;text-transform:uppercase;letter-spacing:.4px}
.kv{width:100%;border-collapse:collapse}.kv td{padding:5px 10px;border-top:1px solid #eef2f8;vertical-align:top}
.kv tr:nth-child(even) td{background:#fafcff}.kv td:first-child{color:#64748b;width:46%}.kv td:last-child{font-weight:600;color:#0f172a}
.pk ul{list-style:none;margin:0;padding:6px 10px 8px}.pk li{padding:3px 0 3px 18px;position:relative;border-top:1px dashed #eef2f8}.pk li:first-child{border-top:0}
.pk li:before{content:"✓";position:absolute;left:0;color:#16a34a;font-weight:800}.pk li.o:before{content:"+";color:#ea580c}
.pk li em{font-style:normal;font-size:9px;font-weight:800;color:#ea580c;background:#fff1e6;border-radius:6px;padding:0 5px;margin-left:4px}
.models{width:100%;border-collapse:separate;border-spacing:0;border:1px solid #e3ebf7;border-radius:10px;overflow:hidden;font-size:9.5px}
.models th{background:#02307b;color:#fff;text-align:left;padding:6px 6px;font-size:9px;text-transform:uppercase;letter-spacing:.3px}
.models td{padding:4px 6px;border-top:1px solid #eef2f8}.models tr:nth-child(even) td{background:#f7faff}.models td:first-child{font-weight:800;color:#02307b;white-space:nowrap}
.models thead{display:table-header-group}.models tr{break-inside:avoid}
.more{color:#64748b;font-size:10px;margin-top:6px}
.docs{display:grid;grid-template-columns:1fr 1fr;gap:8px}.doc{border:1px solid #e3ebf7;border-radius:10px;padding:7px 10px;break-inside:avoid}
.doc b{color:#02307b;display:block}.doc small{color:#64748b;word-break:break-all}
.note{margin-top:14px;padding:9px 12px;border-left:4px solid #ff6a00;background:#fff7f0;border-radius:8px;color:#7c2d12}
.cta{margin:18px 26px 0;background:#f1f6ff;border:1px solid #d3e2fb;border-radius:14px;padding:12px 16px;display:flex;justify-content:space-between;align-items:center;gap:12px;break-inside:avoid}
.cta b{color:#02307b;font-size:13px}.cta span{color:#475569;font-size:10.5px}
.foot{display:flex;justify-content:space-between;gap:10px;padding:12px 26px 18px;color:#64748b;font-size:9.5px;border-top:1px solid #e3ebf7;margin-top:16px}
.tools{position:fixed;top:14px;right:14px;display:flex;gap:8px;z-index:5}.tools button{background:#ff6a00;color:#fff;border:0;border-radius:10px;padding:10px 16px;font-weight:800;cursor:pointer;box-shadow:0 8px 20px rgba(255,106,0,.3)}
@media print{body{background:#fff}.page{box-shadow:none;margin:0;max-width:none;border-radius:0}.tools{display:none}.band,.page{border-radius:0}}
@media(max-width:700px){.hero,.grid2,.docs{grid-template-columns:1fr}.page{margin:0;border-radius:0}}
</style></head><body>
<div class="tools"><button onclick="window.print()">${e(L.print)}</button></div>
<div class="page">
<div class="band"><div><img src="https://ingprosuppliers.com/imagenes/logo_blanco.png" alt="INGPRO Suppliers" onerror="this.outerHTML='<span class=&quot;brandtxt&quot;>INGPRO SUPPLIERS</span>'"></div>
<div class="r"><b>${e(L.doc)}</b>${e(docCode)} · ${e(today)}</div></div>
<div class="hero"><div>
<div class="chips">${brand ? `<span class="chip">${e(brand)}</span>` : ""}${product.sku ? `<span class="chip">SKU ${e(product.sku)}</span>` : ""}${product.item_id ? `<span class="chip">Item ${e(product.item_id)}</span>` : ""}${product.cf_categoria || product.categoria ? `<span class="chip o">${e(relatedText(product.cf_categoria || product.categoria))}</span>` : ""}</div>
<h1>${e(productDisplayName(product))}</h1>${lead ? `<p class="lead">${e(lead)}</p>` : ""}</div>
<div class="photo">${img ? `<img src="${e(img)}" alt="">` : ""}</div></div>
${meta.kpis.length ? `<div class="kpis" style="grid-template-columns:repeat(${(() => { const n = Math.min(meta.kpis.length, 6); return n <= 4 ? n : n === 5 ? 5 : 3; })()},1fr)">${meta.kpis.slice(0, 6).map((k) => `<div class="kpi"><b>${e(k.value)}</b><small>${e(k.label)}</small></div>`).join("")}</div>` : ""}
<div class="body">
${specs.length ? `${head(L.specs)}<div class="grid2">${[...groups.entries()]
    .map(([t, items]) => `<div class="card"><h3>${e(t)}</h3><table class="kv">${items.map((s) => `<tr><td>${e(s.label)}</td><td>${e(s.value)}</td></tr>`).join("")}</table></div>`)
    .join("")}</div>` : ""}
${pkGroups.length ? `${head(L.pk + (pkVariant ? ` · ${pkVariant.name}` : ""))}<div class="grid2 pk">${pkGroups
    .map((g) => `<div class="card">${g.title ? `<h3>${e(g.title)}</h3>` : ""}<ul>${g.items.map((it) => `<li class="${it.type === "opcion" ? "o" : ""}">${e(it.text)}${it.type === "opcion" ? `<em>${e(it.label || L.opt)}</em>` : ""}</li>`).join("")}</ul></div>`)
    .join("")}</div>` : ""}
${tRows.length ? `${head(tTitle || L.models)}<table class="models"><thead><tr>${tCols.map((i) => `<th>${e(cell(table.columnas[i]))}</th>`).join("")}</tr></thead><tbody>${tRows
    .map((r) => `<tr>${r.map((c) => `<td>${e(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>${table.filas.length > tRows.length ? `<div class="more">${e(L.more(table.filas.length - tRows.length))}</div>` : ""}` : ""}
${docs.length ? `${head(L.docs)}<div class="docs">${docs.map((d) => `<div class="doc"><b>${e(d.t)}</b>${d.n ? `<span>${e(d.n)}</span><br>` : ""}<small>${e(d.u)}</small></div>`).join("")}</div>` : ""}
${relatedText(dcfg.nota) || meta.nota ? `<div class="note">${e(relatedText(dcfg.nota) || meta.nota)}</div>` : ""}
</div>
<div class="cta"><div><b>${e(L.contact)}</b><br><span>sales@ingprosuppliers.com · +1 (484) 263-4627 · WhatsApp</span></div><span>${e(pageUrl)}</span></div>
<div class="foot"><span>INGPRO Suppliers LLC · 30 N Gould St, Sheridan, WY 82801 · ingprosuppliers.com</span><span>${e(L.legal)}</span></div>
</div></body></html>`;
}

/* ---------- Manuales y guías ---------- */

function goToTablePane(paneId) {
  const tabBtn = document.querySelector('.tab-button[data-target="tablas"]');
  if (tabBtn && typeof openTab === "function") openTab({ currentTarget: tabBtn }, "tablas");
  if (paneId && typeof window.__ipSelectTablePane === "function") window.__ipSelectTablePane(paneId);
  const target = document.getElementById("tablas");
  if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderManualsSectionV3(product) {
  const container = document.getElementById("manualsContainer");
  if (!container) return;
  ensureRelatedStyles();
  const EN = COMPRAS_IS_ENGLISH;
  const payload = readTablasPayloadObject(product);
  const { tablas, repuestos } = parseProductTablasPayload(product && product.tablas);
  const cards = [];
  const card = (o) => cards.push(o);

  // 1) Datasheet
  const hasCfg = productHasConfigurator(product);
  const dsUrl = String(product.datasheet_url || "").trim();
  if (hasCfg) {
    card({ icon: "fa-gear", title: EN ? "Datasheet of your configuration" : "Datasheet de su configuración",
      status: EN ? "Generated as PDF in the configurator" : "Se genera en PDF desde el configurador", tone: "cfg", href: configuratorPageUrl(), cfg: true });
  }
  if (dsUrl) {
    card({ icon: "fa-file-pdf", title: EN ? "Data sheet" : "Hoja de datos", status: EN ? "Available · PDF" : "Disponible · PDF", tone: "ok", href: dsUrl, external: true });
  } else if (!hasCfg) {
    card({ icon: "fa-file-pdf", title: EN ? "Product datasheet" : "Datasheet del producto",
      status: EN ? "Generate PDF now" : "Generar PDF ahora", tone: "ok", action: "datasheet" });
  }

  // 2) Manuales y guía rápida (solo los que existen)
  const extraManuals = parseDocUrls(product.manuales_url);
  const primaryManual = String(product.user_manual || extraManuals[0] || "").trim();
  if (primaryManual) card({ icon: "fa-book", title: EN ? "User manual" : "Manual de usuario", status: EN ? "Available" : "Disponible", tone: "ok", href: primaryManual, external: true });
  extraManuals.filter((u) => u !== primaryManual).forEach((u, i) =>
    card({ icon: "fa-book", title: `${EN ? "Manual" : "Manual"} ${i + 2}`, status: EN ? "Available" : "Disponible", tone: "ok", href: u, external: true }));
  const qs = String(product.quickstart_url || product.quick_start_url || "").trim();
  if (qs) card({ icon: "fa-bolt", title: EN ? "Quick start guide" : "Guía de inicio rápido", status: EN ? "Available" : "Disponible", tone: "ok", href: qs, external: true });

  // 3) Tablas: fichas por modelo y despiece
  // Modelos = valores únicos de la 1.ª columna cuando es "Modelo" (sin listas "A, B, C").
  const modelTables = (tablas || []).filter((t) => isModelColumn((t.columnas || [])[0]));
  const models = new Set();
  modelTables.forEach((t) => {
    (t.filas || []).forEach((r) => {
      const v = String(r[0] == null ? "" : r[0]).trim();
      if (v && !/[,;]/.test(v)) models.add(v);
    });
  });
  if (models.size) {
    card({ icon: "fa-table-list", title: EN ? "Technical data by model" : "Fichas técnicas por modelo",
      status: `${EN ? "Available" : "Disponible"} · ${models.size} ${EN ? "models" : "modelos"}`, tone: "ok", pane: "" });
  }
  const breakdown = (tablas || []).find((t) => /despiece|breakdown|repuesto|spare/i.test(relatedText(t.grupo || "") + " " + (t.titulo || "")));
  const desp = payload.despiece;
  if (desp && typeof desp === "object") {
    card({ icon: "fa-screwdriver-wrench", title: EN ? "Interactive parts breakdown" : "Despiece interactivo",
      status: Array.isArray(desp.motores) && desp.motores.length
        ? `${EN ? "Cummins catalog" : "Catálogo Cummins"} · ${desp.motores.map((m) => m.motor).join(", ")}`
        : EN ? `Figures, part numbers and quote${desp.motor ? ` · ${desp.motor}` : ""}` : `Figuras, números de parte y cotización${desp.motor ? ` · ${desp.motor}` : ""}`,
      tone: "ok", href: "#ip-despiece" });
  }
  if ((repuestos || breakdown) && !(desp && typeof desp === "object")) {
    const paneTitle = repuestos ? repuestos.titulo : relatedText(breakdown.pestana || "") || breakdown.titulo;
    card({ icon: "fa-screwdriver-wrench", title: EN ? "Breakdown and spare parts" : "Despiece y repuestos",
      status: repuestos ? `${repuestos.parts.length} ${EN ? "parts" : "repuestos"}` : relatedText(breakdown.grupo || "") || (EN ? "Available" : "Disponible"),
      tone: "ok", pane: `tabla-${slugify(paneTitle || "")}` });
  }

  // 4) Documentos extra (enlaces oficiales, guías…)
  (Array.isArray(payload.documentos) ? payload.documentos : []).forEach((d) => {
    if (!d || !d.url) return;
    card({ icon: String(d.icono || d.icon || "fa-file-lines"), title: relatedText(d.titulo || d.title || d.url),
      status: relatedText(d.nota || d.note || "") || (EN ? "Available" : "Disponible"), tone: "ok",
      href: String(d.url), external: /^https?:\/\//i.test(String(d.url)) && !/ingprosuppliers\.com/i.test(String(d.url)) });
  });

  container.classList.add("ip-docs");
  container.innerHTML = cards
    .map((c, i) => {
      const tag = c.href ? "a" : "button";
      const attrs = c.href
        ? `href="${escapeHtml(c.href)}"${c.external ? ' target="_blank" rel="noopener noreferrer"' : ""}`
        : 'type="button"';
      return `<${tag} class="ip-doc" data-i="${i}" ${attrs}><span class="ip-doc__i" aria-hidden="true"><i class="fa-solid ${escapeHtml(c.icon)}"></i></span>` +
        `<span class="ip-doc__b"><b>${escapeHtml(c.title)}</b><small class="ip-doc__s ip-doc__s--${c.tone}">${escapeHtml(c.status)}</small></span></${tag}>`;
    })
    .join("");

  container.querySelectorAll(".ip-doc").forEach((el) => {
    const c = cards[Number(el.dataset.i)];
    el.addEventListener("click", (ev) => {
      if (c.action === "datasheet") {
        ev.preventDefault();
        openGeneratedDatasheet(product);
      } else if (c.pane != null && !c.href) {
        ev.preventDefault();
        goToTablePane(c.pane);
      } else if (c.cfg) {
        try {
          localStorage.setItem("productoSeleccionado", JSON.stringify({ nombre: product.name || "" }));
        } catch (_) {}
      }
    });
  });
}

/* ---------- Preguntas frecuentes ---------- */

function renderProductFaq(product) {
  const faq = readTablasPayloadObject(product).faq;
  const old = document.getElementById("ip-faq");
  if (old) old.remove();
  if (!Array.isArray(faq) || !faq.length) return;
  const items = faq
    .map((f) => (f && typeof f === "object" ? { q: relatedText(f.p || f.pregunta || f.q || "").trim(), a: relatedText(f.r || f.respuesta || f.a || "").trim() } : null))
    .filter((f) => f && f.q && f.a);
  if (!items.length) return;
  ensureRelatedStyles();
  const anchor = document.querySelector(".series-section");
  if (!anchor || !anchor.parentNode) return;
  const sec = document.createElement("section");
  sec.id = "ip-faq";
  sec.className = "ip-faq section";
  sec.innerHTML =
    `<h2>${COMPRAS_IS_ENGLISH ? "Frequently asked questions" : "Preguntas frecuentes"}</h2>` +
    `<div class="ip-faq__list">${items
      .map((f, i) => `<details class="ip-faq__item"${i === 0 ? " open" : ""}><summary><span class="ip-faq__n">${String(i + 1).padStart(2, "0")}</span>${escapeHtml(f.q)}</summary><p>${escapeHtml(f.a)}</p></details>`)
      .join("")}</div>`;
  anchor.parentNode.insertBefore(sec, anchor.nextSibling);
}

/* =========================================================
   PRODUCTOS RELACIONADOS (v1 · 2026-11-24)
   ---------------------------------------------------------
   Se configuran en el campo `tablas` del producto (Strapi), junto a
   "tablas" y "repuestos":

   "relacionados": {
     "titulo": { "es": "Páginas y productos relacionados", "en": "Related pages and products" },
     "subtitulo": { "es": "Los componentes de este grupo electrógeno.", "en": "..." },
     "auto": false,              // true = completa con productos de la misma marca / categoría
     "grupos": [
       { "tipo": "componentes",  // componentes | usado_en | alternativas | repuestos | accesorios | paginas
         "titulo": { "es": "Componentes", "en": "Components" },   // opcional
         "items": [
           { "ref": "6CTA8.3-G2", "etiqueta": { "es": "Motor", "en": "Engine" },
             "nota": { "es": "6 cil. · 8,3 L", "en": "6 cyl · 8.3 L" } },
           "DSE6120",            // también vale solo la referencia
           { "url": "/producto/...", "titulo": "Página de motores", "imagen": "https://...",
             "etiqueta": "Página" }  // enlace libre (página o externo)
         ] }
     ]
   }

   "ref" se busca en el catálogo por item_id, SKU, código, modelo o nombre.
   Sin "relacionados" se muestran automáticamente productos de la misma marca
   y subcategoría (como antes, pero en tarjetas).

   Enlaces a productos dentro de tablas y repuestos:
   - Celda de tabla: "[CT-0220D](ref:CT-0220D) · [CL-0220D](ref:CL-0220D)"
     (prefijos válidos: ref: producto: product: sku: item:)
   - Repuesto: añadir "producto": "<item_id o SKU>" a la parte.
========================================================= */

const RELATED_STYLES_HREF = "/css/ficha-producto.css?v=20261126c";
const RELATED_GROUP_VISIBLE = 8;
const RELATED_AUTO_MAX = 8;
const PRODUCT_REF_PREFIX = "(?:ref|producto|product|sku|item)";
const PRODUCT_CELL_LINKS = new Map();

function ensureRelatedStyles() {
  if (typeof document === "undefined") return;
  if (document.querySelector("link[data-relacionados]")) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = RELATED_STYLES_HREF;
  link.setAttribute("data-relacionados", "1");
  document.head.appendChild(link);
}

let _relatedCatalogPromise = null;
function getCatalogProducts() {
  if (!_relatedCatalogPromise) {
    _relatedCatalogPromise = fetch("/api/products")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) =>
        Array.isArray(data) ? data : data && Array.isArray(data.data) ? data.data : []
      )
      .catch((error) => {
        console.warn("No se pudo leer el catálogo para relacionados:", error);
        return [];
      });
  }
  return _relatedCatalogPromise;
}

function normalizeProductRef(value) {
  return normalizar(value).replace(/[^a-z0-9]/g, "");
}

let _relatedCatalogIndex = null;
let _relatedCatalogIndexSource = null;
function getCatalogIndex(products) {
  if (_relatedCatalogIndex && _relatedCatalogIndexSource === products) return _relatedCatalogIndex;
  const exact = new Map();
  const add = (key, product) => {
    const k = normalizeProductRef(key);
    if (k && !exact.has(k)) exact.set(k, product);
  };
  // Prioridad: códigos únicos primero, luego modelo y nombre.
  products.forEach((p) => {
    add(p.item_id, p);
    add(p.sku, p);
    add(p.cf_codigo, p);
  });
  products.forEach((p) => {
    try {
      add(extractProductModel(p), p);
    } catch (_) {}
    add(p.name, p);
  });
  _relatedCatalogIndex = exact;
  _relatedCatalogIndexSource = products;
  return exact;
}

function findCatalogProduct(products, ref) {
  const key = normalizeProductRef(ref);
  if (!key) return null;
  const index = getCatalogIndex(products);
  if (index.has(key)) return index.get(key);
  // Último recurso: el nombre del producto contiene la referencia (ej. "Motor Cummins 6CTA8.3-G2").
  if (key.length >= 5) {
    const hits = products.filter((p) => normalizeProductRef(p.name).includes(key));
    if (hits.length === 1) return hits[0];
  }
  return null;
}

function relatedText(value) {
  if (value == null) return "";
  if (typeof value === "object") return resolveLocalizedText(value, COMPRAS_IS_ENGLISH) || "";
  const text = String(value);
  return typeof splitBilingualText === "function" ? splitBilingualText(text) : text;
}

const RELATED_GROUP_DEFAULTS = {
  componentes: { es: "Componentes de este equipo", en: "Components of this unit", kicker: { es: "Componente", en: "Component" } },
  usado_en: { es: "Equipos que lo usan", en: "Used in", kicker: { es: "Equipo", en: "Unit" } },
  alternativas: { es: "Alternativas y otras versiones", en: "Alternatives and other versions", kicker: { es: "Alternativa", en: "Alternative" } },
  repuestos: { es: "Repuestos y consumibles", en: "Spare parts and consumables", kicker: { es: "Repuesto", en: "Spare part" } },
  accesorios: { es: "Accesorios y opciones", en: "Accessories and options", kicker: { es: "Accesorio", en: "Accessory" } },
  paginas: { es: "Páginas relacionadas", en: "Related pages", kicker: { es: "Página", en: "Page" } },
  marca: { es: "Más productos de la marca", en: "More from this brand", kicker: { es: "Misma marca", en: "Same brand" } },
  categoria: { es: "Otros productos de esta categoría", en: "More in this category", kicker: { es: "Misma categoría", en: "Same category" } },
  relacionados: { es: "Productos relacionados", en: "Related products", kicker: { es: "Relacionado", en: "Related" } },
};

function normalizeGroupType(tipo) {
  const t = normalizar(tipo).replace(/\s+/g, "_");
  if (/^comp/.test(t)) return "componentes";
  if (/usad|used|aplica|grupos/.test(t)) return "usado_en";
  if (/altern|version|equival/.test(t)) return "alternativas";
  if (/repuest|spare|part|consum/.test(t)) return "repuestos";
  if (/acces|opcion|option/.test(t)) return "accesorios";
  if (/pagin|page/.test(t)) return "paginas";
  return "relacionados";
}

function parseRelatedConfig(product) {
  let raw = product && product.tablas;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch (_) {
      raw = null;
    }
  }
  let rel = raw && typeof raw === "object" && !Array.isArray(raw) ? raw.relacionados || raw.related : null;
  if (!rel && product && product.relacionados) {
    rel = product.relacionados;
    if (typeof rel === "string") {
      try {
        rel = JSON.parse(rel);
      } catch (_) {
        rel = null;
      }
    }
  }
  if (!rel) return null;
  if (Array.isArray(rel)) rel = { grupos: [{ tipo: "relacionados", items: rel }] };
  if (!Array.isArray(rel.grupos) && Array.isArray(rel.items)) {
    rel = { ...rel, grupos: [{ tipo: rel.tipo || "relacionados", items: rel.items }] };
  }
  return rel;
}

function sameProduct(a, b) {
  if (!a || !b) return false;
  if (a.item_id != null && b.item_id != null) return String(a.item_id) === String(b.item_id);
  return normalizeProductRef(a.name) === normalizeProductRef(b.name);
}

function productBrand(p) {
  return String((p && (p.cf_marca || p.brand)) || "").trim();
}

function buildAutoRelatedGroups(current, products) {
  const brand = normalizar(productBrand(current));
  const sub = normalizar(current.cf_subcategoria || "");
  const cat = normalizar(current.cf_categoria || current.cf_category || current.categoria || "");
  const others = products.filter((p) => !sameProduct(p, current));

  const sameBrand = brand ? others.filter((p) => normalizar(productBrand(p)) === brand) : [];
  // Primero los de la misma subcategoría dentro de la marca.
  sameBrand.sort((a, b) => {
    const as = sub && normalizar(a.cf_subcategoria || "") === sub ? 0 : 1;
    const bs = sub && normalizar(b.cf_subcategoria || "") === sub ? 0 : 1;
    return as - bs;
  });

  const used = new Set(sameBrand.slice(0, RELATED_AUTO_MAX).map((p) => String(p.item_id)));
  const sameCategory = (sub || cat)
    ? others.filter((p) => {
        if (used.has(String(p.item_id))) return false;
        if (sub && normalizar(p.cf_subcategoria || "") === sub) return true;
        return !sub && cat && normalizar(p.cf_categoria || p.cf_category || p.categoria || "") === cat;
      })
    : [];

  const groups = [];
  if (sameBrand.length) {
    groups.push({
      tipo: "marca",
      titulo: COMPRAS_IS_ENGLISH ? `More from ${productBrand(current)}` : `Más productos de ${productBrand(current)}`,
      items: sameBrand.slice(0, RELATED_AUTO_MAX).map((p) => ({ product: p })),
      total: sameBrand.length,
    });
  }
  if (sameCategory.length) {
    groups.push({
      tipo: "categoria",
      items: sameCategory.slice(0, RELATED_AUTO_MAX).map((p) => ({ product: p })),
      total: sameCategory.length,
    });
  }
  return groups;
}

function resolveRelatedItem(item, products, current) {
  if (item == null) return null;
  if (typeof item === "string" || typeof item === "number") item = { ref: String(item) };
  if (typeof item !== "object") return null;

  const label = relatedText(item.etiqueta || item.label || item.rol || item.tipo);
  const note = relatedText(item.nota || item.note || item.descripcion || item.description);
  const title = relatedText(item.titulo || item.title || item.nombre);
  const url = String(item.url || item.href || "").trim();
  const image = String(item.imagen || item.image || "").trim();

  if (url) {
    return {
      kind: "page",
      label,
      note,
      title: title || url,
      brand: relatedText(item.marca || item.brand),
      image,
      href: url,
      external: /^https?:\/\//i.test(url) && !/ingprosuppliers\.com/i.test(url),
    };
  }

  const fullRef = String(item.ref || item.sku || item.item_id || item.producto || item.codigo || "");
  const [ref, refHash] = fullRef.split("#");
  const product = item.product || (ref ? findCatalogProduct(products, ref) : null);
  if (!product) {
    if (ref) console.warn(`Relacionados: no se encontró el producto "${ref}" en el catálogo.`);
    if (!title) return null;
    return { kind: "text", label, note, title, brand: relatedText(item.marca || item.brand), image };
  }
  if (current && sameProduct(product, current)) return null;

  return {
    kind: "product",
    label,
    note,
    title: title || productDisplayName(product) || "",
    brand: productBrand(product),
    image: image || getImageUrl(product),
    href: buildProductUrl(product) + (refHash ? `#${refHash}` : ""),
    product,
  };
}

function buildRelatedCard(entry, groupType) {
  const kickerDefault = (RELATED_GROUP_DEFAULTS[groupType] || RELATED_GROUP_DEFAULTS.relacionados).kicker;
  const kicker = entry.label || (COMPRAS_IS_ENGLISH ? kickerDefault.en : kickerDefault.es);
  const country = entry.brand ? resolveCountryFromBrand(entry.brand) : null;
  const ctaText =
    entry.kind === "page"
      ? COMPRAS_IS_ENGLISH ? "View page" : "Ver página"
      : COMPRAS_IS_ENGLISH ? "View product" : "Ver producto";

  const tag = entry.href ? "a" : "div";
  const card = document.createElement(tag);
  card.className = `ip-rel-card ip-rel-card--${entry.kind}`;
  if (entry.href) {
    card.href = entry.href;
    if (entry.external) {
      card.target = "_blank";
      card.rel = "noopener noreferrer";
    }
  }

  const img = entry.image && entry.image !== "/img/no-image.png" ? entry.image : "";
  card.innerHTML =
    `<div class="ip-rel-card__img">${
      img
        ? `<img src="${escapeHtml(img)}" alt="${escapeHtml(entry.title)}" loading="lazy">`
        : `<span class="ip-rel-card__noimg" aria-hidden="true">⚙</span>`
    }</div>` +
    `<div class="ip-rel-card__body">` +
    `<span class="ip-rel-card__kicker">${escapeHtml(kicker)}</span>` +
    (entry.brand
      ? `<span class="ip-rel-card__brand">${country ? `<span aria-hidden="true">${country.flag}</span> ` : ""}${escapeHtml(entry.brand)}</span>`
      : "") +
    `<strong class="ip-rel-card__title">${escapeHtml(entry.title)}</strong>` +
    (entry.note ? `<p class="ip-rel-card__note">${escapeHtml(entry.note)}</p>` : "") +
    (entry.href ? `<span class="ip-rel-card__cta">${ctaText} →</span>` : "") +
    `</div>`;

  if (entry.product) {
    card.addEventListener("click", () => {
      try {
        localStorage.setItem("selectedProduct", JSON.stringify(entry.product));
      } catch (_) {}
    });
  }
  const imgEl = card.querySelector("img");
  if (imgEl) {
    imgEl.addEventListener("error", () => {
      imgEl.replaceWith(Object.assign(document.createElement("span"), { className: "ip-rel-card__noimg", textContent: "⚙" }));
    });
  }
  return card;
}

function buildRelatedGroup(group, entries) {
  const type = group.tipo;
  const defaults = RELATED_GROUP_DEFAULTS[type] || RELATED_GROUP_DEFAULTS.relacionados;
  const title = relatedText(group.titulo) || (COMPRAS_IS_ENGLISH ? defaults.en : defaults.es);

  const wrap = document.createElement("div");
  wrap.className = `ip-related__group ip-related__group--${type}`;
  wrap.innerHTML =
    `<div class="ip-related__group-head">` +
    `<h3 class="ip-related__group-title">${escapeHtml(title)}</h3>` +
    `<span class="ip-related__count">${entries.length}</span>` +
    `</div>` +
    (relatedText(group.descripcion || group.subtitulo)
      ? `<p class="ip-related__group-intro">${escapeHtml(relatedText(group.descripcion || group.subtitulo))}</p>`
      : "");

  const grid = document.createElement("div");
  grid.className = "ip-related__grid";
  entries.forEach((entry, i) => {
    const card = buildRelatedCard(entry, type);
    if (i >= RELATED_GROUP_VISIBLE) card.hidden = true;
    grid.appendChild(card);
  });
  wrap.appendChild(grid);

  if (entries.length > RELATED_GROUP_VISIBLE) {
    const more = document.createElement("button");
    more.type = "button";
    more.className = "ip-related__more";
    const showAll = COMPRAS_IS_ENGLISH ? `Show all (${entries.length})` : `Ver todos (${entries.length})`;
    const showLess = COMPRAS_IS_ENGLISH ? "Show less" : "Ver menos";
    more.textContent = showAll;
    more.addEventListener("click", () => {
      const expanded = more.getAttribute("aria-expanded") === "true";
      grid.querySelectorAll(".ip-rel-card").forEach((c, i) => {
        if (i >= RELATED_GROUP_VISIBLE) c.hidden = expanded;
      });
      more.setAttribute("aria-expanded", expanded ? "false" : "true");
      more.textContent = expanded ? showAll : showLess;
    });
    wrap.appendChild(more);
  }
  return wrap;
}

async function loadRelatedProducts() {
  let current = null;
  try {
    current = JSON.parse(localStorage.getItem("selectedProduct") || "null");
  } catch (_) {}
  const section = document.querySelector(".series-section");
  if (!section) return;
  if (!current) {
    section.hidden = true;
    return;
  }

  ensureRelatedStyles();
  const products = await getCatalogProducts();
  const config = parseRelatedConfig(current);

  let groups = [];
  if (config && Array.isArray(config.grupos)) {
    groups = config.grupos
      .filter((g) => g && typeof g === "object")
      .map((g) => ({ ...g, tipo: normalizeGroupType(g.tipo || g.type || "") }));
  }
  const wantsAuto = config ? isTruthyFlag(config.auto) : true;
  if (wantsAuto) groups = groups.concat(buildAutoRelatedGroups(current, products));

  const shown = new Set();
  const rendered = [];
  groups.forEach((group) => {
    const entries = (Array.isArray(group.items) ? group.items : [])
      .map((item) => resolveRelatedItem(item, products, current))
      .filter((entry) => {
        if (!entry) return false;
        // Un producto aparece una sola vez (en el primer grupo que lo nombre).
        const key = entry.product ? `p:${entry.product.item_id}` : `u:${entry.href || entry.title}`;
        if (shown.has(key)) return false;
        shown.add(key);
        return true;
      });
    if (entries.length) rendered.push(buildRelatedGroup(group, entries));
  });

  if (!rendered.length) {
    section.hidden = true;
    return;
  }

  const title =
    relatedText(config && config.titulo) ||
    (COMPRAS_IS_ENGLISH ? "Related pages and products" : "Páginas y productos relacionados");
  const subtitle = relatedText(config && (config.subtitulo || config.descripcion));

  section.hidden = false;
  section.classList.add("ip-related");
  section.id = section.id || "relacionados";
  section.innerHTML =
    `<header class="ip-related__head">` +
    `<h2>${escapeHtml(title)}</h2>` +
    (subtitle ? `<p class="ip-related__intro">${escapeHtml(subtitle)}</p>` : "") +
    `</header>`;
  rendered.forEach((node) => section.appendChild(node));
}

/* ---------- Enlaces a productos dentro de tablas y repuestos ---------- */

function productRefLinkRegex() {
  return new RegExp(`\\[([^\\]]+)\\]\\(\\s*${PRODUCT_REF_PREFIX}\\s*:\\s*([^)]+?)\\s*\\)`, "gi");
}

/** Quita la sintaxis [texto](ref:X) para filtros/búsqueda y recuerda la celda original. */
function stripProductRefLinks(cell) {
  if (typeof cell !== "string" || cell.indexOf("](") === -1) return cell;
  if (!productRefLinkRegex().test(cell)) return cell;
  const display = cell.replace(productRefLinkRegex(), "$1");
  PRODUCT_CELL_LINKS.set(display.trim(), cell);
  return display;
}

/** Pinta texto + enlaces de producto dentro de un elemento. */
function renderProductRefLinksInto(target, original, extraClass) {
  const re = productRefLinkRegex();
  let last = 0;
  let match;
  target.textContent = "";
  while ((match = re.exec(original))) {
    if (match.index > last) target.appendChild(document.createTextNode(original.slice(last, match.index)));
    const a = document.createElement("a");
    a.className = `ip-ref-link${extraClass ? ` ${extraClass}` : ""}`;
    a.href = "#";
    a.textContent = match[1];
    a.setAttribute("data-product-ref", match[2]);
    target.appendChild(a);
    last = re.lastIndex;
  }
  if (last < original.length) target.appendChild(document.createTextNode(original.slice(last)));
}

/** HTML escapado; si la celda tenía [texto](ref:X), devuelve los enlaces. */
function productRefHtml(value) {
  const text = String(value == null ? "" : value);
  const original = PRODUCT_CELL_LINKS.get(text.trim());
  if (!original) return escapeHtml(text);
  const holder = document.createElement("span");
  renderProductRefLinksInto(holder, original);
  return holder.innerHTML;
}

/** Busca en el catálogo cada [data-product-ref] y le pone su URL real. */
async function hydrateProductRefLinks(root) {
  const scope = root || document;
  const links = scope.querySelectorAll("a[data-product-ref]:not([data-ref-ready])");
  if (!links.length) return;
  const products = await getCatalogProducts();
  links.forEach((a) => {
    a.setAttribute("data-ref-ready", "1");
    const [refCode, refHash] = String(a.getAttribute("data-product-ref") || "").split("#");
    const product = findCatalogProduct(products, refCode);
    if (!product) {
      const span = document.createElement("span");
      span.className = "ip-ref-link ip-ref-link--missing";
      span.textContent = a.textContent;
      span.title = COMPRAS_IS_ENGLISH ? "Available on request" : "Disponible bajo pedido";
      a.replaceWith(span);
      return;
    }
    a.href = buildProductUrl(product) + (refHash ? `#${refHash}` : "");
    a.title = product.name || "";
    a.addEventListener("click", (ev) => {
      ev.stopPropagation();
      try {
        localStorage.setItem("selectedProduct", JSON.stringify(product));
      } catch (_) {}
    });
  });
}

function setupDatasheetLinks() {
  const selectedProduct = JSON.parse(localStorage.getItem("selectedProduct"));
  if (!selectedProduct) return;
  renderManualsSection(selectedProduct);
}

function setupAddToCart() {
  const addToCartBtn = document.querySelector(".add-to-cart-btn");
  const productName = document.querySelector(".product-title")?.textContent.trim();

  if (addToCartBtn) {
    addToCartBtn.addEventListener("click", (event) => {
      event.preventDefault();

      const producto = { nombre: productName };
      localStorage.setItem("productoSeleccionado", JSON.stringify(producto));
      window.location.href = COMPRAS_IS_ENGLISH
        ? "/pages_us/Opciones_us.html"
        : "/pages/opciones.html";
    });
  }
}

function setupSearch() {
  const searchInput = document.getElementById("searchInput");
  const searchResults = document.getElementById("searchResults");

  if (!searchInput || !searchResults) return;

  let allProducts = [];

  async function loadProducts() {
    try {
      const response = await fetch("https://ingprosuppliers.com/api/products");
      allProducts = await response.json();
    } catch (error) {
      console.error("❌ Error cargando productos:", error);
    }
  }

  loadProducts();

 searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    const texto = searchInput.value.trim();

    if (texto.length > 0) {
      window.location.href = COMPRAS_IS_ENGLISH
        ? `/pages_us/productos_us.html?q=${encodeURIComponent(texto)}`
        : `/pages/productos.html?q=${encodeURIComponent(texto)}`;
    }
  }
});

  searchInput.addEventListener("input", () => {
    const texto = searchInput.value.toLowerCase().trim();
    searchResults.innerHTML = "";

    if (texto.length === 0) {
      searchResults.style.display = "none";
      return;
    }

    const textoNormalizado = normalizar(texto);
    const palabras = textoNormalizado.split(" ");

    const filtrados = allProducts.filter(p => {
      const name = normalizar(p.name || "");
      const nameEn = normalizar(p.cf_item || p.nameEn || "");
      const marca = normalizar(p.cf_marca || p.brand || "");
      const sku = normalizar(p.sku || "");

      return palabras.every(palabra =>
        name.includes(palabra) ||
        nameEn.includes(palabra) ||
        marca.includes(palabra) ||
        sku.includes(palabra)
      );
    });

    if (filtrados.length === 0) {
      searchResults.innerHTML = `<div class="result-item"><div class="result-info">No results found</div></div>`;
      searchResults.style.display = "block";
      return;
    }

    filtrados.slice(0, 8).forEach(p => {
      const imagenPrincipal = getImageUrl(p);

      const div = document.createElement("div");
      div.classList.add("result-item");

      div.innerHTML = `
        <img src="${imagenPrincipal}" alt="${escapeHtml(productDisplayName(p) || "")}">
        <div class="result-info">
          <strong>${escapeHtml(productDisplayName(p) || (COMPRAS_IS_ENGLISH ? "Product" : "Producto"))}</strong>
          <span>${p.cf_marca || p.brand || "Sin marca"}</span>
        </div>
      `;

      div.addEventListener("click", () => {
        localStorage.setItem("selectedProduct", JSON.stringify(p));
        window.location.href = buildProductUrl(p);
      });

      searchResults.appendChild(div);
    });

    searchResults.style.display = "block";
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".search-bar")) {
      searchResults.style.display = "none";
    }
  });
}

function setupBrands() {
  const brands = [
    "3M","AURAND","BAKER HUGHES","BENTLY","CAT","COMET","COPPUS",
    "CUMMINS","DEEP SEA","DETCON","DJI","EDILGRAPPA","ELCOMETER","EMERSON",
    "ENERPAC","ESAB","FAMECA","FLUKE","FW MURPHY","GENERAC","GENERICA",
    "GORE","HILTI","INGPRO","KLUBER","KUBOTA","KYORITSU","LAPMASTER",
    "LEISTER","LOCTITE","MARTEL","METREL","OFMER","PARKER","PERKINS",
    "QLIGHT","SHIBUYA","SIEMENS","SKF","STREAMLIGHT","TEHMA","TENTECH",
    "TRIMBLE","TUFF BUCKET","TWECO","UNIT T","VEGA","YOKOGAWA"
  ];

  function agrupar(brands) {
    const grupos = {};

    brands.forEach(b => {
      let letra = b[0].toUpperCase();
      if (!/[A-Z]/.test(letra)) letra = "#";

      if (!grupos[letra]) grupos[letra] = [];
      grupos[letra].push(b);
    });

    return Object.keys(grupos)
      .sort((a,b)=>{
        if(a==="#") return 1;
        if(b==="#") return -1;
        return a.localeCompare(b);
      })
      .reduce((acc,k)=>{
        acc[k] = grupos[k].sort();
        return acc;
      },{});
  }

  function renderBrands() {
    const container = document.getElementById("brands-list");
    if (!container) return;

    const data = agrupar(brands);
    container.innerHTML = "";

    Object.entries(data).forEach(([letra, lista]) => {
      const col = document.createElement("div");
      col.className = "dropdown-column";

      col.innerHTML = `
        <h3 class="letter-title">${letra}</h3>
        <ul>
          ${lista.map(b => `
            <li>
              <span class="brand-link" data-brand="${b}">
                ${b}
              </span>
            </li>
          `).join("")}
        </ul>
      `;

      container.appendChild(col);
    });
  }

  renderBrands();

  const brandsList = document.getElementById("brands-list");
  if (brandsList) {
    brandsList.addEventListener("click", (e) => {
      if (e.target.classList.contains("brand-link")) {
        const brand = e.target.dataset.brand;
        window.location.href = COMPRAS_IS_ENGLISH
          ? `/pages_us/brands_us.html?brand=${encodeURIComponent(brand)}`
          : `/pages/brands.html?brand=${encodeURIComponent(brand)}`;
      }
    });
  }
}

function setupMobileMenu() {
  const menuToggle = document.getElementById("menuToggle");
  if (menuToggle?.dataset.menuInit) return;

  document.querySelectorAll(".dropdown > .nav-item").forEach(button => {
    button.addEventListener("click", function () {
      if (window.innerWidth <= 768) {
        const dropdown = this.nextElementSibling;
        dropdown.classList.toggle("mobile-open");
      }
    });
  });

  document.querySelectorAll(".category-item > span").forEach(category => {
    category.addEventListener("click", function () {
      if (window.innerWidth <= 768) {
        const sub = this.nextElementSibling;
        category.classList.toggle("active");
        sub.classList.toggle("mobile-open");
      }
    });
  });
}

function setupCategoryDropdown() {
  const categoryItems = document.querySelectorAll(".category-item > span");

  categoryItems.forEach((item) => {
    item.addEventListener("click", function (e) {
      e.stopPropagation();
      const parentItem = this.parentElement;

      document.querySelectorAll(".category-item").forEach((otherItem) => {
        if (otherItem !== parentItem) {
          otherItem.classList.remove("active");
        }
      });

      parentItem.classList.toggle("active");
    });
  });

  const subcategoryItems = document.querySelectorAll(".subcategory-list li");

  subcategoryItems.forEach((item) => {
    item.addEventListener("click", function (e) {
      e.stopPropagation();
      console.log("[v0] Subcategory clicked:", this.textContent);
    });
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".dropdown")) {
      document.querySelectorAll(".category-item").forEach((item) => {
        item.classList.remove("active");
      });
    }
  });
}

function setupTabsPlaceholder() {
  const tabsSection = document.querySelector('.tabs-section');
  if (!tabsSection) return;
  if (document.querySelector('.tabs-placeholder')) return;

  const placeholder = document.createElement('div');
  placeholder.classList.add('tabs-placeholder');
  tabsSection.parentNode.insertBefore(placeholder, tabsSection);
}

function toggleTable(element) {
  const icon = element.querySelector('.toggle-icon');
  const content = element.nextElementSibling;
  if (content.style.display === 'none' || content.style.display === '') {
    content.style.display = 'block';
    icon.textContent = '▼';
    element.classList.remove('collapsed');
    element.classList.add('expanded');
  } else {
    content.style.display = 'none';
    icon.textContent = '▶';
    element.classList.remove('expanded');
    element.classList.add('collapsed');
  }
  // Si la tabla tiene panel de filtros, se esconde / muestra junto con ella
  const section = element.closest('.catalog-table-section');
  if (section && section._filterBoard) syncFilterBoardVisibility(section._filterBoard);
}

function findCatalogColumnIndex(columns, pattern) {
  return (Array.isArray(columns) ? columns : []).findIndex((column) =>
    pattern.test(normalizar(column))
  );
}

function isGeneratorCatalogTable(tabla) {
  const columns = Array.isArray(tabla?.columnas) ? tabla.columnas : [];
  const rows = Array.isArray(tabla?.filas) ? tabla.filas : [];
  if (columns.length < 5 || rows.length < 6) return false;
  const joined = columns.map((column) => normalizar(column)).join(" ");
  const hasModel = /genset|modelo/.test(joined) && isModelColumn(columns[0]);
  const hasPower = /esp|standby|prp|prime|\bkva\b/.test(joined);
  return hasModel && hasPower;
}

function isTruthyFlag(value) {
  if (value === true || value === 1) return true;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    return normalized === "true" || normalized === "1" || normalized === "si" || normalized === "sí" || normalized === "yes" || normalized === "on";
  }
  return false;
}

function tablaWantsCatalogFilters(tabla) {
  if (!tabla) return false;
  if (isTruthyFlag(tabla.filtros) || isTruthyFlag(tabla.filtrable)) return true;
  if (isTruthyFlag(tabla.filters) || isTruthyFlag(tabla.filterable)) return true;
  if (tabla.filtros && typeof tabla.filtros === "object" && !Array.isArray(tabla.filtros)) {
    if (tabla.filtros.activo === false || tabla.filtros.active === false) return false;
    return (
      isTruthyFlag(tabla.filtros.activo) ||
      isTruthyFlag(tabla.filtros.active) ||
      Object.keys(tabla.filtros).length > 0
    );
  }
  return isGeneratorCatalogTable(tabla);
}

function shouldEnableTableFilters() {
  return false;
}

function getTableFilterConfig(tabla) {
  const raw = tabla && tabla.filtros;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) return raw;
  return {};
}

function parseNumericCell(value) {
  if (value == null || value === "") return NaN;
  const cleaned = String(value).replace(/,/g, "").trim();
  if (!isPureNumericValue(cleaned)) return NaN;
  const match = cleaned.match(/-?\d+(?:\.\d+)?/);
  return match ? parseFloat(match[0]) : NaN;
}

function isPureNumericValue(value) {
  const cleaned = String(value == null ? "" : value).replace(/,/g, "").trim();
  if (!cleaned) return false;
  // Solo número puro
  if (/^-?\d+(?:\.\d+)?$/.test(cleaned)) return true;
  // Número + unidad opcional (sin letras mezcladas tipo códigos YBBP-3551-2)
  return /^-?\d+(?:\.\d+)?\s*(?:kw|kv|v|a|rpm|kg|%|w|hz|nm|mm|cm|m|hp|vac|vdc|n·m|n\.m)?$/i.test(
    cleaned
  );
}

function looksLikeCodeOrTextColumn(columnName) {
  return /model|modelo|sku|code|codigo|c[oó]digo|name|nombre|series|serie|ref|referencia|part|descripci[oó]n/i.test(
    String(columnName || "")
  );
}

function looksLikeCategoryColumn(columnName) {
  return /voltage|tensi[oó]n|voltaje|poles?|polos?|frame|carcasa|cooling|enfriamiento|protection|protecci[oó]n/i.test(
    String(columnName || "")
  );
}

function normalizeFilterText(value) {
  return String(value == null ? "" : value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function analyzeTableColumns(tabla) {
  const columns = Array.isArray(tabla.columnas) ? tabla.columnas : [];
  const rows = Array.isArray(tabla.filas) ? tabla.filas : [];
  const config = getTableFilterConfig(tabla);
  const columnConfig = config.columnas || config.columns || {};

  return columns.map((columnName, columnIndex) => {
    const values = rows
      .map((row) => String((row && row[columnIndex]) ?? "").trim())
      .filter(Boolean);
    const unique = [...new Set(values)].sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })
    );

    const pureNumericValues = values.filter((value) => isPureNumericValue(value));
    const mostlyPureNumeric =
      values.length > 0 &&
      pureNumericValues.length >= Math.ceil(values.length * 0.85);
    const numericValues = pureNumericValues
      .map((value) => parseNumericCell(value))
      .filter((num) => !Number.isNaN(num));

    if (isDatasheetColumn(columnName)) {
      return { columnName, columnIndex, type: "none", unique: [] };
    }

    const explicit = columnConfig[columnName];
    if (explicit === false || explicit === "none") {
      return { columnName, columnIndex, type: "none", unique };
    }
    if (explicit === "select" || explicit === "dropdown") {
      return { columnName, columnIndex, type: "select", unique };
    }
    if (explicit === "range" || explicit === "minmax" || explicit === "min-max") {
      return { columnName, columnIndex, type: "range", unique, numericValues };
    }
    if (explicit === "text" || explicit === "search" || explicit === "string") {
      return { columnName, columnIndex, type: "text", unique };
    }

    // Códigos / modelos: nunca rango numérico
    if (looksLikeCodeOrTextColumn(columnName)) {
      if (unique.length >= 2 && unique.length <= 40) {
        return { columnName, columnIndex, type: "select", unique };
      }
      return { columnName, columnIndex, type: "text", unique };
    }

    // Categorías cortas (Voltage, Poles…): dropdown
    if (looksLikeCategoryColumn(columnName) && unique.length >= 2 && unique.length <= 40) {
      return { columnName, columnIndex, type: "select", unique };
    }

    // Solo rango si son números reales (no "YBBP-3551-2")
    if (mostlyPureNumeric && unique.length >= 4) {
      return { columnName, columnIndex, type: "range", unique, numericValues };
    }

    // Pocos valores distintos → dropdown (texto o categorías)
    if (unique.length >= 2 && unique.length <= 30) {
      return { columnName, columnIndex, type: "select", unique };
    }

    // Muchos valores de texto → campo de letras
    if (!mostlyPureNumeric && unique.length > 30) {
      return { columnName, columnIndex, type: "text", unique };
    }

    return { columnName, columnIndex, type: "none", unique };
  });
}

function buildSearchPlaceholder(tabla, columnAnalysis) {
  const config = getTableFilterConfig(tabla);
  const explicit = config.busqueda || config.search || config.searchColumns;
  if (Array.isArray(explicit) && explicit.length) {
    return COMPRAS_IS_ENGLISH
      ? `Search ${explicit.join(", ").toLowerCase()}...`
      : `Buscar ${explicit.join(", ").toLowerCase()}...`;
  }

  const searchable = columnAnalysis
    .filter((col) => col.type === "none" || col.type === "select" || col.type === "text")
    .map((col) => col.columnName)
    .slice(0, 4);

  if (!searchable.length) {
    return COMPRAS_IS_ENGLISH ? "Search table..." : "Buscar en la tabla...";
  }

  return COMPRAS_IS_ENGLISH
    ? `Search ${searchable.join(", ").toLowerCase()}...`
    : `Buscar ${searchable.join(", ").toLowerCase()}...`;
}

function buildTableFilterToolbar(tabla, columnAnalysis) {
  const config = getTableFilterConfig(tabla);
  const toolbar = document.createElement("div");
  toolbar.className = "table-filters-toolbar";

  const topRow = document.createElement("div");
  topRow.className = "table-filters-top";

  if (config.busqueda !== false && config.search !== false) {
    const searchWrap = document.createElement("div");
    searchWrap.className = "table-filters-search";
    searchWrap.innerHTML =
      `<span class="table-filter-search-icon" aria-hidden="true">` +
      `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">` +
      `<circle cx="11" cy="11" r="7"></circle><path d="m20 20-4-4"></path></svg></span>`;
    const searchInput = document.createElement("input");
    searchInput.type = "search";
    searchInput.className = "table-filter-search";
    searchInput.placeholder = buildSearchPlaceholder(tabla, columnAnalysis);
    searchInput.setAttribute("aria-label", COMPRAS_IS_ENGLISH ? "Search table" : "Buscar en la tabla");
    searchWrap.appendChild(searchInput);
    topRow.appendChild(searchWrap);
  }

  const clearBtn = document.createElement("button");
  clearBtn.type = "button";
  clearBtn.className = "table-filters-clear";
  clearBtn.textContent = COMPRAS_IS_ENGLISH ? "Clear filters" : "Limpiar filtros";
  topRow.appendChild(clearBtn);
  toolbar.appendChild(topRow);

  const controls = document.createElement("div");
  controls.className = "table-filters-controls";

  columnAnalysis.forEach((col) => {
    if (col.type === "select") {
      const field = document.createElement("div");
      field.className = "table-filter-field";
      const label = document.createElement("label");
      label.textContent = col.columnName;
      const select = document.createElement("select");
      select.className = "table-filter-select";
      select.dataset.columnIndex = String(col.columnIndex);
      select.innerHTML =
        `<option value="">${COMPRAS_IS_ENGLISH ? "All" : "Todos"}</option>` +
        col.unique.map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join("");
      field.appendChild(label);
      field.appendChild(select);
      controls.appendChild(field);
      return;
    }

    if (col.type === "text") {
      const field = document.createElement("div");
      field.className = "table-filter-field table-filter-field--text";
      const label = document.createElement("label");
      label.textContent = col.columnName;
      const textInput = document.createElement("input");
      textInput.type = "text";
      textInput.className = "table-filter-text-input";
      textInput.dataset.columnIndex = String(col.columnIndex);
      textInput.placeholder = COMPRAS_IS_ENGLISH
        ? `Type ${col.columnName.toLowerCase()}...`
        : `Escribir ${col.columnName.toLowerCase()}...`;
      textInput.setAttribute(
        "aria-label",
        `${col.columnName} ${COMPRAS_IS_ENGLISH ? "text filter" : "filtro de texto"}`
      );
      textInput.autocomplete = "off";
      field.appendChild(label);
      field.appendChild(textInput);
      controls.appendChild(field);
      return;
    }

    if (col.type === "range") {
      const field = document.createElement("div");
      field.className = "table-filter-field table-filter-field--range";
      const label = document.createElement("label");
      label.textContent = col.columnName;
      const rangeWrap = document.createElement("div");
      rangeWrap.className = "table-filter-range";

      const minInput = document.createElement("input");
      minInput.type = "number";
      minInput.className = "table-filter-range-input";
      minInput.dataset.columnIndex = String(col.columnIndex);
      minInput.dataset.rangeBound = "min";
      minInput.placeholder = COMPRAS_IS_ENGLISH ? "Min" : "Mín";
      minInput.setAttribute("aria-label", `${col.columnName} ${COMPRAS_IS_ENGLISH ? "minimum" : "mínimo"}`);

      const maxInput = document.createElement("input");
      maxInput.type = "number";
      maxInput.className = "table-filter-range-input";
      maxInput.dataset.columnIndex = String(col.columnIndex);
      maxInput.dataset.rangeBound = "max";
      maxInput.placeholder = COMPRAS_IS_ENGLISH ? "Max" : "Máx";
      maxInput.setAttribute("aria-label", `${col.columnName} ${COMPRAS_IS_ENGLISH ? "maximum" : "máximo"}`);

      rangeWrap.appendChild(minInput);
      rangeWrap.appendChild(maxInput);
      field.appendChild(label);
      field.appendChild(rangeWrap);
      controls.appendChild(field);
    }
  });

  if (controls.childElementCount) toolbar.appendChild(controls);

  const footer = document.createElement("div");
  footer.className = "table-filters-footer";
  const count = document.createElement("p");
  count.className = "table-filters-count";
  footer.appendChild(count);
  toolbar.appendChild(footer);

  return toolbar;
}

function isModelColumn(columnName) {
  return /\bmodel(o|os)?s?\b/i.test(String(columnName || "").trim());
}

function isBadgeColumn(columnName) {
  return /voltage|tensi[oó]n|voltaje|poles|polos/i.test(String(columnName || ""));
}

function isDatasheetColumn(columnName) {
  return /datasheet|data\s*sheet|hoja\s*de\s*datos|ficha\s*t[eé]cnica/i.test(
    String(columnName || "").trim()
  );
}

function extractTableLinkUrl(value) {
  const text = String(value == null ? "" : value).trim();
  if (!text) return "";
  const markdown = text.match(/\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/i);
  if (markdown) return markdown[1];
  const href = text.match(/href\s*=\s*["'](https?:\/\/[^"']+|\/[^"']+)["']/i);
  if (href) return href[1];
  const absolute = text.match(/https?:\/\/[^\s"'<>]+/i);
  if (absolute) return absolute[0].replace(/[),.;]+$/, "");
  if (/^www\./i.test(text)) return `https://${text}`;
  if (/^\/\/[^\s"'<>]+/i.test(text)) return `https:${text}`;
  if (/^\/[^\s"'<>]+\.(pdf|docx?|xlsx?|zip)(?:\?[^\s"'<>]*)?$/i.test(text)) return text;
  return "";
}

function buildDatasheetLink(value) {
  const url = extractTableLinkUrl(value);
  const label = COMPRAS_IS_ENGLISH ? "View datasheet" : "Ver datasheet";
  if (!url) {
    const span = document.createElement("span");
    span.className = "table-datasheet-btn table-datasheet-btn--disabled";
    span.textContent = COMPRAS_IS_ENGLISH ? "Unavailable" : "No disponible";
    return span;
  }
  const link = document.createElement("a");
  link.className = "table-datasheet-btn";
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = label;
  return link;
}

function applyTableFilters(tableSection, tabla) {
  const tbody = tableSection.querySelector("tbody");
  const toolbar = tableSection.querySelector(".table-filters-toolbar");
  if (!tbody || !toolbar) return;

  const rows = tbody.querySelectorAll("tr");
  const searchInput = toolbar.querySelector(".table-filter-search");
  const selects = toolbar.querySelectorAll(".table-filter-select");
  const textInputs = toolbar.querySelectorAll(".table-filter-text-input");
  const rangeInputs = toolbar.querySelectorAll(".table-filter-range-input");
  const countEl = toolbar.querySelector(".table-filters-count");
  const total = rows.length;

  const searchTerm = normalizeFilterText(searchInput ? searchInput.value : "");
  const selectFilters = {};
  selects.forEach((select) => {
    const index = Number(select.dataset.columnIndex);
    if (!Number.isNaN(index) && select.value) {
      selectFilters[index] = normalizeFilterText(select.value);
    }
  });

  const textFilters = {};
  textInputs.forEach((input) => {
    const index = Number(input.dataset.columnIndex);
    const term = normalizeFilterText(input.value);
    if (!Number.isNaN(index) && term) {
      textFilters[index] = term;
    }
  });

  const rangeFilters = {};
  rangeInputs.forEach((input) => {
    const index = Number(input.dataset.columnIndex);
    if (Number.isNaN(index)) return;
    if (!rangeFilters[index]) rangeFilters[index] = { min: NaN, max: NaN };
    const value = parseFloat(input.value);
    if (Number.isNaN(value)) return;
    if (input.dataset.rangeBound === "min") rangeFilters[index].min = value;
    if (input.dataset.rangeBound === "max") rangeFilters[index].max = value;
  });

  let visible = 0;
  rows.forEach((row) => {
    const cells = row.querySelectorAll("td");
    let show = true;

    if (searchTerm) {
      const rowText = normalizeFilterText(
        Array.from(row.querySelectorAll("td[data-col-index]"))
          .map((cell) => cell.textContent)
          .join(" ")
      );
      if (!rowText.includes(searchTerm)) show = false;
    }

    Object.entries(selectFilters).forEach(([index, expected]) => {
      const cell = row.querySelector(`td[data-col-index="${index}"]`);
      if (!cell || normalizeFilterText(cell.textContent) !== expected) show = false;
    });

    Object.entries(textFilters).forEach(([index, term]) => {
      const cell = row.querySelector(`td[data-col-index="${index}"]`);
      if (!cell || !normalizeFilterText(cell.textContent).includes(term)) show = false;
    });

    Object.entries(rangeFilters).forEach(([index, bounds]) => {
      const cell = row.querySelector(`td[data-col-index="${index}"]`);
      const numeric = parseNumericCell(cell ? cell.textContent : "");
      if (Number.isNaN(numeric)) {
        show = false;
        return;
      }
      if (!Number.isNaN(bounds.min) && numeric < bounds.min) show = false;
      if (!Number.isNaN(bounds.max) && numeric > bounds.max) show = false;
    });

    row.hidden = !show;
    if (show) visible += 1;
  });

  if (countEl) {
    countEl.innerHTML = COMPRAS_IS_ENGLISH
      ? `<strong>${visible}</strong> of ${total} rows`
      : `<strong>${visible}</strong> de ${total} filas`;
    countEl.classList.toggle("is-filtered", visible !== total);
  }
}

function bindTableFilters(tableSection, tabla) {
  const toolbar = tableSection.querySelector(".table-filters-toolbar");
  if (!toolbar) return;

  const run = () => applyTableFilters(tableSection, tabla);
  toolbar.querySelectorAll("input, select").forEach((control) => {
    const eventName = control.tagName === "SELECT" ? "change" : "input";
    control.addEventListener(eventName, run);
  });

  const clearBtn = toolbar.querySelector(".table-filters-clear");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      toolbar.querySelectorAll("input").forEach((input) => {
        input.value = "";
      });
      toolbar.querySelectorAll("select").forEach((select) => {
        select.selectedIndex = 0;
      });
      run();
    });
  }

  run();
}

function csvEscapeCell(value) {
  const text = String(value == null ? "" : value).replace(/"/g, '""').trim();
  return /[",\n\r]/.test(text) ? `"${text}"` : text;
}

function collectCatalogExportHeaders(table) {
  const headers = [];
  const top = table.querySelectorAll("thead tr:first-child th");
  const subs = table.querySelectorAll("thead tr:nth-child(2) th");
  let subIndex = 0;
  top.forEach((th) => {
    if (th.classList.contains("table-action-col")) return;
    const label = String(th.textContent || "").replace(/\s+/g, " ").trim();
    const span = Number(th.colSpan || 1);
    if (span > 1) {
      for (let i = 0; i < span; i += 1) {
        const subLabel = String(subs[subIndex]?.textContent || "").replace(/\s+/g, " ").trim();
        subIndex += 1;
        headers.push([label, subLabel].filter(Boolean).join(" · "));
      }
      return;
    }
    headers.push(label);
  });
  return headers;
}

function exportCatalogFilterResults(sections) {
  const includeHz = sections.some((section) => section.dataset.hz);
  const lines = [];
  let headers = null;
  let count = 0;
  sections.forEach((section) => {
    if (section.hidden) return;
    const table = section.querySelector("table");
    if (!table) return;
    if (!headers) {
      headers = collectCatalogExportHeaders(table);
      if (includeHz) headers.push("Hz");
      lines.push(headers.map(csvEscapeCell).join(","));
    }
    table.querySelectorAll("tbody tr").forEach((tr) => {
      if (tr.hidden) return;
      const values = Array.from(tr.children)
        .filter((td) => !td.classList.contains("table-row-action") && !td.classList.contains("table-action-col"))
        .map((td) => {
          const chip = td.querySelector(".table-model-chip");
          return String((chip ? chip.textContent : td.textContent) || "").replace(/\s+/g, " ").trim();
        });
      if (includeHz) values.push(section.dataset.hz ? `${section.dataset.hz} Hz` : "");
      lines.push(values.map(csvEscapeCell).join(","));
      count += 1;
    });
  });
  if (!headers) return;
  const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = URL.createObjectURL(blob);
  link.download = COMPRAS_IS_ENGLISH ? `catalog-results-${stamp}.csv` : `resultados-catalogo-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
  return count;
}

function localizeProductTabla(tabla) {
  const localized = localizeProductTablaBase(tabla);
  if (!localized || typeof localized !== "object" || !Array.isArray(localized.filas)) return localized;
  return {
    ...localized,
    filas: localized.filas.map((row) => (Array.isArray(row) ? row.map(stripProductRefLinks) : row)),
  };
}

function localizeProductTablaBase(tabla) {
  if (!tabla || typeof tabla !== "object") return tabla;

  const lang = COMPRAS_IS_ENGLISH;
  const localizeCell = (cell) => resolveLocalizedText(cell, lang);

  const localized = {
    ...tabla,
    titulo: localizeCell(tabla.titulo),
    columnas: Array.isArray(tabla.columnas)
      ? tabla.columnas.map(localizeCell)
      : [],
    filas: Array.isArray(tabla.filas)
      ? tabla.filas.map((row) =>
          Array.isArray(row) ? row.map(localizeCell) : row
        )
      : [],
  };

  // Tablas escritas como "Texto ES / Text EN": mostrar solo el idioma activo.
  if (!isBilingualSlashTable(localized)) return localized;
  const pick = (cell) => (typeof cell === "string" ? splitBilingualText(cell) : cell);
  return {
    ...localized,
    titulo: pick(localized.titulo),
    columnas: localized.columnas.map(pick),
    filas: localized.filas.map((row) => (Array.isArray(row) ? row.map(pick) : row)),
  };
}

// "Texto ES / Text EN" -> parte del idioma activo. Solo separa si ambas partes son
// palabras (no corta códigos como "CO / H2S", "AT-8000-R / AT-8000-T" ni "1 / 2").
function splitBilingualText(text) {
  const s = String(text == null ? "" : text).trim();
  const parts = s.split(" / ");
  if (parts.length < 2) return s;
  const isWords = (p) => /[a-záéíóúñü]/.test(p) && !/^[A-Z][a-z]?\d/.test(p.trim());
  // Con más de un " / " (p. ej. "6.25 / 32.768 kHz" dentro del texto) se elige el corte
  // más equilibrado entre ambas mitades.
  let best = null;
  for (let k = 1; k < parts.length; k += 1) {
    const es = parts.slice(0, k).join(" / ").trim();
    const en = parts.slice(k).join(" / ").trim();
    if (!isWords(es) || !isWords(en)) continue;
    const diff = Math.abs(es.length - en.length);
    if (!best || diff < best.diff) best = { es, en, diff };
  }
  if (!best) return s;
  return COMPRAS_IS_ENGLISH ? best.en : best.es;
}

// La tabla se considera bilingüe si al menos la mitad de sus encabezados (o el título)
// siguen el formato "Texto ES / Text EN". Así no se tocan tablas antiguas en un solo idioma.
function isBilingualSlashTable(tabla) {
  const columns = Array.isArray(tabla && tabla.columnas) ? tabla.columnas : [];
  const textHeaders = columns.filter((c) => typeof c === "string" && /[a-záéíóúñü]{3,}/i.test(c));
  const bilingual = textHeaders.filter((c) => splitBilingualText(c) !== String(c).trim());
  const titleBilingual =
    typeof (tabla && tabla.titulo) === "string" && splitBilingualText(tabla.titulo) !== tabla.titulo.trim();
  if (!textHeaders.length) return titleBilingual;
  return bilingual.length / textHeaders.length >= 0.5;
}

/** Parsea el JSON `tablas` del producto: tablas genéricas + repuestos opcionales. */
function parseProductTablasPayload(raw) {
  let parsed = raw;
  try {
    if (typeof raw === "string") parsed = JSON.parse(raw);
  } catch (_) {
    return { tablas: [], repuestos: null };
  }
  if (!parsed || typeof parsed !== "object") return { tablas: [], repuestos: null };

  let tablas = [];
  if (Array.isArray(parsed.tablas)) tablas = parsed.tablas;
  else if (Array.isArray(parsed) && parsed[0] && Array.isArray(parsed[0].columnas)) tablas = parsed;

  tablas = tablas.map(localizeProductTabla);

  const parentWantsFilters =
    isTruthyFlag(parsed.filtros) ||
    isTruthyFlag(parsed.filtrable) ||
    isTruthyFlag(parsed.filters) ||
    isTruthyFlag(parsed.filterable);

  if (parentWantsFilters) {
    tablas = tablas.map((tabla) => {
      if (!tabla || typeof tabla !== "object") return tabla;
      if (tabla.filtros != null) return tabla;
      if (shouldUseModelSelector(tabla)) return tabla;
      return { ...tabla, filtros: true };
    });
  }

  let repuestos = null;
  if (parsed.repuestos) repuestos = normalizeRepuestosModule(parsed.repuestos);
  else if (parsed.tipo === "repuestos" || parsed.type === "parts") {
    repuestos = normalizeRepuestosModule(parsed);
  } else if (Array.isArray(parsed.parts) && parsed.parts.length) {
    repuestos = normalizeRepuestosModule(parsed);
  }

  return { tablas, repuestos };
}

function normalizeRepuestosModule(data) {
  if (!data) return null;
  const partsRaw = Array.isArray(data)
    ? data
    : Array.isArray(data.parts)
      ? data.parts
      : Array.isArray(data.repuestos)
        ? data.repuestos
        : [];
  if (!partsRaw.length) return null;

  const parts = partsRaw
    .map((p, i) => {
      if (!p || typeof p !== "object") return null;
      const partNo = String(p.part_no || p.partNo || p.codigo || p.sku || "").trim();
      const partName = String(p.part_name || p.partName || p.nombre || p.name || "").trim();
      if (!partNo && !partName) return null;
      return {
        id: String(p.row_id || p.id || `pt-${i + 1}`),
        fig: String(p.fig || p.figure || "").trim(),
        figureTitle: String(p.figure_title || p.figureTitle || p.sistema || p.system || "").trim(),
        image: String(p.image || p.imagen || p.image_url || "").trim(),
        findNo: String(p.find_no || p.findNo || p.ref || "").trim(),
        partNo,
        partName,
        system: String(p.system || p.sistema || p.figure_title || p.figureTitle || "").trim(),
        productRef: String(p.producto || p.product || p.producto_ref || p.product_ref || "").trim(),
      };
    })
    .filter(Boolean);

  if (!parts.length) return null;
  return {
    titulo:
      (data &&
        !Array.isArray(data) &&
        (resolveLocalizedText(data.titulo) || data.title)) ||
      (COMPRAS_IS_ENGLISH ? "Spare parts" : "Repuestos"),
    parts,
  };
}

function resolvePartsImageUrl(src) {
  if (!src) return "";
  const t = String(src).trim();
  if (!t) return "";
  if (/^(https?:)?\/\//i.test(t) || t.startsWith("data:")) return t.startsWith("//") ? `https:${t}` : t;
  if (t.startsWith("/")) return t;
  return `/${t.replace(/^\/*/, "")}`;
}

function setTablasTabVisibility(hasContent) {
  document.querySelectorAll('.tab-button[data-target="tablas"], .sticky-tab-btn[data-target="tablas"]').forEach((btn) => {
    btn.hidden = !hasContent;
  });
  document.querySelectorAll(".js-goto-tablas").forEach((btn) => {
    btn.hidden = !hasContent;
  });
  const section = document.getElementById("tablas");
  if (section) {
    section.hidden = !hasContent;
    if (!hasContent) section.classList.remove("active");
  }
  updateActiveProductTabOnScroll();
}

function buildRepuestosModule(repuestos) {
  const root = document.createElement("section");
  root.className = "ip-parts";
  root.setAttribute("aria-label", COMPRAS_IS_ENGLISH ? "Spare parts" : "Repuestos");

  const parts = repuestos.parts || [];
  const systems = [...new Set(parts.map((p) => p.system || p.figureTitle).filter(Boolean))];
  const figures = [];
  const seenFig = new Set();
  for (const p of parts) {
    const key = p.fig || p.figureTitle || p.image;
    if (!key || seenFig.has(key)) continue;
    seenFig.add(key);
    figures.push({
      key,
      fig: p.fig,
      title: p.figureTitle || p.system || p.fig,
      image: p.image,
    });
  }

  const labels = COMPRAS_IS_ENGLISH
    ? {
        title: repuestos.titulo || "Spare parts",
        search: "Search part no. or name…",
        all: "All systems",
        ref: "Ref",
        partNo: "Part no.",
        name: "Description",
        empty: "No parts match your filters.",
        count: (n) => `${n} parts`,
      }
    : {
        title: repuestos.titulo || "Repuestos",
        search: "Buscar código o nombre…",
        all: "Todos los sistemas",
        ref: "Ref",
        partNo: "N.º parte",
        name: "Descripción",
        empty: "Ningún repuesto coincide con los filtros.",
        count: (n) => `${n} repuestos`,
      };

  root.innerHTML = `
    <header class="ip-parts__head">
      <div>
        <h3 class="ip-parts__title">${escapeHtml(labels.title)}</h3>
        <p class="ip-parts__count" data-ip-count>${escapeHtml(labels.count(parts.length))}</p>
      </div>
      <div class="ip-parts__tools">
        <input type="search" class="ip-parts__search" data-ip-search placeholder="${escapeHtml(labels.search)}" autocomplete="off" />
        <select class="ip-parts__system" data-ip-system aria-label="${escapeHtml(labels.all)}">
          <option value="">${escapeHtml(labels.all)}</option>
          ${systems.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join("")}
        </select>
      </div>
    </header>
    <div class="ip-parts__body">
      <aside class="ip-parts__visual">
        <div class="ip-parts__figure" data-ip-figure>
          <img src="" alt="" data-ip-image hidden />
          <p class="ip-parts__figure-empty" data-ip-figure-empty>${COMPRAS_IS_ENGLISH ? "Select a part to view its figure" : "Selecciona un repuesto para ver la figura"}</p>
        </div>
        <p class="ip-parts__figure-caption" data-ip-caption></p>
        ${
          figures.length > 1
            ? `<div class="ip-parts__figs" data-ip-figs>${figures
                .map(
                  (f, i) =>
                    `<button type="button" class="ip-parts__fig-btn${i === 0 ? " is-active" : ""}" data-fig-key="${escapeHtml(f.key)}" title="${escapeHtml(f.title)}">${escapeHtml(f.fig || String(i + 1))}</button>`
                )
                .join("")}</div>`
            : ""
        }
      </aside>
      <div class="ip-parts__table-wrap">
        <table class="ip-parts__table">
          <thead>
            <tr>
              <th>${escapeHtml(labels.ref)}</th>
              <th>${escapeHtml(labels.partNo)}</th>
              <th>${escapeHtml(labels.name)}</th>
            </tr>
          </thead>
          <tbody data-ip-tbody></tbody>
        </table>
        <p class="ip-parts__empty" data-ip-empty hidden>${escapeHtml(labels.empty)}</p>
      </div>
    </div>
  `;

  const tbody = root.querySelector("[data-ip-tbody]");
  const searchEl = root.querySelector("[data-ip-search]");
  const systemEl = root.querySelector("[data-ip-system]");
  const countEl = root.querySelector("[data-ip-count]");
  const emptyEl = root.querySelector("[data-ip-empty]");
  const imgEl = root.querySelector("[data-ip-image]");
  const captionEl = root.querySelector("[data-ip-caption]");
  const figureEmpty = root.querySelector("[data-ip-figure-empty]");

  function showFigure(partOrFig) {
    const image = resolvePartsImageUrl(partOrFig && partOrFig.image);
    const caption = (partOrFig && (partOrFig.figureTitle || partOrFig.system || partOrFig.title)) || "";
    if (image) {
      imgEl.src = image;
      imgEl.alt = caption || labels.title;
      imgEl.hidden = false;
      if (figureEmpty) figureEmpty.hidden = true;
    } else {
      imgEl.hidden = true;
      imgEl.removeAttribute("src");
      if (figureEmpty) figureEmpty.hidden = false;
    }
    if (captionEl) captionEl.textContent = caption;
    const key = (partOrFig && (partOrFig.fig || partOrFig.figureTitle || partOrFig.key)) || "";
    root.querySelectorAll("[data-fig-key]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-fig-key") === key || btn.getAttribute("data-fig-key") === (partOrFig && partOrFig.key));
    });
  }

  function renderRows() {
    const q = normalizar(searchEl.value || "");
    const sys = systemEl.value || "";
    const filtered = parts.filter((p) => {
      if (sys && p.system !== sys && p.figureTitle !== sys) return false;
      if (!q) return true;
      const blob = normalizar([p.partNo, p.partName, p.findNo, p.system, p.figureTitle].join(" "));
      return blob.includes(q);
    });

    tbody.innerHTML = filtered
      .map(
        (p) => `<tr data-part-id="${escapeHtml(p.id)}" tabindex="0">
          <td>${escapeHtml(p.findNo || "—")}</td>
          <td><code>${escapeHtml(p.partNo || "—")}</code></td>
          <td>${escapeHtml(p.partName || "—")}${
            p.productRef
              ? ` <a class="ip-ref-link ip-ref-link--part" href="#" data-product-ref="${escapeHtml(p.productRef)}">${COMPRAS_IS_ENGLISH ? "View product" : "Ver producto"} →</a>`
              : ""
          }</td>
        </tr>`
      )
      .join("");

    hydrateProductRefLinks(tbody);
    countEl.textContent = labels.count(filtered.length);
    emptyEl.hidden = filtered.length > 0;
    root.querySelector(".ip-parts__table").hidden = filtered.length === 0;

    tbody.querySelectorAll("tr").forEach((tr) => {
      const activate = () => {
        tbody.querySelectorAll("tr").forEach((r) => r.classList.remove("is-active"));
        tr.classList.add("is-active");
        const part = parts.find((p) => p.id === tr.getAttribute("data-part-id"));
        if (part) showFigure(part);
      };
      tr.addEventListener("click", activate);
      tr.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          activate();
        }
      });
    });
  }

  searchEl.addEventListener("input", renderRows);
  systemEl.addEventListener("change", renderRows);
  root.querySelectorAll("[data-fig-key]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const fig = figures.find((f) => f.key === btn.getAttribute("data-fig-key"));
      if (fig) {
        showFigure(fig);
        if (fig.title) systemEl.value = systems.includes(fig.title) ? fig.title : systemEl.value;
        renderRows();
      }
    });
  });

  renderRows();
  if (figures[0]) showFigure(figures[0]);
  else if (parts[0]) showFigure(parts[0]);

  return root;
}

/** Tamaño máximo del ejemplo TEHMA (4 cols × 6 filas) para el selector visual. */
const MODEL_SELECTOR_MAX_COLUMNS = 4;
const MODEL_SELECTOR_MAX_ROWS = 6;

function isComparisonSpecTable(tabla) {
  const columns = Array.isArray(tabla?.columnas) ? tabla.columnas : [];
  if (columns.length < 3) return false;
  const first = normalizar(columns[0] || "");
  const labelLike =
    /caracter|characteristic|feature|parametro|parameter|propiedad|property|descripcion|description|modelo|model|item|dato/.test(
      first
    );
  if (labelLike) return true;
  const modelish = columns.slice(1).filter((c) => {
    const t = String(c || "").trim();
    return t.length > 0 && t.length <= 24 && /[A-Za-z0-9]/.test(t);
  });
  return modelish.length >= 2;
}

function shouldUseModelSelector(tabla) {
  if (!isComparisonSpecTable(tabla)) return false;
  const columns = Array.isArray(tabla?.columnas) ? tabla.columnas : [];
  const rows = Array.isArray(tabla?.filas) ? tabla.filas : [];
  // Tablas compactas (ejemplo TEHMA): 3–4 columnas y hasta 6 filas
  if (columns.length < 3 || columns.length > MODEL_SELECTOR_MAX_COLUMNS) return false;
  if (!rows.length || rows.length > MODEL_SELECTOR_MAX_ROWS) return false;
  // Los catálogos grandes de generadores siguen con la tabla actual
  if (isGeneratorCatalogTable(tabla)) return false;
  return true;
}

function shortMetricLabel(label) {
  const key = normalizar(label || "");
  if (/fuerza|force|demolic/.test(key)) return COMPRAS_IS_ENGLISH ? "Force" : "Fuerza";
  if (/diametro|diameter|orificio|hole/.test(key)) return COMPRAS_IS_ENGLISH ? "Diameter" : "Diámetro";
  if (/profundidad|depth/.test(key)) return COMPRAS_IS_ENGLISH ? "Depth" : "Profundidad";
  if (/separacion|spacing|cu[nñ]a|wedge/.test(key)) return COMPRAS_IS_ENGLISH ? "Spacing" : "Separación";
  if (/peso|weight/.test(key)) return COMPRAS_IS_ENGLISH ? "Weight" : "Peso";
  if (/dimension|size/.test(key)) return COMPRAS_IS_ENGLISH ? "Dimensions" : "Dimensiones";
  const clean = String(label || "").trim();
  return clean.length > 18 ? `${clean.slice(0, 16)}…` : clean || "—";
}

function metricPriority(label) {
  const key = normalizar(label || "");
  if (/fuerza|force|demolic/.test(key)) return 1;
  if (/diametro|diameter|orificio|hole/.test(key)) return 2;
  if (/profundidad|depth/.test(key)) return 3;
  if (/separacion|spacing|cu[nñ]a|wedge/.test(key)) return 4;
  if (/peso|weight/.test(key)) return 5;
  if (/dimension|size/.test(key)) return 6;
  return 50;
}

function buildModelSubtitle(specs) {
  const byKey = (re) => specs.find((s) => re.test(normalizar(s.label)))?.value || "";
  const force = byKey(/fuerza|force|demolic/);
  const hole = byKey(/diametro|diameter|orificio|hole/);
  const depth = byKey(/profundidad|depth/);
  if (hole && force) {
    return COMPRAS_IS_ENGLISH
      ? `${force} / hole ${hole}`
      : `${force} / orificio ${hole}`;
  }
  if (hole) {
    return COMPRAS_IS_ENGLISH ? `Hole ${hole}` : `Orificio ${hole}`;
  }
  if (depth && force) {
    return COMPRAS_IS_ENGLISH
      ? `${force} / depth ${depth}`
      : `${force} / profundidad ${depth}`;
  }
  return specs
    .slice(0, 2)
    .map((s) => s.value)
    .filter(Boolean)
    .join(" · ");
}

function parseComparisonModels(tabla) {
  const columns = Array.isArray(tabla?.columnas) ? tabla.columnas : [];
  const rows = Array.isArray(tabla?.filas) ? tabla.filas : [];
  const modelNames = columns.slice(1).map((c) => String(c || "").trim()).filter(Boolean);
  return modelNames.map((name, modelIndex) => {
    const specs = rows
      .map((fila) => {
        if (!Array.isArray(fila) || !fila.length) return null;
        const label = String(fila[0] ?? "").trim();
        const value = String(fila[modelIndex + 1] ?? "").trim();
        if (!label && !value) return null;
        return { label, value };
      })
      .filter(Boolean);
    const ranked = [...specs].sort((a, b) => metricPriority(a.label) - metricPriority(b.label));
    const primary = ranked.slice(0, 4);
    const secondary = ranked.slice(4);
    return {
      id: `model-${modelIndex}`,
      name,
      subtitle: buildModelSubtitle(specs),
      specs,
      primary,
      secondary,
    };
  });
}

function findModelColumnIndex(columns) {
  return (Array.isArray(columns) ? columns : []).findIndex((col) =>
    /\bmodel(o|os)?s?\b/i.test(String(col || "").trim())
  );
}

function getComprasCartUrl() {
  return COMPRAS_IS_ENGLISH ? "/pages_us/carrito_us.html" : "/pages/carrito.html";
}

function showCartAddedDock() {
  const cart = JSON.parse(sessionStorage.getItem("cartItems") || "[]");
  if (!cart.length) return;

  const labels = COMPRAS_IS_ENGLISH
    ? {
        title: "Added to cart",
        go: "Go to cart",
        close: "Close",
        qty: "Qty",
      }
    : {
        title: "Añadidos al carrito",
        go: "Ir al carrito",
        close: "Cerrar",
        qty: "Cant.",
      };

  let dock = document.getElementById("cartAddedDock");
  if (!dock) {
    dock = document.createElement("aside");
    dock.id = "cartAddedDock";
    dock.className = "cart-added-dock";
    dock.setAttribute("role", "status");
    document.body.appendChild(dock);
  }

  const totalQty = cart.reduce((acc, item) => acc + (Number(item.quantity) || 0), 0);
  const preview = cart.slice(-4).reverse();

  dock.innerHTML =
    `<div class="cart-added-dock__head">` +
    `<strong>${escapeHtml(labels.title)}</strong>` +
    `<span class="cart-added-dock__count">${totalQty}</span>` +
    `<button type="button" class="cart-added-dock__close" aria-label="${escapeHtml(labels.close)}">×</button>` +
    `</div>` +
    `<ul class="cart-added-dock__list">` +
    preview
      .map((item) => {
        const img = escapeHtml(item.image || "/img/no-image.png");
        const name = escapeHtml(item.name || item.partNumber || "");
        const ref = escapeHtml(item.partNumber || item.modelo || "");
        const qty = Number(item.quantity) || 1;
        return (
          `<li>` +
          `<img src="${img}" alt="">` +
          `<span><b>${name}</b><small>${ref} · ${labels.qty} ${qty}</small></span>` +
          `</li>`
        );
      })
      .join("") +
    `</ul>` +
    `<a class="cart-added-dock__go" href="${getComprasCartUrl()}">${escapeHtml(labels.go)}</a>`;

  dock.querySelector(".cart-added-dock__close").addEventListener("click", () => {
    dock.remove();
  });

  dock.classList.remove("is-pulse");
  void dock.offsetWidth;
  dock.classList.add("is-pulse");
}

function addTableModelToCart(model, qty = 1) {
  const code = String(model || "").trim();
  if (!code) return;
  const amount = Math.max(1, Number(qty) || 1);

  const selectedProduct = JSON.parse(localStorage.getItem("selectedProduct") || "null");
  if (!selectedProduct) return;

  const baseName = productDisplayName(selectedProduct) || (COMPRAS_IS_ENGLISH ? "Product" : "Producto");
  const item = {
    id: `${selectedProduct.item_id || selectedProduct.id || "item"}::${code}`,
    name: `${baseName} — ${code}`,
    partNumber: code,
    brand: selectedProduct.cf_marca || selectedProduct.brand || "",
    image: getImageUrl(selectedProduct) || "/img/no-image.png",
    quantity: amount,
    categoria: selectedProduct.cf_categoria || selectedProduct.categoria || "",
    modelo: code,
  };

  const cart = JSON.parse(sessionStorage.getItem("cartItems") || "[]");
  const existing = cart.find(
    (entry) => String(entry.id) === String(item.id) && entry.partNumber === item.partNumber
  );
  if (existing) existing.quantity += amount;
  else cart.push(item);
  sessionStorage.setItem("cartItems", JSON.stringify(cart));
  updateCartCount();
  showCartAddedDock();
}

function buildAddModelButton(model) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "table-add-model-btn";
  btn.dataset.model = String(model || "").trim();
  btn.innerHTML = `<span aria-hidden="true">+</span> ${COMPRAS_IS_ENGLISH ? "Add" : "Añadir"}`;
  return btn;
}

function buildQuoteControls(model) {
  const wrap = document.createElement("div");
  wrap.className = "table-quote-controls";
  const qty = document.createElement("input");
  qty.type = "number";
  qty.min = "1";
  qty.value = "1";
  qty.className = "table-qty-input";
  qty.setAttribute("aria-label", COMPRAS_IS_ENGLISH ? "Quantity" : "Cantidad");
  wrap.appendChild(qty);
  wrap.appendChild(buildAddModelButton(model));
  return wrap;
}

function detectPowerColumnPair(first, second) {
  if (first == null || second == null) return null;
  const a = normalizar(first);
  const b = normalizar(second);
  if (!a || !b) return null;
  const isEsp = /esp|standby|emergencia/.test(a);
  const isPrp = /prp|prime|principal/.test(a);
  const aKva = /kva/.test(a);
  const bKw = /kw/.test(b) && !/kva/.test(b);
  if (isEsp && aKva && /esp|standby|emergencia/.test(b) && bKw) {
    return { group: "ESP", subs: ["kVA", "kW"] };
  }
  if (isPrp && aKva && /prp|prime|principal/.test(b) && bKw) {
    return { group: "PRP", subs: ["kVA", "kW"] };
  }
  return null;
}

function groupCatalogColumns(columns) {
  const groups = [];
  let i = 0;
  while (i < columns.length) {
    const pair = detectPowerColumnPair(columns[i], columns[i + 1]);
    if (pair) {
      groups.push({
        type: "group",
        label: pair.group,
        indexes: [i, i + 1],
        subs: pair.subs,
      });
      i += 2;
      continue;
    }
    groups.push({
      type: "single",
      label: columns[i],
      indexes: [i],
    });
    i += 1;
  }
  return groups;
}

function catalogColumnPresentation(name) {
  const key = normalizar(name);
  if (/fuel|consumo/.test(key)) {
    return { text: String(name || ""), icon: "" };
  }
  if (/open|abiert/.test(key) && /l\s*\*|mm|ancho/.test(key)) {
    return { text: "L×W×H (mm)", icon: "fa-cube" };
  }
  if (/(sound|insonor|cabin|sound-proof)/.test(key) && /l\s*\*|mm|ancho/.test(key)) {
    return { text: "L×W×H (mm)", icon: "fa-cubes" };
  }
  return { text: String(name || ""), icon: "" };
}

function parseCatalogTableMeta(tabla) {
  const title = String(tabla?.titulo || "").trim();
  const hzMatch = title.match(/(\d+)\s*Hz/i);
  const hz = hzMatch ? hzMatch[1] : "";
  const isThree = /trifas|three\s*phase|\b400\s*v\b|220\s*\/\s*440/i.test(title);
  const diesel = /diesel|di[eé]sel/i.test(title);
  const rows = Array.isArray(tabla?.filas) ? tabla.filas.length : 0;
  let product = null;
  try {
    product = JSON.parse(localStorage.getItem("selectedProduct") || "null");
  } catch (_) {
    product = null;
  }
  const brand = String(product?.cf_marca || product?.brand || "").trim();
  const isGenerator = !!(hz || diesel || /generador|generator|genset/i.test(title));
  const eyebrow = isGenerator
    ? COMPRAS_IS_ENGLISH
      ? `${diesel ? "Diesel Generator" : "Generator"}${isThree ? " | Three Phase" : ""}`
      : `${diesel ? "Generador diésel" : "Generador"}${isThree ? " | Trifásico" : ""}`
    : "";
  return { title, hz, isThree, brand: isGenerator ? brand : "", rows, eyebrow };
}

function hideProductDescriptionTab() {
  document
    .querySelectorAll('.tab-button[data-target="description"], .sticky-tab-btn[data-target="description"]')
    .forEach((btn) => {
      btn.hidden = true;
      btn.classList.remove("active");
    });

  const section = document.getElementById("description");
  if (section) {
    section.hidden = true;
    section.classList.remove("active");
  }

  const hasActive = document.querySelector(".tabs-header .tab-button.active:not([hidden])");
  if (hasActive) return;

  const nextBtn = document.querySelector(".tabs-header .tab-button[data-target]:not([hidden])");
  const target = nextBtn && nextBtn.dataset.target;
  const nextSection = target ? document.getElementById(target) : null;
  if (nextBtn && nextSection) {
    nextSection.hidden = false;
    nextSection.classList.add("active");
    nextBtn.classList.add("active");
    document
      .querySelectorAll(`.sticky-tab-btn[data-target="${target}"]`)
      .forEach((btn) => btn.classList.add("active"));
  }
}

function buildModelSelectorModule(tabla) {
  const models = parseComparisonModels(tabla);
  if (!models.length) return null;

  const labels = COMPRAS_IS_ENGLISH
    ? {
        tag: "Technical selector",
        title: "Choose the model by application",
        lead: "Interactive comparator so sales, engineering and purchasing can quickly see which configuration fits.",
        empty: "No specifications available for this model.",
      }
    : {
        tag: "Selector técnico",
        title: "Elige el modelo por aplicación",
        lead: "Comparador navegable para que ventas, ingeniería y compras entiendan rápido cuál configuración aplica.",
        empty: "Sin especificaciones para este modelo.",
      };

  const root = document.createElement("section");
  root.className = "ip-model-selector";
  root.setAttribute("aria-label", labels.title);

  root.innerHTML = `
    <header class="ip-model-selector__head">
      <div class="ip-model-selector__tag">${escapeHtml(labels.tag)}</div>
      <h3 class="ip-model-selector__title">${escapeHtml(labels.title)}</h3>
      <p class="ip-model-selector__lead">${escapeHtml(labels.lead)}</p>
    </header>
    <div class="ip-model-selector__grid">
      <div class="ip-model-selector__list" data-ip-models>
        ${models
          .map(
            (m, i) =>
              `<button type="button" class="ip-model-btn${i === 0 ? " is-active" : ""}" data-model-id="${escapeHtml(m.id)}">` +
              `${escapeHtml(m.name)}` +
              `<span>${escapeHtml(m.subtitle || "")}</span>` +
              `</button>`
          )
          .join("")}
      </div>
      <div class="ip-model-panel" data-ip-panel></div>
    </div>
  `;

  const panel = root.querySelector("[data-ip-panel]");

  function renderModel(model) {
    if (!model) {
      panel.innerHTML = `<p class="ip-model-panel__desc">${escapeHtml(labels.empty)}</p>`;
      return;
    }
    const metrics = (model.primary || [])
      .map(
        (s) =>
          `<div class="ip-model-metric"><span>${escapeHtml(shortMetricLabel(s.label))}</span>` +
          `<strong>${productRefHtml(s.value || "—")}</strong></div>`
      )
      .join("");
    const fits = (model.secondary || [])
      .map(
        (s) =>
          `<div class="ip-model-fit"><b>${escapeHtml(s.label || "")}</b>${productRefHtml(s.value || "—")}</div>`
      )
      .join("");

    panel.innerHTML =
      `<h4 class="ip-model-panel__name">${escapeHtml(model.name)}</h4>` +
      (model.subtitle
        ? `<p class="ip-model-panel__desc">${escapeHtml(model.subtitle)}</p>`
        : "") +
      `<div class="ip-model-metrics">${metrics || `<p class="ip-model-panel__desc">${escapeHtml(labels.empty)}</p>`}</div>` +
      (fits ? `<div class="ip-model-fits">${fits}</div>` : "") +
      `<button type="button" class="table-add-model-btn table-add-model-btn--panel" data-model="${escapeHtml(model.name)}">${
        COMPRAS_IS_ENGLISH ? "Add this model" : "Añadir este modelo"
      }</button>`;
    hydrateProductRefLinks(panel);
  }

  root.querySelectorAll("[data-model-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      root.querySelectorAll(".ip-model-btn").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      const model = models.find((m) => m.id === btn.getAttribute("data-model-id"));
      renderModel(model);
    });
  });

  root.addEventListener("click", (event) => {
    const addBtn = event.target.closest(".table-add-model-btn");
    if (!addBtn) return;
    addTableModelToCart(addBtn.dataset.model);
  });

  renderModel(models[0]);
  return root;
}

function buildProductTableSection(tabla, index) {
  if (shouldUseModelSelector(tabla)) {
    const selector = buildModelSelectorModule(tabla);
    if (selector) return selector;
  }

  const columns = Array.isArray(tabla.columnas) ? tabla.columnas : [];
  const tableDiv = document.createElement("div");
  tableDiv.classList.add("table-section", "catalog-table-section");
  const meta = parseCatalogTableMeta(tabla);
  const isCatalog = tablaWantsCatalogFilters(tabla);
  tableDiv.dataset.hz = meta.hz || "";
  tableDiv.dataset.catalog = isCatalog ? "1" : "0";
  tableDiv.dataset.engineCol = String(
    findCatalogColumnIndex(columns, /engine model|modelo (del )?motor|^motor\b|\bengine\b/)
  );
  tableDiv.dataset.originCol = String(
    findCatalogColumnIndex(columns, /country of origin|pais de origen|origen|origin/)
  );
  tableDiv.dataset.espCol = String(findCatalogColumnIndex(columns, /esp.*kva|standby.*kva/));
  tableDiv.dataset.prpCol = String(findCatalogColumnIndex(columns, /prp.*kva|prime.*kva/));
  // Panel de generadores solo si la tabla tiene columnas de motor o potencia kVA;
  // cualquier otra tabla con "filtros" usa el panel general (filtros según sus columnas).
  tableDiv.dataset.generator =
    isCatalog &&
    !hasExplicitFilterConfig(tabla) &&
    isGeneratorCatalogTable(tabla) &&
    (Number(tableDiv.dataset.engineCol) >= 0 ||
      Number(tableDiv.dataset.espCol) >= 0 ||
      Number(tableDiv.dataset.prpCol) >= 0)
      ? "1"
      : "0";
  tableDiv._tabla = tabla;
  // Tabla de ficha técnica (parámetro → valor, contenido del kit…): sin columna de modelo,
  // sin filtros y con pocas columnas. Se muestra a ancho completo y con texto ajustado.
  const isSpecTable = !isCatalog && findModelColumnIndex(columns) < 0 && columns.length <= 4;
  if (isSpecTable) {
    tableDiv.classList.add("catalog-table-section--spec");
  }

  const isFirst = index === 0;
  const title = document.createElement("button");
  title.type = "button";
  title.classList.add("table-title", "collapsible", "catalog-table-banner", isFirst ? "expanded" : "collapsed");
  const hzLabel = meta.hz
    ? `${escapeHtml(meta.hz)}<small>Hz${meta.isThree ? " · T" : ""}</small>`
    : "";
  const modelsLabel = isSpecTable
    ? COMPRAS_IS_ENGLISH
      ? `${meta.rows} ROWS`
      : `${meta.rows} DATOS`
    : COMPRAS_IS_ENGLISH
      ? `${meta.rows} MODELS`
      : `${meta.rows} MODELOS`;
  title.innerHTML =
    `<span class="catalog-table-banner__main">` +
    (hzLabel ? `<span class="catalog-hz-badge">${hzLabel}</span>` : "") +
    `<span class="catalog-table-banner__copy">` +
    (meta.eyebrow
      ? `<span class="catalog-table-kicker">${escapeHtml(meta.eyebrow)}</span>`
      : "") +
    (meta.brand
      ? `<span class="catalog-table-powered">${COMPRAS_IS_ENGLISH ? "Powered by" : "Marca"} ${escapeHtml(meta.brand)}</span>`
      : "") +
    `<span class="table-title-text">${escapeHtml(meta.title)}</span>` +
    `</span></span>` +
    `<span class="catalog-table-banner__aside">` +
    (meta.rows
      ? `<span class="catalog-models-pill">${escapeHtml(modelsLabel)}</span>`
      : "") +
    `<span class="toggle-icon" aria-hidden="true">${isFirst ? "▼" : "▶"}</span>` +
    `</span>`;
  title.setAttribute("data-index", index);
  title.addEventListener("click", function () {
    toggleTable(this);
  });
  tableDiv.appendChild(title);

  const contentDiv = document.createElement("div");
  contentDiv.classList.add("table-content");
  contentDiv.style.display = isFirst ? "block" : "none";

  const tableNote = relatedText(tabla.nota || tabla.descripcion || tabla.note || "");
  if (tableNote) {
    const noteEl = document.createElement("p");
    noteEl.className = "catalog-table-note";
    noteEl.textContent = tableNote;
    contentDiv.appendChild(noteEl);
  }

  const filtersEnabled = shouldEnableTableFilters(tabla);
  const columnAnalysis = filtersEnabled ? analyzeTableColumns(tabla) : [];
  if (filtersEnabled) {
    const toolbar = buildTableFilterToolbar(tabla, columnAnalysis);
    if (toolbar) contentDiv.appendChild(toolbar);
  }

  const tableWrap = document.createElement("div");
  tableWrap.classList.add("table-wrap", "catalog-table-wrap");

  const table = document.createElement("table");
  const isCompare = isComparisonSpecTable(tabla);
  table.classList.add("spec-data-table", "product-table", "catalog-data-table");
  if (isCompare) table.classList.add("spec-data-table--compare");
  if (isSpecTable) table.classList.add("catalog-data-table--spec");
  if (isSpecTable && columns.length === 2) table.classList.add("catalog-data-table--spec2");

  const groups = groupCatalogColumns(columns);
  const hasGroups = groups.some((group) => group.type === "group");
  const modelColIndex = findModelColumnIndex(columns);
  const canAddModels = modelColIndex >= 0;
  const powerIndexes = new Set();
  groups.forEach((group) => {
    if (group.type === "group") group.indexes.forEach((index) => powerIndexes.add(index));
  });
  const thead = document.createElement("thead");
  const topRow = document.createElement("tr");

  groups.forEach((group) => {
    const th = document.createElement("th");
    if (group.type === "group") {
      th.colSpan = group.indexes.length;
      th.className = "catalog-group-th";
      th.textContent = group.label;
    } else {
      if (hasGroups) th.rowSpan = 2;
      if (isModelColumn(group.label)) th.classList.add("catalog-model-col");
      const present = catalogColumnPresentation(group.label);
      if (present.icon) {
        th.innerHTML =
          `<span class="catalog-th-icon" aria-hidden="true"><i class="fa-solid ${present.icon}"></i></span>` +
          `<span>${escapeHtml(present.text)}</span>`;
      } else {
        th.textContent = present.text;
      }
    }
    topRow.appendChild(th);
  });

  if (canAddModels) {
    const actionTh = document.createElement("th");
    actionTh.className = "table-action-col";
    if (hasGroups) actionTh.rowSpan = 2;
    actionTh.textContent = COMPRAS_IS_ENGLISH ? "Qty / quote" : "Cantidad / cotizar";
    topRow.appendChild(actionTh);
  }
  thead.appendChild(topRow);

  if (hasGroups) {
    const subRow = document.createElement("tr");
    groups.forEach((group) => {
      if (group.type !== "group") return;
      group.subs.forEach((sub) => {
        const th = document.createElement("th");
        th.className = "catalog-sub-th";
        th.textContent = sub;
        subRow.appendChild(th);
      });
    });
    thead.appendChild(subRow);
  }
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  (tabla.filas || []).forEach((fila) => {
    const tr = document.createElement("tr");
    fila.forEach((cell, cellIndex) => {
      const td = document.createElement("td");
      const value = cell == null ? "" : String(cell);
      td.setAttribute("data-label", columns[cellIndex] || "");
      td.setAttribute("data-col-index", String(cellIndex));
      const rowLabel = String(fila[0] ?? "");
      const asDatasheet =
        isDatasheetColumn(columns[cellIndex]) ||
        (cellIndex > 0 && isDatasheetColumn(rowLabel));
      if (asDatasheet) {
        td.classList.add("table-datasheet-cell");
        td.appendChild(buildDatasheetLink(value));
      } else if (isBadgeColumn(columns[cellIndex])) {
        td.innerHTML = `<span class="table-value-badge">${escapeHtml(value)}</span>`;
      } else if (isModelColumn(columns[cellIndex])) {
        td.classList.add("catalog-model-cell");
        if (isCatalog) {
          const selectLabel = COMPRAS_IS_ENGLISH ? "Select model" : "Seleccionar modelo";
          td.innerHTML =
            `<label class="catalog-compare-label">` +
            `<input type="checkbox" class="catalog-row-check" aria-label="${selectLabel}">` +
            `<span class="table-model-chip">${escapeHtml(value)}</span>` +
            `</label>`;
        } else if (PRODUCT_CELL_LINKS.has(value.trim())) {
          const chip = document.createElement("span");
          chip.className = "table-model-chip";
          renderProductRefLinksInto(chip, PRODUCT_CELL_LINKS.get(value.trim()));
          td.appendChild(chip);
        } else {
          td.innerHTML = `<span class="table-model-chip">${escapeHtml(value)}</span>`;
        }
      } else if (PRODUCT_CELL_LINKS.has(value.trim())) {
        td.classList.add("table-product-links-cell");
        renderProductRefLinksInto(td, PRODUCT_CELL_LINKS.get(value.trim()));
      } else if (cellIndex === 0 && (isCompare || columns.length <= 2)) {
        td.innerHTML = `<b>${escapeHtml(value)}</b>`;
      } else {
        if (powerIndexes.has(cellIndex)) td.classList.add("catalog-power-cell");
        td.textContent = value;
      }
      tr.appendChild(td);
    });
    if (canAddModels) {
      const actionTd = document.createElement("td");
      actionTd.className = "table-row-action";
      actionTd.setAttribute("data-label", COMPRAS_IS_ENGLISH ? "Qty / quote" : "Cantidad / cotizar");
      const model = String(fila[modelColIndex] == null ? "" : fila[modelColIndex]).trim();
      if (model) actionTd.appendChild(buildQuoteControls(model));
      tr.appendChild(actionTd);
    }
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);

  tableWrap.appendChild(table);
  const hint = document.createElement("p");
  hint.className = "catalog-table-hint";
  hint.textContent = COMPRAS_IS_ENGLISH
    ? "Scroll the table to see dimensions and configuration."
    : "Desliza la tabla para consultar dimensiones y configuración.";
  if (!isSpecTable) contentDiv.appendChild(hint);
  contentDiv.appendChild(tableWrap);
  tableDiv.appendChild(contentDiv);

  if (canAddModels) {
    tableDiv.addEventListener("click", (event) => {
      const addBtn = event.target.closest(".table-add-model-btn");
      if (!addBtn) return;
      const row = addBtn.closest("tr");
      const qtyInput = row && row.querySelector(".table-qty-input");
      addTableModelToCart(addBtn.dataset.model, qtyInput ? qtyInput.value : 1);
    });
  }

  if (filtersEnabled) bindTableFilters(tableDiv, tabla);

  return tableDiv;
}

function renderProductTables(selectedProduct) {
  const tablasContainer = document.getElementById("tablasContainer");
  if (!tablasContainer) return;

  const { tablas: tablasArray, repuestos } = parseProductTablasPayload(
    selectedProduct && selectedProduct.tablas
  );
  const hasContent =
    (Array.isArray(tablasArray) && tablasArray.length > 0) || !!repuestos;

  setTablasTabVisibility(hasContent);

  if (!hasContent) {
    tablasContainer.innerHTML = "";
    return;
  }

  ensureRelatedStyles();
  tablasContainer.innerHTML = "";

  // Cada tabla (o el despiece) va en su "panel"; con 2 o más paneles aparece el selector
  // "Encuentra tu tabla". "grupo" en la tabla agrupa varios paneles bajo un mismo botón.
  const panes = [];
  const makePane = (title, group, count, unit) => {
    const pane = document.createElement("div");
    pane.className = "ip-tbl-pane";
    pane.id = `tabla-${slugify(title || `tabla-${panes.length + 1}`)}`;
    tablasContainer.appendChild(pane);
    panes.push({ pane, title, group, count, unit });
    return panes[panes.length - 1];
  };

  if (repuestos) {
    makePane(
      repuestos.titulo,
      relatedText(repuestos.grupo || ""),
      repuestos.parts.length,
      COMPRAS_IS_ENGLISH ? "parts" : "repuestos"
    ).pane.appendChild(buildRepuestosModule(repuestos));
  }
  setTimeout(() => hydrateProductRefLinks(tablasContainer), 0);

  let generatorPane = null;
  const paneByTable = {};
  (tablasArray || []).forEach((tabla, index) => {
    try {
      const node = buildProductTableSection(tabla, index);
      const rows = Array.isArray(tabla.filas) ? tabla.filas.length : 0;
      const isGenerator = node && node.dataset && node.dataset.generator === "1";
      if (isGenerator && generatorPane) {
        // Las tablas de generadores (por Hz) comparten un solo panel y su panel de filtros.
        generatorPane.pane.appendChild(node);
        generatorPane.count += rows;
        paneByTable[index] = generatorPane;
        return;
      }
      const entry = makePane(
        relatedText(tabla.pestana || tabla.tab || "") || tabla.titulo || "",
        relatedText(tabla.grupo || tabla.group || ""),
        rows,
        relatedText(tabla.unidad || tabla.unit || "") || (COMPRAS_IS_ENGLISH ? "rows" : "filas")
      );
      entry.pane.appendChild(node);
      paneByTable[index] = entry;
      if (isGenerator) generatorPane = entry;
    } catch (error) {
      console.warn("No se pudo pintar una tabla del producto:", error);
    }
  });
  const catalogSections = Array.from(
    tablasContainer.querySelectorAll(".catalog-table-section[data-catalog='1']")
  );
  // 1) Tablas de generadores (ej. producto 127): panel original Motor / ESP-PRP kVA / Hz
  const generatorSections = catalogSections.filter((section) => section.dataset.generator === "1");
  if (generatorSections.length) {
    const board = buildCatalogFilterBoard(generatorSections);
    generatorSections[0].parentNode.insertBefore(board, generatorSections[0]);
    bindCatalogFilters(board, generatorSections);
  }
  // 2) Cualquier otra tabla con "filtros": panel general armado con sus propias columnas
  catalogSections
    .filter((section) => section.dataset.generator !== "1")
    .forEach((section) => {
      try {
        const board = buildGenericFilterBoard(section, section._tabla);
        if (!board) return;
        section.parentNode.insertBefore(board, section);
        bindGenericFilterBoard(board, section);
      } catch (error) {
        console.warn("No se pudieron crear los filtros de la tabla:", error);
      }
    });

  const payload = parseProductJsonField(selectedProduct && selectedProduct.tablas);
  const pickerWanted =
    !(payload && typeof payload === "object" && (payload.selector === false || payload.selector_tablas === false));
  const vistas = payload && typeof payload === "object" && payload.vistas;
  if (vistas && typeof vistas === "object" && pickerWanted) {
    try {
      const vx = buildVistasPicker(vistas, panes, paneByTable, tablasArray || [], tablasContainer);
      if (vx) {
        tablasContainer.insertBefore(vx, tablasContainer.firstChild);
        return;
      }
    } catch (error) {
      console.warn("No se pudo armar el selector por tarjetas:", error);
    }
  }
  if (panes.length >= 2 && pickerWanted) {
    tablasContainer.insertBefore(buildTablePicker(panes), tablasContainer.firstChild);
  }
}

/** Selector "Encuentra tu tabla": un botón por tabla o por grupo de tablas. */
function buildTablePicker(panes) {
  const picker = document.createElement("div");
  picker.className = "ip-tbl-picker";
  const L = COMPRAS_IS_ENGLISH
    ? { kicker: "Find your table", help: "Tap a table to open it. Tap it again to close it.", tables: "tables", empty: "Choose a table above to see models, filters and the quote button." }
    : { kicker: "Encuentra tu tabla", help: "Toca una tabla para abrirla. Tócala de nuevo para cerrarla.", tables: "tablas", empty: "Elige una tabla arriba para ver los modelos, los filtros y el botón de cotizar." };

  // Entradas de primer nivel en el orden en que aparecen.
  const entries = [];
  panes.forEach((p, index) => {
    if (p.group) {
      let entry = entries.find((e) => e.group === p.group);
      if (!entry) {
        entry = { group: p.group, indexes: [] };
        entries.push(entry);
      }
      entry.indexes.push(index);
    } else {
      entries.push({ group: "", indexes: [index] });
    }
  });

  picker.innerHTML =
    `<div class="ip-tbl-picker__head"><span class="ip-tbl-picker__kicker">${escapeHtml(L.kicker)}</span>` +
    `<p>${escapeHtml(L.help)}</p></div>` +
    `<div class="ip-tbl-picker__tabs" role="tablist">${entries
      .map((e, i) => {
        const first = panes[e.indexes[0]];
        const label = e.group || first.title;
        const small =
          e.group && e.indexes.length > 1
            ? `${e.indexes.length} ${L.tables}`
            : `${first.count} ${first.unit}`;
        return `<button type="button" role="tab" class="ip-tbl-picker__tab" data-entry="${i}">${escapeHtml(label)} <small>· ${escapeHtml(small)}</small></button>`;
      })
      .join("")}</div>` +
    `<div class="ip-tbl-picker__sub" hidden></div>` +
    `<p class="ip-tbl-picker__empty"><i class="fa-solid fa-hand-pointer" aria-hidden="true"></i> ${escapeHtml(L.empty)}</p>`;

  const subEl = picker.querySelector(".ip-tbl-picker__sub");
  const emptyEl = picker.querySelector(".ip-tbl-picker__empty");
  let currentEntry = -1;

  // Todo cerrado: ninguna tabla visible hasta que el usuario elija una.
  function closeAll() {
    currentEntry = -1;
    panes.forEach((p) => {
      p.pane.hidden = true;
    });
    picker.querySelectorAll(".ip-tbl-picker__tab").forEach((b) => {
      b.classList.remove("on");
      b.setAttribute("aria-selected", "false");
    });
    subEl.hidden = true;
    subEl.innerHTML = "";
    if (emptyEl) emptyEl.hidden = false;
    picker.classList.remove("has-open");
  }

  function showPane(index) {
    panes.forEach((p, i) => {
      p.pane.hidden = i !== index;
    });
    const pane = panes[index].pane;
    // Abre la primera tabla del panel si estaba plegada.
    const banner = pane.querySelector(".catalog-table-banner");
    if (banner && banner.nextElementSibling && banner.nextElementSibling.style.display === "none") {
      toggleTable(banner);
    }
    subEl.querySelectorAll("button").forEach((b) => b.classList.toggle("on", Number(b.dataset.pane) === index));
  }

  function selectEntry(i, paneIndex) {
    const entry = entries[i];
    if (!entry) return;
    currentEntry = i;
    if (emptyEl) emptyEl.hidden = true;
    picker.classList.add("has-open");
    picker.querySelectorAll(".ip-tbl-picker__tab").forEach((b) => {
      const on = Number(b.dataset.entry) === i;
      b.classList.toggle("on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    if (entry.group && entry.indexes.length > 1) {
      subEl.hidden = false;
      subEl.innerHTML = entry.indexes
        .map(
          (pi) =>
            `<button type="button" data-pane="${pi}">${escapeHtml(panes[pi].title)} <small>· ${escapeHtml(`${panes[pi].count} ${panes[pi].unit}`)}</small></button>`
        )
        .join("");
      subEl.querySelectorAll("button").forEach((b) =>
        b.addEventListener("click", () => showPane(Number(b.dataset.pane)))
      );
    } else {
      subEl.hidden = true;
      subEl.innerHTML = "";
    }
    showPane(paneIndex != null && entry.indexes.includes(paneIndex) ? paneIndex : entry.indexes[0]);
  }

  picker.querySelectorAll(".ip-tbl-picker__tab").forEach((b) =>
    b.addEventListener("click", () => {
      const i = Number(b.dataset.entry);
      if (i === currentEntry) {
        closeAll();
        return;
      }
      selectEntry(i);
      setTimeout(() => {
        const rect = picker.getBoundingClientRect();
        if (rect.top < 0 || rect.top > window.innerHeight * 0.5) {
          picker.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 50);
    })
  );

  window.__ipSelectTablePane = (paneId) => {
    const index = paneId ? panes.findIndex((p) => p.pane.id === paneId) : -1;
    if (index < 0) return;
    selectEntry(entries.findIndex((e) => e.indexes.includes(index)), index);
  };

  // Enlace directo: /producto/...#tabla-motor abre esa tabla.
  const hash = String(window.location.hash || "").replace(/^#/, "");
  const fromHash = hash ? panes.findIndex((p) => p.pane.id === hash) : -1;
  if (fromHash >= 0) {
    selectEntry(entries.findIndex((e) => e.indexes.includes(fromHash)), fromHash);
    setTimeout(() => {
      const target = document.getElementById("tablas");
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 600);
  } else {
    closeAll();
  }
  return picker;
}

/* ---------- Selector de tablas tipo tarjetas ("vistas", 2026-12-16) ----------
   Se activa con "vistas" en el campo `tablas` (si no está, se usa el selector de siempre):
   "vistas": {
     "linea": "INGPRO · Powered by Cummins",
     "tarjetas": [
       { "tabla": 2, "icono": "chart", "titulo": {es,en}, "desc": {es,en},
         "buscar": {es,en},
         "filtros": [ { "tipo": "select", "col": 6, "ref": 2, "etiqueta": {es,en}, "todos": {es,en},
                        "opciones": [ { "v": "regex", "t": {es,en} } ] },
                      { "tipo": "min", "col": 2, "etiqueta": {es,en} } ] },
       { "icono": "wrench", "titulo": {es,en}, "desc": {es,en}, "sub": { "kicker": {es,en}, "titulo": {es,en} },
         "partes": [ { "tabla": 3, "img": "/img/x.jpg", "etiqueta": {es,en},
                       "linea": [ ["cn", {es,en}] ], "filtros": [...] } ] }
     ],
     "otras": [0, 7]        // tablas que se ofrecen como enlaces debajo de las tarjetas
   }
   "ref": la columna se lee de otra tabla, buscando la fila por el código de la 1.ª columna. */

const VX_ICONS = {
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  ruler: '<path d="M3 7h18M3 7v4M21 7v4M7 7v2M11 7v2M15 7v2M19 7v2"/><path d="M6 15h12l-2 4H8z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/>',
};

function ensureVistasStyles() {
  if (document.getElementById("ip-vx-css")) return;
  const st = document.createElement("style");
  st.id = "ip-vx-css";
  st.textContent = `
.ip-vx{background:#fff;border:1px solid #dce7f5;border-radius:24px;padding:22px 24px;margin:0 0 22px;font-family:"Segoe UI",Arial,sans-serif;box-shadow:0 16px 40px rgba(2,48,123,.08)}
.ip-vx__hd small{display:block;font-size:12px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:#475569}
.ip-vx__hd h3{margin:4px 0 4px;color:#073b7a;font-size:24px;font-weight:800}
.ip-vx__hd p{margin:0;color:#64748b;font-size:14.5px}
.ip-vx__lbl{display:flex;flex-wrap:wrap;align-items:baseline;gap:10px;margin:18px 0 10px}
.ip-vx__lbl b{font-size:17px;color:#073b7a}.ip-vx__lbl span{font-size:13.5px;color:#ff6a00;font-weight:700}
.ip-vx__cards{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.ip-vx__card{display:flex;align-items:center;gap:12px;text-align:left;padding:16px;border-radius:16px;border:1.5px solid #c9daf8;background:#fff;color:#073b7a;font:inherit;cursor:pointer;position:relative;box-shadow:0 6px 18px -12px rgba(7,87,201,.45);transition:transform .15s,border-color .15s,box-shadow .15s}
.ip-vx__card:hover{transform:translateY(-2px);border-color:#ff6a00;box-shadow:0 12px 24px -14px rgba(255,106,0,.6)}
.ip-vx__i{flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:12px;background:#eaf1ff;color:#0757c9}
.ip-vx__i svg{width:22px;height:22px}
.ip-vx__t{flex:1;min-width:0}.ip-vx__t b{display:block;font-size:16px;line-height:1.2}.ip-vx__t small{display:block;margin-top:4px;font-size:12.5px;color:#64748b;font-weight:500}
.ip-vx__n{flex:none;min-width:32px;padding:4px 8px;border-radius:999px;background:#fff1e6;color:#c2410c;font-size:13px;font-weight:800;text-align:center}
.ip-vx__card.on{background:linear-gradient(135deg,#073b7a,#0757c9);border-color:transparent;color:#fff;box-shadow:0 14px 30px -14px rgba(7,87,201,.8)}
.ip-vx__card.on::after{content:"";position:absolute;left:18px;right:18px;bottom:-1.5px;height:4px;border-radius:4px 4px 0 0;background:#ff6a00}
.ip-vx__card.on .ip-vx__i{background:rgba(255,255,255,.16);color:#fff}.ip-vx__card.on .ip-vx__t small{color:#cfe0ff}.ip-vx__card.on .ip-vx__n{background:#ff6a00;color:#fff}
.ip-vx__sub{margin-top:14px;border:1px solid #dce7f5;border-radius:18px;padding:16px}
.ip-vx__sub small.k{display:block;font-size:12px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:#0757c9}
.ip-vx__sub h4{margin:2px 0 12px;color:#061d43;font-size:20px}
.ip-vx__parts{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.ip-vx__part{display:flex;align-items:center;gap:14px;text-align:left;padding:10px 14px;border-radius:16px;border:1.5px solid #dce7f5;background:#fff;font:inherit;cursor:pointer}
.ip-vx__part:hover{border-color:#ff6a00}
.ip-vx__part.on{border:2px solid #0757c9;box-shadow:0 0 0 3px rgba(7,87,201,.12)}
.ip-vx__part img.ph{width:96px;height:78px;object-fit:contain;flex:none}
.ip-vx__part small{display:block;font-size:12px;font-weight:900;letter-spacing:.08em;text-transform:uppercase;color:#0757c9}
.ip-vx__part b{display:block;color:#073b7a;font-size:15px;margin-top:4px;line-height:1.4}
.ip-vx__fl{display:inline-block;width:18px;height:12px;border-radius:2px;vertical-align:-1px;box-shadow:0 0 0 1px rgba(2,48,123,.15);margin-right:4px;object-fit:cover}
.ip-vx__f{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin-top:18px}
.ip-vx__f label{display:flex;align-items:center;gap:8px;font-weight:800;color:#073b7a;font-size:14.5px;margin-bottom:6px}
.ip-vx__f label::before{content:"";width:8px;height:8px;border-radius:50%;background:#ff6a00;flex:none}
.ip-vx__f input,.ip-vx__f select{width:100%;height:48px;border:1.5px solid #c9daf8;border-left:4px solid #0757c9;border-radius:12px;padding:0 14px;font:600 15px "Segoe UI",Arial,sans-serif;color:#073b7a;background:#fff;box-sizing:border-box}
.ip-vx__f .act input,.ip-vx__f .act select{border-color:#ff6a00;box-shadow:0 0 0 3px rgba(255,106,0,.15)}
.ip-vx__st{display:flex;flex-wrap:wrap;align-items:center;gap:14px;margin-top:16px}
.ip-vx__cnt{border:1px solid #dce7f5;border-radius:14px;padding:8px 16px;color:#073b7a;font-size:16px}
.ip-vx__cnt b{font-size:22px}
.ip-vx__msg{color:#64748b;font-style:italic;font-size:14px;flex:1}
.ip-vx__clr{background:#fff;border:1px solid #dce7f5;border-radius:999px;padding:9px 18px;color:#073b7a;font:600 13px "Segoe UI",Arial,sans-serif;cursor:pointer}
.ip-vx__clr:disabled{opacity:.45;cursor:default}
.ip-vx__more{margin-top:14px;font-size:13px;color:#64748b;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.ip-vx__more button{background:#f4f8ff;border:1px solid #dce7f5;border-radius:999px;padding:5px 12px;font:600 12.5px "Segoe UI",Arial,sans-serif;color:#073b7a;cursor:pointer}
.ip-vx__more button.on{background:#073b7a;color:#fff;border-color:#073b7a}
.ip-vx-mode .ip-tbl-pane .catalog-filters{display:none!important}
@media(max-width:1000px){.ip-vx__cards{grid-template-columns:1fr 1fr}.ip-vx__parts{grid-template-columns:1fr}}
@media(max-width:560px){.ip-vx__cards{grid-template-columns:1fr}}
`;
  document.head.appendChild(st);
}

function buildVistasPicker(cfg, panes, paneByTable, tablasArray, container) {
  const EN = COMPRAS_IS_ENGLISH;
  const tx = (v) => relatedText(v) || "";
  const L = EN
    ? { kicker: "Find your table", filter: "Filter", intro: "Choose a table and combine filters: only rows that meet all of them are shown.",
        choose: "Choose a technical table", views: (n) => `👆 ${n} views · click to switch`, search: "Search the table", ph: "Code or any word",
        all: "All", of: "of", none: "No filters applied: everything is shown.", some: "Filters applied.", clear: "Clear filters", more: "More tables:", min: "E.g.: 200" }
    : { kicker: "Encuentra tu tabla", filter: "Filtrar", intro: "Elija una tabla y combine filtros: solo se muestran las filas que cumplen todos.",
        choose: "Elija una tabla técnica", views: (n) => `👆 ${n} vistas · haga clic para cambiar`, search: "Buscar en la tabla", ph: "Código o cualquier palabra",
        all: "Todos", of: "de", none: "Sin filtros aplicados: se muestra todo.", some: "Filtros aplicados.", clear: "Limpiar filtros", more: "Más tablas:", min: "Ej.: 200" };
  ensureVistasStyles();
  container.classList.add("ip-vx-mode");
  const flag = (c) => `<img class="ip-vx__fl" src="/img/flags/${escapeHtml(String(c).toLowerCase())}.svg" alt="">`;
  const icon = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${VX_ICONS[k] || VX_ICONS.table}</svg>`;
  const rowsOf = (i) => (tablasArray[i] && Array.isArray(tablasArray[i].filas) ? tablasArray[i].filas : []);
  const unitOf = (i) => tx(tablasArray[i] && (tablasArray[i].unidad || tablasArray[i].unit)) || (EN ? "rows" : "filas");
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
  const lookups = {};
  const lookup = (ref, col) => {
    const k = `${ref}:${col}`;
    if (!lookups[k]) {
      const m = new Map();
      rowsOf(ref).forEach((r) => m.set(norm(cellPlain(r[0])), cellPlain(r[col]).trim()));
      lookups[k] = m;
    }
    return lookups[k];
  };
  const cards = (cfg.tarjetas || []).filter((c) => c && (c.tabla != null || Array.isArray(c.partes)));
  // Cada vista = una tabla con sus filtros.
  const views = [];
  cards.forEach((c, ci) => {
    if (Array.isArray(c.partes)) {
      c.partes.forEach((p, pi) => {
        if (paneByTable[p.tabla]) views.push({ card: ci, part: pi, tabla: p.tabla, cfg: p, title: tx(p.etiqueta) || tx(tablasArray[p.tabla].pestana) });
      });
    } else if (paneByTable[c.tabla]) {
      views.push({ card: ci, part: null, tabla: c.tabla, cfg: c, title: tx(c.titulo) || tx(tablasArray[c.tabla].pestana) });
    }
  });
  const others = (cfg.otras || []).filter((i) => paneByTable[i]);
  others.forEach((i) => views.push({ card: null, part: null, tabla: i, cfg: {}, title: tx(tablasArray[i].pestana) || tx(tablasArray[i].titulo), other: true }));
  if (!views.length) return null;

  const el = document.createElement("div");
  el.className = "ip-vx";
  el.innerHTML =
    `<div class="ip-vx__hd"><small>${L.kicker}</small><h3></h3><p>${L.intro}</p></div>` +
    `<div class="ip-vx__lbl"><b>${L.choose}</b><span>${L.views(cards.length)}</span></div>` +
    `<div class="ip-vx__cards">${cards
      .map((c, ci) => {
        const n = Array.isArray(c.partes) ? c.partes.length : rowsOf(c.tabla).length;
        return `<button type="button" class="ip-vx__card" data-card="${ci}"><span class="ip-vx__i">${icon(c.icono)}</span>` +
          `<span class="ip-vx__t"><b>${escapeHtml(tx(c.titulo) || tx(tablasArray[c.tabla] && tablasArray[c.tabla].pestana))}</b><small>${escapeHtml(tx(c.desc))}</small></span><span class="ip-vx__n">${n}</span></button>`;
      })
      .join("")}</div>` +
    `<div class="ip-vx__sub" hidden></div>` +
    `<div class="ip-vx__f"></div>` +
    `<div class="ip-vx__st"><span class="ip-vx__cnt"><b>0</b> ${L.of} <span></span></span><em class="ip-vx__msg"></em><button type="button" class="ip-vx__clr" disabled>${L.clear}</button></div>` +
    (others.length
      ? `<div class="ip-vx__more"><span>${L.more}</span>${others
          .map((i) => `<button type="button" data-other="${i}">${escapeHtml(tx(tablasArray[i].pestana) || tx(tablasArray[i].titulo))} · ${rowsOf(i).length} ${escapeHtml(unitOf(i))}</button>`)
          .join("")}</div>`
      : "");
  const subEl = el.querySelector(".ip-vx__sub");
  const fEl = el.querySelector(".ip-vx__f");
  const cntB = el.querySelector(".ip-vx__cnt b");
  const cntT = el.querySelector(".ip-vx__cnt span");
  const msgEl = el.querySelector(".ip-vx__msg");
  const clrEl = el.querySelector(".ip-vx__clr");
  let cur = null;
  let state = {};

  const sectionRows = (v) => [...paneByTable[v.tabla].pane.querySelectorAll("tbody tr")].filter((tr) => !tr.classList.contains("catalog-empty-row"));
  const cellOf = (tr, f) => {
    if (f.ref != null && f.ref !== cur.tabla) {
      const key = norm(genericCellText(tr, 0));
      return lookup(f.ref, f.col).get(key) || "";
    }
    return genericCellText(tr, f.col);
  };
  const filtersOf = (v) => (Array.isArray(v.cfg.filtros) ? v.cfg.filtros : []);
  const optionsOf = (v, f) => {
    if (Array.isArray(f.opciones) && f.opciones.length) return f.opciones.map((o) => [String(o.v), tx(o.t) || String(o.v)]);
    const vals = new Set();
    if (f.ref != null && f.ref !== v.tabla) rowsOf(f.ref).forEach((r) => vals.add(cellPlain(r[f.col]).trim()));
    else rowsOf(v.tabla).forEach((r) => vals.add(cellPlain(r[f.col]).trim()));
    return [...vals].filter((x) => x && x !== "—").sort((a, b) => a.localeCompare(b, EN ? "en" : "es", { numeric: true })).map((x) => [`^${x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, x]);
  };

  function apply() {
    if (!cur) return;
    const rows = sectionRows(cur);
    const fs = filtersOf(cur);
    const q = norm(state.q);
    let shown = 0;
    rows.forEach((tr) => {
      let ok = true;
      if (q) {
        const hay = norm(tr.textContent);
        ok = q.split(" ").every((w) => hay.includes(w));
      }
      fs.forEach((f, i) => {
        if (!ok) return;
        const val = state[`f${i}`];
        if (val == null || val === "") return;
        const txt = cellOf(tr, f);
        if (f.tipo === "min") {
          const n = parseFloat(String(txt).replace(",", "."));
          ok = !isNaN(n) && n >= Number(val);
        } else {
          ok = new RegExp(val, "i").test(txt);
        }
      });
      tr.style.display = ok ? "" : "none";
      if (ok) shown += 1;
    });
    const active = Object.keys(state).some((k) => state[k] != null && state[k] !== "");
    cntB.textContent = shown;
    cntT.textContent = `${rows.length} ${unitOf(cur.tabla)}`;
    msgEl.textContent = active ? L.some : L.none;
    clrEl.disabled = !active;
    fEl.querySelectorAll("[data-f]").forEach((inp) => inp.parentNode.classList.toggle("act", inp.value !== ""));
  }

  function paintFilters() {
    const fs = filtersOf(cur);
    fEl.innerHTML =
      `<div><label>${L.search}</label><input type="search" data-f="q" placeholder="${escapeHtml(tx(cur.cfg.buscar) || L.ph)}"></div>` +
      fs
        .map((f, i) =>
          f.tipo === "min"
            ? `<div><label>${escapeHtml(tx(f.etiqueta))}</label><input type="number" min="0" step="any" data-f="f${i}" placeholder="${escapeHtml(tx(f.ph) || L.min)}"></div>`
            : `<div><label>${escapeHtml(tx(f.etiqueta))}</label><select data-f="f${i}"><option value="">${escapeHtml(tx(f.todos) || L.all)}</option>${optionsOf(cur, f)
                .map(([v, t]) => `<option value="${escapeHtml(v)}">${escapeHtml(t)}</option>`)
                .join("")}</select></div>`
        )
        .join("");
    fEl.querySelectorAll("[data-f]").forEach((inp) =>
      inp.addEventListener(inp.tagName === "SELECT" ? "change" : "input", () => {
        state[inp.dataset.f] = inp.value;
        apply();
      })
    );
    el.querySelector(".ip-vx__hd h3").textContent = `${L.filter} ${(cur.title || "").toLowerCase()}`;
  }

  function show(view) {
    if (cur && cur !== view) sectionRows(cur).forEach((tr) => (tr.style.display = ""));
    cur = view;
    state = {};
    panes.forEach((p) => (p.pane.hidden = p !== paneByTable[view.tabla]));
    const pane = paneByTable[view.tabla].pane;
    const banner = pane.querySelector(".catalog-table-banner");
    if (banner && banner.nextElementSibling && banner.nextElementSibling.style.display === "none") toggleTable(banner);
    el.querySelectorAll(".ip-vx__card").forEach((b) => b.classList.toggle("on", Number(b.dataset.card) === view.card));
    el.querySelectorAll("[data-other]").forEach((b) => b.classList.toggle("on", view.other && Number(b.dataset.other) === view.tabla));
    const card = view.card != null ? cards[view.card] : null;
    if (card && Array.isArray(card.partes)) {
      subEl.hidden = false;
      subEl.innerHTML =
        `<small class="k">${escapeHtml(tx(card.sub && card.sub.kicker) || tx(card.titulo))}</small><h4>${escapeHtml(tx(card.sub && card.sub.titulo))}</h4>` +
        `<div class="ip-vx__parts">${card.partes
          .map((p, pi) => {
            const line = (p.linea || []).map((x) => (Array.isArray(x) ? `${x[0] ? flag(x[0]) : ""}${escapeHtml(tx(x[1]))}` : escapeHtml(tx(x)))).join(" · ");
            return `<button type="button" class="ip-vx__part${pi === view.part ? " on" : ""}" data-part="${pi}">${p.img ? `<img class="ph" src="${escapeHtml(p.img)}" alt="">` : ""}` +
              `<span><small>${pi + 1} · ${escapeHtml(tx(p.etiqueta))} · ${rowsOf(p.tabla).length}</small><b>${line}</b></span></button>`;
          })
          .join("")}</div>`;
      subEl.querySelectorAll("[data-part]").forEach((b) =>
        b.addEventListener("click", () => show(views.find((v) => v.card === view.card && v.part === Number(b.dataset.part))))
      );
    } else {
      subEl.hidden = true;
      subEl.innerHTML = "";
    }
    paintFilters();
    apply();
  }

  el.querySelectorAll(".ip-vx__card").forEach((b) =>
    b.addEventListener("click", () => {
      const ci = Number(b.dataset.card);
      const v = views.find((x) => x.card === ci && (x.part == null || x.part === 0));
      if (v) show(v);
    })
  );
  el.querySelectorAll("[data-other]").forEach((b) => b.addEventListener("click", () => show(views.find((v) => v.other && v.tabla === Number(b.dataset.other)))));
  clrEl.addEventListener("click", () => {
    state = {};
    fEl.querySelectorAll("[data-f]").forEach((inp) => (inp.value = ""));
    apply();
  });

  window.__ipSelectTablePane = (paneId) => {
    const v = views.find((x) => paneByTable[x.tabla].pane.id === paneId);
    if (v) show(v);
  };
  el._views = views;
  el._show = show;
  const hash = String(window.location.hash || "").replace(/^#/, "");
  const fromHash = hash ? views.find((v) => paneByTable[v.tabla].pane.id === hash) : null;
  show(fromHash || views[0]);
  if (fromHash) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 600);
  // Hueco para el asistente, encima de la primera tabla.
  const slot = document.createElement("div");
  slot.className = "ip-vx-guia-slot";
  const firstPane = paneByTable[views[0].tabla].pane;
  firstPane.insertBefore(slot, firstPane.firstChild);
  return el;
}

// --- FILTROS GENERALES DE TABLA (mismo diseño que el panel de catálogo) ---
//
// Se activan con "filtros": true en la tabla de Strapi y se arman solos a partir de las columnas.
// Opcionalmente se puede indicar qué usar (índice empezando en 0 o nombre exacto de la columna):
//   "filtros": {
//     "activo": true,
//     "pestanas": 0,                 // columna para las pestañas (como Hz en generadores)
//     "selectores": [3, "Sensor"],   // columnas con desplegable (como Motor)
//     "rangos": [5],                 // columnas numéricas con Desde / Hasta (como kVA)
//     "busqueda": "Modelo, sensor / Model, sensor"   // texto de ayuda del buscador
//   }

function genericLocalize(text) {
  // "Texto ES / Text EN" -> parte del idioma activo (no corta códigos tipo "CO / H2S")
  const s = String(text == null ? "" : text).trim();
  const parts = s.split(" / ");
  const isWords = (p) => /[a-záéíóúñü]/.test(p) && !/^[A-Z][a-z]?\d/.test(p.trim());
  if (parts.length === 2 && isWords(parts[0]) && isWords(parts[1])) {
    return (COMPRAS_IS_ENGLISH ? parts[1] : parts[0]).trim();
  }
  return s;
}

function genericCellText(row, index) {
  const cell = row.querySelector(`td[data-col-index="${index}"]`);
  if (!cell) return "";
  const chip = cell.querySelector(".table-model-chip");
  return String((chip ? chip.textContent : cell.textContent) || "").replace(/\s+/g, " ").trim();
}

function genericResolveColumn(ref, columns) {
  if (Number.isInteger(ref)) return ref >= 0 && ref < columns.length ? ref : -1;
  if (typeof ref === "string" && ref.trim()) {
    const target = normalizar(splitBilingualText(ref));
    const exact = columns.findIndex((c) => normalizar(c) === target);
    if (exact >= 0) return exact;
    return columns.findIndex((c) => normalizar(c).includes(target));
  }
  return -1;
}

// --- PANEL DE FILTROS DE TABLAS (v2, 2026-11-18) ---
//
// Un solo panel para todas las tablas con filtros (generadores y tablas generales).
// Cada filtro se arma según el TIPO DE DATO de su columna:
//   · números (12, 1880 kVA, 12–27, 1.131 / 1.496) -> rango "Desde / Hasta"
//   · pocos valores distintos (Voltaje, Cilindros…)   -> desplegable con conteo
//   · muchos valores de texto (códigos, referencias)  -> campo de texto con sugerencias
// Siempre muestra: "X de Y", chips de filtros aplicados (con ✕), campo activo resaltado,
// botón "Limpiar filtros (n)" y un aviso claro cuando ningún resultado coincide.
//
// Configuración opcional en Strapi (se respeta tal cual; índice desde 0 o nombre de columna):
//   "filtros": {
//     "activo": true,
//     "pestanas": 0,                 // columna para botones-pestaña (como Hz)
//     "selectores": [3, "Sensor"],   // columnas con desplegable
//     "rangos": [5],                 // columnas numéricas con Desde / Hasta
//     "busqueda": "Modelo, sensor / Model, sensor"   // texto de ayuda del buscador
//   }

const FILTER_STYLES_HREF = "/css/filtros-tablas.css?v=20261118b";
const FILTER_SELECT_MAX_OPTIONS = 25;
const FILTER_TABS_MAX = 8;

function ensureFilterStyles() {
  if (typeof document === "undefined") return;
  if (document.querySelector('link[data-filtros-tablas]')) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = FILTER_STYLES_HREF;
  link.setAttribute("data-filtros-tablas", "1");
  document.head.appendChild(link);
}

function hasExplicitFilterConfig(tabla) {
  const config = getTableFilterConfig(tabla);
  return [config.pestanas, config.tabs, config.selectores, config.selects, config.rangos, config.ranges].some(
    (value) => value != null && !(Array.isArray(value) && value.length === 0)
  );
}

function isEmptyFilterValue(value) {
  const text = String(value == null ? "" : value).trim();
  return !text || /^(na|n\/a|-|—|–)$/i.test(text);
}

/** ¿El texto de la celda es numérico? (número, número + unidad, rango "12–27", lista "1.1 / 1.4") */
function looksNumericFilterValue(value) {
  const text = String(value == null ? "" : value).trim();
  if (!text) return false;
  const num = String.raw`-?\d+(?:[.,]\d+)*`;
  const unit = String.raw`(?:\s*[a-zA-Z%°µ²³Ω]{1,6}(?:\/[a-zA-Z]{1,4})?)?`;
  // "-" solo separa si va entre espacios o entre dígitos ("12-27"), así "403D-11G" no cuenta como número
  const sep = String.raw`(?:\s*(?:–|—|~|\/|a|to|hasta)\s*|\s+-\s+|(?<=\d)-(?=\d))`;
  const re = new RegExp(`^[~≈<>≤≥±Ø]?\\s*${num}${unit}(?:${sep}${num}${unit})*\\s*$`, "i");
  return re.test(text);
}

/** Números contenidos en una celda numérica: "12–27" -> [12, 27]; "1,500 kVA" -> [1500]. */
function extractFilterNumbers(value) {
  const text = String(value == null ? "" : value)
    .replace(/(\d),(\d{3})(?!\d)/g, "$1$2")
    .replace(/(\d)\s(\d{3})(?!\d)/g, "$1$2");
  // Signo negativo solo al inicio o tras un espacio (en "12-27" el guion es separador)
  const matches = text.match(/(?:^|(?<=[\s(]))-?\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?/g) || [];
  return matches
    .map((m) => parseFloat(m.replace(",", ".")))
    .filter((n) => !Number.isNaN(n));
}

function formatFilterNumber(value) {
  if (!Number.isFinite(value)) return "";
  const rounded = Math.round(value * 100) / 100;
  return String(rounded);
}

function extractColumnUnit(columnName) {
  const match = String(columnName || "").match(/\(([^)]{1,16})\)\s*$/);
  return match ? match[1].trim() : "";
}

function filterColumnStats(rows, index) {
  const values = rows
    .map((row) => (Array.isArray(row) ? row[index] : genericCellText(row, index)))
    .map((v) => String(v == null ? "" : v).replace(/\s+/g, " ").trim())
    .filter((v) => !isEmptyFilterValue(v));
  const counts = new Map();
  values.forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
  const numeric = values.filter(looksNumericFilterValue);
  const numbers = numeric.flatMap(extractFilterNumbers);
  return {
    total: values.length,
    distinct: counts.size,
    counts,
    numericRatio: values.length ? numeric.length / values.length : 0,
    min: numbers.length ? Math.min(...numbers) : NaN,
    max: numbers.length ? Math.max(...numbers) : NaN,
  };
}

function sortFilterOptions(entries) {
  return entries.sort((a, b) => String(a[0]).localeCompare(String(b[0]), undefined, { numeric: true, sensitivity: "base" }));
}

/**
 * Decide el tipo de control según los datos de la columna.
 * preferred: "range" | "select" | "tabs" | null (lo que pidió la configuración)
 */
function decideFilterKind(stats, preferred, rowCount) {
  const isNumeric = stats.numericRatio >= 0.7 && Number.isFinite(stats.min);
  if (preferred === "tabs") {
    if (stats.distinct >= 2 && stats.distinct <= FILTER_TABS_MAX) return "tabs";
    return stats.distinct <= FILTER_SELECT_MAX_OPTIONS ? "select" : "text";
  }
  if (preferred === "range") {
    if (isNumeric && stats.distinct >= 2) return "range";
    if (stats.distinct < 2) return null;
    return stats.distinct <= FILTER_SELECT_MAX_OPTIONS ? "select" : "text";
  }
  if (preferred === "select") {
    if (stats.distinct < 2) return null;
    if (stats.distinct <= FILTER_SELECT_MAX_OPTIONS) return "select";
    return isNumeric ? "range" : "text";
  }
  // Automático
  if (stats.distinct < 2) return null;
  if (isNumeric && stats.distinct >= 5) return "range";
  if (stats.distinct <= 12 && stats.distinct < rowCount) return "select";
  return null;
}

function filterIconFor(kind, label) {
  const key = normalizar(label || "");
  if (/hz|frecuencia|frequency/.test(key)) return "fa-wave-square";
  if (/motor|engine/.test(key)) return "fa-gears";
  if (/kva|kw|potencia|power|standby|prime|esp|prp/.test(key)) return "fa-bolt";
  if (/voltaje|voltage|tension/.test(key)) return "fa-plug";
  if (/presion|pressure|psi|bar/.test(key)) return "fa-gauge-simple-high";
  if (/caudal|flow/.test(key)) return "fa-water";
  if (/peso|weight/.test(key)) return "fa-weight-scale";
  if (/origen|origin|pais|country/.test(key)) return "fa-earth-americas";
  if (kind === "range") return "fa-sliders";
  if (kind === "text") return "fa-font";
  return "fa-list-ul";
}

function makeColumnFilter(kind, key, label, sections, colOf, stats) {
  const def = { kind, key, label, colOf, unit: extractColumnUnit(label) };
  if (kind === "range") {
    def.min = stats.min;
    def.max = stats.max;
  } else {
    def.options = sortFilterOptions(Array.from(stats.counts.entries())).map(([value, count]) => ({ value, count }));
  }
  def.rowValue = (row, section) => genericCellText(row, colOf(section));
  return def;
}

/** Filtros para una tabla general (una sola sección). */
function buildTableFilterDefs(section, tabla) {
  const columns = Array.isArray(tabla?.columnas) ? tabla.columnas : [];
  const rawRows = Array.isArray(tabla?.filas) ? tabla.filas : [];
  const config = getTableFilterConfig(tabla);
  const explicit = hasExplicitFilterConfig(tabla);
  const toList = (value) => (Array.isArray(value) ? value : value == null ? [] : [value]);
  const resolve = (ref) => genericResolveColumn(ref, columns);
  const usable = (i) => i >= 0 && !isDatasheetColumn(columns[i]);
  const used = new Set();
  const defs = [];
  const add = (index, preferred) => {
    if (!usable(index) || used.has(index)) return;
    const stats = filterColumnStats(rawRows, index);
    const kind = decideFilterKind(stats, preferred, rawRows.length);
    if (!kind) return;
    used.add(index);
    defs.push(makeColumnFilter(kind, `c${index}`, columns[index], [section], () => index, stats));
  };

  if (explicit) {
    const tabRef = config.pestanas != null ? config.pestanas : config.tabs;
    if (tabRef != null) add(resolve(tabRef), "tabs");
    toList(config.selectores != null ? config.selectores : config.selects).forEach((ref) => add(resolve(ref), "select"));
    toList(config.rangos != null ? config.rangos : config.ranges).forEach((ref) => add(resolve(ref), "range"));
  } else {
    // Sin configuración: la columna 0 como pestañas si tiene pocos valores, y el resto por tipo de dato.
    const first = filterColumnStats(rawRows, 0);
    if (!isModelColumn(columns[0]) && first.distinct >= 2 && first.distinct <= 6 && first.distinct < rawRows.length) {
      add(0, "tabs");
    }
    const auto = columns
      .map((_, i) => i)
      .filter((i) => !used.has(i) && usable(i) && !isModelColumn(columns[i]))
      .map((i) => ({ i, stats: filterColumnStats(rawRows, i) }));
    // Columnas de categoría (polos, voltaje, carcasa…) van como desplegable aunque sean números
    const autoKind = ({ i, stats }) =>
      looksLikeCategoryColumn(columns[i]) && stats.distinct >= 2 && stats.distinct <= FILTER_SELECT_MAX_OPTIONS
        ? "select"
        : decideFilterKind(stats, null, rawRows.length);
    auto
      .filter((col) => autoKind(col) === "select")
      .slice(0, 4)
      .forEach(({ i }) => add(i, "select"));
    auto
      .filter((col) => autoKind(col) === "range")
      .slice(0, 3)
      .forEach(({ i }) => add(i, "range"));
  }
  return defs;
}

/** Filtros para tablas de generadores (pueden ser varias secciones, una por Hz). */
function buildGeneratorFilterDefs(sections) {
  const EN = COMPRAS_IS_ENGLISH;
  const defs = [];
  const hzValues = new Map();
  sections.forEach((section) => {
    const hz = section.dataset.hz || "";
    if (!hz) return;
    hzValues.set(hz, (hzValues.get(hz) || 0) + section.querySelectorAll("tbody tr").length);
  });
  if (hzValues.size >= 2) {
    defs.push({
      kind: "tabs",
      key: "hz",
      label: EN ? "Frequency" : "Frecuencia",
      unit: "Hz",
      options: sortFilterOptions(Array.from(hzValues.entries())).map(([value, count]) => ({ value, count })),
      rowValue: (row, section) => section.dataset.hz || "",
      sectionLevel: true,
    });
  }

  const columnDef = (attr, key, preferred, labelOverride) => {
    const withCol = sections.filter((s) => Number(s.dataset[attr]) >= 0);
    if (!withCol.length) return;
    const colOf = (section) => Number(section.dataset[attr]);
    const rows = withCol.flatMap((s) => Array.from(s.querySelectorAll("tbody tr")).map((row) => genericCellText(row, colOf(s))));
    const stats = filterColumnStats(rows.map((v) => [v]), 0);
    const kind = decideFilterKind(stats, preferred, rows.length);
    if (!kind) return;
    const label = labelOverride || withCol[0]._tabla?.columnas?.[colOf(withCol[0])] || key;
    const def = makeColumnFilter(kind === "tabs" ? "select" : kind, key, label, withCol, colOf, stats);
    def.rowValue = (row, section) => (Number(section.dataset[attr]) >= 0 ? genericCellText(row, colOf(section)) : "");
    defs.push(def);
  };

  columnDef("engineCol", "engine", "select", EN ? "Engine" : "Motor");
  columnDef("espCol", "esp", "range", EN ? "ESP · Standby power (kVA)" : "Potencia ESP · Standby (kVA)");
  columnDef("prpCol", "prp", "range", EN ? "PRP · Prime power (kVA)" : "Potencia PRP · Prime (kVA)");
  columnDef("originCol", "origin", "select", EN ? "Country of origin" : "País de origen");
  return defs;
}

function filterFieldHtml(def, boardId) {
  const EN = COMPRAS_IS_ENGLISH;
  const label = escapeHtml(def.label);
  const icon = filterIconFor(def.kind, def.label);
  const head =
    `<span class="catalog-filter-label"><i class="fa-solid ${icon}" aria-hidden="true"></i>${label}` +
    `<span class="catalog-filter-dot" aria-hidden="true"></span></span>`;

  if (def.kind === "tabs") {
    const total = def.options.reduce((acc, o) => acc + o.count, 0);
    const unit = def.key === "hz" ? " Hz" : "";
    return (
      `<div class="catalog-filter-group" data-filter-key="${def.key}">` +
      `<span class="catalog-filter-group-label"><i class="fa-solid ${icon}" aria-hidden="true"></i>${label}` +
      `<span class="catalog-filter-dot" aria-hidden="true"></span></span>` +
      `<div class="catalog-freq-tabs" role="group" aria-label="${label}">` +
      `<button type="button" class="catalog-freq-tab is-active" data-filter-key="${def.key}" data-value="" aria-pressed="true">${EN ? "All" : "Todos"} · ${label} <span class="catalog-tab-count">${total}</span></button>` +
      def.options
        .map(
          (o) =>
            `<button type="button" class="catalog-freq-tab" data-filter-key="${def.key}" data-value="${escapeHtml(o.value)}" aria-pressed="false">` +
            `${escapeHtml(o.value)}${unit} <span class="catalog-tab-count">${o.count}</span></button>`
        )
        .join("") +
      `</div></div>`
    );
  }

  if (def.kind === "select") {
    return (
      `<label class="catalog-filter-field" data-filter-key="${def.key}">${head}` +
      `<select class="catalog-filter-control" data-filter-key="${def.key}">` +
      `<option value="">${EN ? "All" : "Todos"} · ${label} (${def.options.length} ${EN ? "options" : "opciones"})</option>` +
      def.options
        .map((o) => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.value)} · ${o.count}</option>`)
        .join("") +
      `</select></label>`
    );
  }

  if (def.kind === "text") {
    const listId = `${boardId}-${def.key}-list`;
    return (
      `<label class="catalog-filter-field" data-filter-key="${def.key}">${head}` +
      `<input type="search" class="catalog-filter-control" data-filter-key="${def.key}" list="${listId}" autocomplete="off" ` +
      `placeholder="${EN ? "Type to filter…" : "Escribe para filtrar…"}">` +
      `<datalist id="${listId}">${def.options.map((o) => `<option value="${escapeHtml(o.value)}"></option>`).join("")}</datalist>` +
      `</label>`
    );
  }

  // range
  const unit = def.unit ? ` ${escapeHtml(def.unit)}` : "";
  const min = formatFilterNumber(def.min);
  const max = formatFilterNumber(def.max);
  return (
    `<fieldset class="catalog-filter-field catalog-filter-range-group" data-filter-key="${def.key}">` +
    `<legend class="catalog-filter-label"><i class="fa-solid ${icon}" aria-hidden="true"></i>${label}` +
    `<span class="catalog-filter-dot" aria-hidden="true"></span></legend>` +
    `<div class="catalog-range-row">` +
    `<label class="catalog-range-sub"><span>${EN ? "From" : "Desde"}</span>` +
    `<input type="number" step="any" inputmode="decimal" class="catalog-filter-control" data-filter-key="${def.key}" data-bound="min" placeholder="${EN ? "min." : "mín."} ${escapeHtml(min)}"></label>` +
    `<label class="catalog-range-sub"><span>${EN ? "To" : "Hasta"}</span>` +
    `<input type="number" step="any" inputmode="decimal" class="catalog-filter-control" data-filter-key="${def.key}" data-bound="max" placeholder="${EN ? "max." : "máx."} ${escapeHtml(max)}"></label>` +
    `</div>` +
    `<p class="catalog-range-hint">${EN ? "In table" : "En la tabla"}: ${escapeHtml(min)} – ${escapeHtml(max)}${unit}</p>` +
    `<p class="catalog-range-warning" hidden>${EN ? "“From” is greater than “To”." : "“Desde” es mayor que “Hasta”."}</p>` +
    `</fieldset>`
  );
}

let FILTER_BOARD_SEQ = 0;

/**
 * Panel de filtros para una o varias secciones de tabla.
 * options: { defs, sections, searchHint, itemWord: "modelos"|"filas", multiSection }
 */
function buildFilterBoard(options) {
  ensureFilterStyles();
  const EN = COMPRAS_IS_ENGLISH;
  const { defs, sections, searchHint } = options;
  FILTER_BOARD_SEQ += 1;
  const boardId = `tblf${FILTER_BOARD_SEQ}`;
  const total = sections.reduce((acc, s) => acc + s.querySelectorAll("tbody tr").length, 0);
  if (!total) return null;
  const hasModels = sections.some((s) => s.querySelector(".table-model-chip"));
  const itemWord = hasModels ? (EN ? "models" : "modelos") : EN ? "results" : "resultados";
  const canCompare = sections.some((s) => s.querySelector(".catalog-row-check"));

  const board = document.createElement("div");
  board.className = "catalog-filters catalog-filters--v2";
  board.id = boardId;

  const placeholder = searchHint
    ? genericLocalize(searchHint)
    : EN
      ? "Model, code or any specification…"
      : "Modelo, código o cualquier especificación…";
  const tabsHtml = defs.filter((d) => d.kind === "tabs").map((d) => filterFieldHtml(d, boardId)).join("");
  const fieldsHtml = defs.filter((d) => d.kind !== "tabs").map((d) => filterFieldHtml(d, boardId)).join("");
  const extraCount = defs.filter((d) => d.kind !== "tabs").length;

  board.innerHTML =
    `<div class="catalog-filters-head">` +
    `<div class="catalog-filters-heading">` +
    `<span class="catalog-filters-kicker">${EN ? "Find your model" : "Encuentra tu modelo"}</span>` +
    `<h3 class="catalog-filters-title"><i class="fa-solid fa-filter" aria-hidden="true"></i>${EN ? "Filter the table" : "Filtrar la tabla"}</h3>` +
    `<p class="catalog-filters-intro">${EN
      ? "Combine one or more filters: the table updates instantly and only shows rows that meet all of them."
      : "Combina uno o varios filtros: la tabla se actualiza al instante y solo muestra las filas que cumplen todos."}</p>` +
    `</div>` +
    `<button type="button" class="catalog-export-btn"><i class="fa-solid fa-download" aria-hidden="true"></i>${EN ? "Export results" : "Exportar resultados"}</button>` +
    `</div>` +
    `<div class="catalog-filters-body">` +
    `<div class="catalog-filters-summary" role="status" aria-live="polite">` +
    `<span class="catalog-results-pill"><strong class="catalog-results-visible">${total}</strong> ${EN ? "of" : "de"} ` +
    `<span class="catalog-results-total">${total}</span> ${itemWord}</span>` +
    `<div class="catalog-active-filters"></div>` +
    `</div>` +
    tabsHtml +
    `<div class="catalog-filter-grid">` +
    `<label class="catalog-filter-field catalog-filter-search-field" data-filter-key="search">` +
    `<span class="catalog-filter-label"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>${EN ? "Search in the table" : "Buscar en la tabla"}` +
    `<span class="catalog-filter-dot" aria-hidden="true"></span></span>` +
    `<input type="search" class="catalog-filter-control" data-filter-key="search" autocomplete="off" placeholder="${escapeHtml(placeholder)}">` +
    `<small class="catalog-search-help">${EN
      ? "Several words are combined: e.g. “400 3L”."
      : "Puedes combinar palabras: ej. “400 3L”."}</small>` +
    `</label>` +
    fieldsHtml +
    `</div>` +
    `<div class="catalog-filter-actions">` +
    (extraCount
      ? `<button type="button" class="catalog-more-filters" aria-expanded="false"><i class="fa-solid fa-sliders" aria-hidden="true"></i>` +
        `<span>${EN ? "More filters" : "Más filtros"} (${extraCount})</span></button>`
      : "") +
    (canCompare
      ? `<button type="button" class="catalog-compare-btn" disabled>${EN ? "Compare selected (0)" : "Comparar seleccionados (0)"}</button>`
      : "") +
    `<button type="button" class="catalog-filters-clear" disabled><i class="fa-solid fa-xmark" aria-hidden="true"></i>` +
    `<span class="catalog-filters-clear-text">${EN ? "Clear filters" : "Limpiar filtros"}</span></button>` +
    `</div>` +
    `<div class="catalog-filters-empty" hidden>` +
    `<i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i>` +
    `<div><strong>${EN ? "No results match these filters." : "Ningún resultado cumple estos filtros."}</strong>` +
    `<span>${EN ? "Remove one of the filters above or clear them all." : "Quita alguno de los filtros de arriba o límpialos todos."}</span></div>` +
    `<button type="button" class="catalog-filters-empty-clear">${EN ? "Clear filters" : "Limpiar filtros"}</button>` +
    `</div>` +
    `</div>`;

  // Vista compacta: solo buscador (y pestañas); "Más filtros" despliega el resto.
  board.classList.add("catalog-filters--compact");
  const moreBtn = board.querySelector(".catalog-more-filters");
  if (moreBtn) {
    moreBtn.addEventListener("click", () => {
      const open = board.classList.toggle("is-open");
      moreBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }
  board._defs = defs;
  board._sections = sections;
  board._multiSection = !!options.multiSection;
  sections.forEach((s) => {
    s.dataset.totalRows = String(s.querySelectorAll("tbody tr").length);
    s._filterBoard = board;
  });
  return board;
}

function isTableSectionExpanded(section) {
  const content = section.querySelector(".table-content");
  return !!content && content.style.display !== "none" && content.style.display !== "";
}

/**
 * El panel se ve solo si alguna de sus tablas está desplegada.
 * Excepción: si los filtros dejaron todas las tablas en 0, el panel sigue visible
 * para que se pueda ver el aviso y limpiar los filtros.
 */
function syncFilterBoardVisibility(board) {
  const sections = board._sections || [];
  const allHiddenByFilters = sections.length > 0 && sections.every((s) => s.hidden);
  const anyExpanded = sections.some((s) => !s.hidden && isTableSectionExpanded(s));
  board.hidden = !anyExpanded && !allHiddenByFilters;
}

function readFilterBoardState(board) {
  const state = { search: "", searchRaw: "", values: {}, ranges: {} };
  const searchEl = board.querySelector('.catalog-filter-control[data-filter-key="search"]');
  state.searchRaw = String(searchEl?.value || "").trim();
  state.search = normalizeFilterText(state.searchRaw);
  board.querySelectorAll(".catalog-freq-tab.is-active").forEach((tab) => {
    if (tab.dataset.value) state.values[tab.dataset.filterKey] = tab.dataset.value;
  });
  board.querySelectorAll("select.catalog-filter-control").forEach((select) => {
    if (select.value) state.values[select.dataset.filterKey] = select.value;
  });
  board.querySelectorAll('input.catalog-filter-control[list]').forEach((input) => {
    const term = String(input.value || "").trim();
    if (term) state.values[input.dataset.filterKey] = term;
  });
  board.querySelectorAll('input.catalog-filter-control[data-bound]').forEach((input) => {
    const raw = String(input.value || "").trim().replace(",", ".");
    const value = raw === "" ? NaN : parseFloat(raw);
    if (Number.isNaN(value)) return;
    const key = input.dataset.filterKey;
    if (!state.ranges[key]) state.ranges[key] = {};
    state.ranges[key][input.dataset.bound] = value;
  });
  return state;
}

function rowMatchesFilters(row, section, defs, state) {
  if (state.search) {
    const text = normalizeFilterText(
      Array.from(row.querySelectorAll("td[data-col-index]"))
        .map((cell) => cell.textContent)
        .join(" ")
    );
    const words = state.search.split(/\s+/).filter(Boolean);
    if (!words.every((word) => text.includes(word))) return false;
  }
  for (const def of defs) {
    if (def.kind === "range") {
      const bounds = state.ranges[def.key];
      if (!bounds) continue;
      const cellText = def.rowValue(row, section);
      if (!looksNumericFilterValue(cellText)) return false;
      const nums = extractFilterNumbers(cellText);
      if (!nums.length) return false;
      const lo = Math.min(...nums);
      const hi = Math.max(...nums);
      // Celdas con rango ("12–27"): se muestran si se cruzan con el rango buscado
      if (bounds.min != null && hi < bounds.min) return false;
      if (bounds.max != null && lo > bounds.max) return false;
      continue;
    }
    const wanted = state.values[def.key];
    if (!wanted) continue;
    const cellValue = String(def.rowValue(row, section) || "").replace(/\s+/g, " ").trim();
    if (def.kind === "text") {
      if (!normalizeFilterText(cellValue).includes(normalizeFilterText(wanted))) return false;
    } else if (cellValue !== wanted) {
      return false;
    }
  }
  return true;
}

function describeActiveFilters(board, state) {
  const EN = COMPRAS_IS_ENGLISH;
  const active = [];
  board._defs.forEach((def) => {
    const label = def.label;
    if (def.kind === "range") {
      const b = state.ranges[def.key];
      if (!b) return;
      const unit = def.unit ? ` ${def.unit}` : "";
      let value;
      if (b.min != null && b.max != null) value = `${formatFilterNumber(b.min)} – ${formatFilterNumber(b.max)}${unit}`;
      else if (b.min != null) value = `${EN ? "from" : "desde"} ${formatFilterNumber(b.min)}${unit}`;
      else value = `${EN ? "up to" : "hasta"} ${formatFilterNumber(b.max)}${unit}`;
      active.push({ key: def.key, label, value });
      return;
    }
    const wanted = state.values[def.key];
    if (!wanted) return;
    const shown = wanted + (def.key === "hz" ? " Hz" : "");
    active.push({
      key: def.key,
      label,
      value: def.kind === "text" ? `${EN ? "contains" : "contiene"} “${wanted}”` : shown,
    });
  });
  if (state.searchRaw) {
    active.unshift({ key: "search", label: EN ? "Search" : "Búsqueda", value: `“${state.searchRaw}”` });
  }
  if (board.classList.contains("is-compare-mode")) {
    active.push({ key: "compare", label: EN ? "Showing" : "Mostrando", value: EN ? "only selected" : "solo seleccionados" });
  }
  return active;
}

function applyFilterBoard(board) {
  const EN = COMPRAS_IS_ENGLISH;
  const defs = board._defs || [];
  const sections = board._sections || [];
  const state = readFilterBoardState(board);
  const compareOnly = board.classList.contains("is-compare-mode");
  const active = describeActiveFilters(board, state);
  const anyFilter = active.length > 0;
  let visible = 0;
  let total = 0;
  let selected = 0;

  sections.forEach((section) => {
    const rows = Array.from(section.querySelectorAll("tbody tr"));
    total += rows.length;
    let sectionVisible = 0;
    rows.forEach((row) => {
      const checked = !!row.querySelector(".catalog-row-check")?.checked;
      if (checked) selected += 1;
      let show = rowMatchesFilters(row, section, defs, state);
      if (compareOnly && !checked) show = false;
      row.hidden = !show;
      if (show) sectionVisible += 1;
    });
    visible += sectionVisible;

    // Con varias tablas (generadores por Hz) se ocultan las que quedan sin resultados.
    if (board._multiSection) section.hidden = anyFilter && sectionVisible === 0;
    if (!section.hidden) {
      const content = section.querySelector(".table-content");
      if (content) content.style.display = "block";
      const title = section.querySelector(".table-title");
      if (title) {
        title.classList.add("expanded");
        title.classList.remove("collapsed");
        const icon = title.querySelector(".toggle-icon");
        if (icon) icon.textContent = "▼";
      }
    }
    section.classList.toggle("is-filtered", anyFilter);
    const pill = section.querySelector(".catalog-models-pill");
    if (pill) {
      if (!pill.dataset.original) pill.dataset.original = pill.textContent;
      const sectionTotal = Number(section.dataset.totalRows || rows.length);
      pill.textContent = anyFilter
        ? `${sectionVisible} ${EN ? "OF" : "DE"} ${sectionTotal}`
        : pill.dataset.original;
      pill.classList.toggle("is-filtered", anyFilter);
    }
  });

  const visibleEl = board.querySelector(".catalog-results-visible");
  const totalEl = board.querySelector(".catalog-results-total");
  if (visibleEl) visibleEl.textContent = String(visible);
  if (totalEl) totalEl.textContent = String(total);
  const pill = board.querySelector(".catalog-results-pill");
  if (pill) {
    pill.classList.toggle("is-filtered", anyFilter && visible > 0);
    pill.classList.toggle("is-empty", visible === 0);
  }

  const chips = board.querySelector(".catalog-active-filters");
  if (chips) {
    chips.innerHTML = anyFilter
      ? `<span class="catalog-active-filters-label">${EN ? "Applied filters:" : "Filtros aplicados:"}</span>` +
        active
          .map(
            (item) =>
              `<button type="button" class="catalog-active-chip" data-chip-key="${escapeHtml(item.key)}" title="${EN ? "Remove this filter" : "Quitar este filtro"}">` +
              `<span class="catalog-active-chip__label">${escapeHtml(item.label)}:</span> ` +
              `<span class="catalog-active-chip__value">${escapeHtml(item.value)}</span>` +
              `<span class="catalog-active-chip__x" aria-hidden="true">✕</span>` +
              `<span class="catalog-sr-only">${EN ? "Remove filter" : "Quitar filtro"}</span>` +
              `</button>`
          )
          .join("")
      : `<span class="catalog-active-filters-none">${EN ? "No filters applied: showing everything." : "Sin filtros aplicados: se muestra todo."}</span>`;
  }

  const activeKeys = new Set(active.map((a) => a.key));
  board.querySelectorAll(".catalog-filter-field[data-filter-key], .catalog-filter-group[data-filter-key]").forEach((el) => {
    el.classList.toggle("is-active", activeKeys.has(el.dataset.filterKey));
  });

  board.querySelectorAll(".catalog-filter-range-group").forEach((group) => {
    const b = state.ranges[group.dataset.filterKey] || {};
    const bad = b.min != null && b.max != null && b.min > b.max;
    const warning = group.querySelector(".catalog-range-warning");
    if (warning) warning.hidden = !bad;
    group.classList.toggle("is-invalid", bad);
  });

  const clearBtn = board.querySelector(".catalog-filters-clear");
  if (clearBtn) {
    clearBtn.disabled = !anyFilter;
    clearBtn.classList.toggle("is-ready", anyFilter);
    const text = clearBtn.querySelector(".catalog-filters-clear-text");
    const base = EN ? "Clear filters" : "Limpiar filtros";
    if (text) text.textContent = anyFilter ? `${base} (${active.length})` : base;
  }

  const empty = board.querySelector(".catalog-filters-empty");
  if (empty) empty.hidden = visible !== 0;

  syncFilterBoardVisibility(board);

  const compareBtn = board.querySelector(".catalog-compare-btn");
  if (compareBtn) {
    compareBtn.textContent = compareOnly
      ? EN ? `Show all (${selected} selected)` : `Ver todos (${selected} seleccionados)`
      : EN ? `Compare selected (${selected})` : `Comparar seleccionados (${selected})`;
    compareBtn.classList.toggle("is-active", compareOnly);
    compareBtn.disabled = selected === 0 && !compareOnly;
  }
}

function resetFilterBoardKey(board, key) {
  if (key === "compare") {
    board.classList.remove("is-compare-mode");
    return;
  }
  board.querySelectorAll(`.catalog-freq-tab[data-filter-key="${key}"]`).forEach((tab) => {
    const isAll = !tab.dataset.value;
    tab.classList.toggle("is-active", isAll);
    tab.setAttribute("aria-pressed", isAll ? "true" : "false");
  });
  board.querySelectorAll(`.catalog-filter-control[data-filter-key="${key}"]`).forEach((control) => {
    if (control.tagName === "SELECT") control.selectedIndex = 0;
    else control.value = "";
  });
}

function bindFilterBoard(board) {
  const sections = board._sections || [];
  const run = () => applyFilterBoard(board);

  board.querySelectorAll(".catalog-freq-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      board.querySelectorAll(`.catalog-freq-tab[data-filter-key="${btn.dataset.filterKey}"]`).forEach((tab) => {
        tab.classList.remove("is-active");
        tab.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("is-active");
      btn.setAttribute("aria-pressed", "true");
      run();
    });
  });
  board.querySelectorAll(".catalog-filter-control").forEach((control) => {
    control.addEventListener(control.tagName === "SELECT" ? "change" : "input", run);
  });
  board.querySelector(".catalog-active-filters")?.addEventListener("click", (event) => {
    const chip = event.target.closest(".catalog-active-chip");
    if (!chip) return;
    resetFilterBoardKey(board, chip.dataset.chipKey);
    run();
  });
  const clearAll = () => {
    board.classList.remove("is-compare-mode");
    ["search", ...(board._defs || []).map((d) => d.key)].forEach((key) => resetFilterBoardKey(board, key));
    sections.forEach((section) => {
      section.querySelectorAll(".catalog-row-check").forEach((box) => {
        box.checked = false;
      });
    });
    run();
  };
  board.querySelector(".catalog-filters-clear")?.addEventListener("click", clearAll);
  board.querySelector(".catalog-filters-empty-clear")?.addEventListener("click", clearAll);
  board.querySelector(".catalog-compare-btn")?.addEventListener("click", () => {
    board.classList.toggle("is-compare-mode");
    run();
  });
  board.querySelector(".catalog-export-btn")?.addEventListener("click", () => {
    exportCatalogFilterResults(sections);
  });
  sections.forEach((section) => {
    section.addEventListener("change", (event) => {
      if (event.target.closest(".catalog-row-check")) run();
    });
  });
  run();
}

// Compatibilidad: nombres anteriores usados en otras partes del código.
function buildCatalogFilterBoard(sections) {
  return buildFilterBoard({ defs: buildGeneratorFilterDefs(sections), sections, multiSection: true });
}

function bindCatalogFilters(board) {
  bindFilterBoard(board);
}

function buildGenericFilterBoard(section, tabla) {
  if (!section || !tabla) return null;
  const config = getTableFilterConfig(tabla);
  const hint = config.busqueda || config.search;
  return buildFilterBoard({
    defs: buildTableFilterDefs(section, tabla),
    sections: [section],
    searchHint: hint && typeof hint === "object" ? resolveLocalizedText(hint) : typeof hint === "string" ? hint : "",
    multiSection: false,
  });
}

function bindGenericFilterBoard(board) {
  bindFilterBoard(board);
}

// --- SECCIONES CMS (Strapi) ---

const STRAPI_SECTIONS_BASE = 'https://sales.ingprosuppliers.com';

function buildStrapiMediaUrl(url) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `${STRAPI_SECTIONS_BASE}${url.startsWith('/') ? url : `/${url}`}`;
}

function formatCmsInline(text) {
  return escapeHtml(String(text))
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
}

function isCmsBulletLine(line) {
  return /^[-*•]\s+\S/.test(line);
}

function isCmsNumberedLine(line) {
  return /^\d+[.)]\s+\S/.test(line);
}

function stripCmsBullet(line) {
  return String(line).replace(/^[-*•]\s+/, '');
}

function parseCmsTitle(titulo) {
  const raw = String(titulo || '').trim();
  const numbered = raw.match(/^(\d{1,2})\s*\/\s*(.+)$/);
  const rest = numbered ? numbered[2].trim() : raw;
  const parts = rest.split(/\s+[—–]\s+/);
  return {
    number: numbered ? String(numbered[1]).padStart(2, '0') : '',
    heading: (parts[0] || rest).trim(),
    subtitle: parts.slice(1).join(' — ').trim(),
  };
}

function renderCmsBulletList(items) {
  const texts = items.map(stripCmsBullet);
  const short = texts.length >= 2 && texts.every((item) => item.length <= 48);
  if (short) {
    return (
      `<ul class="cms-chip-list">` +
      texts.map((item) => `<li class="cms-chip">${formatCmsInline(item)}</li>`).join('') +
      `</ul>`
    );
  }
  return (
    `<ul class="cms-feature-list">` +
    texts
      .map(
        (item) =>
          `<li class="cms-feature">` +
          `<span class="cms-feature__mark" aria-hidden="true"></span>` +
          `<span class="cms-feature__text">${formatCmsInline(item)}</span>` +
          `</li>`
      )
      .join('') +
    `</ul>`
  );
}

function looksLikeCmsSpecBlock(lines) {
  if (lines.length < 2 || lines.length > 5) return false;
  if (lines.some((line) => isCmsBulletLine(line) || isCmsNumberedLine(line))) return false;
  if (lines[0].length > 90) return false;
  const titleLooksLikeLabel = !/[.!?]$/.test(lines[0]);
  const shortLines = lines.filter((line) => line.length <= 78).length;
  return titleLooksLikeLabel && shortLines >= Math.ceil(lines.length * 0.6);
}

function renderCmsLabeledBlock(label, innerHtml) {
  return (
    `<div class="cms-labeled-block">` +
    `<h4 class="cms-block-label">${formatCmsInline(label)}</h4>` +
    innerHtml +
    `</div>`
  );
}

function unwrapCmsHtmlFences(text) {
  let raw = String(text || '').replace(/\r\n/g, '\n').trim();
  if (!raw) return '';
  const fenced = raw.match(/^```(?:html|HTML)?\s*\n([\s\S]*?)\n?```$/);
  if (fenced) return fenced[1].trim();
  if (/^```/.test(raw)) {
    raw = raw.replace(/^```(?:html|HTML)?\s*\n?/, '').replace(/\n?```\s*$/, '').trim();
  }
  return raw;
}

function looksLikeCmsHtml(text) {
  const raw = unwrapCmsHtmlFences(text);
  if (!raw) return false;
  return /<(section|div|article|ul|ol|table|h[1-6]|p|style|header|aside)\b/i.test(raw);
}

// Los <style> que vienen dentro de una sección CMS se anteponen con el contenedor de la
// sección para que sus colores/tamaños ganen a las reglas generales de compras.css
// (p. ej. un título blanco sobre fondo oscuro no se vuelve azul oscuro).
const CMS_STYLE_SCOPE = '.compras-page-content .cms-seccion-card .cms-seccion-html';

function scopeCmsStyle(cssText) {
  if (typeof CSSStyleSheet === 'undefined') return cssText;
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(cssText);
    const prefix = (selector) =>
      selector
        .split(',')
        .map((part) => {
          const sel = part.trim();
          if (!sel) return sel;
          if (/^(:root|html|body)\b/i.test(sel)) return sel.replace(/^(:root|html|body)/i, CMS_STYLE_SCOPE);
          return `${CMS_STYLE_SCOPE} ${sel}`;
        })
        .join(', ');
    const walk = (rules) =>
      Array.from(rules)
        .map((rule) => {
          if (rule.selectorText) return `${prefix(rule.selectorText)} { ${rule.style.cssText} }`;
          if (rule.media && rule.cssRules) return `@media ${rule.media.mediaText} { ${walk(rule.cssRules)} }`;
          if (rule.conditionText && rule.cssRules) return `@supports ${rule.conditionText} { ${walk(rule.cssRules)} }`;
          return rule.cssText;
        })
        .join('\n');
    return walk(sheet.cssRules);
  } catch (_) {
    return cssText;
  }
}

function sanitizeCmsHtml(html) {
  if (typeof document === 'undefined') return String(html || '');
  const template = document.createElement('template');
  template.innerHTML = String(html || '');
  const forbidden = new Set([
    'SCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'BASE',
    'FORM', 'INPUT', 'TEXTAREA', 'SELECT', 'BUTTON',
  ]);

  const walk = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType !== 1) return;
      if (forbidden.has(child.tagName)) {
        child.remove();
        return;
      }
      [...child.attributes].forEach((attr) => {
        const name = attr.name.toLowerCase();
        const value = String(attr.value || '');
        if (name.startsWith('on')) child.removeAttribute(attr.name);
        if ((name === 'href' || name === 'src' || name === 'xlink:href') && /^\s*javascript:/i.test(value)) {
          child.removeAttribute(attr.name);
        }
      });
      if (child.tagName === 'STYLE') {
        child.textContent = scopeCmsStyle(
          String(child.textContent || '')
            .replace(/@import[^;]+;/gi, '')
            .replace(/expression\s*\(/gi, '')
        );
      }
      walk(child);
    });
  };

  walk(template.content);
  return template.innerHTML;
}

function renderCmsSectionBody(text) {
  const unwrapped = unwrapCmsHtmlFences(text);
  if (looksLikeCmsHtml(unwrapped)) {
    return `<div class="cms-seccion-html">${sanitizeCmsHtml(unwrapped)}</div>`;
  }
  return renderMarkdownBasic(text);
}

function renderMarkdownBasic(text) {
  if (!text) return '';
  const raw = String(text).replace(/\r\n/g, '\n').trim();
  if (!raw) return '';

  const blocks = raw.split(/\n\n+/).filter(Boolean);
  const html = [];
  let specBuffer = [];
  let i = 0;

  const flushSpecs = () => {
    if (!specBuffer.length) return;
    const cls = specBuffer.length > 1 ? 'cms-spec-grid' : 'cms-spec-stack';
    html.push(`<div class="${cls}">${specBuffer.join('')}</div>`);
    specBuffer = [];
  };

  while (i < blocks.length) {
    const block = blocks[i];
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);

    if (lines.length >= 2 && lines.every((l) => isCmsNumberedLine(l))) {
      flushSpecs();
      html.push(
        `<ol class="cms-step-list">` +
          lines
            .map((line) => {
              const m = line.match(/^(\d+)[.)]\s+(.+)$/);
              const num = m ? m[1].padStart(2, '0') : '01';
              const label = m ? m[2] : line;
              return (
                `<li class="cms-step-list__item">` +
                `<span class="cms-step-list__num" aria-hidden="true">${escapeHtml(num)}</span>` +
                `<span class="cms-step-list__text">${formatCmsInline(label)}</span>` +
                `</li>`
              );
            })
            .join('') +
          `</ol>`
      );
      i += 1;
      continue;
    }

    const bulletStart = lines.findIndex(isCmsBulletLine);
    if (bulletStart !== -1 && lines.slice(bulletStart).every(isCmsBulletLine)) {
      flushSpecs();
      const listHtml = renderCmsBulletList(lines.slice(bulletStart));
      const headingLines = lines.slice(0, bulletStart);
      html.push(
        headingLines.length
          ? renderCmsLabeledBlock(headingLines.join(' '), listHtml)
          : listHtml
      );
      i += 1;
      continue;
    }

    const stepMatch = block.match(/^(\d{1,2})[.)]\s+(.+)$/s);
    if (stepMatch && !block.includes('\n\n')) {
      flushSpecs();
      const num = String(stepMatch[1]).padStart(2, '0');
      const titleLine = String(stepMatch[2]).trim();
      const titleParts = titleLine.split('\n');
      const title = titleParts[0].trim();
      const inlineRest = titleParts.slice(1).join(' ').trim();
      let desc = inlineRest;
      if (!desc && blocks[i + 1] && !/^\d{1,2}[.)]\s+/.test(blocks[i + 1])) {
        desc = blocks[i + 1];
        i += 1;
      }
      html.push(
        `<div class="cms-step">` +
          `<span class="cms-step__num" aria-hidden="true">${escapeHtml(num)}</span>` +
          `<div class="cms-step__body">` +
          `<h4 class="cms-step__title">${formatCmsInline(title)}</h4>` +
          (desc
            ? `<p class="cms-step__desc">${formatCmsInline(desc).replace(/\n/g, '<br>')}</p>`
            : '') +
          `</div></div>`
      );
      i += 1;
      continue;
    }

    const mdImage = block.match(/^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/);
    if (mdImage) {
      flushSpecs();
      const alt = escapeHtml(mdImage[1] || 'Imagen');
      const src = escapeHtml(mdImage[2]);
      html.push(
        `<figure class="cms-inline-image"><img src="${src}" alt="${alt}" loading="lazy"></figure>`
      );
      i += 1;
      continue;
    }

    const headingMatch = lines[0] && lines[0].match(/^(#{2,4})\s+(.+)$/);
    if (headingMatch) {
      flushSpecs();
      const level = Math.min(headingMatch[1].length, 4);
      const rest = lines.slice(1);
      html.push(`<h${level} class="cms-md-heading">${formatCmsInline(headingMatch[2])}</h${level}>`);
      if (rest.length) {
        html.push(`<p>${rest.map((line) => formatCmsInline(line)).join('<br>')}</p>`);
      }
      i += 1;
      continue;
    }

    const noteLabel = lines[0] && lines[0].match(/^(nota|note|importante|important|aviso)\s*:?$/i);
    if (noteLabel) {
      const noteLines = lines.length >= 2 ? lines.slice(1) : [];
      if (!noteLines.length && blocks[i + 1]) {
        noteLines.push(...String(blocks[i + 1]).split('\n').map((line) => line.trim()).filter(Boolean));
        i += 1;
      }
      if (noteLines.length) {
        flushSpecs();
        html.push(
          `<aside class="cms-note">` +
          `<span class="cms-note__label">${formatCmsInline(lines[0].replace(/:$/, ''))}</span>` +
          `<p class="cms-note__text">${noteLines.map((line) => formatCmsInline(line)).join('<br>')}</p>` +
          `</aside>`
        );
        i += 1;
        continue;
      }
    }

    if (looksLikeCmsSpecBlock(lines)) {
      specBuffer.push(
        `<article class="cms-spec-card">` +
        `<h4 class="cms-spec-card__title">${formatCmsInline(lines[0])}</h4>` +
        lines
          .slice(1)
          .map((line) => `<p class="cms-spec-card__value">${formatCmsInline(line)}</p>`)
          .join('') +
        `</article>`
      );
      i += 1;
      continue;
    }

    if (lines.length === 1 && lines[0].length <= 72 && !/[.!?]$/.test(lines[0])) {
      flushSpecs();
      html.push(`<h4 class="cms-block-label">${formatCmsInline(lines[0])}</h4>`);
      i += 1;
      continue;
    }

    flushSpecs();
    html.push(`<p>${lines.map((line) => formatCmsInline(line)).join('<br>')}</p>`);
    i += 1;
  }

  flushSpecs();

  if (html[0] && html[0].startsWith('<p>')) {
    html[0] = html[0].replace('<p>', '<p class="cms-seccion-lead">');
  }

  return html.join('');
}

function pickCmsLocalizedText(esValue, enValue) {
  const es = String(esValue || "").trim();
  const en = String(enValue || "").trim();
  if (COMPRAS_IS_ENGLISH) return en || es;
  return es || en;
}

function isGenericCmsSectionTitle(titulo) {
  return /^(informaci[oó]n(_en)?|information|info|seccion|secci[oó]n|section)$/i.test(
    String(titulo || "").trim()
  );
}

function renderCmsSeccionesCard(seccion, index) {
  const hasImages = Array.isArray(seccion.imagenes) && seccion.imagenes.length > 0;
  const rawTitle = pickCmsLocalizedText(seccion.titulo, seccion.titulo_en);
  const bodyText = pickCmsLocalizedText(seccion.informacion, seccion.informacion_en);
  const title = parseCmsTitle(rawTitle);
  const showHeader = rawTitle && !isGenericCmsSectionTitle(rawTitle);
  const imagesHtml = hasImages
    ? `<div class="cms-seccion-gallery${seccion.imagenes.length === 1 ? ' cms-seccion-gallery--single' : ''}">` +
      seccion.imagenes
        .map(
          (img) =>
            `<figure class="cms-seccion-image">` +
            `<img src="${escapeHtml(img.url)}" alt="${escapeHtml(img.alt || title.heading)}" loading="lazy">` +
            `</figure>`
        )
        .join('') +
      `</div>`
    : '';

  const isHtml = looksLikeCmsHtml(bodyText);
  const infoHtml = bodyText
    ? `<div class="cms-seccion-body content-text${isHtml ? ' cms-seccion-body--html' : ''}">${renderCmsSectionBody(bodyText)}</div>`
    : '';

  const layoutClass = hasImages
    ? 'cms-seccion-layout cms-seccion-layout--media'
    : 'cms-seccion-layout';
  const altClass = index % 2 === 1 ? ' cms-seccion-card--alt' : '';
  const htmlClass = isHtml ? ' cms-seccion-card--html' : '';

  return (
    `<article class="cms-seccion-card${altClass}${htmlClass}">` +
    (showHeader
      ? `<header class="cms-seccion-header">` +
        (title.number
          ? `<span class="cms-seccion-kicker" aria-hidden="true">${escapeHtml(title.number)}</span>`
          : '') +
        `<div class="cms-seccion-heading">` +
        `<h3 class="cms-seccion-title">${escapeHtml(title.heading)}</h3>` +
        (title.subtitle
          ? `<p class="cms-seccion-subtitle">${escapeHtml(title.subtitle)}</p>`
          : '') +
        `</div>` +
        `</header>`
      : '') +
    `<div class="${layoutClass}">` +
    imagesHtml +
    infoHtml +
    `</div>` +
    `</article>`
  );
}

function normalizeStrapiSecciones(payload) {
  if (!payload) return [];

  const list = Array.isArray(payload.data)
    ? payload.data
    : Array.isArray(payload)
      ? payload
      : [];

  return list
    .map((entry) => {
      const attrs = entry?.attributes || entry || {};
      const mediaItems = attrs.imagenes?.data || attrs.imagenes || [];
      const imagenes = (Array.isArray(mediaItems) ? mediaItems : [])
        .map((item) => {
          const media = item?.attributes || item || {};
          return {
            url: buildStrapiMediaUrl(media.url),
            alt: media.alternativeText || media.name || '',
          };
        })
        .filter((img) => img.url);

      return {
        id: entry?.id || attrs.id,
        titulo: attrs.titulo || attrs.title || '',
        titulo_en: attrs.titulo_en || attrs.title_en || '',
        informacion: attrs.informacion || attrs.information || '',
        informacion_en: attrs.informacion_en || attrs.information_en || '',
        orden: Number(attrs.orden) || 0,
        imagenes,
      };
    })
    .filter((seccion) =>
      pickCmsLocalizedText(seccion.informacion, seccion.informacion_en) ||
      pickCmsLocalizedText(seccion.titulo, seccion.titulo_en) ||
      (seccion.imagenes && seccion.imagenes.length)
    )
    .sort((a, b) => a.orden - b.orden);
}

function buildSeccionesApiUrls(itemId) {
  const encodedId = encodeURIComponent(itemId);
  return [
    `${STRAPI_SECTIONS_BASE}/api/secciones/producto/${encodedId}?populate=imagenes&sort=orden:asc`,
    `${STRAPI_SECTIONS_BASE}/api/secciones?filters[producto][item_id][$eq]=${encodedId}&populate=imagenes&sort=orden:asc`,
  ];
}

async function fetchProductSecciones(itemId) {
  if (!itemId) return [];

  let lastError = null;

  for (const url of buildSeccionesApiUrls(itemId)) {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        lastError = new Error(`HTTP ${response.status}`);
        continue;
      }

      const payload = await response.json();
      const secciones = normalizeStrapiSecciones(payload);
      if (secciones.length) return secciones;

      if (Array.isArray(payload?.data) && payload.data.length === 0) {
        return [];
      }
    } catch (error) {
      lastError = error;
      console.warn(`No se pudieron cargar secciones desde ${url}:`, error.message);
    }
  }

  if (lastError) {
    console.warn('Secciones CMS no disponibles para el producto:', lastError.message);
  }

  return [];
}

function toggleCmsSeccionesTabVisibility(hasSections) {
  document.querySelectorAll('.js-cms-secciones-tab').forEach((btn) => {
    btn.hidden = !hasSections;
  });

  const section = document.getElementById('cms-secciones');
  if (section) {
    section.hidden = !hasSections;
    if (!hasSections) section.classList.remove('active');
  }
  updateActiveProductTabOnScroll();
}

function renderCmsSecciones(secciones) {
  const container = document.getElementById('cmsSeccionesContainer');
  if (!container) return;

  if (!secciones.length) {
    container.innerHTML = '';
    toggleCmsSeccionesTabVisibility(false);
    return;
  }

  ensureFilterStyles();
  container.innerHTML = secciones.map(renderCmsSeccionesCard).join('');
  toggleCmsSeccionesTabVisibility(true);
  // Enlaces a otros productos dentro del HTML: <a data-product-ref="1598#m-4B3.9-G11">
  try {
    hydrateProductRefLinks(container);
  } catch (_) {}
}

async function loadProductSecciones() {
  const selectedProduct = JSON.parse(localStorage.getItem('selectedProduct') || 'null');
  const itemId = selectedProduct?.item_id;

  if (!itemId) {
    toggleCmsSeccionesTabVisibility(false);
    return;
  }

  try {
    const secciones = await fetchProductSecciones(itemId);
    renderCmsSecciones(secciones);
  } catch (error) {
    console.warn('Error cargando secciones del producto:', error);
    toggleCmsSeccionesTabVisibility(false);
  }
}

// --- INICIALIZACIÓN ---
function applyProductPageChrome() {
  initProductBreadcrumb();
  window.siteLayout?.setActiveNav?.('productos');
}

document.addEventListener("DOMContentLoaded", async () => {
  await cargarProductoPorSlug();

  // Si vino de catálogo lean (localStorage), pedir ficha completa por ID
  try {
    const cached = JSON.parse(localStorage.getItem("selectedProduct") || "null");
    if (cached && productNeedsHydration(cached)) {
      const full = await fetchFullProduct(cached);
      if (full) localStorage.setItem("selectedProduct", JSON.stringify(full));
    }
  } catch (_) {}

  loadSelectedProduct();
  await loadProductSecciones();
  applyProductPageChrome();
  loadRelatedProducts();
  setupDatasheetLinks();
  setupAddToCart();
  updateCartCount();
  setupSearch();
  setupBrands();
  setupMobileMenu();
  setupCategoryDropdown();
  initStickyProductTabs();
});

window.addEventListener('load', applyProductPageChrome);

/* =========================================================
   Breadcrumb del producto (Categoría › Subcategoría › Ítem)
   Si la BD trae el item como categoría (ej: "Otros... - M337"),
   se busca ese código en Categorias.js y se reconstruye la jerarquía real.
   ========================================================= */
function _bcExtractCode(value) {
  const raw = String(value || '').toUpperCase().trim();
  // G205a, G206, Z204hh, y códigos con guión final tipo G205a-
  const match = raw.match(/\b([A-Z]\d{3,4}[A-Z]{0,3})-?\b/);
  return match ? match[1] : '';
}

function _bcCleanText(value) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
}

function _bcNormalize(value) {
  return _bcCleanText(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/®/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function _bcIsGeneric(value) {
  const text = _bcNormalize(value);
  return !text || ['general', 'sin categoria', 'sin subcategoria', 'null', 'undefined', 'n a', 'na'].includes(text);
}

function _bcGetCategoriasArray() {
  try {
    if (typeof categorias !== 'undefined' && Array.isArray(categorias)) return categorias;
  } catch (_) {}

  if (window.categorias && Array.isArray(window.categorias)) return window.categorias;
  return [];
}

function lookupCategoriaByCodigo(codigoOTexto) {
  const categoriasData = _bcGetCategoriasArray();
  if (!categoriasData.length) return null;

  const wantedCode = _bcExtractCode(codigoOTexto);
  const wantedText = _bcNormalize(codigoOTexto);
  if (!wantedCode && !wantedText) return null;

  for (const categoriaObj of categoriasData) {
    const categoriaTitulo = _bcCleanText(categoriaObj && (categoriaObj.titulo || categoriaObj.name));
    const subcategorias = Array.isArray(categoriaObj && categoriaObj.subcategorias)
      ? categoriaObj.subcategorias
      : [];

    for (const subcategoriaObj of subcategorias) {
      const subcategoriaTitulo = _bcCleanText(subcategoriaObj && (subcategoriaObj.subtitulo || subcategoriaObj.name));
      const subsubs = Array.isArray(subcategoriaObj && subcategoriaObj.subsubcategorias)
        ? subcategoriaObj.subsubcategorias
        : [];

      // Taxonomía v2: Categoría > Subcategoría > Sub-subcategoría > Familia/Producto
      if (subsubs.length) {
        for (const ss of subsubs) {
          const subsubTitulo = _bcCleanText(ss && (ss.subtitulo || ss.name));
          const ssCode = _bcExtractCode(ss && ss.code);

          // Match directo de sub-subcategoría (ej. G206 Crimping tools sin familias)
          if (
            (wantedCode && ssCode && ssCode === wantedCode) ||
            (!wantedCode && wantedText && _bcNormalize(subsubTitulo) === wantedText)
          ) {
            return {
              categoria: categoriaTitulo,
              subcategoria: subcategoriaTitulo,
              subsubcategoria: subsubTitulo,
              item: '',
              codigo: ssCode || wantedCode,
              path: _bcCleanText(ss.path) || '',
            };
          }

          const familias = Array.isArray(ss && ss.familias) ? ss.familias : [];
          const familyList = familias.length
            ? familias
            : (Array.isArray(ss && ss.items) ? ss.items.map((it) => {
                const label = _bcCleanText(it);
                return { code: _bcExtractCode(label), name: label.replace(/\s*-\s*[A-Z]\d{3,4}[A-Za-z]{0,3}-?\s*$/i, '').trim(), label, path: '' };
              }) : []);

          for (const fam of familyList) {
            const itemCode = _bcExtractCode(fam.code || fam.label || fam.name);
            const itemName = _bcCleanText(fam.name || String(fam.label || '').replace(/\s*-\s*[A-Z]\d{3,4}[A-Za-z]{0,3}-?\s*$/i, '').trim());
            const itemLabel = _bcCleanText(fam.label || (itemCode ? `${itemName} - ${itemCode}` : itemName));
            const itemNorm = _bcNormalize(itemLabel);
            const nameNorm = _bcNormalize(itemName);

            if ((wantedCode && itemCode === wantedCode) || (!wantedCode && wantedText && (itemNorm === wantedText || nameNorm === wantedText))) {
              const famPath = _bcCleanText(fam.path) || '';
              const pathParts = famPath ? famPath.split(/\s*>\s*/).map(_bcCleanText).filter(Boolean) : [];
              // Si el path termina en la familia, el "item" del breadcrumb es esa hoja;
              // si el path solo llega a la sub-sub (3 niveles), no duplicar el nombre.
              const leafItem = pathParts.length >= 4 ? (itemName || itemLabel) : (pathParts.length === 3 ? '' : (itemName || itemLabel));
              return {
                categoria: categoriaTitulo,
                subcategoria: subcategoriaTitulo,
                subsubcategoria: subsubTitulo,
                item: leafItem,
                codigo: itemCode || wantedCode,
                path: famPath || _bcCleanText(ss.path) || '',
              };
            }
          }
        }
        continue;
      }

      // Fallback legacy: items planos bajo la subcategoría
      const items = Array.isArray(subcategoriaObj && subcategoriaObj.items)
        ? subcategoriaObj.items
        : [];

      for (const itemOriginal of items) {
        const item = _bcCleanText(itemOriginal);
        const itemCode = _bcExtractCode(item);
        const itemText = _bcNormalize(item);
        const itemName = item.replace(/\s*-\s*[A-Z]\d{3,4}[A-Za-z]{0,3}-?\s*$/i, '').trim();

        if (wantedCode && itemCode === wantedCode) {
          return {
            categoria: categoriaTitulo,
            subcategoria: subcategoriaTitulo,
            subsubcategoria: '',
            item: itemName || item,
            codigo: itemCode,
            path: '',
          };
        }

        if (!wantedCode && wantedText && itemText === wantedText) {
          return {
            categoria: categoriaTitulo,
            subcategoria: subcategoriaTitulo,
            subsubcategoria: '',
            item: itemName || item,
            codigo: itemCode,
            path: '',
          };
        }
      }
    }
  }

  return null;
}

function _bcFormatItemLabel(item, codigo) {
  const itemText = _bcCleanText(item);
  const code = _bcExtractCode(codigo) || _bcExtractCode(itemText);
  if (!itemText) return '';
  if (!code || _bcExtractCode(itemText)) return itemText;
  return `${itemText} - ${code}`;
}

function _bcGetSelectedProduct() {
  try {
    return JSON.parse(localStorage.getItem('selectedProduct') || 'null');
  } catch (_) {
    return null;
  }
}

function _bcAddCandidate(candidates, value) {
  const text = _bcCleanText(value);
  if (text && !candidates.includes(text)) candidates.push(text);
}

function _bcResolveHierarchyFromProduct(params, selectedProduct) {
  const candidates = [];

  // Priorizar campos con código de taxonomía; cf_item es nombre EN del producto (no categoría)
  _bcAddCandidate(candidates, params.get('codigo'));
  _bcAddCandidate(candidates, params.get('categoria'));
  _bcAddCandidate(candidates, params.get('item'));
  _bcAddCandidate(candidates, params.get('subcategoria'));

  if (selectedProduct) {
    [
      selectedProduct.categoria,
      selectedProduct.category,
      selectedProduct.category_name,
      selectedProduct.codigo_categoria,
      selectedProduct.categoria_codigo,
      selectedProduct.category_code,
      selectedProduct.cf_codigo_categoria,
      selectedProduct.cf_codigo,
      selectedProduct.codigo,
      selectedProduct.code,
      selectedProduct.cf_subcategoria,
      selectedProduct.subcategoria,
      selectedProduct.subcategory,
      selectedProduct.item,
      // cf_item / cf_categoria / cf_category al final: no son la taxonomía técnica
      selectedProduct.cf_item,
      selectedProduct.cf_categoria,
      selectedProduct.cf_category,
    ].forEach(value => _bcAddCandidate(candidates, value));
  }

  // Primero intentar candidatos que traen código (G206, G205a, ...)
  for (const candidate of candidates) {
    if (!_bcExtractCode(candidate)) continue;
    const hierarchy = lookupCategoriaByCodigo(candidate);
    if (hierarchy) return hierarchy;
  }
  for (const candidate of candidates) {
    if (_bcExtractCode(candidate)) continue;
    const hierarchy = lookupCategoriaByCodigo(candidate);
    if (hierarchy) return hierarchy;
  }

  return null;
}

function initProductBreadcrumb() {
  const ol = document.getElementById('sectionBreadcrumbList') || document.getElementById('productBreadcrumb');
  if (!ol) return;

  function slugToTitle(s) {
    return String(s || '')
      .replace(/-/g, ' ')
      .replace(/\b\w/g, l => l.toUpperCase());
  }

  function hydrateParamsFromPath() {
    const path = window.location.pathname || "";
    const shortMatch = path.match(/^\/producto\/([^/]+)\/?$/);
    if (shortMatch) {
      const qp = new URLSearchParams(window.location.search);
      if (!qp.get("slug")) {
        qp.set("slug", decodeURIComponent(shortMatch[1]));
      }
      return qp;
    }

    const legacyMatch = path.match(
      /^\/producto\/([^/]+)\/([^/]+)\/([^/]+)\/([^/]+)\/?$/
    );
    if (!legacyMatch) return new URLSearchParams(window.location.search);

    const [, cat, sub, item, slug] = legacyMatch;
    const qp = new URLSearchParams(window.location.search);
    if (!qp.get("categoria")) qp.set("categoria", slugToTitle(decodeURIComponent(cat)));
    if (!qp.get("subcategoria")) qp.set("subcategoria", slugToTitle(decodeURIComponent(sub)));
    if (!qp.get("item")) qp.set("item", slugToTitle(decodeURIComponent(item)));
    if (!qp.get("slug")) qp.set("slug", decodeURIComponent(slug));
    return qp;
  }

  const params = hydrateParamsFromPath();
  const selectedProduct = _bcGetSelectedProduct();

  let categoria = _bcCleanText(params.get('categoria'));
  let subcategoria = _bcCleanText(params.get('subcategoria'));
  let subsubcategoria = _bcCleanText(params.get('subsubcategoria'));
  let item = _bcCleanText(params.get('item'));
  let codigo = _bcExtractCode(params.get('codigo'));

  const resolved = _bcResolveHierarchyFromProduct(params, selectedProduct);
  if (resolved) {
    categoria = resolved.categoria;
    subcategoria = resolved.subcategoria;
    subsubcategoria = resolved.subsubcategoria || '';
    item = resolved.item;
    codigo = resolved.codigo;
    // Preferir path oficial de la taxonomía v2
    if (resolved.path) {
      const parts = resolved.path.split(/\s*>\s*/).map(_bcCleanText).filter(Boolean);
      if (parts[0]) categoria = parts[0];
      if (parts[1]) subcategoria = parts[1];
      if (parts[2]) subsubcategoria = parts[2];
      if (parts[3]) item = parts[3];
      else if (parts.length <= 3) item = ''; // hoja = sub-sub (ej. G206); el producto va después
    }
  } else if (selectedProduct) {
    // cf_categoria / cf_category son industria, NO categoría técnica
    if (_bcIsGeneric(categoria)) {
      categoria = _bcCleanText(
        selectedProduct.categoria ||
          selectedProduct.category ||
          selectedProduct.category_name ||
          ""
      );
    }
    if (_bcIsGeneric(subcategoria)) subcategoria = _bcCleanText(selectedProduct.cf_subcategoria || selectedProduct.subcategoria || selectedProduct.subcategory);
    if (_bcIsGeneric(item)) item = _bcCleanText(selectedProduct.cf_item || selectedProduct.item);
    if (!codigo) codigo = _bcExtractCode(selectedProduct.codigo_categoria || selectedProduct.categoria_codigo || selectedProduct.category_code || selectedProduct.cf_codigo_categoria || selectedProduct.cf_codigo || selectedProduct.codigo || selectedProduct.code);
  }

  if (_bcIsGeneric(categoria)) categoria = '';
  if (_bcIsGeneric(subcategoria)) subcategoria = '';
  if (_bcIsGeneric(subsubcategoria)) subsubcategoria = '';
  if (_bcIsGeneric(item)) item = '';

  const itemCode = _bcExtractCode(item);
  if (itemCode && !codigo) codigo = itemCode;

  try {
    const isShortProductUrl = /^\/product(?:o)?\/[^/]+\/?$/.test(window.location.pathname || "");
    if (isShortProductUrl && window.location.search) {
      history.replaceState(null, "", window.location.pathname);
    }
  } catch (_) {}

  const productosUrl = COMPRAS_IS_ENGLISH ? "/pages_us/productos_us.html" : "/pages/productos.html";
  const esc = (s) => String(s == null ? '' : s)
    .replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));

  function buildCrumbs(productName) {
    const crumbs = [
      {
        label: COMPRAS_IS_ENGLISH ? "Home" : "Inicio",
        href: COMPRAS_IS_ENGLISH ? "/pages_us/Home_us.html" : "/pages/index.html",
      },
      {
        label: COMPRAS_IS_ENGLISH ? "Products" : "Productos",
        href: `${productosUrl}?section=inicio`,
      },
    ];

    if (categoria) {
      crumbs.push({
        label: categoria,
        href: `${productosUrl}?categoria=${encodeURIComponent(categoria)}`,
      });
    }

    if (subcategoria) {
      crumbs.push({
        label: subcategoria,
        href: `${productosUrl}?subcategoria=${encodeURIComponent(subcategoria)}`
          + (categoria ? `&categoria=${encodeURIComponent(categoria)}` : ''),
      });
    }

    if (subsubcategoria) {
      crumbs.push({
        label: subsubcategoria,
        href: `${productosUrl}?subsubcategoria=${encodeURIComponent(subsubcategoria)}`
          + (subcategoria ? `&subcategoria=${encodeURIComponent(subcategoria)}` : '')
          + (categoria ? `&categoria=${encodeURIComponent(categoria)}` : ''),
      });
    }

    // En breadcrumb mostramos el nombre de familia (sin forzar código)
    const itemLabel = _bcCleanText(item) || _bcFormatItemLabel(item, codigo);
    if (itemLabel) {
      crumbs.push({
        label: itemLabel,
        href: `${productosUrl}?item=${encodeURIComponent(itemLabel)}`
          + (codigo ? `&codigo=${encodeURIComponent(codigo)}` : '')
          + (subsubcategoria ? `&subsubcategoria=${encodeURIComponent(subsubcategoria)}` : '')
          + (subcategoria ? `&subcategoria=${encodeURIComponent(subcategoria)}` : '')
          + (categoria ? `&categoria=${encodeURIComponent(categoria)}` : ''),
      });
    }

    if (productName) crumbs.push({ label: productName, href: null });
    return crumbs;
  }

  function render(productName) {
    const crumbs = buildCrumbs(_bcCleanText(productName));
    ol.innerHTML = crumbs.map((c, i) => {
      const isLast = i === crumbs.length - 1;
      if (!c.href || isLast) {
        return `<li${isLast ? ' aria-current="page"' : ''}><span class="${isLast ? 'bc-current' : ''}">${esc(c.label)}</span></li>`;
      }
      return `<li><a href="${c.href}">${esc(c.label)}</a></li>`;
    }).join('');
  }

  let initialName = '';
  if (selectedProduct && selectedProduct.name) initialName = productDisplayName(selectedProduct);
  render(initialName);

  const nameEl = document.getElementById('product-name');
  if (nameEl) {
    const tryRender = () => {
      const txt = _bcCleanText(nameEl.textContent);
      if (txt && !/^cargando/i.test(txt)) {
        render(txt);
        return true;
      }
      return false;
    };

    if (!tryRender()) {
      const obs = new MutationObserver(() => {
        if (tryRender()) obs.disconnect();
      });
      obs.observe(nameEl, { childList: true, characterData: true, subtree: true });
      setTimeout(() => obs.disconnect(), 10000);
    }
  }
}

window.initProductBreadcrumb = initProductBreadcrumb;

/* =========================================================
   FICHA v4 (2026-11-25): despiece interactivo, enlaces a una fila exacta
   y guía "¿Qué grupo necesito?". Se configuran en el campo `tablas`:

   "despiece": { "src": "/data/despiece-doosan-p126ti.json", "motor": "Doosan P126TI",
                 "manual": "Manual P126TI", "referencia": true,
                 "titulo": {es,en}, "lead": {es,en}, "fuente": {es,en}, "fuente_nota": {es,en} }
   "guia": { "tabla": 2, "col": { "modelo": 0, "tipo": 1, "esp": 2, "prp": 4, "tension": 10, "motor": 7 },
             "titulo": {es,en}, "intro": {es,en} }

   Enlace a una fila: /producto/...#m-CT-0250D (busca la fila cuya 1.ª columna es CT-0250D,
   abre su tabla, la resalta y hace scroll). En celdas: [CT-0250D](ref:1125#m-CT-0250D).
========================================================= */

const DESPIECE_JS = "/js/despiece.js?v=20261126a";
const DESPIECE_CSS = "/css/despiece.css?v=20261126a";

function loadScriptOnce(src, attr) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[${attr}]`)) return resolve();
    const s = document.createElement("script");
    s.src = src;
    s.setAttribute(attr, "1");
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
    document.head.appendChild(s);
  });
}

function loadStyleOnce(href, attr) {
  if (document.querySelector(`link[${attr}]`)) return;
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = href;
  l.setAttribute(attr, "1");
  document.head.appendChild(l);
}

/** Añade un repuesto del despiece a la cotización (carrito). */
window.ingproAddPartToCart = function (part, qty, cfg) {
  if (!part) return;
  const amount = Math.max(1, Number(qty) || 1);
  const selectedProduct = JSON.parse(localStorage.getItem("selectedProduct") || "null") || {};
  const code = String(part.part_no || `Fig ${part.fig}-${part.find_no}`).trim();
  const ref = cfg && cfg.__cum
    ? ` Cummins ${cfg.motor || ""}`
    : cfg && cfg.referencia
      ? ` (ref. ${cfg.motor || ""})`
      : "";
  const figLabel = cfg && cfg.__cum ? (COMPRAS_IS_ENGLISH ? "Option" : "Opción") : "Fig";
  const item = {
    id: `${selectedProduct.item_id || "item"}::parte::${code}`,
    name: `${COMPRAS_IS_ENGLISH ? "Spare part" : "Repuesto"}${ref} · ${part.part_name || code} · ${figLabel} ${part.fig}`,
    partNumber: code,
    brand: selectedProduct.cf_marca || selectedProduct.brand || "",
    image: getImageUrl(selectedProduct) || "/img/no-image.png",
    quantity: amount,
    categoria: selectedProduct.cf_categoria || selectedProduct.categoria || "",
    modelo: code,
  };
  const cart = JSON.parse(sessionStorage.getItem("cartItems") || "[]");
  const existing = cart.find((e) => String(e.id) === String(item.id));
  if (existing) existing.quantity += amount;
  else cart.push(item);
  sessionStorage.setItem("cartItems", JSON.stringify(cart));
  updateCartCount();
  showCartAddedDock();
};

async function renderProductDespiece(product) {
  const cfg = readTablasPayloadObject(product).despiece;
  const old = document.getElementById("ip-despiece");
  if (old) old.remove();
  if (!cfg || typeof cfg !== "object") return;
  // Origen de los datos (en este orden):
  //  1) "src": archivo JSON del sitio (/data/...)
  //  2) "parts" / "figuras" escritos dentro del propio despiece en Strapi
  //  3) la lista "repuestos" del producto (Strapi) — basta con poner "despiece": {}
  if (Array.isArray(cfg.motores) && cfg.motores.length) return renderDespieceMotores(product, cfg);
  let inline = null;
  if (!cfg.src) {
    const own = Array.isArray(cfg.parts) ? cfg.parts : Array.isArray(cfg.repuestos) ? cfg.repuestos : null;
    const rep = parseProductTablasPayload(product && product.tablas).repuestos;
    const parts = own || (rep && Array.isArray(rep.parts) ? rep.parts : null);
    if (!parts || !parts.length) return;
    const fix = (u) => (/^\/uploads\//.test(String(u || "")) ? STRAPI_SECTIONS_BASE + u : u);
    inline = {
      parts: parts.map((x) => ({ ...x, image: fix(x.image) })),
      figures: (cfg.figuras || cfg.figures || []).map((f) => ({ ...f, image: fix(f.image) })),
    };
  }
  const anchor = document.getElementById("tablas");
  if (!anchor || !anchor.parentNode) return;
  const sec = document.createElement("section");
  sec.id = "ip-despiece";
  sec.className = "ip-despiece-section section";
  sec.innerHTML = `<p class="ip-despiece-loading">${COMPRAS_IS_ENGLISH ? "Loading breakdown…" : "Cargando despiece…"}</p>`;
  anchor.parentNode.insertBefore(sec, anchor.nextSibling);
  try {
    loadStyleOnce(DESPIECE_CSS, "data-despiece-css");
    const [data] = await Promise.all([
      inline
        ? Promise.resolve(inline)
        : fetch(cfg.src).then((r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.json();
          }),
      loadScriptOnce(DESPIECE_JS, "data-despiece-js"),
    ]);
    if (!window.ingproDespiece) throw new Error("despiece.js no cargó");
    const eqMap1 = await resolveDespieceEquivalencias(cfg);
    window.ingproDespiece.mount(sec, data, { ...cfg, en: COMPRAS_IS_ENGLISH, __eq: eqMap1 });
  } catch (error) {
    console.warn("No se pudo cargar el despiece:", error);
    sec.remove();
  }
}


/* Equivalencias del despiece (p. ej. filtros Baldwin): "equivalencias": { "3930942": { "codigo": "BF1280", "ref": "1605" } } */
async function resolveDespieceEquivalencias(cfg) {
  const eq = cfg && cfg.equivalencias;
  if (!eq || typeof eq !== "object") return null;
  let products = [];
  try { products = await getCatalogProducts(); } catch (_) {}
  const out = {};
  Object.entries(eq).forEach(([pn, v]) => {
    if (!v || !v.codigo) return;
    const prod = v.ref ? findCatalogProduct(products, String(v.ref)) : null;
    const url = v.url || (prod ? `${buildProductUrl(prod)}#m-${encodeURIComponent(v.codigo)}` : "");
    out[String(pn).trim()] = { codigo: v.codigo, url };
  });
  return out;
}

/* Varios motores con su catálogo: "despiece": { "motores": [{ "motor": "4BT3.9-G2", "src": "/data/....json", "nota": {es,en} }], "inicial": "6BTA5.9-G2", "otros": {es,en} } */
async function renderDespieceMotores(product, cfg) {
  const EN = COMPRAS_IS_ENGLISH;
  const anchor = document.getElementById("tablas");
  if (!anchor || !anchor.parentNode) return;
  const list = cfg.motores.filter((m) => m && m.motor && m.src);
  const sec = document.createElement("section");
  sec.id = "ip-despiece";
  sec.className = "ip-despiece-section section";
  const otros = relatedText(cfg.otros) || (EN
    ? "Real Cummins catalogs available for these engines. For any other engine, send us its ESN (engine serial number) and we quote the exact part."
    : "Catálogos reales de Cummins disponibles para estos motores. Para cualquier otro motor, envíenos el ESN (número de serie del motor) y le cotizamos la pieza exacta.");
  sec.innerHTML = `<div class="ip-desp-pick"><b>${EN ? "Engine breakdown" : "Despiece por motor"}</b>` +
    `<div class="ip-desp-pick__chips">${list.map((m, i) => `<button type="button" data-i="${i}">Cummins ${escapeHtml(m.motor)}</button>`).join("")}</div>` +
    `<small>${escapeHtml(otros)} <a href="#" data-adv-desp>${EN ? "Talk to an advisor" : "Hablar con un asesor"}</a></small></div><div class="ip-desp-body"><p class="ip-despiece-loading">${EN ? "Loading breakdown…" : "Cargando despiece…"}</p></div>`;
  anchor.parentNode.insertBefore(sec, anchor.nextSibling);
  ensureRelatedStyles();
  loadStyleOnce(DESPIECE_CSS, "data-despiece-css");
  const body = sec.querySelector(".ip-desp-body");
  const cache = {};
  let eqMap;
  sec.querySelector("[data-adv-desp]").addEventListener("click", (e) => {
    e.preventDefault();
    const c = document.querySelector(".contact-section");
    if (c) c.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  async function show(i) {
    const m = list[i];
    if (!m) return;
    sec.querySelectorAll(".ip-desp-pick__chips button").forEach((b) => b.classList.toggle("on", Number(b.dataset.i) === i));
    try {
      await loadScriptOnce(DESPIECE_JS, "data-despiece-js");
      if (!cache[m.src]) {
        const r = await fetch(m.src);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        cache[m.src] = await r.json();
      }
      if (eqMap === undefined) eqMap = await resolveDespieceEquivalencias(cfg);
      window.ingproDespiece.mount(body, cache[m.src], { ...cfg, ...m, motores: undefined, en: EN, __eq: eqMap });
    } catch (error) {
      console.warn("No se pudo cargar el despiece:", error);
      body.innerHTML = `<p class="ip-despiece-loading">${EN ? "Breakdown not available right now." : "El despiece no está disponible en este momento."}</p>`;
    }
  }
  sec.querySelectorAll(".ip-desp-pick__chips button").forEach((b) => b.addEventListener("click", () => show(Number(b.dataset.i))));
  const norm = (v) => normalizeProductRef(String(v || "").replace(/^cummins\s+/i, ""));
  const fromHash = () => {
    let h = "";
    try { h = decodeURIComponent(String(location.hash || "").replace(/^#m-/i, "")); } catch (_) {}
    return list.findIndex((m) => norm(m.motor) === norm(h));
  };
  window.__ipDespieceMotor = (motor) => {
    const i = list.findIndex((m) => norm(m.motor) === norm(motor));
    if (i >= 0) show(i);
    return i >= 0;
  };
  window.addEventListener("hashchange", () => { const i = fromHash(); if (i >= 0) show(i); });
  const h = fromHash();
  const ini = list.findIndex((m) => norm(m.motor) === norm(cfg.inicial));
  await show(h >= 0 ? h : ini >= 0 ? ini : 0);
  if (/^#ip-despiece$/i.test(location.hash || "")) setTimeout(() => sec.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
}

/* ---------- Enlace a una fila exacta (#m-VALOR) ---------- */

function focusTableRowFromHash() {
  let raw = "";
  try {
    raw = decodeURIComponent(String(window.location.hash || "").replace(/^#/, ""));
  } catch (_) {
    raw = String(window.location.hash || "").replace(/^#/, "");
  }
  if (!/^m-/i.test(raw)) return false;
  const key = normalizeProductRef(raw.slice(2));
  if (!key) return false;
  const container = document.getElementById("tablasContainer");
  if (!container) return false;
  const rows = [...container.querySelectorAll("tbody tr")];
  const row = rows.find((tr) => {
    const first = tr.querySelector("td");
    return first && normalizeProductRef(first.textContent) === key;
  }) || rows.find((tr) => {
    const first = tr.querySelector("td");
    return first && normalizeProductRef(first.textContent).startsWith(key);
  });
  if (!row) return false;
  const pane = row.closest(".ip-tbl-pane");
  if (pane && pane.hidden && typeof window.__ipSelectTablePane === "function") window.__ipSelectTablePane(pane.id);
  const section = row.closest(".catalog-table-section");
  const banner = section && section.querySelector(".catalog-table-banner");
  if (banner && banner.nextElementSibling && banner.nextElementSibling.style.display === "none") toggleTable(banner);
  row.hidden = false;
  row.style.display = "";
  container.querySelectorAll(".ip-row-flash").forEach((r) => r.classList.remove("ip-row-flash"));
  row.classList.add("ip-row-flash");
  setTimeout(() => row.scrollIntoView({ behavior: "smooth", block: "center" }), 250);
  return true;
}

window.addEventListener("hashchange", () => {
  focusTableRowFromHash();
});

/* ---------- Guía "¿Qué grupo necesito?" ---------- */

function cellPlain(v) {
  const s = v && typeof v === "object" ? relatedText(v) : String(v == null ? "" : v);
  return s.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
}

function ensureGuideStyles() {
  if (document.getElementById("ip-as-css")) return;
  const st = document.createElement("style");
  st.id = "ip-as-css";
  st.textContent = `
.ip-as{margin:28px 0;border:1px solid #dce7f5;border-radius:24px;background:#fff;font-family:"Segoe UI",Arial,sans-serif;box-shadow:0 16px 40px rgba(2,48,123,.08);overflow:hidden}
.ip-as__top{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 22px;border-bottom:1px solid #e6eef9}
.ip-as__top h2{margin:0;font-size:22px;color:#073b7a;font-weight:800}
.ip-as__top h2 i{font-style:normal;color:#94a3b8;margin:0 8px;font-weight:600}
.ip-as__cnt{background:#0757c9;color:#fff;font-weight:800;font-size:12px;letter-spacing:.06em;text-transform:uppercase;border-radius:999px;padding:6px 14px;white-space:nowrap}
.ip-as__in{padding:20px 22px 22px;background:#f4f8ff}
.ip-as__hd{display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:flex-end;margin-bottom:14px}
.ip-as__hd small{font-size:12px;font-weight:900;text-transform:uppercase;letter-spacing:.08em;color:#ff6a00}
.ip-as__hd h3{margin:4px 0 4px;color:#073b7a;font-size:24px}
.ip-as__hd p{margin:0;color:#64748b;font-size:15px}
.ip-as__tg{background:#fff;border:1px solid #d7e4f7;border-radius:999px;padding:9px 18px;font:600 13px "Segoe UI",Arial,sans-serif;color:#073b7a;cursor:pointer}
.ip-as__grid{display:grid;grid-template-columns:1fr 1.25fr;gap:18px;align-items:start}
.ip-as__q{background:#fff;border:1px solid #dce7f5;border-radius:20px;padding:20px;display:grid;gap:18px}
.ip-as__s{display:flex;gap:14px}
.ip-as__n{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:800;font-size:18px;background:linear-gradient(135deg,#0757c9,#073b7a);flex:none}
.ip-as__s label.t{display:flex;align-items:center;gap:8px;font-weight:800;color:#073b7a;font-size:16px;margin-bottom:8px}
.ip-as__s label.t::before{content:"";width:8px;height:8px;border-radius:50%;background:#ff6a00;flex:none}
.ip-as__inp{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end}
.ip-as__f{display:flex;flex-direction:column;gap:3px}
.ip-as__f small{font:800 11px "Segoe UI",Arial,sans-serif;color:#64748b;text-transform:uppercase;letter-spacing:.05em}
.ip-as__f small i{font-style:normal;text-transform:none;font-weight:600}
.ip-as__f input{width:130px;border:1.5px solid #d7e4f7;border-left:4px solid #0757c9;border-radius:12px;padding:10px 12px;font:700 16px "Segoe UI",Arial,sans-serif;color:#073b7a;background:#fff}
.ip-as__f input.bad{border-color:#dc2626;background:#fff7f7}
.ip-as__dash{color:#94a3b8;font-weight:800;padding-bottom:12px}
.ip-as__lim{margin:8px 0 0;font-size:13px;color:#64748b}
.ip-as__lim b{color:#073b7a}
.ip-as__seg{display:flex;flex-wrap:wrap;gap:6px}
.ip-as__seg button{background:#fff;border:1.5px solid #d7e4f7;border-radius:999px;padding:9px 16px;font:600 14px "Segoe UI",Arial,sans-serif;color:#0b2a5b;cursor:pointer}
.ip-as__seg button.on{background:#073b7a;border-color:#073b7a;color:#fff}
.ip-as__sel{min-width:240px;height:48px;border:1.5px solid #d7e4f7;border-left:4px solid #0757c9;border-radius:12px;padding:0 12px;background:#fff;color:#073b7a;font:700 16px "Segoe UI",Arial,sans-serif}
.ip-as__r{background:linear-gradient(160deg,#030917,#073b7a 60%,#0757c9);border-radius:20px;padding:20px;color:#e8f0ff;min-height:300px;box-shadow:0 18px 40px rgba(2,48,123,.25);position:relative;overflow:hidden}
.ip-as__r::after{content:"";position:absolute;inset:0;background-image:linear-gradient(rgba(140,180,255,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(140,180,255,.08) 1px,transparent 1px);background-size:28px 28px;pointer-events:none}
.ip-as__r > *{position:relative;z-index:1}
.ip-as__ex{display:grid;gap:14px;place-content:center;text-align:center;min-height:300px}
.ip-as__ex b{color:#fff;font-size:20px}
.ip-as__ex p{margin:0;color:#b8c8e6;font-size:15px}
.ip-as__row{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.ip-as__ch{border:1px solid rgba(140,180,255,.35);background:rgba(255,255,255,.06);color:#dbe7fb;border-radius:999px;padding:6px 13px;font:700 13px "Segoe UI",Arial,sans-serif;cursor:pointer}
.ip-as__ch:hover{background:rgba(255,255,255,.16);color:#fff}
.ip-as__ch.on{background:#fff;color:#073b7a;border-color:#fff;box-shadow:0 0 0 3px rgba(41,182,246,.35)}
.ip-as__ch i{font-style:normal;font-size:11px;opacity:.75;margin-left:3px}
.ip-as__ch em{font-style:normal;margin-left:5px;font-size:10.5px;color:#ff8a3d;font-weight:900}
.ip-as__h{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-bottom:12px}
.ip-as__h b{font-size:18px;color:#fff}
.ip-as__tag{font:800 11px Consolas,monospace;background:rgba(41,182,246,.18);border:1px solid rgba(41,182,246,.5);color:#9fdcff;border-radius:999px;padding:4px 10px}
.ip-as__tag.bad{background:rgba(255,117,24,.2);border-color:rgba(255,117,24,.6);color:#ffd2b0}
.ip-as__bar{margin:12px 0 4px}
.ip-as__bar .tr{position:relative;height:10px;border-radius:999px;background:rgba(255,255,255,.12)}
.ip-as__bar .pk{position:absolute;top:0;height:10px;border-radius:999px;background:rgba(41,182,246,.35)}
.ip-as__bar .rg{position:absolute;top:-4px;height:18px;border-radius:999px;background:linear-gradient(90deg,#ff6a00,#ffb26b);box-shadow:0 0 14px rgba(255,106,0,.6);min-width:6px}
.ip-as__bar .lb{display:flex;justify-content:space-between;font:700 10.5px Consolas,monospace;color:#8fb0e3;margin-top:6px}
.ip-as__cards{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}
.ip-as__c{display:flex;gap:10px;background:rgba(255,255,255,.07);border:1px solid rgba(140,180,255,.25);border-radius:14px;padding:10px}
.ip-as__c img{width:58px;height:58px;object-fit:contain;background:#fff;border-radius:10px;flex:none}
.ip-as__c small{display:block;font-size:10.5px;font-weight:900;letter-spacing:.07em;text-transform:uppercase;color:#29b6f6}
.ip-as__c b{display:block;color:#fff;font-size:15px;margin:2px 0}
.ip-as__c span{font-size:12.5px;color:#b8c8e6;line-height:1.4}
.ip-as__alts{margin-top:12px;display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.ip-as__alts small{font:800 10.5px "Segoe UI",Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#29b6f6;min-width:150px}
.ip-as__note{font-size:12.5px;color:#b8c8e6;margin:12px 0 0}
.ip-as__b{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
.ip-as__b a,.ip-as__b button{border-radius:999px;padding:10px 18px;font:700 14px "Segoe UI",Arial,sans-serif;cursor:pointer;text-decoration:none;border:0}
.ip-as__b .go{background:#ff6a00;color:#fff}
.ip-as__b .gh{background:rgba(255,255,255,.1);color:#fff;border:1px solid rgba(255,255,255,.35)}
@media(max-width:900px){.ip-as__grid,.ip-as__cards{grid-template-columns:1fr}.ip-as__top h2{font-size:18px}}
.ip-as.ip-as--in{margin:0 0 18px}
`;
  document.head.appendChild(st);
}

function renderProductGuide(product) {
  const cfg = readTablasPayloadObject(product).guia;
  const old = document.getElementById("ip-guia");
  if (old) old.remove();
  if (!cfg || typeof cfg !== "object") return;
  const { tablas } = parseProductTablasPayload(product && product.tablas);
  const t = (tablas || [])[Number(cfg.tabla) || 0];
  if (!t || !Array.isArray(t.filas)) return;
  const c = { ...(cfg.col || {}) };
  const EN = COMPRAS_IS_ENGLISH;
  const heads = (t.columnas || []).map((h) => cellPlain(h).toLowerCase());
  const findCol = (re) => heads.findIndex((h) => re.test(h));
  if (c.alternador == null && findCol(/alternador|alternator/) >= 0) c.alternador = findCol(/alternador|alternator/);
  if (c.controlador == null && findCol(/controlador|controller/) >= 0) c.controlador = findCol(/controlador|controller/);
  const num = (v) => {
    const n = parseFloat(String(v == null ? "" : v).replace(",", "."));
    return isNaN(n) ? null : n;
  };
  const cell = (r, i) => (i == null ? "" : cellPlain(r[i]).trim());
  const rows = t.filas.map((r) => ({
    model: cell(r, c.modelo ?? 0),
    types: cell(r, c.tipo).toLowerCase(),
    typeText: cell(r, c.tipo),
    esp: num(r[c.esp]),
    prp: num(r[c.prp]),
    volts: cell(r, c.tension).split(/\n|·|,/).map((x) => x.trim()).filter(Boolean),
    motor: cell(r, c.motor),
    alt: cell(r, c.alternador),
    ctrl: cell(r, c.controlador),
  })).filter((r) => r.model && (r.esp || r.prp));
  if (!rows.length) return;
  const allVolts = [...new Set(rows.flatMap((r) => r.volts))].sort((a, b) => (parseFloat(a) || 0) - (parseFloat(b) || 0));
  const span = (k) => {
    const v = rows.map((r) => r[k]).filter((x) => x != null);
    return v.length ? [Math.min(...v), Math.max(...v)] : null;
  };
  const rEsp = span("esp");
  const rPrp = span("prp");
  const fmtN = (n) => (Math.round(n * 10) / 10).toLocaleString(EN ? "en-US" : "es-CO");
  const kw = (n) => Math.round(n * 0.8);
  const nice = (n) => (n < 100 ? Math.round(n / 10) * 10 : n < 1000 ? Math.round(n / 50) * 50 : Math.round(n / 100) * 100);
  let examples = Array.isArray(cfg.ejemplos) ? cfg.ejemplos : null;
  if (!examples && rEsp) {
    const sorted = rows.map((r) => r.esp).filter((x) => x != null).sort((a, b) => a - b);
    const q = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
    const mid = nice(q(0.45));
    examples = [[nice(q(0.1))], [mid, nice(mid * 1.3)], [nice(q(0.7))], [nice(q(0.92))]];
  }
  examples = (examples || []).map((e) => (Array.isArray(e) ? e : [e]).map(Number).filter((x) => !isNaN(x)));
  const imgs = cfg.imagenes || {};
  const line = relatedText(cfg.linea) || "";
  const L = EN
    ? { top: relatedText(t.titulo) || "Model comparison", models: "models", kick: "Selection assistant", title: "Which generator set do I need?",
        intro: "Answer 4 questions: we recommend the model and highlight it in the table.", hide: "Hide assistant ▴", show: "Show assistant ▾",
        p1: "Power you need", min: "Minimum power", max: "Maximum", opt: "(optional)", ph1: "E.g.: 200", ph2: "E.g.: 260",
        range: (a, b) => `Range: <b>${a[0]} – ${a[1]} kVA standby</b> (${kw(a[0])} – ${kw(a[1])} kW). kW calculated at PF 0.8.`,
        p2: "Use of the set", sb: "Backup (standby)", pr: "Continuous / prime", p3: "Set type", any: "No preference", open: "Open", canopy: "Canopy",
        p4: "Installation voltage", undef: "Not defined", exT: "Type the power or a minimum–maximum range", exP: "…or try an example:",
        lineR: (a, b) => `Line range: ${a ? `${a[0]}–${a[1]} kVA standby` : ""}${b ? ` · ${b[0]}–${b[1]} kVA prime` : ""}.`,
        badMax: "The maximum power must be greater than or equal to the minimum.", covered: "Covered by the line", notCovered: "No model covers it",
        none: (lo, top) => `${top && lo > top ? `The line goes up to ${top} kVA standby; for more power we quote paralleled sets. ` : ""}Try other answers or contact us and we will review it.`,
        rec: "Recommended model", chosen: "Chosen model", cfgS: "Suggested configuration", margin: "margin", alts: "Alternatives that also cover your load", star: "★ recommended",
        note: "Check motor starting, altitude and site temperature: they reduce the available power.", see: "See in the table ↓", add: "Add to quote", adv: "Talk to an advisor", line: "Line" }
    : { top: relatedText(t.titulo) || "Comparativa de modelos", models: "modelos", kick: "Asistente de selección", title: "¿Qué grupo necesito?",
        intro: "Responda 4 preguntas: le recomendamos el modelo y lo resaltamos en esta tabla.", hide: "Ocultar asistente ▴", show: "Mostrar asistente ▾",
        p1: "Potencia que necesita", min: "Potencia mínima", max: "Máxima", opt: "(opcional)", ph1: "Ej.: 200", ph2: "Ej.: 260",
        range: (a, b) => `Rango: <b>${a[0]} – ${a[1]} kVA standby</b> (${kw(a[0])} – ${kw(a[1])} kW). kW calculados con FP 0,8.`,
        p2: "Uso del grupo", sb: "Respaldo (standby)", pr: "Continuo / principal (prime)", p3: "Tipo de grupo", any: "Sin preferencia", open: "Abierto", canopy: "Cabinado",
        p4: "Tensión de la instalación", undef: "Sin definir", exT: "Escriba la potencia o un rango mínimo–máximo", exP: "…o pruebe con un ejemplo:",
        lineR: (a, b) => `Rango de la línea: ${a ? `${a[0]}–${a[1]} kVA standby` : ""}${b ? ` · ${b[0]}–${b[1]} kVA prime` : ""}.`,
        badMax: "La potencia máxima debe ser mayor o igual que la mínima.", covered: "Cubierto por la línea", notCovered: "Sin modelo que lo cubra",
        none: (lo, top) => `${top && lo > top ? `La línea llega a ${top} kVA standby; para más potencia se cotizan grupos en paralelo. ` : ""}Pruebe otras respuestas o escríbanos y lo revisamos.`,
        rec: "Modelo recomendado", chosen: "Modelo elegido", cfgS: "Configuración sugerida", margin: "margen", alts: "Alternativas que también cubren su carga", star: "★ recomendado",
        note: "Verifique arranques de motores, altitud y temperatura del sitio: reducen la potencia disponible.", see: "Ver en la tabla ↓", add: "Añadir a cotización", adv: "Hablar con un asesor", line: "Línea" };
  const p4Label = relatedText(cfg.tension_titulo) || L.p4;
  ensureGuideStyles();
  const sec = document.createElement("section");
  sec.id = "ip-guia";
  sec.className = "ip-as section";
  sec.innerHTML =
    `<div class="ip-as__top"><h2>${line ? `${escapeHtml(line)}<i>|</i>` : ""}${escapeHtml(L.top)}</h2><span class="ip-as__cnt">${rows.length} ${L.models}</span></div>` +
    `<div class="ip-as__in"><div class="ip-as__hd"><div><small>${L.kick}</small><h3>${escapeHtml(relatedText(cfg.titulo) || L.title)}</h3><p>${escapeHtml(L.intro)}</p></div>` +
    `<button type="button" class="ip-as__tg" aria-expanded="true">${L.hide}</button></div>` +
    `<div class="ip-as__grid"><div class="ip-as__q">` +
    `<div class="ip-as__s"><span class="ip-as__n">1</span><div><label class="t">${L.p1}</label><div class="ip-as__inp">` +
    `<span class="ip-as__f"><small>${L.min}</small><input type="number" step="any" min="0" data-g="min" placeholder="${L.ph1}"></span><span class="ip-as__dash">–</span>` +
    `<span class="ip-as__f"><small>${L.max} <i>${L.opt}</i></small><input type="number" step="any" min="0" data-g="max" placeholder="${L.ph2}"></span>` +
    `<div class="ip-as__seg" data-g="unit"><button type="button" data-v="kVA" class="on">kVA</button><button type="button" data-v="kW">kW</button></div></div>` +
    `${rEsp ? `<p class="ip-as__lim">${L.range(rEsp)}</p>` : ""}</div></div>` +
    `<div class="ip-as__s"><span class="ip-as__n">2</span><div><label class="t">${L.p2}</label><div class="ip-as__seg" data-g="use"><button type="button" data-v="esp" class="on">${L.sb}</button><button type="button" data-v="prp">${L.pr}</button></div></div></div>` +
    `<div class="ip-as__s"><span class="ip-as__n">3</span><div><label class="t">${L.p3}</label><div class="ip-as__seg" data-g="type"><button type="button" data-v="" class="on">${L.any}</button><button type="button" data-v="abiert|open">${L.open}</button><button type="button" data-v="cabin|canopy|insono|silent">${L.canopy}</button></div></div></div>` +
    `<div class="ip-as__s"><span class="ip-as__n">4</span><div><label class="t">${escapeHtml(p4Label)}</label><select class="ip-as__sel" data-g="volt"><option value="">${L.undef}</option>${allVolts.map((v) => `<option value="${escapeHtml(v)}">${escapeHtml(v)} V</option>`).join("")}</select></div></div>` +
    `</div><div class="ip-as__r"></div></div></div>`;
  const slot = document.querySelector("#tablasContainer .ip-vx-guia-slot");
  const anchor = document.getElementById("tablas");
  if (slot) {
    sec.classList.add("ip-as--in");
    slot.appendChild(sec);
  } else {
    if (!anchor || !anchor.parentNode) return;
    anchor.parentNode.insertBefore(sec, anchor);
  }
  const st = { use: "esp", type: "", volt: "", unit: "kVA", pick: null };
  const R = sec.querySelector(".ip-as__r");
  const inMin = sec.querySelector('input[data-g="min"]');
  const inMax = sec.querySelector('input[data-g="max"]');
  const body = sec.querySelector(".ip-as__grid");
  const tg = sec.querySelector(".ip-as__tg");
  tg.addEventListener("click", () => {
    const open = body.hidden;
    body.hidden = !open;
    tg.textContent = open ? L.hide : L.show;
    tg.setAttribute("aria-expanded", String(open));
  });
  const typeOf = (r) => (/cabin|canopy|insono|silent/i.test(r.types) && !/abiert|open/i.test(r.types) ? L.canopy : /abiert|open/i.test(r.types) && !/cabin|canopy/i.test(r.types) ? L.open : null);
  function paint() {
    const key = st.use;
    const v1 = parseFloat(inMin.value);
    const v2 = parseFloat(inMax.value);
    const toK = (v) => (st.unit === "kVA" ? v : v / 0.8);
    inMax.classList.remove("bad");
    const lineSpan = key === "esp" ? rEsp : rPrp;
    if (isNaN(v1) || v1 <= 0) {
      const ex = examples.map((e) => (st.unit === "kVA" ? e : e.map((x) => Math.round(x * 0.8))));
      R.innerHTML = `<div class="ip-as__ex"><b>${L.exT}</b><p>${L.exP}</p><div class="ip-as__row">${ex
        .map((e) => `<button type="button" class="ip-as__ch" data-ex="${e[0]}|${e[1] || ""}">${e[0]}${e[1] ? "–" + e[1] : ""} ${st.unit}</button>`)
        .join("")}</div><p style="font-size:13px">${L.lineR(rEsp, rPrp)}</p></div>`;
      return;
    }
    const lo = toK(v1);
    const hi = !isNaN(v2) && v2 > 0 ? toK(v2) : null;
    if (hi != null && hi < lo) {
      inMax.classList.add("bad");
      R.innerHTML = `<div class="ip-as__ex"><p>${L.badMax}</p></div>`;
      return;
    }
    const dTxt = `${fmtN(v1)}${hi != null ? "–" + fmtN(v2) : ""} ${st.unit} ${key === "esp" ? "standby" : "prime"}`;
    const top = lineSpan ? lineSpan[1] : lo;
    const scale = Math.max(top, hi || lo) * 1.02;
    const X = (v) => Math.max(0, Math.min(100, (v / scale) * 100));
    const bar = (r) =>
      `<div class="ip-as__bar"><div class="tr">${r != null ? `<i class="pk" style="left:0;width:${X(r)}%"></i>` : ""}<i class="rg" style="left:${X(lo)}%;width:${Math.max(0.6, X(hi || lo) - X(lo))}%"></i></div>` +
      `<div class="lb"><span>0</span><span>${L.line} · ${lineSpan ? `${lineSpan[0]}–${lineSpan[1]} kVA ${key === "esp" ? "standby" : "prime"}` : ""}</span><span>${Math.round(Math.max(top, hi || lo))} kVA</span></div></div>`;
    let pool = rows.filter((r) => r[key] != null && r[key] >= lo);
    if (st.type) pool = pool.filter((r) => new RegExp(st.type, "i").test(r.types));
    if (st.volt) pool = pool.filter((r) => r.volts.includes(st.volt));
    if (hi != null && pool.some((r) => r[key] <= hi)) pool = pool.filter((r) => r[key] <= hi);
    pool.sort((a, b) => a[key] - b[key]);
    if (!pool.length) {
      R.innerHTML = `<div class="ip-as__h"><b>${dTxt}</b><span class="ip-as__tag bad">${L.notCovered}</span></div>${bar(null)}<p class="ip-as__note">${L.none(lo, top)}</p>` +
        `<div class="ip-as__b"><a class="go" href="#contact">${L.adv}</a></div>`;
      return;
    }
    const lim = pool[0][key] * 1.35;
    const cands = pool.filter((r) => r[key] <= lim).slice(0, 8);
    const best = cands[0];
    const sel = cands.find((r) => r.model === st.pick) || best;
    const marg = Math.round((sel[key] / lo - 1) * 100);
    const tyName = st.type ? (/abiert/.test(st.type) ? L.open : L.canopy) : typeOf(sel) || sel.typeText;
    const volt = st.volt || sel.volts[0] || "";
    const isOpen = st.type ? /abiert/.test(st.type) : typeOf(sel) === L.open;
    const img1 = imgs.modelo || imgs.cabinado || imgs.abierto || "";
    const img2 = (isOpen ? imgs.abierto : imgs.cabinado) || img1;
    const im = (src) => (src ? `<img src="${escapeHtml(src)}" alt="">` : "");
    const specs = [sel.esp != null ? `${fmtN(sel.esp)} kVA standby` : "", sel.prp != null ? `${fmtN(sel.prp)} kVA prime` : "", `${L.margin} ${marg} %`, sel.motor].filter(Boolean).join(" · ");
    const cfgTxt = [sel.alt, sel.ctrl].filter(Boolean).join(" · ");
    R.innerHTML =
      `<div class="ip-as__h"><b>${dTxt}</b><span class="ip-as__tag">${L.covered}</span></div>${bar(sel[key])}` +
      `<div class="ip-as__cards"><div class="ip-as__c">${im(img1)}<div><small>${sel === best ? L.rec : L.chosen}</small><b>${escapeHtml(sel.model)}</b><span>${escapeHtml(specs)}</span></div></div>` +
      `<div class="ip-as__c">${im(img2)}<div><small>${L.cfgS}</small><b>${escapeHtml([tyName, volt ? volt + " V" : ""].filter(Boolean).join(" · "))}</b><span>${escapeHtml(cfgTxt)}</span></div></div></div>` +
      (cands.length > 1
        ? `<div class="ip-as__alts"><small>${L.alts}</small>${cands
            .map((r) => `<button type="button" class="ip-as__ch${r === sel ? " on" : ""}" data-mod="${escapeHtml(r.model)}">${escapeHtml(r.model)} <i>${fmtN(r[key])} kVA</i>${r === best ? `<em>${L.star}</em>` : ""}</button>`)
            .join("")}</div>`
        : "") +
      `<p class="ip-as__note">${L.note}</p>` +
      `<div class="ip-as__b"><a class="go" href="#m-${encodeURIComponent(sel.model)}">${L.see}</a><button type="button" class="gh" data-add="${escapeHtml(sel.model)}">${L.add}</button></div>`;
    R.querySelectorAll('a[href^="#m-"]').forEach((a) => a.addEventListener("click", () => setTimeout(focusTableRowFromHash, 30)));
    R.querySelectorAll("[data-add]").forEach((b) => b.addEventListener("click", () => addTableModelToCart(b.dataset.add, 1)));
  }
  R.addEventListener("click", (e) => {
    const ch = e.target.closest(".ip-as__ch");
    if (!ch) return;
    if (ch.dataset.ex) {
      const [a, b] = ch.dataset.ex.split("|");
      inMin.value = a;
      inMax.value = b;
      st.pick = null;
    } else if (ch.dataset.mod) {
      st.pick = ch.dataset.mod;
    }
    paint();
  });
  [inMin, inMax].forEach((inp) => inp.addEventListener("input", () => { st.pick = null; paint(); }));
  sec.querySelectorAll(".ip-as__seg").forEach((seg) =>
    seg.querySelectorAll("button").forEach((b) =>
      b.addEventListener("click", () => {
        if (seg.dataset.g === "unit" && b.dataset.v !== st.unit) {
          [inMin, inMax].forEach((inp) => {
            const v = parseFloat(inp.value);
            if (!isNaN(v)) inp.value = Math.round(b.dataset.v === "kW" ? v * 0.8 : v / 0.8);
          });
        }
        seg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
        st[seg.dataset.g] = b.dataset.v;
        st.pick = null;
        paint();
      })
    )
  );
  sec.querySelector("select[data-g]").addEventListener("change", (e) => {
    st.volt = e.target.value;
    st.pick = null;
    paint();
  });
  paint();
}

// Ancla #contact para los botones "Hablar con un asesor" de las secciones.
document.addEventListener("DOMContentLoaded", () => {
  const c = document.querySelector(".contact-section");
  if (c && !c.id && !document.getElementById("contact")) c.id = "contact";
});

// Pie de página y sección social en español (el HTML de la página ES los trae en inglés).
document.addEventListener("DOMContentLoaded", () => {
  if (COMPRAS_IS_ENGLISH) return;
  const T = {
    "Get Connected": "Manténgase conectado",
    "Join the community and find out what we're up to, experience live product releases, webinars and more!": "Únase a la comunidad: lanzamientos de productos, demostraciones, webinars y más.",
    "My Account": "Mi cuenta", "Shipping": "Envíos", "Returns": "Devoluciones", "International Orders": "Pedidos internacionales",
    "FAQs": "Preguntas frecuentes", "Payment Options": "Formas de pago", "Promotions & Offers": "Promociones y ofertas",
    "Clearance": "Liquidación", "Promotions": "Promociones", "Product Demos": "Demostraciones",
    "Government / Educational Pricing": "Precios para gobierno y educación", "Resources": "Recursos",
    "Save on Test Equipment": "Ahorre en equipos de prueba", "About Us": "Quiénes somos", "Credit Application": "Solicitud de crédito",
    "RMA Form": "Formulario RMA", "Terms and Conditions": "Términos y condiciones", "Privacy Policy": "Política de privacidad",
    "Company": "Empresa", "Contact Us": "Contáctenos",
  };
  document.querySelectorAll(".social-section h2, .social-section p, .footer h3, .footer a, .footer p").forEach((el) => {
    if (el.children.length) return;
    const k = el.textContent.trim();
    if (T[k]) el.textContent = T[k];
  });
});
