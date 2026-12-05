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

  function pushItem(label, value) {
    const cleanLabel = resolveLocalizedText(label).trim();
    const cleanValue = resolveLocalizedText(value).trim();
    if (!cleanLabel && !cleanValue) return;
    items.push({ label: cleanLabel, value: cleanValue });
  }

  function parseEntry(entry) {
    if (entry == null) return;

    if (typeof entry === "string") {
      const match = entry.match(/^([^:]+):\s*(.+)$/);
      if (match) pushItem(match[1], match[2]);
      else pushItem("", entry);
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

    pushItem(label, value);
  }

  if (Array.isArray(raw)) {
    raw.forEach(parseEntry);
    return items;
  }

  if (typeof raw === "object") {
    if (Array.isArray(raw.items)) {
      raw.items.forEach(parseEntry);
      return items;
    }
    if (Array.isArray(raw.especificaciones)) {
      raw.especificaciones.forEach(parseEntry);
      return items;
    }

    Object.entries(raw).forEach(([key, value]) => {
      if (value == null || value === "") return;
      // Permite valores bilingües { es, en } en formato plano clave→valor
      if (typeof value === "object" && value.es == null && value.en == null) return;
      pushItem(key, value);
    });
  }

  return items;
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
  if (industryKpi) kpiItems.push(industryKpi);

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

  const rows = specs
    .map(
      (spec) =>
        `<tr><td><b>${escapeHtml(spec.label || "—")}</b></td><td>${escapeHtml(spec.value || "—")}</td></tr>`
    )
    .join("");

  container.innerHTML =
    `<div class="table-wrap specs-table-wrap">` +
    `<table class="spec-data-table specs-data-table">` +
    `<thead><tr><th>${labelHeader}</th><th>${valueHeader}</th></tr></thead>` +
    `<tbody>${rows}</tbody>` +
    `</table></div>`;
}

function splitPackageText(value) {
  return String(value || "")
    .split(/\s*,\s*|\n+|•|·|;/)
    .map((part) => part.replace(/^[-–—]\s*/, "").trim())
    .filter(Boolean);
}

function getPackageProductLabel(product) {
  return String(product?.name || product?.sku || product?.item_id || "").trim();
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
    selectedProduct.name || "Producto sin nombre"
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
    mainImage.alt = selectedProduct.name || "Producto";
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

  console.log("✅ Producto cargado correctamente:", selectedProduct);
}

function loadRelatedProducts() {
  const selectedProduct = JSON.parse(localStorage.getItem("selectedProduct"));

  if (!selectedProduct) {
    console.warn("No hay producto en localStorage");
    return;
  }

  const currentProductTitle = selectedProduct.name || "";
  const currentBrand = selectedProduct.brand || selectedProduct.cf_marca || "";
  if (!currentProductTitle) return console.warn("No se encontró el título del producto actual");

  async function loadProducts() {
    try {
      const response = await fetch("https://ingprosuppliers.com/api/products");
      if (!response.ok) throw new Error("Error al obtener productos del servidor");

      const products = await response.json();

      if (!currentBrand) return console.warn("No se pudo determinar la marca del producto actual");

      const relatedProducts = products.filter(
        p => p.brand?.toLowerCase() === currentBrand.toLowerCase() &&
             !currentProductTitle.toLowerCase().includes(p.name?.toLowerCase())
      );

      const maxItems = relatedProducts.slice(0, 6);
      const tbody = document.getElementById("seriesTableBody");
      tbody.innerHTML = "";

      if (maxItems.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;">No related products found for ${currentBrand}</td></tr>`;
        return;
      }

      maxItems.forEach(prod => {
        const imageUrl = getImageUrl(prod);
        const row = document.createElement("tr");
        row.innerHTML = `
          <td>
            <div class="series-product-cell">
              <img src="${imageUrl}" alt="${prod.name}" class="series-product-image">
              <a class="series-product-title" href="#" data-product='${JSON.stringify(prod)}'>
                ${prod.name}
              </a>
            </div>
          </td>
          <td><span class="series-brand">${prod.brand ?? 'N/A'}</span></td>
        `;
        tbody.appendChild(row);

        row.querySelector('.series-product-title').addEventListener('click', (e) => {
          e.preventDefault();
          const product = JSON.parse(e.currentTarget.getAttribute('data-product'));
          localStorage.setItem('selectedProduct', JSON.stringify(product));
          window.location.href = buildProductUrl(product);
        });
      });
    } catch (error) {
      console.error("Error al cargar los productos relacionados:", error);
    }
  }

  loadProducts();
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
        <img src="${imagenPrincipal}" alt="${p.name || ""}">
        <div class="result-info">
          <strong>${p.name || "Producto"}</strong>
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
  const hasModel = /genset|modelo/.test(joined);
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

function uniqueCatalogValues(sections, attr) {
  const values = new Set();
  sections.forEach((section) => {
    const index = Number(section.dataset[attr]);
    if (Number.isNaN(index) || index < 0) return;
    section.querySelectorAll(`tbody td[data-col-index="${index}"]`).forEach((cell) => {
      const text = String(cell.textContent || "").trim();
      if (text) values.add(text);
    });
  });
  return Array.from(values).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));
}

function buildCatalogFilterBoard(sections) {
  const board = document.createElement("div");
  board.className = "catalog-filters";
  const counts = { all: 0 };
  sections.forEach((section) => {
    const hz = section.dataset.hz || "";
    const rows = section.querySelectorAll("tbody tr").length;
    counts.all += rows;
    if (hz) counts[hz] = (counts[hz] || 0) + rows;
  });
  const motors = uniqueCatalogValues(sections, "engineCol");
  const hzKeys = Object.keys(counts).filter((key) => key !== "all").sort((a, b) => Number(a) - Number(b));
  const modelsWord = COMPRAS_IS_ENGLISH ? "models" : "modelos";
  const allLabel = COMPRAS_IS_ENGLISH ? `All · ${counts.all}` : `Todas · ${counts.all}`;
  const tabs = [
    `<button type="button" class="catalog-freq-tab is-active" data-hz="all" aria-pressed="true">${escapeHtml(allLabel)}</button>`,
    ...hzKeys.map(
      (hz) =>
        `<button type="button" class="catalog-freq-tab" data-hz="${escapeHtml(hz)}" aria-pressed="false">${escapeHtml(hz)} Hz · ${counts[hz]} ${modelsWord}</button>`
    ),
  ];
  const motorOptions =
    `<option value="">${COMPRAS_IS_ENGLISH ? "All engines" : "Todos los motores"}</option>` +
    motors.map((motor) => `<option value="${escapeHtml(motor)}">${escapeHtml(motor)}</option>`).join("");
  board.innerHTML =
    `<div class="catalog-filters-head">` +
    `<div class="catalog-filters-heading">` +
    `<span class="catalog-filters-kicker">${COMPRAS_IS_ENGLISH ? "Compare and quote" : "Comparar y cotizar"}</span>` +
    `<h3 class="catalog-filters-title">${COMPRAS_IS_ENGLISH ? "Filters" : "Filtros"}</h3>` +
    `</div>` +
    `<button type="button" class="catalog-export-btn">` +
    `<i class="fa-solid fa-download" aria-hidden="true"></i>` +
    `${COMPRAS_IS_ENGLISH ? "Export results" : "Exportar resultados"}` +
    `</button>` +
    `</div>` +
    `<div class="catalog-filters-body">` +
    `<div class="catalog-freq-tabs">${tabs.join("")}</div>` +
    `<div class="catalog-filter-grid">` +
    `<label class="catalog-filter-field catalog-filter-search-field"><span>${COMPRAS_IS_ENGLISH ? "Search" : "Buscar"}</span>` +
    `<input type="search" class="catalog-filter-search" placeholder="${COMPRAS_IS_ENGLISH ? "Model, engine, origin" : "Modelo, motor, origen"}"></label>` +
    `<label class="catalog-filter-field"><span>${COMPRAS_IS_ENGLISH ? "Engine" : "Motor"}</span>` +
    `<select class="catalog-filter-motor">${motorOptions}</select></label>` +
    `<label class="catalog-filter-field"><span>${COMPRAS_IS_ENGLISH ? "Power" : "Potencia"}</span>` +
    `<select class="catalog-filter-power">` +
    `<option value="esp" selected>ESP / Standby · kVA</option>` +
    `<option value="prp">PRP / Prime · kVA</option>` +
    `</select></label>` +
    `<label class="catalog-filter-field"><span>${COMPRAS_IS_ENGLISH ? "From · kVA" : "Desde · kVA"}</span>` +
    `<input type="number" class="catalog-filter-min" min="0" step="1" placeholder="${COMPRAS_IS_ENGLISH ? "No minimum" : "Sin mínimo"}"></label>` +
    `<label class="catalog-filter-field"><span>${COMPRAS_IS_ENGLISH ? "To · kVA" : "Hasta · kVA"}</span>` +
    `<input type="number" class="catalog-filter-max" min="0" step="1" placeholder="${COMPRAS_IS_ENGLISH ? "No maximum" : "Sin máximo"}"></label>` +
    `</div>` +
    `<div class="catalog-filter-actions">` +
    `<button type="button" class="catalog-compare-btn" disabled>${COMPRAS_IS_ENGLISH ? "Compare selected (0)" : "Comparar seleccionados (0)"}</button>` +
    `<button type="button" class="catalog-filters-clear">${COMPRAS_IS_ENGLISH ? "Clear filters" : "Limpiar filtros"}</button>` +
    `<span class="catalog-filter-count"><strong>${counts.all}</strong> ${COMPRAS_IS_ENGLISH ? "results" : "resultados"}</span>` +
    `</div>` +
    `<p class="catalog-table-hint">${COMPRAS_IS_ENGLISH ? "Swipe the table to review dimensions and configuration. Codes and values stay as in the original datasheet." : "Desliza la tabla para consultar dimensiones y configuración. Los códigos y valores se mantienen como en la ficha original."}</p>` +
    `</div>`;
  return board;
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

function applyCatalogFilters(board, sections) {
  const hzBtn = board.querySelector(".catalog-freq-tab.is-active");
  const hz = hzBtn ? hzBtn.dataset.hz : "all";
  const search = normalizeFilterText(board.querySelector(".catalog-filter-search")?.value);
  const motor = String(board.querySelector(".catalog-filter-motor")?.value || "").trim();
  const powerMode = board.querySelector(".catalog-filter-power")?.value || "esp";
  const min = parseFloat(board.querySelector(".catalog-filter-min")?.value);
  const max = parseFloat(board.querySelector(".catalog-filter-max")?.value);
  const compareOnly = board.classList.contains("is-compare-mode");
  let visible = 0;
  let selected = 0;
  sections.forEach((section) => {
    const sectionHz = section.dataset.hz || "";
    const hzOk = hz === "all" || !sectionHz || sectionHz === hz;
    section.hidden = !hzOk;
    if (!hzOk) return;
    const content = section.querySelector(".table-content");
    if (content) content.style.display = "block";
    const title = section.querySelector(".table-title");
    if (title) {
      title.classList.add("expanded");
      title.classList.remove("collapsed");
      const icon = title.querySelector(".toggle-icon");
      if (icon) icon.textContent = "▼";
    }
    const engineIdx = Number(section.dataset.engineCol);
    const powerIdx = Number(powerMode === "prp" ? section.dataset.prpCol : section.dataset.espCol);
    section.querySelectorAll("tbody tr").forEach((row) => {
      let show = true;
      if (search && !normalizeFilterText(row.textContent).includes(search)) show = false;
      if (motor && !Number.isNaN(engineIdx) && engineIdx >= 0) {
        const cell = row.querySelector(`td[data-col-index="${engineIdx}"]`);
        if (String(cell?.textContent || "").trim() !== motor) show = false;
      }
      if ((!Number.isNaN(min) || !Number.isNaN(max)) && !Number.isNaN(powerIdx) && powerIdx >= 0) {
        const numeric = parseNumericCell(row.querySelector(`td[data-col-index="${powerIdx}"]`)?.textContent);
        if (Number.isNaN(numeric)) show = false;
        if (!Number.isNaN(min) && numeric < min) show = false;
        if (!Number.isNaN(max) && numeric > max) show = false;
      }
      const checked = !!row.querySelector(".catalog-row-check")?.checked;
      if (checked) selected += 1;
      if (compareOnly && !checked) show = false;
      row.hidden = !show;
      if (show) visible += 1;
    });
  });
  const countEl = board.querySelector(".catalog-filter-count");
  if (countEl) {
    countEl.innerHTML = `<strong>${visible}</strong> ${COMPRAS_IS_ENGLISH ? "results" : "resultados"}`;
  }
  const compareBtn = board.querySelector(".catalog-compare-btn");
  if (compareBtn) {
    compareBtn.textContent = COMPRAS_IS_ENGLISH
      ? `Compare selected (${selected})`
      : `Comparar seleccionados (${selected})`;
    compareBtn.classList.toggle("is-active", compareOnly);
    compareBtn.disabled = selected === 0 && !compareOnly;
  }
}

function bindCatalogFilters(board, sections) {
  const run = () => applyCatalogFilters(board, sections);
  board.querySelectorAll(".catalog-freq-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      board.querySelectorAll(".catalog-freq-tab").forEach((tab) => {
        tab.classList.remove("is-active");
        tab.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("is-active");
      btn.setAttribute("aria-pressed", "true");
      run();
    });
  });
  board.querySelectorAll("input, select").forEach((control) => {
    control.addEventListener(control.tagName === "SELECT" || control.type === "radio" ? "change" : "input", run);
  });
  board.querySelector(".catalog-filters-clear")?.addEventListener("click", () => {
    board.classList.remove("is-compare-mode");
    board.querySelectorAll(".catalog-freq-tab").forEach((tab) => {
      const active = tab.dataset.hz === "all";
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-pressed", active ? "true" : "false");
    });
    const search = board.querySelector(".catalog-filter-search");
    if (search) search.value = "";
    const motor = board.querySelector(".catalog-filter-motor");
    if (motor) motor.selectedIndex = 0;
    const power = board.querySelector(".catalog-filter-power");
    if (power) power.value = "esp";
    board.querySelectorAll(".catalog-filter-min, .catalog-filter-max").forEach((input) => {
      input.value = "";
    });
    sections.forEach((section) => {
      section.querySelectorAll(".catalog-row-check").forEach((box) => {
        box.checked = false;
      });
    });
    run();
  });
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

function localizeProductTabla(tabla) {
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
          <td>${escapeHtml(p.partName || "—")}</td>
        </tr>`
      )
      .join("");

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

  const baseName = selectedProduct.name || (COMPRAS_IS_ENGLISH ? "Product" : "Producto");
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
          `<strong>${escapeHtml(s.value || "—")}</strong></div>`
      )
      .join("");
    const fits = (model.secondary || [])
      .map(
        (s) =>
          `<div class="ip-model-fit"><b>${escapeHtml(s.label || "")}</b>${escapeHtml(s.value || "—")}</div>`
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
    findCatalogColumnIndex(columns, /engine model|modelo (del )?motor|^motor$|engine/)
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
        } else {
          td.innerHTML = `<span class="table-model-chip">${escapeHtml(value)}</span>`;
        }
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

  tablasContainer.innerHTML = "";
  if (repuestos) {
    tablasContainer.appendChild(buildRepuestosModule(repuestos));
  }
  (tablasArray || []).forEach((tabla, index) => {
    try {
      tablasContainer.appendChild(buildProductTableSection(tabla, index));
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
    tablasContainer.insertBefore(board, generatorSections[0]);
    bindCatalogFilters(board, generatorSections);
  }
  // 2) Cualquier otra tabla con "filtros": panel general armado con sus propias columnas
  catalogSections
    .filter((section) => section.dataset.generator !== "1")
    .forEach((section) => {
      try {
        const board = buildGenericFilterBoard(section, section._tabla);
        if (!board) return;
        tablasContainer.insertBefore(board, section);
        bindGenericFilterBoard(board, section);
      } catch (error) {
        console.warn("No se pudieron crear los filtros de la tabla:", error);
      }
    });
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

function genericFilterPlan(tabla) {
  const columns = Array.isArray(tabla?.columnas) ? tabla.columnas : [];
  const rows = Array.isArray(tabla?.filas) ? tabla.filas : [];
  const config = getTableFilterConfig(tabla);
  const analysis = analyzeTableColumns(tabla);
  const toList = (value) => (Array.isArray(value) ? value : value == null ? [] : [value]);
  const uniqueCount = (index) =>
    new Set(rows.map((r) => String((r && r[index]) ?? "").trim()).filter((v) => v && v !== "NA")).size;

  // Pestañas
  let tabCol = -1;
  if (config.pestanas != null || config.tabs != null) {
    tabCol = genericResolveColumn(config.pestanas != null ? config.pestanas : config.tabs, columns);
  } else {
    const candidates = analysis.filter((col) => col.type === "select" && !isDatasheetColumn(col.columnName));
    const firstCol = candidates.find((col) => col.columnIndex === 0);
    const pick = [firstCol, ...candidates].find((col) => {
      if (!col) return false;
      const n = uniqueCount(col.columnIndex);
      return n >= 2 && n <= 6 && n < rows.length;
    });
    tabCol = pick ? pick.columnIndex : -1;
  }

  // Desplegables
  let selectCols;
  if (config.selectores != null || config.selects != null) {
    selectCols = toList(config.selectores != null ? config.selectores : config.selects)
      .map((ref) => genericResolveColumn(ref, columns))
      .filter((i) => i >= 0);
  } else {
    selectCols = analysis
      .filter((col) => col.type === "select" && col.columnIndex !== tabCol)
      .filter((col) => {
        const n = uniqueCount(col.columnIndex);
        return n >= 2 && n < rows.length;
      })
      .map((col) => col.columnIndex)
      .slice(0, 4);
  }

  // Rangos Desde / Hasta
  let rangeCols;
  if (config.rangos != null || config.ranges != null) {
    rangeCols = toList(config.rangos != null ? config.rangos : config.ranges)
      .map((ref) => genericResolveColumn(ref, columns))
      .filter((i) => i >= 0);
  } else {
    rangeCols = analysis
      .filter((col) => col.type === "range")
      .map((col) => col.columnIndex)
      .slice(0, 2);
  }

  const searchHint = config.busqueda || config.search;
  return {
    columns,
    tabCol,
    selectCols: selectCols.filter((i) => i !== tabCol),
    rangeCols,
    searchHint: typeof searchHint === "string" ? searchHint : "",
  };
}

function buildGenericFilterBoard(section, tabla) {
  if (!section || !tabla) return null;
  const plan = genericFilterPlan(tabla);
  const rows = Array.from(section.querySelectorAll("tbody tr"));
  if (!rows.length) return null;
  const EN = COMPRAS_IS_ENGLISH;
  const board = document.createElement("div");
  board.className = "catalog-filters catalog-filters--generic";

  const valuesOf = (index) => {
    const set = new Set();
    rows.forEach((row) => {
      const v = genericCellText(row, index);
      if (v && v !== "NA") set.add(v);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));
  };

  let tabsHtml = "";
  if (plan.tabCol >= 0) {
    const counts = {};
    rows.forEach((row) => {
      const v = genericCellText(row, plan.tabCol);
      if (v) counts[v] = (counts[v] || 0) + 1;
    });
    const keys = Object.keys(counts).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    tabsHtml =
      `<div class="catalog-freq-tabs">` +
      `<button type="button" class="catalog-freq-tab is-active" data-tab="" aria-pressed="true">${EN ? "All" : "Todas"} · ${rows.length}</button>` +
      keys
        .map(
          (k) =>
            `<button type="button" class="catalog-freq-tab" data-tab="${escapeHtml(k)}" aria-pressed="false">${escapeHtml(genericLocalize(k))} · ${counts[k]}</button>`
        )
        .join("") +
      `</div>`;
  }

  const placeholder = plan.searchHint
    ? genericLocalize(plan.searchHint)
    : EN
      ? "Search the table"
      : "Buscar en la tabla";
  let fields =
    `<label class="catalog-filter-field catalog-filter-search-field"><span>${EN ? "Search" : "Buscar"}</span>` +
    `<input type="search" class="catalog-filter-search" placeholder="${escapeHtml(placeholder)}"></label>`;

  plan.selectCols.forEach((index) => {
    const options = valuesOf(index);
    if (options.length < 2) return;
    fields +=
      `<label class="catalog-filter-field"><span>${escapeHtml(genericLocalize(plan.columns[index]))}</span>` +
      `<select class="catalog-filter-select" data-col="${index}"><option value="">${EN ? "All" : "Todos"}</option>` +
      options.map((o) => `<option value="${escapeHtml(o)}">${escapeHtml(genericLocalize(o))}</option>`).join("") +
      `</select></label>`;
  });

  plan.rangeCols.forEach((index) => {
    const label = escapeHtml(genericLocalize(plan.columns[index]));
    fields +=
      `<label class="catalog-filter-field"><span>${EN ? "From" : "Desde"} · ${label}</span>` +
      `<input type="number" class="catalog-filter-range" data-col="${index}" data-bound="min" placeholder="${EN ? "No minimum" : "Sin mínimo"}"></label>` +
      `<label class="catalog-filter-field"><span>${EN ? "To" : "Hasta"} · ${label}</span>` +
      `<input type="number" class="catalog-filter-range" data-col="${index}" data-bound="max" placeholder="${EN ? "No maximum" : "Sin máximo"}"></label>`;
  });

  board.innerHTML =
    `<div class="catalog-filters-head"><div class="catalog-filters-heading">` +
    `<span class="catalog-filters-kicker">${EN ? "Compare and quote" : "Comparar y cotizar"}</span>` +
    `<h3 class="catalog-filters-title">${EN ? "Filters" : "Filtros"}</h3></div>` +
    `<button type="button" class="catalog-export-btn"><i class="fa-solid fa-download" aria-hidden="true"></i>` +
    `${EN ? "Export results" : "Exportar resultados"}</button></div>` +
    `<div class="catalog-filters-body">${tabsHtml}` +
    `<div class="catalog-filter-grid">${fields}</div>` +
    `<div class="catalog-filter-actions">` +
    `<button type="button" class="catalog-compare-btn" disabled>${EN ? "Compare selected (0)" : "Comparar seleccionados (0)"}</button>` +
    `<button type="button" class="catalog-filters-clear">${EN ? "Clear filters" : "Limpiar filtros"}</button>` +
    `<span class="catalog-filter-count"><strong>${rows.length}</strong> ${EN ? "results" : "resultados"}</span>` +
    `</div></div>`;
  board._plan = plan;
  return board;
}

function applyGenericFilterBoard(board, section) {
  const plan = board._plan;
  const EN = COMPRAS_IS_ENGLISH;
  const tab = board.querySelector(".catalog-freq-tab.is-active")?.dataset.tab || "";
  const search = normalizeFilterText(board.querySelector(".catalog-filter-search")?.value);
  const selects = Array.from(board.querySelectorAll(".catalog-filter-select")).filter((s) => s.value);
  const ranges = {};
  board.querySelectorAll(".catalog-filter-range").forEach((input) => {
    const value = parseFloat(input.value);
    if (Number.isNaN(value)) return;
    if (!ranges[input.dataset.col]) ranges[input.dataset.col] = {};
    ranges[input.dataset.col][input.dataset.bound] = value;
  });
  const compareOnly = board.classList.contains("is-compare-mode");

  const content = section.querySelector(".table-content");
  if (content) content.style.display = "block";
  const title = section.querySelector(".table-title");
  if (title) {
    title.classList.add("expanded");
    title.classList.remove("collapsed");
    const icon = title.querySelector(".toggle-icon");
    if (icon) icon.textContent = "▼";
  }

  let visible = 0;
  let selected = 0;
  section.querySelectorAll("tbody tr").forEach((row) => {
    let show = true;
    if (tab && plan.tabCol >= 0 && genericCellText(row, plan.tabCol) !== tab) show = false;
    if (search && !normalizeFilterText(row.textContent).includes(search)) show = false;
    selects.forEach((select) => {
      if (genericCellText(row, select.dataset.col) !== select.value) show = false;
    });
    Object.entries(ranges).forEach(([col, bounds]) => {
      const numeric = parseNumericCell(genericCellText(row, col));
      if (Number.isNaN(numeric)) {
        show = false;
        return;
      }
      if (bounds.min != null && numeric < bounds.min) show = false;
      if (bounds.max != null && numeric > bounds.max) show = false;
    });
    const checked = !!row.querySelector(".catalog-row-check")?.checked;
    if (checked) selected += 1;
    if (compareOnly && !checked) show = false;
    row.hidden = !show;
    if (show) visible += 1;
  });

  const countEl = board.querySelector(".catalog-filter-count");
  if (countEl) countEl.innerHTML = `<strong>${visible}</strong> ${EN ? "results" : "resultados"}`;
  const compareBtn = board.querySelector(".catalog-compare-btn");
  if (compareBtn) {
    compareBtn.textContent = EN ? `Compare selected (${selected})` : `Comparar seleccionados (${selected})`;
    compareBtn.classList.toggle("is-active", compareOnly);
    compareBtn.disabled = selected === 0 && !compareOnly;
  }
}

function bindGenericFilterBoard(board, section) {
  const run = () => applyGenericFilterBoard(board, section);
  board.querySelectorAll(".catalog-freq-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      board.querySelectorAll(".catalog-freq-tab").forEach((tab) => {
        tab.classList.remove("is-active");
        tab.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("is-active");
      btn.setAttribute("aria-pressed", "true");
      run();
    });
  });
  board.querySelectorAll("input, select").forEach((control) => {
    control.addEventListener(control.tagName === "SELECT" ? "change" : "input", run);
  });
  board.querySelector(".catalog-filters-clear")?.addEventListener("click", () => {
    board.classList.remove("is-compare-mode");
    board.querySelectorAll(".catalog-freq-tab").forEach((tab) => {
      const active = !tab.dataset.tab;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-pressed", active ? "true" : "false");
    });
    board.querySelectorAll("input").forEach((input) => {
      input.value = "";
    });
    board.querySelectorAll("select").forEach((select) => {
      select.selectedIndex = 0;
    });
    section.querySelectorAll(".catalog-row-check").forEach((box) => {
      box.checked = false;
    });
    run();
  });
  board.querySelector(".catalog-compare-btn")?.addEventListener("click", () => {
    board.classList.toggle("is-compare-mode");
    run();
  });
  board.querySelector(".catalog-export-btn")?.addEventListener("click", () => {
    exportCatalogFilterResults([section]);
  });
  section.addEventListener("change", (event) => {
    if (event.target.closest(".catalog-row-check")) run();
  });
  run();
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
        child.textContent = String(child.textContent || '')
          .replace(/@import[^;]+;/gi, '')
          .replace(/expression\s*\(/gi, '');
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

  container.innerHTML = secciones.map(renderCmsSeccionesCard).join('');
  toggleCmsSeccionesTabVisibility(true);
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
  if (selectedProduct && selectedProduct.name) initialName = selectedProduct.name;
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