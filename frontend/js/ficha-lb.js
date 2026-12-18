/* Ficha interactiva de bancos de carga (primera: Mosebach AC Load Banks, item 1150).
 *
 * Se activa solo si el producto trae en `tablas` (Strapi):
 *   "lb": { "src": "/data/mosebach-lb.json" }
 * El JSON trae los modelos (M), series (SER), etiquetas de kits/tensiones/conexiones
 * (KLAB, VLAB, CLAB), aplicaciones (EQ) y los textos del encabezado (hero).
 *
 * Qué cambia en la ficha (todo bilingüe, mismo diseño del mockup):
 *  - Encabezado: chips, título en dos líneas, rango, texto y 3 puntos.
 *  - Ficha comercial: Línea / Marca / Origen / Tipo / SKU, garantía y nota.
 *  - En el paquete: modelo, tensión y conexión con la lista de lo que incluye.
 *  - Sección CMS con <div data-ip-lb-modelos>: gama de potencia con deslizador.
 *  - Tablas técnicas: 5 vistas con filtros, orden, filas desplegables,
 *    unidades mm·kg / in·lb, asistente de selección y botón de añadir al carrito.
 * Si algo falla, la ficha queda como la pinta compras.js (datos de Strapi).
 */
(function () {
  "use strict";

  var EN =
    typeof COMPRAS_IS_ENGLISH !== "undefined"
      ? !!COMPRAS_IS_ENGLISH
      : document.documentElement.lang === "en" || /pages_us|_us\.html|^\/product(\/|$)/i.test(location.pathname);
  var T = function (es, en) { return EN ? en : es; };
  var tx = function (a) { return Array.isArray(a) ? a[EN ? 1 : 0] : a; };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var fmt = function (v, d) {
    d = d || 0;
    if (v == null || isNaN(v)) return "—";
    return (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toLocaleString(EN ? "en-US" : "es-CO", { maximumFractionDigits: d, useGrouping: false });
  };
  var CHECK = '<svg class="i" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>';
  var USF = (function () {
    var s = "";
    [0, 2, 4, 6, 8, 10, 12].forEach(function (i) { s += '<rect y="' + (i * 20 / 13).toFixed(2) + '" width="30" height="' + (20 / 13).toFixed(2) + '" fill="#b22234"/>'; });
    return '<span class="fl" title="' + T("Estados Unidos", "United States") + '" role="img"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"><rect width="30" height="20" fill="#fff"/>' + s + '<rect width="13" height="10.77" fill="#3c3b6e"/><rect width="30" height="20" fill="none" stroke="#bbb" stroke-width=".6"/></svg></span>';
  })();

  /* ---------- Producto y datos ---------- */
  function readProduct() {
    try { return JSON.parse(localStorage.getItem("selectedProduct") || "null"); } catch (e) { return null; }
  }
  // La ficha guardada en localStorage puede ser la de otro producto visto antes: solo vale si su SKU está en la URL.
  function urlMatches(p) {
    var path = decodeURIComponent(String(location.pathname || "")).toLowerCase();
    if (!/^\/(producto|product)\//.test(path)) return true;
    var sku = String((p && p.sku) || "").toLowerCase();
    return !!sku && path.indexOf("/" + sku + "/") >= 0;
  }
  function readCfg(p) {
    if (!p || p.tablas == null || !urlMatches(p)) return null;
    var t = p.tablas;
    if (typeof t === "string") { try { t = JSON.parse(t); } catch (e) { return null; } }
    if (Array.isArray(t)) return null;
    return t && t.lb && t.lb.src ? t.lb : null;
  }

  var DATA = null, loading = null, PRODUCT = null;
  function cfgUrl(sku) {
    var base = typeof configuratorPageUrl === "function" ? configuratorPageUrl() : EN ? "/pages_us/Opciones_us.html" : "/pages/opciones.html";
    if (!sku) return base;
    return base + "?m=" + encodeURIComponent(String(sku).replace(new RegExp("^" + DATA.pref + "-"), ""));
  }

  /* ---------- Modelos ---------- */
  var M, SER, KLAB, VLAB, CLAB, EQ, ROWS, IMB;
  var R = function (k) { return ROWS.filter(function (r) { return r.k === k; })[0]; };
  var IM = function (k) { return k ? IMB + String(k).toLowerCase().replace(/_/g, "-") + ".jpg" : ""; };
  var IMR = function (r) { return IM(r.img); };
  var FAMN = function (f) { return f === "P" ? T("Portátil", "Portable") : T("Serie XL", "XL series"); };
  var RESN = function (r) { return r.res === "cw" ? "Cross Wire" : "Coil Wound"; };
  var voltDef = function (r) { return r.volt.indexOf("480") >= 0 ? "480" : r.volt[0]; };
  var skuOf = function (r, v, c) {
    v = v || voltDef(r);
    return [DATA.pref, r.n, v === "MV6H" ? "600MV" : v].concat(r.conn.length ? [c || "CL"] : []).join("-");
  };
  var vLab = function (v) { return tx(VLAB[v]); };
  var vShort = function (v) {
    return ({ MV: T("Multitensión", "Multi-voltage"), MV6H: T("Multitensión 600 V", "600 V multi-voltage"), DV: "240/480 V", MV6: T("Multitensión 208–480 V", "208–480 V multi-voltage"), "380": "380 V 50 Hz" })[v] || v + " V";
  };
  var resOf = function (r) {
    var rs = r.rows.map(function (x) { return x.r; }).filter(function (x) { return x != null; });
    return rs.length ? Math.max.apply(null, rs) : null;
  };
  var vList = function (r) {
    var a = r.rows.map(function (x) { return x.v; });
    if (r.v380) a.push(r.v380.v);
    if (r.mv6) r.mv6.forEach(function (x) { a.push(x.v); });
    return a.filter(function (x, i) { return a.indexOf(x) === i; });
  };

  /* ---------- Unidades ---------- */
  var unit = "mm";
  try { if (localStorage.getItem("ingpro_lb_unit") === "in") unit = "in"; } catch (e) {}
  var LEN3 = function (d) {
    return unit === "in"
      ? d.map(function (x) { return fmt(x, 1); }).join(" × ") + " in"
      : d.map(function (x) { return fmt(x * 25.4, 0); }).join(" × ") + " mm";
  };
  var WT = function (lb) { return lb == null ? "—" : unit === "in" ? fmt(lb, 0) + " lb" : fmt(lb * 0.453592, 0) + " kg"; };
  function setUnit(u) {
    if (u === unit) return;
    unit = u;
    try { localStorage.setItem("ingpro_lb_unit", u); } catch (e) {}
    $$(".lbx [data-u]").forEach(function (x) { x.classList.toggle("on", x.dataset.u === unit); });
    if ($("#lbPk")) renderPk();
    if ($("#tView")) { buildFilters(); renderView(); asRender(); }
  }

  /* ---------- Encabezado y ficha comercial ---------- */
  function applyHero() {
    var H = DATA.hero;
    if (!H) return;
    var info = $("#product-info"), h1 = $("#product-name");
    if (!info || !h1) return;
    if (!$(".lbx-pt", h1)) {
      h1.innerHTML = '<span class="lbx-pt"><span class="pt-b">' + esc(tx(H.titulo)) + '</span><span class="pt-d">' + esc(tx(H.subtitulo)) + "</span></span>";
      h1.classList.remove("is-title-md", "is-title-sm", "is-title-xs");
      h1.style.fontSize = "";
    }
    if (!$('[data-lb-part="chips"]', info)) {
      var eb = $("#product-eyebrow");
      if (eb) eb.hidden = true;
      var c = document.createElement("div");
      c.className = "lbx";
      c.dataset.lbPart = "chips";
      c.innerHTML = '<div class="chips">' + H.chips.map(function (x) { return '<span class="chip">' + esc(tx(x)) + "</span>"; }).join("") + "</div>";
      info.insertBefore(c, h1);
    }
    if (!$('[data-lb-part="lead"]', info)) {
      var ld = $("#product-lead");
      if (ld) ld.hidden = true;
      var d = document.createElement("div");
      d.className = "lbx";
      d.dataset.lbPart = "lead";
      d.innerHTML =
        '<p class="pt-r">' + H.rango.map(function (x, i) { return i ? "<span>" + esc(tx(x)) + "</span>" : "<b>" + esc(tx(x)) + "</b>"; }).join("") + "</p>" +
        '<p class="lead">' + esc(tx(H.lead)) + "</p>" +
        '<ul class="hl">' + H.puntos.map(function (x) { return "<li>" + CHECK + esc(tx(x)) + "</li>"; }).join("") + "</ul>";
      h1.parentNode.insertBefore(d, h1.nextSibling);
    }
    var gm = $(".gallery .main-image");
    if (gm && !$(".lbx-badge", gm)) {
      var b = document.createElement("span");
      b.className = "lbx-badge";
      b.innerHTML = T("Fabricación", "Made in") + " " + USF;
      gm.appendChild(b);
    }
  }

  function applySide() {
    var H = DATA.hero;
    if (!H) return;
    var meta = $(".purchase-box .quote-card-meta");
    if (meta && !$('[data-lb-part="meta"]', meta)) {
      meta.innerHTML =
        '<div class="lbx" data-lb-part="meta"><div class="meta">' +
        H.ficha.map(function (f) {
          var v = f[1][0] === "@US" ? '<span class="flb">' + USF + " " + T("Estados Unidos", "United States") + "</span>" : esc(tx(f[1]));
          return "<div" + (f[2] ? ' class="w"' : "") + "><small>" + esc(tx(f[0])) + "</small><b>" + v + "</b></div>";
        }).join("") +
        "</div></div>";
    }
    var btn = $(".purchase-box .add-to-cart-btn");
    if (btn && !btn.dataset.lb) {
      btn.dataset.lb = "1";
      btn.textContent = T("Configurar y solicitar cotización", "Configure and request a quote");
      btn.setAttribute("href", cfgUrl());
    }
    var acts = $(".purchase-box .purchase-actions");
    if (acts && H.garantia && !$('[data-lb-part="wty"]', acts.parentNode)) {
      var w = document.createElement("div");
      w.className = "lbx";
      w.dataset.lbPart = "wty";
      w.innerHTML = '<div class="wty"><span class="wi">&#128737;</span><div><b>' + esc(tx(H.garantia[0])) + "</b><small>" + esc(tx(H.garantia[1])) + "</small></div></div>";
      acts.parentNode.insertBefore(w, acts.nextSibling);
    }
    var note = $(".purchase-box .note-box");
    if (note && H.nota && !note.dataset.lb) {
      note.dataset.lb = "1";
      note.innerHTML = "<strong>" + T("Importante:", "Important:") + "</strong> " + esc(tx(H.nota));
    }
  }

  /* ---------- En el paquete ---------- */
  var pkM = "X100L", pkV = "MV", pkC = "", pkOpen = false;
  function mountPk() {
    var box = $("#inbox-content");
    if (!box || $("#lbPk", box)) return;
    box.classList.remove("package-card-grid");
    box.innerHTML =
      '<div class="lbx" id="lbPk"><p class="lbx-sub">' + T("El alcance depende del modelo, la tensión y la conexión. Elíjalos para ver qué incluye.", "The scope depends on the model, the voltage and the connection. Choose them to see what is included.") + "</p>" +
      '<div class="pk"><div class="pk-info"><h3>' + T("Arme su paquete", "Build your package") + "</h3><p>" +
      T("Cada cotización se arma con un modelo, la tensión de prueba, el método de conexión y los kits opcionales.", "Each quote is built with a model, the test voltage, the connection method and the optional kits.") + "</p>" +
      '<div class="lbl">' + T("1 · Modelo y capacidad", "1 · Model and capacity") + '</div><select class="pk-sel" id="pkK" aria-label="' + T("Modelo y capacidad", "Model and capacity") + '"></select>' +
      '<div class="lbl">' + T("2 · Tensión", "2 · Voltage") + '</div><div class="seg" id="segM"></div>' +
      '<div class="lbl">' + T("3 · Método de conexión", "3 · Connection method") + '</div><div class="seg" id="segC"></div>' +
      '<div class="pk-sum" id="pkSum"></div><p style="margin-top:14px;font-size:13px">' + T("El código INGPRO exacto sale en el datasheet de su configuración.", "The exact INGPRO code comes out in your configuration datasheet.") + "</p>" +
      '<a class="btn-o" id="pkCfg" href="#" style="margin-top:6px">' + T("Configurar y cotizar", "Configure and quote") + "</a></div>" +
      '<div class="pk-wrap clp" id="pkWrap"><div class="pk-list" id="pkList"></div><button class="pk-more" id="pkMore" type="button"></button></div></div></div>';
    $("#pkK").onchange = function (e) { pkM = e.target.value; renderPk(); setPkOpen(true); };
    $("#segM").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; pkV = b.dataset.k; renderPk(); setPkOpen(true); });
    $("#segC").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b || b.disabled) return; pkC = b.dataset.k; renderPk(); setPkOpen(true); });
    $("#pkMore").onclick = function () { var o = !pkOpen; setPkOpen(o); if (!o) $("#lbPk").scrollIntoView({ behavior: "smooth", block: "start" }); };
    renderPk();
  }
  function setPkOpen(v) { pkOpen = v; $("#pkWrap").classList.toggle("clp", !v); pkMoreTxt(); }
  function pkMoreTxt() {
    var n = $$("#pkList .pk-row").length;
    $("#pkMore").innerHTML = !pkOpen
      ? T("Ver más", "See more") + " · " + n + " " + T("elementos", "items") + " <span>&#9662;</span>"
      : T("Ver menos", "See less") + " <span>&#9652;</span>";
  }
  function renderPk() {
    var r = R(pkM);
    if (r.volt.indexOf(pkV) < 0) pkV = voltDef(r);
    if (r.conn.length && r.conn.indexOf(pkC) < 0) pkC = r.conn[0];
    if (!r.conn.length) pkC = "";
    $("#pkK").innerHTML = ROWS.map(function (x) { return '<option value="' + x.k + '"' + (x.k === pkM ? " selected" : "") + ">" + x.n + " · " + x.kw + " kW · " + esc(FAMN(x.fam)) + "</option>"; }).join("");
    $("#segM").innerHTML = r.volt.map(function (v) { return '<button type="button" data-k="' + v + '" class="' + (v === pkV ? "on" : "") + '">' + esc(vShort(v)) + "<small>" + v + "</small></button>"; }).join("");
    $("#segC").innerHTML = r.conn.length
      ? r.conn.map(function (c) { return '<button type="button" data-k="' + c + '" class="' + (c === pkC ? "on" : "") + '">' + esc(tx(CLAB[c]).replace(/^Kit de interfaz (por )?|^| interface kit$/g, "")) + "<small>" + c + "</small></button>"; }).join("")
      : '<button type="button" class="on" disabled>' + T("Camlocks 400 A integrados", "Built-in 400 A camlocks") + "<small>" + T("estándar", "standard") + "</small></button>";
    var S = SER[r.s];
    var inc = S.feat.map(tx).concat(S.std.map(tx));
    var opt = r.kits.concat(r.cab, r.acc).map(function (k) { return [k, tx(KLAB[k])]; });
    $("#pkList").innerHTML =
      '<div class="pk-grp">' + T("Banco de carga", "Load bank") + " · " + skuOf(r, pkV, pkC) + "</div>" +
      '<div class="pk-row ir"><img class="th" src="' + IMR(r) + '" alt=""><span>' + esc(DATA.marca) + " " + r.n + " · " + r.kw + " kW · " + esc(vLab(pkV)) + "<small>" + LEN3(r.dimIn) + " · " + WT(r.lb) + "</small></span><b>× 1</b></div>" +
      (pkC ? '<div class="pk-row"><span>' + esc(tx(CLAB[pkC])) + "</span><b>× 1</b></div>" : "") +
      '<div class="pk-grp">' + T("Origen", "Origin") + '</div><div class="pk-row"><span class="flb">' + USF + " Mosebach Manufacturing · Pittsburgh, PA</span><b>" + T("Fabricante", "Manufacturer") + "</b></div>" +
      '<div class="pk-grp">' + T("Alcance estándar", "Standard scope") + " · " + inc.length + " " + T("ítems", "items") + "</div>" +
      inc.map(function (d) { return '<div class="pk-row"><span>' + esc(d) + "</span><b>" + T("Incluido", "Included") + "</b></div>"; }).join("") +
      '<div class="pk-grp">' + T("No incluido · kits, cables y accesorios", "Not included · kits, cables and accessories") + " · " + opt.length + "</div>" +
      opt.map(function (o) { return '<div class="pk-row op"><span>' + esc(o[1]) + "</span><b>" + o[0] + "</b></div>"; }).join("");
    $("#pkSum").innerHTML = "<span>" + r.kw + " kW</span><span>" + esc(vShort(pkV)) + "</span><span>" + T("Pasos", "Steps") + " " + fmt(resOf(r), 2) + " kW</span><span>" + WT(r.lb) + "</span>";
    $("#pkCfg").setAttribute("href", cfgUrl(skuOf(r, pkV, pkC)));
    pkMoreTxt();
  }

  /* ---------- Gama de potencia (sección CMS 04) ---------- */
  var KWS = [30, 60, 100, 150, 200, 250, 300, 400, 500, 600, 750, 800, 1000, 1250, 1500, 2000, 2500, 3000];
  var KWB = [["P", "30–250 kW", 30, 250], ["M", "300–800 kW", 300, 800], ["G", "1000–3000 kW", 1000, 3000]];
  var LMIN = Math.log(25), LMAX = Math.log(3400);
  var GSX = function (kw) { return (Math.log(kw) - LMIN) / (LMAX - LMIN) * 100; };
  var gsI = 8, gsT = "", GSL, GSB, GST;
  var lineOk = function (f) { return !gsT || (gsT === "P" ? f === "P" : f !== "P"); };
  function mountGs() {
    var slot = $("[data-ip-lb-modelos]");
    if (!slot || $(".lb-modelos", slot)) return;
    var st = slot.parentNode && $("[data-ip-lb-static]", slot.parentNode.closest("section") || slot.parentNode);
    if (st) st.style.display = "none";
    GSL = [
      ["P", T("Portátiles", "Portable"), "X30LT–X250S", "gs-cl", function (r) { return r.fam === "P"; }],
      ["XS", T("Serie XL compacta", "Compact XL series"), "XL300–XL600", "gs-ct", function (r) { return r.fam === "XL" && r.kw <= 600; }],
      ["XM", T("Serie XL media", "Mid XL series"), "XL750–XL1500", "gs-cc", function (r) { return r.kw >= 750 && r.kw <= 1500; }],
      ["XG", T("Serie XL grande", "Large XL series"), "XL2000–XL3000", "gs-ct", function (r) { return r.kw >= 2000; }]
    ];
    GSB = [["P", "30–250 kW", T("Portátiles · servicio en campo", "Portable · field service")], ["M", "300–800 kW", T("Serie XL · Cross Wire y Coil Wound", "XL series · Cross Wire and Coil Wound")], ["G", "1000–3000 kW", T("Serie XL · pasos de 5 a 25 kW", "XL series · 5 to 25 kW steps")]];
    GST = [["", T("Todos los tipos", "All types"), "30–3000 kW"], ["P", T("Portátiles", "Portable"), "30–250 kW · 120 V aux"], ["XL", T("Serie XL", "XL series"), "300–3000 kW · " + T("patín", "skid")]];
    slot.innerHTML =
      '<div class="lbx"><div class="lb-modelos"><div class="gs-fx">' +
      '<div class="gs-top"><div><small class="gs-k">' + T("Bancos de carga resistivos AC · Mosebach®", "AC resistive load banks · Mosebach®") + "</small><h2>" + T("Bancos de 30 a 3000 kW", "Load banks from 30 to 3000 kW") + "</h2><p>" +
      T("Elija el tipo y la potencia que necesita probar: le mostramos el banco de cada línea que la cubre.", "Choose the type and the power you need to test: we show you the load bank of each line that covers it.") + "</p></div>" +
      '<a class="gs-cta" href="#tablas" data-gs-tab="cmp">' + T("Comparar los " + ROWS.length + " modelos", "Compare the " + ROWS.length + " models") + " <span>&rarr;</span></a></div>" +
      '<div class="gs-fam"><div class="gs-tys" id="gsTy" role="group" aria-label="' + T("Tipo", "Type") + '"></div></div>' +
      '<div class="gs-panel"><div class="gs-ctl"><label for="gsR">' + T("Potencia de prueba requerida", "Required test power") + "</label>" +
      '<div class="gs-rv"><output id="gsV"></output><span></span><em id="gsKw"></em></div>' +
      '<input type="range" id="gsR" min="0" max="' + (KWS.length - 1) + '" step="1" value="' + gsI + '" aria-label="' + T("Potencia de prueba", "Test power") + '">' +
      '<div class="gs-rec" id="gsRec"></div></div>' +
      '<div class="gs-chart"><div class="gs-laser" id="gsL"></div><div id="gsCov"></div><div class="gs-ax" id="gsAx"></div></div></div>' +
      '<div class="gs-bands" id="gsBands"></div></div></div></div>';
    var root = $(".lb-modelos", slot);
    $("#gsR").addEventListener("input", function (e) { gsI = +e.target.value; gsPaint(); });
    root.addEventListener("click", function (e) {
      var y = e.target.closest("[data-gst]");
      if (y) { gsT = y.dataset.gst; renderGs(); return; }
      var c = e.target.closest("[data-cfgk]");
      if (c) { location.href = cfgUrl(c.dataset.cfgk); return; }
      var t = e.target.closest("[data-gsk]");
      if (t) { goTablas("cmp", { q: "", fam: gsT, kwb: t.dataset.gsk, v: "" }); return; }
      var s = e.target.closest("[data-gs-tab]");
      if (s) { e.preventDefault(); goTablas("cmp"); }
    });
    renderGs();
    var fx = $(".gs-fx", root);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es, o) { es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("gs-in"); o.disconnect(); } }); }, { threshold: 0.2 }).observe(fx);
    } else fx.classList.add("gs-in");
  }
  function renderGs() {
    $("#gsTy").innerHTML = GST.map(function (g) {
      var n2 = ROWS.filter(function (r) { return !g[0] || r.fam === g[0]; }).length;
      return '<button type="button" data-gst="' + g[0] + '" class="' + (g[0] === gsT ? "on" : "") + '"><b>' + g[1] + "</b><span>" + n2 + " " + T("modelos", "models") + "</span><small>" + g[2] + "</small></button>";
    }).join("") + '<div class="gs-iso"><b>MURC&trade;</b><span>' + T("Combine bancos para probar fuentes de más de 3000 kW", "Combine load banks to test sources above 3000 kW") + "</span></div>";
    $(".lb-modelos .gs-fx").style.setProperty("--gsbg", "url(" + IM("mos_xl1000") + ")");
    $("#gsCov").innerHTML = GSL.filter(function (l) { return lineOk(l[0]); }).map(function (l) {
      var rs = ROWS.filter(l[4]), kws = rs.map(function (r) { return r.kw; });
      var lo = GSX(Math.min.apply(null, kws)), hi = GSX(Math.max.apply(null, kws));
      return '<div class="gs-row ' + l[3] + '" data-line="' + l[0] + '"><span class="gs-ln"><b>' + l[1] + "</b><small>" + l[2] + " · " + rs.length + '</small></span><div class="gs-tr"><i class="gs-rg" style="left:' + lo + "%;width:" + Math.max(0.8, hi - lo) + '%"></i>' +
        rs.map(function (r) { return '<button type="button" class="gs-d" style="left:' + GSX(r.kw) + '%" data-cfgk="' + skuOf(r) + '" data-kw="' + r.kw + '"><em>' + r.n + " · " + r.kw + " kW</em></button>"; }).join("") + "</div></div>";
    }).join("");
    $("#gsAx").innerHTML = [30, 60, 100, 250, 500, 1000, 2000, 3000].map(function (k) { return '<span style="left:' + GSX(k) + '%">' + k + "</span>"; }).join("");
    $("#gsBands").innerHTML = GSB.map(function (g) {
      var B = KWB.filter(function (x) { return x[0] === g[0]; })[0];
      var n = ROWS.filter(function (r) { return r.kw >= B[2] && r.kw <= B[3] && (!gsT || r.fam === gsT); }).length;
      return '<button type="button" class="gs-b" data-a="' + g[0] + '" data-gsk="' + g[0] + '"><b>' + g[1] + "</b><span>" + n + " " + T("modelos", "models") + " · " + g[2] + "</span><i>&rarr;</i></button>";
    }).join("");
    gsPaint();
  }
  function gsPaint() {
    var kw = KWS[gsI];
    $("#gsV").textContent = kw + " kW";
    $("#gsKw").textContent = T("a 480 V 3Φ", "at 480 V 3Φ");
    $("#gsL").style.left = "calc(var(--lo) + (100% - var(--lo)) * " + GSX(kw) / 100 + ")";
    $("#gsR").style.setProperty("--p", (gsI / (KWS.length - 1)) * 100 + "%");
    var rec = [];
    GSL.filter(function (l) { return lineOk(l[0]); }).forEach(function (l) {
      var r = ROWS.filter(function (x) { return l[4](x) && !x.old && x.kw >= kw; }).sort(function (a, b) { return a.kw - b.kw; })[0];
      $$('.gs-row[data-line="' + l[0] + '"] .gs-d').forEach(function (d) { d.classList.toggle("hit", !!r && +d.dataset.kw === r.kw); });
      if (r) rec.push([skuOf(r), l[1], r]);
    });
    $$(".gs-b").forEach(function (b) { var B = KWB.filter(function (x) { return x[0] === b.dataset.a; })[0]; b.classList.toggle("on", kw >= B[2] && kw <= B[3]); });
    $("#gsRec").innerHTML = rec.length
      ? rec.map(function (x) { return '<button type="button" class="gs-rc" data-cfgk="' + x[0] + '"><b>' + x[2].n + "</b><span>" + x[2].kw + " kW · " + esc(x[1]) + "</span><i>&rarr;</i></button>"; }).join("")
      : '<p class="gs-no">' + T("Ningún portátil llega a esa potencia. Elija la serie XL o combine bancos con MURC™.", "No portable unit reaches that power. Choose the XL series or combine load banks with MURC™.") + "</p>";
  }

  /* ---------- Tablas técnicas ---------- */
  var TABS, cur, st = { q: "", fam: "", kwb: "", v: "" }, hlK = null, sortC = null, sortD = 1, asOnly = false, asCands = [];
  var opened = {}, closedG = {};
  var VS = ["480 V 3Φ", "600 V 3Φ", "240 V 3Φ", "208 V 3Φ", "240 V 1Φ", "120 V 1Φ", "380 V 3Φ 50 Hz"];
  var cellTxt = function (c) { return typeof c === "object" ? c.h.replace(/<[^>]+>/g, " ") : c; };
  var sortKey = function (it, c) { return String(c < 0 ? it.name : cellTxt(it.cells[c])).replace(/\s+/g, " ").trim(); };
  var sortCmp = function (a, b) {
    var A = a === "—" || a === "", B = b === "—" || b === "";
    if (A || B) return A === B ? 0 : A ? 1 : -1;
    return a.localeCompare(b, "es", { numeric: true, sensitivity: "base" });
  };
  var TBI = {
    cmp: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    eq: '<rect x="3" y="7" width="18" height="11" rx="2"/><path d="M7 18v2M17 18v2M7 11h4M15 11h2"/>',
    pw: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    dim: '<path d="M3 7h18M3 7v4M21 7v4M7 7v2M11 7v2M15 7v2M19 7v2"/><path d="M6 15h12l-2 4H8z"/>',
    acc: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>'
  };
  var TBS;
  function vItem(r, cells, extra) {
    var o = {
      k: r.k, name: r.n,
      sub: (r.fam === "P" ? FAMN(r.fam) : T("Serie ", "Series ") + SER[r.s].n) + (r.old ? " · " + T("confirmar disponibilidad", "confirm availability") : ""),
      img: IMR(r), code: skuOf(r), row: r, cells: cells
    };
    if (extra) for (var k in extra) o[k] = extra[k];
    return o;
  }
  function pwAll(r) {
    var all = r.rows.map(function (x) { return [x, ""]; });
    if (r.v380) all.push([r.v380, T("bajo pedido", "on request")]);
    if (r.mv6) r.mv6.filter(function (x) { return !r.rows.some(function (y) { return y.v === x.v; }); }).forEach(function (x) { all.push([x, "MV6 · " + T("bajo pedido", "on request")]); });
    return all;
  }
  function pwTbl(r) {
    return '<table class="mini"><thead><tr><th>' + T("Tensión", "Voltage") + "</th><th>kW</th><th>A</th><th>" + T("Paso", "Step") + "</th></tr></thead><tbody>" +
      pwAll(r).map(function (p) { var x = p[0]; return "<tr><td>" + esc(x.v) + (p[1] ? " <small>" + p[1] + "</small>" : "") + "</td><td>" + fmt(x.kw, 1) + "</td><td>" + fmt(x.a, 0) + "</td><td>" + (x.r == null ? "—" : fmt(x.r, 2) + " kW") + "</td></tr>"; }).join("") +
      "</tbody></table>";
  }
  function accGroup(k) {
    return /^C\d/.test(k) ? T("Cables", "Cables")
      : ["W2", "W3", "SP"].indexOf(k) >= 0 ? T("Garantía y repuestos", "Warranty and spares")
      : ["TRL", "TRLR", "CRE", "CSB"].indexOf(k) >= 0 ? T("Transporte y almacenamiento", "Transport and storage")
      : ["MURC", "GLS", "NRTL"].indexOf(k) >= 0 ? T("Control y certificación", "Control and certification")
      : T("Instalación", "Installation");
  }
  function buildTabs() {
    TBS = {
      cmp: T("Potencia, tensiones, paso y peso", "Power, voltages, step and weight"),
      eq: T("Grupos, UPS, centros de datos", "Generators, UPS, data centers"),
      pw: T("kW, corriente y paso por tensión", "kW, current and step by voltage"),
      dim: T("Medidas, peso y planos", "Dimensions, weight and drawings"),
      acc: T("Kits, cables, remolques", "Kits, cables, trailers")
    };
    TABS = [
      { id: "cmp", n: T("Comparativa de modelos", "Model comparison"), unit: T("modelos", "models"), order: true, f: ["fam", "kwb", "v"],
        cols: [T("Tipo", "Type"), T("Potencia", "Power"), T("Tensiones", "Voltages"), T("Paso máx.", "Max step"), T("Resistencias", "Resistors"), T("Medidas", "Dimensions"), T("Peso", "Weight")],
        items: function () {
          return ROWS.map(function (r) {
            return vItem(r, [FAMN(r.fam), r.kw + " kW", r.volt.map(vShort).join(" · "), resOf(r) == null ? "—" : fmt(resOf(r), 2) + " kW", RESN(r), LEN3(r.dimIn), WT(r.lb)], {
              xl: T("detalle", "detail"), cfgK: skuOf(r),
              expand: function () {
                return '<div class="xlist"><div><b>' + T("Potencia por tensión", "Power by voltage") + "</b><span>" + pwTbl(r) + "</span></div>" +
                  "<div><b>" + T("Conexión", "Connection") + "</b><span>" + (r.conn.length ? r.conn.map(function (c) { return esc(tx(CLAB[c])); }).join(" · ") : T("Camlocks de 400 A integrados", "Built-in 400 A camlocks")) + "</span></div>" +
                  "<div><b>" + T("Kits disponibles", "Available kits") + "</b><span>" + r.kits.map(function (k) { return esc(tx(KLAB[k])); }).join(" · ") + "</span></div>" +
                  "<div><b>" + T("Cables y accesorios", "Cables and accessories") + "</b><span>" + r.cab.concat(r.acc).map(function (k) { return esc(tx(KLAB[k])); }).join(" · ") + "</span></div></div>";
              }
            });
          });
        } },
      { id: "pw", n: T("Potencia por tensión", "Power by voltage"), unit: T("filas", "rows"), f: ["fam", "kwb", "v"],
        note: T("<b>A:</b> corriente por fase a plena carga · <b>Paso:</b> resolución de carga. Las filas «bajo pedido» salen de versiones especiales; se confirman con el fabricante.", "<b>A:</b> current per phase at full load · <b>Step:</b> load resolution. «On request» rows come from special versions; they are confirmed with the manufacturer."),
        cols: [T("Tensión", "Voltage"), "kW", T("Corriente", "Current"), T("Paso", "Step"), T("Versión", "Version")],
        items: function () {
          var out = [];
          ROWS.forEach(function (r) {
            var all = r.rows.map(function (x) { return [x, T("Estándar", "Standard")]; });
            if (r.v380) all.push([r.v380, T("380 V · bajo pedido", "380 V · on request")]);
            if (r.mv6) r.mv6.filter(function (x) { return !r.rows.some(function (y) { return y.v === x.v; }); }).forEach(function (x) { all.push([x, T("MV6 · bajo pedido", "MV6 · on request")]); });
            all.forEach(function (p, i) {
              var x = p[0];
              out.push(vItem(r, [x.v, fmt(x.kw, 1) + " kW", x.a == null ? "—" : fmt(x.a, 0) + " A", x.r == null ? "—" : fmt(x.r, 2) + " kW", p[1]], { k: r.k + "-" + i, vv: x.v }));
            });
          });
          return out;
        } },
      { id: "dim", n: T("Medidas y planos", "Dimensions and drawings"), unit: T("modelos", "models"), f: ["fam", "kwb"],
        cols: [T("Medidas", "Dimensions"), T("Peso", "Weight"), T("Ventiladores", "Blowers"), T("Plano", "Drawing")],
        items: function () {
          return ROWS.map(function (r) {
            return vItem(r, [LEN3(r.dimIn), WT(r.lb), r.fam === "P" ? T("120 V auxiliares", "120 V auxiliary") : T("Tensión de prueba o externa", "Test voltage or external"), r.sls ? T("Plano comercial", "Sales drawing") : "—"],
              r.sls ? { xl: T("plano", "drawing"), expand: function () { return '<img src="' + IM(r.sls) + '" alt="' + T("Plano", "Drawing") + " " + r.n + '" loading="lazy" style="max-width:100%;border:1px solid #dce7f5;border-radius:8px;background:#fff">'; } } : {});
          });
        } },
      { id: "acc", n: T("Opciones y accesorios", "Options and accessories"), unit: T("ítems", "items"), order: true, grouped: true, noimg: true, f: [],
        note: T("<b>Opciones de fábrica.</b> Su disponibilidad depende de la serie; se cotizan junto con el banco.", "<b>Factory options.</b> Availability depends on the series; they are quoted together with the load bank."),
        cols: [T("Grupo", "Group"), T("Series", "Series")],
        items: function () {
          return Object.keys(KLAB).map(function (k) {
            var g = accGroup(k);
            var ss = Object.keys(SER).filter(function (s) { var S = SER[s]; return S.kits.concat(S.cab || [], S.acc || []).indexOf(k) >= 0; }).map(function (s) { return SER[s].n; }).join(" · ");
            return { k: k, grp: g, name: tx(KLAB[k]), sub: "", code: k, cells: [g, ss] };
          }).sort(function (a, b) { return a.grp.localeCompare(b.grp); });
        } },
      { id: "eq", n: T("Equipos que prueba", "Equipment it tests"), unit: T("aplicaciones", "applications"), grouped: true, noimg: true, f: [],
        cols: [T("Grupo", "Group"), T("Para qué", "What for")],
        items: function () { return EQ.map(function (e, i) { return { k: "e" + i, grp: tx(e.g), name: tx(e.n), cells: [tx(e.g), tx(e.d)] }; }); } }
    ];
    // Mismo orden del mockup: comparativa, equipos, potencia, medidas, opciones.
    TABS.splice(1, 0, TABS.splice(4, 1)[0]);
    cur = TABS[0];
  }
  var tbBtn = function (t) {
    return '<button type="button" data-t="' + t.id + '" class="' + (cur.id === t.id ? "on" : "") + '"><span class="tb-i"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + TBI[t.id] + '</svg></span><span class="tb-t"><b>' + t.n + "</b><small>" + TBS[t.id] + '</small></span><span class="tb-n">' + t.items().length + "</span></button>";
  };
  function paintTabs() { $("#tabSel").innerHTML = TABS.map(tbBtn).join(""); $("#asistente").hidden = cur.id !== "cmp"; }
  function buildFilters() {
    var sel = function (id, lab, opts, v) {
      return '<div><label for="' + id + '">' + lab + '</label><select id="' + id + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (v === o[0] ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select></div>";
    };
    var g = '<div><label for="fQ">' + T("Buscar en la tabla", "Search in the table") + '</label><input type="search" id="fQ" placeholder="' + T("Modelo, tensión o palabra", "Model, voltage or word") + '" value="' + esc(st.q) + '"></div>';
    if (cur.f.indexOf("fam") >= 0) g += sel("fFam", T("Tipo", "Type"), [["", T("Todos", "All")], ["P", T("Portátiles", "Portable")], ["XL", T("Serie XL", "XL series")]], st.fam);
    if (cur.f.indexOf("kwb") >= 0) g += sel("fKw", T("Potencia", "Power"), [["", T("Todas", "All")]].concat(KWB.map(function (b) { return [b[0], b[1]]; })), st.kwb);
    if (cur.f.indexOf("v") >= 0) g += sel("fV", T("Tensión", "Voltage"), [["", T("Todas", "All")]].concat(VS.map(function (v) { return [v, v]; })), st.v);
    $("#fGrid").innerHTML = g;
    $("#fTitle").textContent = T("Filtrar ", "Filter ") + cur.n.toLowerCase();
    $("#tcTitle").textContent = "Mosebach® AC Load Banks | " + cur.n;
    $("#tcNote").innerHTML = cur.note || "";
    $("#tcNote").style.display = cur.note ? "" : "none";
    $("#fTot").textContent = cur.items().length;
    $("#fUnit").textContent = cur.unit;
  }
  function itemsNow() {
    var q = st.q.toLowerCase();
    return cur.items().filter(function (it) {
      var r = it.row;
      if (asOnly && cur.id === "cmp" && asCands.indexOf(it.k) < 0) return false;
      if (r) {
        if (st.fam && r.fam !== st.fam) return false;
        if (st.kwb) { var b = KWB.filter(function (x) { return x[0] === st.kwb; })[0]; if (r.kw < b[2] || r.kw > b[3]) return false; }
        if (st.v && cur.f.indexOf("v") >= 0) { if (it.vv ? it.vv !== st.v : vList(r).indexOf(st.v) < 0) return false; }
      }
      if (q) {
        var hay = [it.name, it.sub, it.code, it.grp].concat(it.cells.map(cellTxt)).join(" ").toLowerCase();
        if (!q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; })) return false;
      }
      return true;
    });
  }
  function renderView() {
    var items = itemsNow();
    if (sortC !== null && !cur.grouped) {
      items = items.map(function (it, i) { return [it, i]; }).sort(function (x, y) { return sortCmp(sortKey(x[0], sortC), sortKey(y[0], sortC)) * sortD || x[1] - y[1]; }).map(function (x) { return x[0]; });
    }
    var ord = !!cur.order, ncol = 1 + (ord ? 1 : 0) + cur.cols.length + (ord ? 2 : 0);
    var sth = function (c, lbl, cls) {
      return cur.grouped
        ? "<th" + (cls ? ' class="' + cls + '"' : "") + ">" + lbl + "</th>"
        : '<th class="srt' + (cls ? " " + cls : "") + (sortC === c ? " on" : "") + '" data-sort="' + c + '" title="' + T("Ordenar", "Sort") + '">' + lbl + '<i class="sa">' + (sortC === c ? (sortD > 0 ? "▲" : "▼") : "⇅") + "</i></th>";
    };
    var head = sth(-1, cur.id === "eq" ? T("Aplicación", "Application") : cur.id === "acc" ? T("Opción", "Option") : T("Modelo", "Model")) +
      (ord ? "<th>" + (cur.id === "cmp" ? T("SKU INGPRO", "INGPRO SKU") : T("Código", "Code")) + "</th>" : "") +
      cur.cols.map(function (c, i) { return sth(i, esc(c), "th2"); }).join("") +
      (ord ? "<th>Datasheet</th><th>" + T("Cantidad / cotizar", "Quantity / quote") + "</th>" : "");
    var lastG = null;
    var body = items.map(function (it) {
      var gh = "";
      if (cur.grouped && it.grp !== lastG) {
        lastG = it.grp;
        var n = items.filter(function (x) { return x.grp === it.grp; }).length, cl = !!closedG[it.grp];
        gh = '<tr class="grp"><td colspan="' + ncol + '"><button type="button" data-g="' + esc(it.grp) + '" aria-expanded="' + !cl + '"><span class="ar">' + (cl ? "▸" : "▾") + "</span>" + esc(it.grp) + '<span class="cnt">' + n + "</span></button></td></tr>";
      }
      if (cur.grouped && closedG[it.grp]) return gh;
      var k = cur.id + ":" + it.k, isOpen = !!opened[k];
      var prod = '<td><div class="prod">' + (cur.noimg ? "" : it.img ? '<img class="th" src="' + it.img + '" alt="" loading="lazy">' : '<span class="th noimg"></span>') +
        "<div><b>" + esc(it.name) + "</b>" + (it.sub ? "<small>" + esc(it.sub) + "</small>" : "") +
        (it.expand ? '<button type="button" class="xbtn' + (isOpen ? " on" : "") + '" data-x="' + esc(k) + '">' + (isOpen ? T("▾ Ocultar ", "▾ Hide ") : T("▸ Ver ", "▸ See ")) + it.xl + "</button>" : "") + "</div></div></td>";
      var cells = it.cells.map(function (c) { return '<td class="' + (String(cellTxt(c)).length > 45 ? "lng" : "") + '">' + (typeof c === "object" ? c.h : esc(c)) + "</td>"; }).join("");
      var ordc = ord ? '<td><span class="code">' + esc(it.code) + "</span></td>" : "";
      var ref = it.row ? skuOf(it.row) : it.code;
      var ds = ord ? '<td><a class="dsb" href="' + esc(cfgUrl(it.row ? it.cfgK : "")) + '">' + T("Ver datasheet", "See datasheet") + '</a><small class="dsn">' + T("PDF en el configurador", "PDF in the configurator") + "</small></td>" : "";
      var add = ord ? '<td><div class="qty"><input type="number" min="1" value="1" aria-label="' + T("Cantidad de ", "Quantity of ") + esc(it.name) + '"><button type="button" class="add" data-ref="' + esc(ref) + '">' + T("+ Añadir", "+ Add") + "</button></div></td>" : "";
      return gh + '<tr class="' + (isOpen ? "xopen" : "") + (cur.id === "cmp" && it.k === hlK ? " hlrow" : "") + '">' + prod + ordc + cells + ds + add + "</tr>" +
        (isOpen ? '<tr class="xrow"><td colspan="' + ncol + '">' + it.expand() + "</td></tr>" : "");
    }).join("");
    $("#tView").innerHTML = items.length
      ? "<table><thead><tr>" + head + "</tr></thead><tbody>" + body + "</tbody></table>"
      : '<div class="empty">' + T("Ningún producto cumple los filtros. Cambie un filtro o límpielos.", "No product meets the filters. Change a filter or clear them.") + "</div>";
    $("#fCnt").textContent = items.length;
    $("#tcCnt").textContent = items.length + " " + cur.unit.toUpperCase();
    var active = !!(st.q || st.fam || st.kwb || st.v);
    var kb = st.kwb ? KWB.filter(function (x) { return x[0] === st.kwb; })[0][1] : "";
    $("#fMsg").textContent = asOnly && cur.id === "cmp"
      ? T("Asistente: " + asCands.length + " modelos recomendados.", "Assistant: " + asCands.length + " recommended models.")
      : !active ? T("Sin filtros aplicados: se muestra todo.", "No filters applied: everything is shown.")
      : st.kwb ? T("Modelos de " + kb + ".", kb + " models.")
      : T("Filtros aplicados.", "Filters applied.");
    $("#btnClr").disabled = !active;
  }
  function selectTab(id) {
    cur = TABS.filter(function (t) { return t.id === id; })[0] || TABS[0];
    st.q = ""; sortC = null; sortD = 1;
    paintTabs(); buildFilters(); renderView();
  }
  function goTablas(id, filters) {
    if (!$("#tView")) return;
    selectTab(id);
    if (filters) { st = filters; buildFilters(); renderView(); }
    var tabBtn = $('.tabs-header .tab-button[data-target="tablas"]') || $('.tab-button[data-target="tablas"]');
    if (tabBtn && !tabBtn.classList.contains("active")) tabBtn.click();
    setTimeout(function () { var t = $("#lbTablas"); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60);
  }

  /* ---------- Asistente ---------- */
  var asK = 400, asV = "480 V 3Φ", asU = "any", asT = "M";
  var kwAt = function (r, v) {
    if (v.indexOf("380") === 0) return r.v380 ? r.v380.kw : 0;
    var x = r.rows.filter(function (y) { return y.v === v; })[0];
    return x ? x.kw : v === "600 V 3Φ" && r.volt.indexOf("600") >= 0 ? r.kw : 0;
  };
  var has = function (a, x) { return a.indexOf(x) >= 0; };
  var voltFor = function (r, v) {
    return v.indexOf("380") === 0 ? "380"
      : v.indexOf("600") === 0 ? (has(r.volt, "600") ? "600" : has(r.volt, "MV6H") ? "MV6H" : voltDef(r))
      : has(r.volt, "MV") ? "MV"
      : v.indexOf("480") === 0 && has(r.volt, "480") ? "480"
      : v.indexOf("240 V 3") === 0 && has(r.volt, "240") ? "240"
      : has(r.volt, "DV") ? "DV" : voltDef(r);
  };
  function asRender() {
    $("#asK").innerHTML = KWS.concat([4000, 5000, 6000]).map(function (k) { return '<option value="' + k + '"' + (k === asK ? " selected" : "") + ">" + k + " kW</option>"; }).join("");
    var ok = function (r) { return (asU === "any" || r.fam === asU) && (asT === "M" || has(r.kits, "MURC")) && !r.old; };
    var cs = ROWS.filter(function (r) { return ok(r) && kwAt(r, asV) >= asK; }).sort(function (a, b) { return kwAt(a, asV) - kwAt(b, asV); });
    var n = 1, r = cs[0];
    if (!r) {
      var big = ROWS.filter(function (x) { return ok(x) && has(x.kits, "MURC") && kwAt(x, asV) > 0; }).sort(function (a, b) { return kwAt(b, asV) - kwAt(a, asV); })[0];
      if (big) { r = big; n = Math.ceil(asK / kwAt(big, asV)); cs = [big]; }
    }
    if (!r) {
      hlK = null; asCands = [];
      $("#asR").innerHTML = '<p class="as-alt">' + T("Ningún modelo cubre esa tensión con este tipo de uso. Cambie el tipo de uso o consulte a un asesor.", "No model covers that voltage with this type of use. Change the type of use or ask an advisor.") + "</p>";
      if (cur.id === "cmp") renderView();
      return;
    }
    hlK = r.k;
    asCands = cs.slice(0, 3).map(function (x) { return x.k; });
    var v = voltFor(r, asV), sku = skuOf(r, v) + (n > 1 || asT === "R" ? "-MURC" : ""), kw = kwAt(r, asV);
    var row = r.rows.filter(function (y) { return y.v === asV; })[0] || (asV.indexOf("380") === 0 ? r.v380 : null);
    var warn = (n > 1 ? '<p class="as-alt">' + T("Ningún banco cubre " + asK + " kW solo: se recomiendan " + n + " unidades combinadas con MURC™ (" + n * kw + " kW).", "No single load bank covers " + asK + " kW: " + n + " units combined with MURC™ are recommended (" + n * kw + " kW).") + "</p>" : "") +
      (asV.indexOf("380") === 0 ? '<p class="as-alt">' + T("Versión de 380 V 50 Hz bajo pedido; se confirma con el fabricante.", "380 V 50 Hz version on request; it is confirmed with the manufacturer.") + "</p>" : "");
    $("#asR").innerHTML =
      '<div class="as-h"><b>' + asK + " kW · " + esc(asV) + '</b><span class="tag">' + (n > 1 ? n + " × " + r.n : T("Modelo del catálogo", "Catalog model")) + "</span></div>" +
      '<div class="as-g"><div class="as-c"><img src="' + IMR(r) + '" alt=""><div><small>' + T("Modelo recomendado", "Recommended model") + "</small><b>" + esc(sku) + "</b><span>" + (r.fam === "P" ? esc(FAMN(r.fam)) : T("Serie ", "Series ") + SER[r.s].n) + " · " + RESN(r) + "</span></div></div>" +
      '<div class="as-c"><img src="' + IM(r.res === "cw" ? "mos_rescw" : "mos_rescoil") + '" alt=""><div><small>' + T("Potencia a esta tensión", "Power at this voltage") + "</small><b>" + fmt(kw, 1) + " kW" + (row && row.a ? " · " + fmt(row.a, 0) + " A" : "") + "</b><span>" +
      T("Paso", "Step") + " " + (row && row.r != null ? fmt(row.r, 2) : fmt(resOf(r), 2)) + " kW · " + LEN3(r.dimIn) + " · " + WT(r.lb) + "</span></div></div></div>" + warn +
      '<div class="as-b"><a class="btn-q" href="' + esc(cfgUrl(skuOf(r, v))) + '">' + T("Configurar con esta selección", "Configure with this selection") + '</a><button type="button" class="btn-ghost lt" id="asKit">' +
      (asOnly ? T("Mostrar los " + ROWS.length + " modelos en la tabla", "Show the " + ROWS.length + " models in the table") : T("Ver solo estos " + asCands.length + " en la tabla ↓", "Show only these " + asCands.length + " in the table ↓")) + "</button></div>";
    $("#asKit").onclick = function () { asOnly = !asOnly; renderView(); asRender(); if (asOnly) $("#tView").scrollIntoView({ behavior: "smooth", block: "start" }); };
    if (cur.id === "cmp") renderView();
  }

  function mountTablas() {
    var box = $("#tablasContainer");
    if (!box || $("#lbTablas", box)) return;
    if (!TABS) buildTabs();
    var segBtns = function (id, opts, on) {
      return '<div class="seg" id="' + id + '">' + opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '"' + (o[0] === on ? ' class="on"' : "") + ">" + o[1] + "</button>"; }).join("") + "</div>";
    };
    box.innerHTML =
      '<div class="lbx" id="lbTablas"><p class="lbx-sub">' + T("Compare y cotice: filtre por tipo, tensión o potencia, despliegue el detalle y añada al carrito.", "Compare and quote: filter by type, voltage or power, expand the detail and add to the cart.") + "</p>" +
      '<div class="filters"><div class="f-top"><div><small>' + T("Encuentra tu tabla", "Find your table") + '</small><h3 id="fTitle"></h3><p>' + T("Elija una tabla y combine filtros: solo se muestran las filas que cumplen todos.", "Choose a table and combine filters: only the rows that meet all of them are shown.") + "</p></div>" +
      '<div class="unit" id="unitBox"><span>' + T("Unidades", "Units") + '</span><div class="seg" id="unitSel"><button type="button" data-u="mm"' + (unit === "mm" ? ' class="on"' : "") + ">" + T("Métrico · mm, kg", "Metric · mm, kg") + '</button><button type="button" data-u="in"' + (unit === "in" ? ' class="on"' : "") + ">" + T("Imperial · in, lb", "Imperial · in, lb") + "</button></div></div></div>" +
      '<div class="tb-lbl"><b>' + T("Elija una tabla técnica", "Choose a technical table") + "</b><span>" + T(TABS.length + " vistas · haga clic para cambiar", TABS.length + " views · click to switch") + "</span></div>" +
      '<div class="seg tabsel" id="tabSel"></div><div class="f-grid" id="fGrid"></div>' +
      '<div class="f-status"><span class="cnt"><b id="fCnt">0</b> ' + T("de", "of") + ' <span id="fTot">0</span> <span id="fUnit"></span></span><em id="fMsg"></em><span class="f-act"><button type="button" class="btn-ghost" id="btnClr" disabled>' + T("Limpiar filtros", "Clear filters") + "</button></span></div></div>" +
      '<div class="acc tcard"><div class="tc-h"><span id="tcTitle"></span><span class="cnt" id="tcCnt"></span></div>' +
      '<div class="as-cmp" id="asistente"><div class="as-cmp-h"><div><small>' + T("Asistente de selección", "Selection assistant") + "</small><h3>" + T("¿Qué banco de carga necesito?", "Which load bank do I need?") + "</h3><p>" +
      T("Responda 4 preguntas: le recomendamos el modelo y lo resaltamos en esta tabla.", "Answer 4 questions: we recommend the model and highlight it in this table.") + '</p></div><button type="button" class="btn-ghost" id="asTg" aria-expanded="true">' + T("Ocultar asistente ▴", "Hide assistant ▴") + "</button></div>" +
      '<div id="asBody"><div class="as"><div class="as-q">' +
      '<div class="as-s"><span class="n">1</span><div><label for="asK">' + T("Potencia de la fuente a probar", "Power of the source to test") + '</label><select id="asK" class="pk-sel"></select><p class="as-lim">' + T("Use la potencia en kW (kVA × factor de potencia). Un grupo de 500 kVA a 0,8 son 400 kW.", "Use the power in kW (kVA × power factor). A 500 kVA generator at 0.8 is 400 kW.") + "</p></div></div>" +
      '<div class="as-s"><span class="n">2</span><div><label>' + T("Tensión de la prueba", "Test voltage") + "</label>" + segBtns("asV", [["480 V 3Φ", "480 V 3Φ"], ["240 V 3Φ", "240 V 3Φ"], ["208 V 3Φ", "208 V 3Φ"], ["600 V 3Φ", "600 V 3Φ"], ["380 V 3Φ 50 Hz", "380 V 50 Hz"], ["240 V 1Φ", "240/120 V 1Φ"]], asV) + "</div></div>" +
      '<div class="as-s"><span class="n">3</span><div><label>' + T("Tipo de uso", "Type of use") + "</label>" + segBtns("asU", [["any", T("Cualquiera", "Any")], ["P", T("Portátil (servicio en campo)", "Portable (field service)")], ["XL", T("Serie XL (alta potencia)", "XL series (high power)")]], asU) + "</div></div>" +
      '<div class="as-s"><span class="n">4</span><div><label>' + T("Control", "Control") + "</label>" + segBtns("asT", [["M", T("Manual en el equipo", "Manual on the unit")], ["R", T("Remoto MURC™", "Remote MURC™")]], asT) + "</div></div>" +
      '</div><div class="as-r" id="asR"></div></div></div></div>' +
      '<div class="in"><p class="tc-note" id="tcNote" style="display:none"></p><p class="hint">' + T("Deslice la tabla para ver todas las columnas. «Ver datasheet» abre el configurador: el datasheet en PDF solo se genera allí.", "Slide the table to see all columns. «See datasheet» opens the configurator: the PDF datasheet is only generated there.") + '</p><div class="tbl-wrap" id="tView"></div></div></div></div>';

    var root = $("#lbTablas");
    $("#unitSel").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) setUnit(b.dataset.u); });
    $("#tabSel").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) selectTab(b.dataset.t); });
    $("#fGrid").addEventListener("input", function (e) {
      var t = e.target, map = { fQ: "q", fFam: "fam", fKw: "kwb", fV: "v" };
      if (map[t.id]) st[map[t.id]] = t.value.trim();
      renderView();
    });
    $("#btnClr").onclick = function () { st = { q: "", fam: "", kwb: "", v: "" }; asOnly = false; buildFilters(); renderView(); asRender(); };
    $("#tView").addEventListener("click", function (e) {
      var sh = e.target.closest("th[data-sort]");
      if (sh) {
        var c = +sh.dataset.sort;
        if (sortC === c) { if (sortD > 0) sortD = -1; else { sortC = null; sortD = 1; } } else { sortC = c; sortD = 1; }
        renderView(); return;
      }
      var g = e.target.closest("[data-g]");
      if (g) { closedG[g.dataset.g] = !closedG[g.dataset.g]; renderView(); return; }
      var x = e.target.closest("[data-x]");
      if (x) { opened[x.dataset.x] = !opened[x.dataset.x]; renderView(); return; }
      var a = e.target.closest("button.add");
      if (a) {
        var q = +(a.parentElement.querySelector("input") || {}).value || 1;
        if (typeof addTableModelToCart === "function") addTableModelToCart(a.dataset.ref, q);
        a.classList.add("ok");
        setTimeout(function () { a.classList.remove("ok"); }, 900);
      }
    });
    [["asV", function (v) { asV = v; }], ["asU", function (v) { asU = v; }], ["asT", function (v) { asT = v; }]].forEach(function (p) {
      $("#" + p[0]).addEventListener("click", function (e) {
        var b = e.target.closest("button");
        if (!b) return;
        p[1](b.dataset.v);
        $$("#" + p[0] + " button").forEach(function (x) { x.classList.toggle("on", x === b); });
        asRender();
      });
    });
    $("#asK").onchange = function (e) { asK = +e.target.value; asRender(); };
    $("#asTg").onclick = function () {
      var b = $("#asBody"), o = !b.hidden;
      b.hidden = o;
      $("#asTg").setAttribute("aria-expanded", String(!o));
      $("#asTg").textContent = o ? T("Abrir asistente ▾", "Open assistant ▾") : T("Ocultar asistente ▴", "Hide assistant ▴");
    };
    root.hidden = false;
    paintTabs(); buildFilters(); renderView(); asRender();
  }

  /* ---------- Migas de pan (como el mockup) ---------- */
  var famHref = null;
  function applyCrumbs() {
    var C = DATA.hero && DATA.hero.migas;
    var ol = $("#sectionBreadcrumbList");
    if (!C || !ol || $("li[data-lb]", ol)) return;
    // La familia enlaza al listado real de la categoría (último enlace que pinta compras.js).
    var links = $$("li a", ol);
    if (links.length > 2) famHref = links[links.length - 1].getAttribute("href");
    // Se arma completa: compras.js a veces la pinta a medias mientras carga.
    var prod = EN ? "/pages_us/productos_us.html" : "/pages/productos.html";
    var li = function (html, cur) { return '<li data-lb="1"' + (cur ? ' aria-current="page"' : "") + ">" + html + "</li>"; };
    var a = function (href, txt) { return href ? '<a href="' + esc(href) + '">' + esc(txt) + "</a>" : "<span>" + esc(txt) + "</span>"; };
    ol.innerHTML =
      li(a(EN ? "/pages_us/Home_us.html" : "/pages/index.html", T("Inicio", "Home"))) +
      li(a(prod + "?section=inicio", T("Productos", "Products"))) +
      li("<span>" + esc(tx(C.grupo)) + "</span>") +
      li(a(famHref || (C.familia_url ? tx(C.familia_url) : null), tx(C.familia))) +
      li('<span class="bc-current">' + esc(tx(C.producto)) + "</span>", true);
  }

  /* ---------- Montaje ---------- */
  function ensureCss() {
    if (document.getElementById("ficha-lb-css")) return;
    var l = document.createElement("link");
    l.id = "ficha-lb-css";
    l.rel = "stylesheet";
    l.href = "/css/ficha-lb.css?v=20261216a";
    document.head.appendChild(l);
  }
  function applyAll() {
    if (!DATA) return;
    var p = readProduct();
    if (!readCfg(p)) return;
    try { applyHero(); } catch (e) { console.warn("ficha-lb hero:", e); }
    try { applySide(); } catch (e) { console.warn("ficha-lb ficha comercial:", e); }
    try { mountPk(); } catch (e) { console.warn("ficha-lb paquete:", e); }
    try { mountGs(); } catch (e) { console.warn("ficha-lb gama:", e); }
    try { mountTablas(); } catch (e) { console.warn("ficha-lb tablas:", e); }
    try { applyCrumbs(); } catch (e) { console.warn("ficha-lb migas:", e); }
  }
  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () { pending = false; applyAll(); });
  }
  function start() {
    var p = readProduct(), cfg = readCfg(p);
    if (!cfg) return false;
    if (loading) return true;
    PRODUCT = p;
    ensureCss();
    loading = fetch(cfg.src, { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (d) {
        DATA = d;
        M = d.M; SER = d.SER; KLAB = d.KLAB; VLAB = d.VLAB; CLAB = d.CLAB; EQ = d.EQ;
        IMB = d.img || "/img/";
        DATA.pref = d.pref || "MOS";
        DATA.marca = d.marca || "";
        ROWS = M.map(function (m) { var o = {}; for (var k in m) o[k] = m[k]; return o; });
        if (!R(pkM)) pkM = ROWS[0].k;
        applyAll();
        new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
      })
      .catch(function (e) { console.warn("ficha-lb: no se pudieron cargar los datos", e); });
    return true;
  }
  // compras.js carga el producto de forma asíncrona: se reintenta hasta que aparezca.
  function boot() {
    var tries = 0;
    (function tick() {
      if (start() || ++tries > 60) return;
      setTimeout(tick, 250);
    })();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
