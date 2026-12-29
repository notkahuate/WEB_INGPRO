/* Ficha interactiva de grupos electrógenos (primera: INGPRO · Powered by Cummins, item 1125).
 *
 * Se activa solo si el producto trae en `tablas` (Strapi):
 *   "gen": { "src": "/data/cummins-gen.json" }
 * El JSON trae los modelos (M, ORDER), controladores, alternadores, banderas y todos
 * los textos del mockup en español e inglés.
 *
 * Qué cambia en la ficha (mismo diseño del mockup; reutiliza los estilos de ficha-lb.css):
 *  - Encabezado: chips, título en dos líneas, rango, texto, 3 puntos, sello de origen y galería.
 *  - Ficha comercial: Línea / Marca / Motor / SKU, garantía y nota.
 *  - Especificaciones con banderas; Manuales, Tablas y Preguntas con los textos del mockup.
 *  - En el paquete: potencia, alternador y tipo de grupo con la lista de lo que incluye.
 *  - Sección CMS con <div data-ip-gen-modelos>: familia de generación con deslizador.
 *  - Accesorios y productos relacionados: las 4 tarjetas del mockup.
 *  - "En el paquete" va después de las tablas técnicas.
 *  - La sección CMS con data-ip-gen-linea (productos relacionados de la línea) no se muestra.
 *  - Orden: la sección con data-ip-gen-cta va después de las preguntas frecuentes.
 * Las tablas técnicas no se tocan (las pinta compras.js).
 * Aparte, para TODAS las fichas: el desplazamiento lateral de las tablas se detiene en el
 * borde de una columna y las columnas tapadas a medias se ocultan, así no se corta ninguna palabra.
 * Si algo falla, la ficha queda como la pinta compras.js (datos de Strapi).
 */
(function () {
  "use strict";

  var EN =
    typeof COMPRAS_IS_ENGLISH !== "undefined"
      ? !!COMPRAS_IS_ENGLISH
      : document.documentElement.lang === "en" || /pages_us|_us\.html|^\/product(\/|$)/i.test(location.pathname);
  var T = function (es, en) { return EN ? en : es; };
  var tx = function (a) {
    if (Array.isArray(a)) return a[EN ? 1 : 0];
    if (a && typeof a === "object" && "es" in a) return EN ? a.en : a.es;
    return a;
  };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var kn = function (v) { return parseFloat(String(v == null ? "" : v).replace(",", ".")); };
  var nz = function (v) { return v != null && v !== "" && v !== "—"; };
  var fmt = function (v, d) {
    d = d || 0;
    if (v == null || isNaN(v)) return "—";
    return (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toLocaleString(EN ? "en-US" : "es-CO", { maximumFractionDigits: d, useGrouping: false });
  };
  var CHECK = '<svg class="i" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>';
  var FLF = { CN: "cn", FR: "fr", CZ: "cz", GB: "gb" };
  var FLN = {};
  function FL(c) {
    if (!FLF[c]) return "";
    var n = esc(tx(FLN[c]) || c);
    return '<span class="fl ipg-fl" title="' + n + '" role="img" aria-label="' + n + '"><img src="/img/flags/' + FLF[c] + '.svg" alt=""></span>';
  }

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
    if (!t || Array.isArray(t)) return null;
    return t.gen && t.gen.src ? t.gen : null;
  }

  var DATA = null, loading = null, M, ORDER, IMB;
  function cfgUrl() {
    return typeof configuratorPageUrl === "function" ? configuratorPageUrl() : EN ? "/pages_us/Opciones_us.html" : "/pages/opciones.html";
  }
  function refLink(ref, html, cls) {
    return '<a class="eng-l flb' + (cls ? " " + cls : "") + '" href="#" data-product-ref="' + esc(ref) + '">' + html + "<i>&#8599;</i></a>";
  }
  function hydrate(root) {
    if (typeof hydrateProductRefLinks === "function") {
      try { hydrateProductRefLinks(root); } catch (e) {}
    }
  }

  /* ---------- Datos derivados (como el mockup) ---------- */
  var ESP = function (k) { return kn(M[k].r[3]); };
  var types = function (k) { return Object.keys(M[k].d); };
  var altBrand = function (k) { return DATA.ALTB[M[k].altb]; };
  var altBN = function (k) {
    var n = tx(altBrand(k).n);
    return M[k].altb === "ST" ? T("INGPRO tipo Stamford", "INGPRO Stamford type") : n;
  };
  var altModels = function (k) {
    var a = M[k].alt;
    if (a && typeof a === "object") {
      var v = [];
      Object.keys(a).forEach(function (t) { if (v.indexOf(a[t]) < 0) v.push(a[t]); });
      return v;
    }
    return a ? [a] : [];
  };
  var ctrlStd = function (k, t) {
    var c = M[k].ctrl;
    var b = Array.isArray(c) ? c : (c[t] || c[types(k)[0]] || []);
    return b[0];
  };
  var CFL = function (c) { return /^EC|NTPLUS/.test(c) ? "CZ" : /^D\d/.test(c) ? "GB" : "CN"; };
  var tyName = function (k, t) {
    if (t === "C" && M[k].d.C && M[k].d.C[0] === "40 ft") return T("Contenedor 40 ft", "40 ft container");
    return t === "A" ? T("Abierto", "Open") : T("Cabinado", "Canopy");
  };
  var engH = function (k) { return refLink(DATA.ref.motor + "#m-" + M[k].e, FL("CN") + " Cummins " + esc(M[k].e)); };
  var altH = function (k) {
    var ms = altModels(k), ref = DATA.ref.alt[M[k].altb] || "";
    var lab = FL(altBrand(k).fl) + " " + esc(altBN(k));
    if (!ms.length) return ref ? refLink(ref, lab) : lab;
    if (ms.length > 1) {
      return '<span class="eng-l alm">' + (ref ? refLink(ref, lab) : lab) + "<ul>" + ms.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") + "</ul></span>";
    }
    return ref ? refLink(ref, lab + " " + esc(ms[0])) : lab + " " + esc(ms[0]);
  };
  var ctrlH = function (c) {
    if (!c) return "—";
    var lab = FL(CFL(c)) + " " + esc(DATA.CTRL[c].n);
    return DATA.ref.ctrl[c] ? refLink(DATA.ref.ctrl[c], lab) : lab;
  };

  /* ---------- Unidades (mismo interruptor que la ficha de bancos de carga) ---------- */
  var unit = "mm";
  try { if (localStorage.getItem("ingpro_lb_unit") === "in") unit = "in"; } catch (e) {}
  var fin = function (v) { return String(Math.round(v * 100) / 100); };
  var DIM = function (a) {
    if (!a || !nz(a[0])) return "—";
    if (isNaN(kn(a[0]))) return a[0];
    return unit === "mm"
      ? fmt(kn(a[0])) + " × " + fmt(kn(a[1])) + " × " + fmt(kn(a[2])) + " mm"
      : fin(kn(a[0]) / 25.4) + " × " + fin(kn(a[1]) / 25.4) + " × " + fin(kn(a[2]) / 25.4) + " in";
  };
  var KG = function (v) { return !nz(v) ? "—" : unit === "mm" ? fmt(kn(v)) + " kg" : fmt(kn(v) * 2.2046) + " lb"; };

  /* ---------- Encabezado ---------- */
  function applyHero() {
    var H = DATA.hero;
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
    if (gm && !$(".ipg-badge", gm)) {
      var b = document.createElement("span");
      b.className = "ipg-badge";
      b.innerHTML = H.badge.map(function (x) { return esc(tx(x[0])) + " " + x[1].map(FL).join(""); }).join(" · ");
      gm.appendChild(b);
    }
    applyGallery();
  }

  // Galería: las 5 fotos del mockup, en su orden, con su leyenda.
  var imgKey = function (src) {
    var f = String(src || "").split("?")[0].split("/").pop().toLowerCase().replace(/-/g, "_");
    var best = "";
    DATA.hero.orden.forEach(function (k) {
      if (f.indexOf(k) === 0 && /^(_[0-9a-f]{6,})?\.\w+$/.test(f.slice(k.length)) && k.length > best.length) best = k;
    });
    if (!best && /^familia_generacion/.test(f)) best = "familia_generacion";
    return best;
  };
  function applyGallery() {
    var H = DATA.hero, box = $(".gallery .thumbnail-gallery"), main = $(".gallery .main-image img");
    if (!box || !main) return;
    if (!box.dataset.ipg) {
      var th = $$(".thumbnail", box), keep = {};
      th.forEach(function (t) {
        var k = imgKey(($("img", t) || {}).src);
        if (k && !keep[k]) keep[k] = t;
      });
      if (!keep[H.orden[0]]) return; // aún no llegan las fotos de Strapi
      box.dataset.ipg = "1";
      th.forEach(function (t) { if (Object.keys(keep).map(function (k) { return keep[k]; }).indexOf(t) < 0) t.remove(); });
      H.orden.forEach(function (k) { if (keep[k]) box.appendChild(keep[k]); });
      if (!imgKey(main.src)) keep[H.orden[0]].click();
    }
    var cap = $(".gallery .ipg-cap");
    if (!cap) {
      cap = document.createElement("div");
      cap.className = "ipg-cap";
      box.parentNode.insertBefore(cap, box.nextSibling);
    }
    var k = imgKey(main.src), txt = "";
    H.galeria.forEach(function (g) { if (g[0] === k) txt = tx(g[1]); });
    if (cap.textContent !== txt) cap.textContent = txt;
  }

  /* ---------- Ficha comercial ---------- */
  function applySide() {
    var H = DATA.hero;
    var meta = $(".purchase-box .quote-card-meta");
    if (meta && !$('[data-lb-part="meta"]', meta)) {
      meta.innerHTML =
        '<div class="lbx" data-lb-part="meta"><div class="meta">' +
        H.ficha.map(function (f) {
          var v = tx(f[1]), m = /^@([A-Z]{2}) (.*)$/.exec(v);
          var html = m ? '<span class="flb">' + FL(m[1]) + " " + esc(m[2]) + "</span>" : esc(v);
          return "<div" + (f[2] ? ' class="w"' : "") + "><small>" + esc(tx(f[0])) + "</small><b>" + html + "</b></div>";
        }).join("") +
        "</div></div>";
    }
    var btn = $(".purchase-box .add-to-cart-btn");
    if (btn && !btn.dataset.ipg) {
      btn.dataset.ipg = "1";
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
    if (note && H.nota && !note.dataset.ipg) {
      note.dataset.ipg = "1";
      note.innerHTML = "<strong>" + T("Importante:", "Important:") + "</strong> " + esc(tx(H.nota));
    }
  }

  /* ---------- Migas de pan ---------- */
  function applyCrumbs() {
    var C = DATA.hero.migas, ol = $("#sectionBreadcrumbList");
    if (!C || !ol || $("li[data-ipg]", ol)) return;
    var lis = $$("li", ol);
    if (lis.length < 2) return;
    var links = $$("li a", ol), fam = links.length > 2 ? links[links.length - 1].getAttribute("href") : null;
    var li = function (html, cur) { return '<li data-ipg="1"' + (cur ? ' aria-current="page"' : "") + ">" + html + "</li>"; };
    ol.innerHTML = lis[0].outerHTML + (lis.length > 2 ? lis[1].outerHTML : "") +
      li("<span>" + esc(tx(C.grupo)) + "</span>") +
      li("<span>" + esc(tx(C.sub)) + "</span>") +
      li(fam ? '<a href="' + esc(fam) + '">' + esc(tx(C.familia)) + "</a>" : "<span>" + esc(tx(C.familia)) + "</span>") +
      li('<span class="bc-current">' + esc(tx(C.producto)) + "</span>", true);
  }

  /* ---------- Especificaciones, manuales, tablas, preguntas: textos y banderas ---------- */
  var CTRY = { "China": "CN", "Francia": "FR", "France": "FR", "R. Checa": "CZ", "Czech Rep.": "CZ", "República Checa": "CZ", "Reino Unido": "GB", "UK": "GB", "United Kingdom": "GB" };
  function flagText(s) {
    return esc(s).replace(/(^|· |: )([^·:()]+?) \((China|Francia|France|R\. Checa|Czech Rep\.|República Checa|Reino Unido|UK|United Kingdom)\)/g, function (m, a, n, c) {
      return a + '<span class="flb">' + FL(CTRY[c]) + " " + n + "</span>";
    });
  }
  function addIntro(h2, cls, text) {
    if (!h2 || !text) return;
    var p = h2.nextElementSibling;
    if (p && p.classList.contains(cls)) { if (p.textContent !== text) p.textContent = text; return; }
    p = document.createElement("p");
    p.className = cls + " specs-tab-intro";
    p.textContent = text;
    h2.parentNode.insertBefore(p, h2.nextSibling);
  }
  function applyTexts() {
    var X = DATA.textos;
    $$("#specsContainer tbody tr").forEach(function (tr) {
      var td = tr.children[1];
      if (!td || td.dataset.ipg) return;
      td.dataset.ipg = "1";
      if (/\((China|Francia|France|R\. Checa|Czech Rep\.|Reino Unido|UK)\)/.test(td.textContent) && !td.children.length) td.innerHTML = flagText(td.textContent);
      var lab = (tr.children[0] || {}).textContent || "";
      if ((X.ocultar || []).some(function (o) { return o[0] === lab.trim() || o[1] === lab.trim(); })) tr.hidden = true;
    });
    var docs = $$("#manualsContainer .ip-doc");
    (X.docs || []).forEach(function (d, i) {
      var el = docs[i];
      if (!el) return;
      var b = $(".ip-doc__b b", el), s = $(".ip-doc__s", el);
      if (d[0] && b && b.textContent !== tx(d[0])) b.textContent = tx(d[0]);
      if (d[1] && s && s.textContent !== tx(d[1])) s.textContent = tx(d[1]);
    });
    addIntro($("#manuals h2"), "ipg-intro", tx(X.manuales));
    var ti = $("#tablas .tables-tab-intro");
    if (ti && ti.textContent !== tx(X.tablas)) ti.textContent = tx(X.tablas);
    addIntro($("#ip-faq > h2"), "ipg-intro", tx(X.faq));
    var ch = $("#cms-secciones .section-content > h2");
    if (ch) {
      if (ch.textContent !== tx(X.funciona[0])) ch.textContent = tx(X.funciona[0]);
      ch.classList.add("ipg-show");
      addIntro(ch, "ipg-intro", tx(X.funciona[1]));
    }
    $$(".js-cms-secciones-tab").forEach(function (b) {
      var sp = $("span", b) || b;
      if (sp.textContent.trim() !== tx(X.funciona[0])) sp.textContent = tx(X.funciona[0]);
    });
  }

  /* ---------- Pestañas: Modelos y Preguntas, como el mockup ---------- */
  function applyTabs() {
    $$("#tabsTrigger .tabs-header, .tabs-sticky-inner").forEach(function (hd) {
      if ($(".ipg-tab", hd)) return;
      var cms = $(".js-cms-secciones-tab", hd), tab = $('.tab-button[data-target="tablas"]', hd);
      if (!cms || !tab) return;
      var mk = function (label, sel) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = cms.className.replace(/\b(js-cms-secciones-tab|active)\b/g, "").trim() + " ipg-tab";
        b.innerHTML = "<span>" + esc(label) + "</span>";
        b.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          var t = $(sel);
          if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        return b;
      };
      var first = $(".tab-button", hd);
      hd.insertBefore(mk(T("Resumen", "Overview"), "#product-info"), first);
      cms.parentNode.insertBefore(mk(T("Modelos", "Models"), "#ipg-modelos"), cms.nextSibling);
      tab.parentNode.insertBefore(mk(T("Preguntas", "FAQ"), "#ip-faq"), tab.nextSibling);
    });
  }

  /* ---------- En el paquete ---------- */
  var KVAS, pkKva = "250", pkMd = "", pkTy = "";
  function mountPk() {
    var box = $("#inbox-content");
    if (!box || $("#ipgPk", box)) return;
    var P = DATA.pk;
    box.classList.remove("package-card-grid");
    box.innerHTML =
      '<div class="lbx" id="ipgPk"><p class="lbx-sub">' + esc(tx(P.sub)) + "</p>" +
      '<div class="pk"><div class="pk-info"><h3>' + T("Arme su paquete", "Build your package") + "</h3><p>" +
      T("Cada cotización se arma con <b>una potencia</b>, <b>un alternador</b>, <b>el tipo de grupo</b>, la tensión y el controlador. El ATS y los demás accesorios son <b>opciones OP-xx</b>.",
        "Each quote is built with <b>a power rating</b>, <b>an alternator</b>, <b>the genset type</b>, the voltage and the controller. The ATS and the other accessories are <b>OP-xx options</b>.") + "</p>" +
      '<div class="lbl">' + T("1 · Potencia standby", "1 · Standby power") + '</div><select class="pk-sel" id="ipgK" aria-label="' + T("Potencia standby", "Standby power") + '"></select>' +
      '<div class="lbl">' + T("2 · Alternador", "2 · Alternator") + '</div><div class="seg" id="ipgM"></div>' +
      '<div class="lbl">' + T("3 · Tipo de grupo", "3 · Genset type") + '</div><div class="seg" id="ipgC"></div>' +
      '<div class="pk-sum" id="ipgSum"></div><p style="margin-top:14px;font-size:13px">' +
      T("La lista exacta con su código sale en el <b>datasheet de su configuración</b>.", "The exact list with its code comes out in the <b>datasheet of your configuration</b>.") + "</p>" +
      '<a class="btn-o" id="ipgCfg" href="' + esc(cfgUrl()) + '" style="margin-top:6px">' + T("Configurar y cotizar", "Configure and quote") + "</a></div>" +
      '<div class="pk-wrap clp" id="ipgWrap"><div class="pk-list" id="ipgList"></div><button class="pk-more" id="ipgMore" type="button"></button></div></div></div>';
    $("#ipgK").onchange = function (e) { pkKva = e.target.value; renderPk(); pkOpen(true); };
    $("#ipgM").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; pkMd = b.dataset.k; renderPk(); pkOpen(true); });
    $("#ipgC").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; pkTy = b.dataset.k; renderPk(); pkOpen(true); });
    $("#ipgMore").onclick = function () {
      var o = $("#ipgWrap").classList.contains("clp");
      pkOpen(o);
      if (!o) $("#ipgPk").scrollIntoView({ behavior: "smooth", block: "start" });
    };
    renderPk();
  }
  function pkOpen(v) { $("#ipgWrap").classList.toggle("clp", !v); pkMoreTxt(); }
  function pkMoreTxt() {
    var n = $$("#ipgList .pk-row").length, clp = $("#ipgWrap").classList.contains("clp");
    $("#ipgMore").innerHTML = clp ? T("Ver más", "See more") + " · " + n + " " + T("elementos", "items") + " <span>&#9662;</span>" : T("Ver menos", "See less") + " <span>&#9652;</span>";
  }
  function renderPk() {
    var P = DATA.pk;
    var ks = ORDER.filter(function (k) { return M[k].r[3] === pkKva; });
    if (ks.indexOf(pkMd) < 0) pkMd = ks[0];
    if (types(pkMd).indexOf(pkTy) < 0) pkTy = types(pkMd).indexOf("C") >= 0 ? "C" : types(pkMd)[0];
    var m = M[pkMd], dd = m.d[pkTy];
    $("#ipgK").innerHTML = KVAS.map(function (v) {
      var pr = [];
      ORDER.forEach(function (k) { if (M[k].r[3] === v && pr.indexOf(M[k].r[1]) < 0) pr.push(M[k].r[1]); });
      return '<option value="' + v + '"' + (v === pkKva ? " selected" : "") + ">" + v + " kVA standby · " + pr.join(" / ") + " kVA prime</option>";
    }).join("");
    $("#ipgM").innerHTML = ks.map(function (k) {
      return '<button type="button" data-k="' + k + '" class="' + (k === pkMd ? "on" : "") + '">' + FL(altBrand(k).fl) + " " + esc(altBN(k)) + "<small>" + k + "D</small></button>";
    }).join("");
    $("#ipgC").innerHTML = types(pkMd).map(function (t) {
      return '<button type="button" data-k="' + t + '" class="' + (t === pkTy ? "on" : "") + '">' + esc(tyName(pkMd, t)) + "<small>" + T("Código", "Code") + " " + t + "</small></button>";
    }).join("");
    var ct = ctrlStd(pkMd, pkTy), code = pkMd + "D_" + pkTy + "_";
    var scope = P.keyf.concat(pkTy === "A" ? P.keyfA : P.canf);
    var tyl = tyName(pkMd, pkTy).toLowerCase();
    $("#ipgList").innerHTML =
      '<div class="pk-grp">' + T("Grupo electrógeno", "Generator set") + " · " + code + "</div>" +
      '<div class="pk-row ir"><img class="th" src="' + IMB + (pkTy === "A" ? "miniatura-abierto.jpg" : "miniatura-cabinado.jpg") + '" alt=""><span>' +
      T("Grupo " + tyl + " " + m.r[3] + " kVA standby / " + m.r[1] + " kVA prime", tyName(pkMd, pkTy) + " genset " + m.r[3] + " kVA standby / " + m.r[1] + " kVA prime") +
      "<small>60 Hz · 1800 rpm · " + T("trifásico", "three-phase") + " · SKU D004a-ING-" + code + "</small></span><b>× 1</b></div>" +
      '<div class="pk-grp">' + T("Componentes principales y origen", "Main components and origin") + "</div>" +
      '<div class="pk-row"><span>' + engH(pkMd) + "</span><b>" + T("Motor", "Engine") + "</b></div>" +
      '<div class="pk-row"><span>' + altH(pkMd) + (m.exc ? " · " + T("excitación", "excitation") + " " + esc(m.exc) : "") + "</span><b>" + T("Alternador", "Alternator") + "</b></div>" +
      '<div class="pk-row"><span>' + ctrlH(ct) + "</span><b>" + T("Controlador", "Controller") + "</b></div>" +
      '<div class="pk-grp">' + T("Alcance estándar", "Standard scope") + " · " + scope.length + " " + T("ítems", "items") + "</div>" +
      scope.map(function (d) { return '<div class="pk-row"><span>' + esc(tx(d)) + "</span><b>" + T("Incluido", "Included") + "</b></div>"; }).join("") +
      '<div class="pk-grp">' + T("No incluido · opciones en el configurador", "Not included · options in the configurator") + "</div>" +
      P.opts.map(function (o) { return '<div class="pk-row op"><span>' + esc(tx(o[2])) + "</span><b>OP-" + o[0] + "</b></div>"; }).join("");
    $("#ipgSum").innerHTML =
      "<span>" + m.r[3] + " kVA ESP · " + m.r[2] + " kWe</span><span>" + m.r[1] + " kVA PRP · " + m.r[0] + " kWe</span><span>Cummins " + esc(m.e) + "</span>" +
      (dd && nz(dd[0]) ? "<span>" + esc(DIM(dd)) + "</span>" : "") + (dd && nz(dd[3]) ? "<span>" + esc(KG(dd[3])) + "</span>" : "");
    hydrate($("#ipgList"));
    pkMoreTxt();
  }

  /* ---------- Familia de generación (sección CMS con data-ip-gen-modelos) ---------- */
  var GSX = function (v) { return Math.sqrt(v / 1600) * 100; };
  var gsP = 250, gsT = "";
  var gsOk = function (k) { return !gsT || types(k).indexOf(gsT) >= 0; };
  var gsPick = function (ks) {
    return ks.filter(function (k) { return gsOk(k) && ESP(k) >= gsP; }).sort(function (x, y) { return ESP(x) - ESP(y); })[0];
  };
  function mountGs() {
    var slot = $("[data-ip-gen-modelos]");
    if (!slot || $(".lb-modelos", slot)) return;
    var G = DATA.gs;
    var card = slot.closest(".cms-seccion-card");
    if (card) { card.classList.add("ipg-dark"); card.id = "ipg-modelos"; }
    var st = (card || slot.parentNode).querySelector("[data-ip-gen-static]");
    if (st) st.style.display = "none";
    slot.innerHTML =
      '<div class="lbx"><div class="lb-modelos"><div class="gs-fx">' +
      '<div class="gs-top"><div><small class="gs-k">' + esc(tx(G.k)) + "</small><h2>" + esc(tx(G.h)) + "</h2><p>" + esc(tx(G.p)) + "</p></div>" +
      '<a class="gs-cta" href="#tablas" data-gs-tab="cmp">' + T("Comparar los " + ORDER.length + " modelos", "Compare the " + ORDER.length + " models") + " <span>&rarr;</span></a></div>" +
      '<div class="gs-fam"><div class="gs-tys" id="ipgTy" role="group" aria-label="' + T("Tipo de grupo", "Genset type") + '"></div></div>' +
      '<div class="gs-panel"><div class="gs-ctl"><label for="ipgR">' + T("Potencia requerida · standby", "Required power · standby") + "</label>" +
      '<div class="gs-rv"><output id="ipgV"></output><span>kVA</span><em id="ipgKw"></em></div>' +
      '<input type="range" id="ipgR" min="28" max="1575" step="1" value="' + gsP + '" aria-label="' + T("Potencia standby en kVA", "Standby power in kVA") + '">' +
      '<div class="gs-rec" id="ipgRec"></div></div>' +
      '<div class="gs-chart"><div class="gs-laser" id="ipgL"></div><div id="ipgCov"></div><div class="gs-ax" id="ipgAx"></div></div></div>' +
      '<div class="gs-bands" id="ipgBands"></div></div></div></div>';
    var root = $(".lb-modelos", slot);
    $("#ipgR").addEventListener("input", function (e) { gsP = +e.target.value; gsPaint(); });
    root.addEventListener("click", function (e) {
      var y = e.target.closest("[data-gst]");
      if (y) { gsT = y.dataset.gst; renderGs(); return; }
      var c = e.target.closest("[data-cfgk]");
      if (c) { location.href = cfgUrl(); return; }
      var t = e.target.closest("[data-gsk]");
      if (t) { e.preventDefault(); goTablas(0, +t.dataset.gsk || "", gsT); return; }
      var s = e.target.closest("[data-gs-tab]");
      if (s) { e.preventDefault(); goTablas(0); }
    });
    renderGs();
    var fx = $(".gs-fx", root);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es, o) { es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("gs-in"); o.disconnect(); } }); }, { threshold: 0.2 }).observe(fx);
    } else fx.classList.add("gs-in");
  }
  function renderGs() {
    var G = DATA.gs;
    $("#ipgTy").innerHTML = G.ty.map(function (g) {
      var ks = ORDER.filter(function (k) { return !g[0] || types(k).indexOf(g[0]) >= 0; }), v = ks.map(ESP);
      return '<button type="button" data-gst="' + g[0] + '" class="' + (g[0] === gsT ? "on" : "") + '"><b>' + esc(tx(g[1])) + "</b><span>" + ks.length + " " + T("modelos", "models") + " · " +
        Math.min.apply(null, v) + "–" + Math.max.apply(null, v) + " kVA</span><small>" + esc(tx(g[2])) + "</small></button>";
    }).join("") + '<div class="gs-iso"><b>' + esc(tx(G.iso[0])) + "</b><span>" + esc(tx(G.iso[1])) + "</span></div>";
    $(".lb-modelos .gs-fx").style.setProperty("--gsbg", "url(" + IMB + "familia-generacion-fondo.jpg)");
    $("#ipgCov").innerHTML = G.lines.map(function (l) {
      var ks = ORDER.filter(function (k) { return M[k].pre === l[0]; });
      if (!ks.length) return "";
      var v = ks.map(ESP), lo = Math.min.apply(null, v), hi = Math.max.apply(null, v);
      return '<div class="gs-row ' + l[3] + '" data-line="' + l[0] + '"><span class="gs-ln"><b>' + l[0] + "</b><small>" + esc(tx(l[2])) + " · " + ks.length + '</small></span><div class="gs-tr"><i class="gs-rg" style="left:' + GSX(lo) + "%;width:" + Math.max(0.8, GSX(hi) - GSX(lo)) + '%"></i>' +
        ks.map(function (k) { return '<button type="button" class="gs-d" style="left:' + GSX(ESP(k)) + '%" data-cfgk="' + k + '" aria-label="' + k + "D · " + M[k].r[3] + ' kVA"><em>' + k + "D · " + M[k].r[3] + " kVA</em></button>"; }).join("") + "</div></div>";
    }).join("");
    $("#ipgAx").innerHTML = [50, 200, 400, 800, 1600].map(function (v) { return '<span style="left:' + GSX(v) + '%">' + v + "</span>"; }).join("");
    $("#ipgBands").innerHTML = G.bands.map(function (b) {
      var n = ORDER.filter(function (k) { return gsOk(k) && ESP(k) >= b[0] && ESP(k) <= b[1]; }).length;
      return '<button type="button" class="gs-b" data-a="' + b[0] + '" data-z="' + b[1] + '" data-gsk="' + b[0] + '"><b>' + esc(tx(b[2])) + "</b><span>" + n + " " + T("modelos", "models") + " · " + esc(tx(b[3])) + "</span><i>&rarr;</i></button>";
    }).join("");
    gsPaint();
  }
  function gsPaint() {
    var G = DATA.gs;
    $("#ipgV").textContent = gsP;
    $("#ipgKw").textContent = Math.round(gsP * 0.8) + " kWe";
    $("#ipgL").style.left = "calc(var(--lo) + (100% - var(--lo)) * " + GSX(gsP) / 100 + ")";
    $("#ipgR").style.setProperty("--p", ((gsP - 28) / (1575 - 28)) * 100 + "%");
    var rec = [];
    G.lines.forEach(function (l) {
      var k = gsPick(ORDER.filter(function (x) { return M[x].pre === l[0]; }));
      $$('.gs-row[data-line="' + l[0] + '"] .gs-d').forEach(function (d) {
        d.classList.toggle("hit", d.dataset.cfgk === k);
        d.classList.toggle("x", !gsOk(d.dataset.cfgk));
      });
      if (k) rec.push([k, tx(l[2])]);
    });
    $$("#ipgBands .gs-b").forEach(function (b) { b.classList.toggle("on", gsP >= +b.dataset.a && gsP <= +b.dataset.z); });
    $("#ipgRec").innerHTML = rec.length
      ? rec.map(function (x) { return '<button type="button" class="gs-rc" data-cfgk="' + x[0] + '"><b>' + x[0] + "D</b><span>" + M[x[0]].r[3] + " kVA · " + esc(x[1]) + "</span><i>&rarr;</i></button>"; }).join("")
      : '<p class="gs-no">' + esc(tx(gsT === "A" && gsP > 1250 ? G.noA : G.max)) + "</p>";
  }

  /* ---------- Ir a una tarjeta de Tablas técnicas (con filtros) ---------- */
  function goTablas(card, kvaMin, ty, sub) {
    var t = $("#tablas");
    var b = $('#tablasContainer .ip-vx__card[data-card="' + card + '"]');
    if (b && !b.classList.contains("on")) b.click();
    setTimeout(function () {
      if (sub) {
        var s = $$("#tablasContainer .ip-vx button").filter(function (x) { return x.textContent.trim().indexOf(sub) === 0; })[0];
        if (s) s.click();
      }
      if (kvaMin !== undefined) {
        var inp = $$("#tablasContainer .ip-vx input").filter(function (x) { return x.type !== "search" && /200/.test(x.placeholder || ""); })[0];
        if (inp) { inp.value = kvaMin || ""; inp.dispatchEvent(new Event("input", { bubbles: true })); }
        var sel = $$("#tablasContainer .ip-vx select").filter(function (x) { return $$("option", x).some(function (o) { return /abiert|open/i.test(o.value); }); })[0];
        if (sel) {
          var o = $$("option", sel).filter(function (x) { return ty === "A" ? /abiert|open/i.test(x.value) : ty === "C" ? /cabin|canopy/i.test(x.value) : !x.value; })[0];
          if (o) { sel.value = o.value; sel.dispatchEvent(new Event("change", { bubbles: true })); }
        }
      }
      if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  }

  /* ---------- Accesorios y productos relacionados (4 tarjetas del mockup) ---------- */
  function mountRel() {
    var sec = $("#relacionados");
    if (!sec || $(".ipg-rel", sec)) return;
    if (!sec.children.length) return; // compras.js aún no la pinta
    var R = DATA.rel;
    sec.classList.add("ipg-relsec");
    sec.innerHTML =
      '<div class="section-content ipg-rel"><h2>' + esc(tx(R.h)) + '</h2><p class="ipg-intro specs-tab-intro">' + esc(tx(R.p)) + '</p><div class="lbx"><div class="rel">' +
      R.cards.map(function (c, i) {
        var href = c.ref ? "#" : "#tablas";
        return '<a href="' + href + '" data-i="' + i + '"' + (c.ref ? ' data-product-ref="' + esc(c.ref) + '"' : "") + '><div class="ri"><img src="' + IMB + c.img + '" alt="' + esc(tx(c.t)) + '" loading="lazy"></div><small>' + esc(c.tag) + "</small><b>" + esc(tx(c.t)) + "</b><span>" + esc(tx(c.d)) + "</span><em>" + esc(tx(c.a)) + " &rarr;</em></a>";
      }).join("") + "</div></div></div>";
    sec.addEventListener("click", function (e) {
      var a = e.target.closest(".rel a");
      if (!a) return;
      var c = R.cards[+a.dataset.i];
      if (c && c.vx != null) { e.preventDefault(); goTablas(c.vx, undefined, undefined, c.sub ? tx(c.sub) : ""); }
    });
    hydrate(sec);
  }

  /* ---------- Orden de las secciones como el mockup ---------- */
  function moveCard(sel, after, id) {
    var el = $(sel);
    var anchor = $(after);
    if (!el || !anchor) return;
    var card = el.closest(".cms-seccion-card");
    if (!card || card.parentNode.classList.contains("ipg-moved-in")) return;
    card.classList.add("ipg-dark");
    var w = document.createElement("div");
    w.className = "section ipg-moved";
    if (id) w.id = id;
    w.innerHTML = '<div class="section-content"><div class="cms-secciones-container ipg-moved-in"></div></div>';
    $(".ipg-moved-in", w).appendChild(card);
    anchor.parentNode.insertBefore(w, anchor.nextSibling);
  }
  function applyOrder() {
    // "Productos relacionados" (toda la línea) no se muestra en esta ficha: ya están las tarjetas de accesorios.
    var linea = $("[data-ip-gen-linea]");
    var lineaCard = linea && linea.closest(".cms-seccion-card");
    if (lineaCard) lineaCard.remove();
    moveCard("[data-ip-gen-cta]", "#ip-faq", "ipg-cta");
    // "En el paquete" va después de "Tablas": la sección, sus pestañas y el orden que marca la pestaña activa.
    var pk = $("#inbox"), tb = $("#tablas");
    if (pk && tb && tb.nextElementSibling !== pk) tb.parentNode.insertBefore(pk, tb.nextSibling);
    $$("#tabsTrigger .tabs-header, .tabs-sticky-inner").forEach(function (hd) {
      var bp = $('.tab-button[data-target="inbox"]', hd), bt = $('.tab-button[data-target="tablas"]', hd);
      if (bp && bt && bt.nextElementSibling !== bp) bt.parentNode.insertBefore(bp, bt.nextSibling);
    });
    if (typeof PRODUCT_TAB_ORDER !== "undefined") {
      var i = PRODUCT_TAB_ORDER.indexOf("inbox"), j = PRODUCT_TAB_ORDER.indexOf("tablas");
      if (i >= 0 && j > i) PRODUCT_TAB_ORDER.splice(j, 0, PRODUCT_TAB_ORDER.splice(i, 1)[0]);
    }
  }

  /* ---------- Montaje ---------- */
  function ensureCss() {
    [["ficha-lb-css", "/css/ficha-lb.css?v=20261216a"], ["ficha-gen-css", "/css/ficha-gen.css?v=20261218a"]].forEach(function (c) {
      if (document.getElementById(c[0])) return;
      var l = document.createElement("link");
      l.id = c[0];
      l.rel = "stylesheet";
      l.href = c[1];
      document.head.appendChild(l);
    });
  }
  function applyAll() {
    if (!DATA) return;
    if (!readCfg(readProduct())) return;
    document.body.classList.add("ipg-on");
    [["hero", applyHero], ["ficha comercial", applySide], ["migas", applyCrumbs], ["textos", applyTexts], ["pestañas", applyTabs],
     ["paquete", mountPk], ["gama", mountGs], ["relacionados", mountRel], ["orden", applyOrder]].forEach(function (f) {
      try { f[1](); } catch (e) { console.warn("ficha-gen " + f[0] + ":", e); }
    });
  }
  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () { pending = false; applyAll(); snapTables(); });
  }
  function start() {
    var p = readProduct(), cfg = readCfg(p);
    if (!cfg) return false;
    if (loading) return true;
    ensureCss();
    loading = fetch(cfg.src, { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (d) {
        DATA = d;
        M = d.M; ORDER = d.ORDER; FLN = d.FLN || {};
        IMB = d.img || "/img/";
        KVAS = [];
        ORDER.forEach(function (k) { if (KVAS.indexOf(M[k].r[3]) < 0) KVAS.push(M[k].r[3]); });
        KVAS.sort(function (a, b) { return kn(a) - kn(b); });
        if (KVAS.indexOf(pkKva) < 0) pkKva = KVAS[0];
        applyAll();
      })
      .catch(function (e) { console.warn("ficha-gen: no se pudieron cargar los datos", e); });
    return true;
  }

  /* ---------- Tablas: desplazamiento lateral sin palabras cortadas (todas las fichas) ---------- */
  var snapCss = false, snapN = 0;
  function snapTables() {
    var ws = $$(".catalog-table-wrap");
    if (!ws.length) return;
    if (!snapCss) {
      snapCss = true;
      var s = document.createElement("style");
      s.id = "ipg-snap-css";
      s.textContent =
        ".ipg-snap{scroll-snap-type:x mandatory}" +
        ".ipg-snap tbody td:not(.catalog-model-cell):not(.table-row-action){scroll-snap-align:start}" +
        ".compras-page-content .catalog-data-table thead tr:first-child th:first-child{left:0!important;z-index:7!important}" +
        ".compras-page-content .catalog-data-table thead tr:first-child th.table-action-col,.compras-page-content .catalog-data-table thead tr:first-child th:last-child{z-index:7!important}" +
        ".ipg-snap .ipg-cut{visibility:hidden}";
      document.head.appendChild(s);
    }
    ws.forEach(function (w) {
      if (w.dataset.ipgSnap) return;
      w.dataset.ipgSnap = "1";
      w.classList.add("ipg-snap");
      var raf = 0;
      var upd = function () {
        raf = 0;
        if (!w.isConnected) return;
        var row = $$("tbody tr", w).filter(function (r) { return r.querySelector("td.catalog-model-cell"); })[0];
        if (!row) return;
        var lc = $("td.catalog-model-cell", row), rc = $("td.table-row-action", row);
        var nx = lc.nextElementSibling;
        w.style.scrollPaddingLeft = (nx ? nx.offsetLeft : lc.offsetWidth) + "px";
        w.style.scrollPaddingRight = (rc ? rc.offsetWidth : 0) + "px";
        // Columnas tapadas a medias por la columna fija de la derecha (o el borde): se ocultan hasta que entran enteras.
        var box = w.getBoundingClientRect();
        var lim = rc ? rc.getBoundingClientRect().left : box.right;
        var leftLim = lc.getBoundingClientRect().right;
        $$("th, td", w).forEach(function (c) {
          if (c === lc || c.classList.contains("catalog-model-cell") || c.classList.contains("table-row-action") || c.classList.contains("table-action-col")) return;
          if (c.parentNode.parentNode.tagName === "THEAD" && c.cellIndex === 0) return;
          var r = c.getBoundingClientRect();
          if (c.colSpan > 1) {
            // Encabezado de grupo (ESP, PRP…): no se oculta; su texto se centra en la parte que se ve.
            var a = Math.max(r.left, leftLim), b = Math.min(r.right, lim);
            var lab = c.querySelector(".ipg-gl");
            if (!lab) {
              lab = document.createElement("span");
              lab.className = "ipg-gl";
              lab.style.display = "inline-block";
              while (c.firstChild) lab.appendChild(c.firstChild);
              c.appendChild(lab);
            }
            var k = r.width / (c.offsetWidth || 1) || 1;
            var sh = b > a ? ((a + b) / 2 - (r.left + r.right) / 2) / k : 0;
            lab.style.transform = Math.abs(sh) > 0.5 ? "translateX(" + sh.toFixed(1) + "px)" : "";
            if (c.classList.contains("ipg-cut")) c.classList.remove("ipg-cut");
            return;
          }
          var cut = r.width < lim - leftLim - 2 && ((r.right > lim + 2 && r.left < lim - 2) || (r.left < leftLim - 2 && r.right > leftLim + 2));
          if (c.classList.contains("ipg-cut") !== cut) c.classList.toggle("ipg-cut", cut);
        });
      };
      // Al detenerse: la primera columna visible queda pegada a "Modelo" y el espacio que sobra a la
      // derecha se reparte entre las columnas visibles, así no quedan palabras cortadas ni huecos en blanco.
      // El relleno va en una sola regla CSS por tabla (sin tocar celda por celda) y solo cambia si hace falta.
      var tag = "t" + (++snapN), sheet = document.createElement("style"), cur = {};
      w.setAttribute("data-ipg-t", tag);
      document.head.appendChild(sheet);
      var fill = function () {
        if (!w.isConnected || !w.offsetWidth) return;
        var row = $$("tbody tr", w).filter(function (r) { return r.querySelector("td.catalog-model-cell"); })[0];
        if (!row) return;
        var cells = Array.prototype.slice.call(row.cells);
        var li = cells.indexOf($("td.catalog-model-cell", row));
        var rc = $("td.table-row-action", row);
        var ri = rc ? cells.indexOf(rc) : cells.length;
        var cols = [];
        for (var i = li + 1; i < ri; i++) cols.push(i);
        if (!cols.length) return;
        // Medidas en pantalla (la página puede estar con zoom): k pasa de píxeles en pantalla a CSS.
        var R = function (el) { return el.getBoundingClientRect(); };
        var k = R(w).width / (w.offsetWidth || 1) || 1;
        var viewL = R(cells[li]).right, viewR = rc ? R(rc).left : R(w).right;
        var anchor = cols[0], best = Infinity, base = {}, extra = 0;
        cols.forEach(function (i) {
          var r = R(cells[i]);
          base[i] = r.width - 2 * (cur[i] || 0) * k;
          extra += 2 * (cur[i] || 0);
          var d = Math.abs(r.left - viewL); if (d < best) { best = d; anchor = i; }
        });
        var next = {};
        if (w.scrollWidth - extra > w.clientWidth + 1) {
          var avail = viewR - viewL, sum = 0, vis = [];
          for (var j = cols.indexOf(anchor); j < cols.length; j++) {
            if (sum + base[cols[j]] > avail + 1) break;
            sum += base[cols[j]]; vis.push(cols[j]);
          }
          var gap = avail - sum;
          if (vis.length && gap > 1) vis.forEach(function (i) { next[i] = gap / k / vis.length / 2; });
        }
        var same = cols.every(function (i) { return Math.abs((next[i] || 0) - (cur[i] || 0)) < 0.2; });
        if (!same) {
          cur = next;
          var css = "";
          Object.keys(next).forEach(function (i) {
            var wd = (Math.floor((base[i] / k + 2 * next[i]) * 10) / 10) + "px";
            css += "[data-ipg-t=" + tag + "] tbody tr>td:nth-child(" + (+i + 1) + "){box-sizing:border-box!important;width:" + wd + "!important;min-width:" + wd + "!important;max-width:none!important}";
          });
          sheet.textContent = css;
        }
        var d = (R(cells[anchor]).left - viewL) / k;
        if (Math.abs(d) > 0.5) w.scrollLeft += d;
        q();
      };
      var settle = 0;
      var later = function () { clearTimeout(settle); settle = setTimeout(fill, 140); };
      var q = function () { if (!raf) raf = requestAnimationFrame(upd); };
      w.addEventListener("scroll", function () { q(); later(); }, { passive: true });
      window.addEventListener("resize", function () { q(); later(); });
      if ("ResizeObserver" in window) new ResizeObserver(function () { q(); later(); }).observe(w); // la tabla puede estar oculta al montarse
      setTimeout(function () { q(); fill(); }, 50);
    });
  }

  // compras.js carga el producto de forma asíncrona: se reintenta hasta que aparezca.
  function boot() {
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    var tries = 0;
    (function tick() {
      if (start() || ++tries > 60) return;
      setTimeout(tick, 250);
    })();
    schedule();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
