/* Puente INGPRO para configuradores HTML subidos en Strapi.
 * Se inyecta solo (lo agrega /api/products/:id/configurador). Contrato con el
 * configurador (los que genera INGPRO ya lo cumplen):
 *   #sku      -> SKU; la clase "pending" indica configuración incompleta
 *   #skuAlt   -> resumen corto (opcional)
 *   #bom li   -> lista de pedido (opcional; li.miss se ignora)
 *   #btnGen   -> abre el datasheet · #btnBack vuelve · #dsView = vista datasheet · .ds-bar = barra del datasheet
 *   #btnDl    -> descarga el datasheet (archivo con el SKU en el nombre)
 * Alternativa: window.INGPRO_CONFIG = { estado(): {sku, completo, resumen, bom}, datasheet(), volver(), descargar() }
 */
(function () {
  if (window.parent === window) return;
  var ORIGIN = location.origin;
  var $ = function (id) { return document.getElementById(id); };
  var txt = function (el) { return el ? (el.textContent || "").replace(/\s+/g, " ").trim() : ""; };
  var LANG_EN = /(^|[?&])lang=en\b/.test(location.search);
  var last = "";

  function estado() {
    var api = window.INGPRO_CONFIG;
    if (api && typeof api.estado === "function") {
      try { var e = api.estado() || {}; return { sku: e.sku || "", completo: !!e.completo, resumen: e.resumen || "", bom: e.bom || [] }; } catch (err) {}
    }
    var skuEl = $("sku");
    var sku = txt(skuEl);
    var completo = !!(skuEl && sku && !skuEl.classList.contains("pending"));
    var bom = Array.prototype.slice.call(document.querySelectorAll("#bom li:not(.miss)")).map(txt).filter(Boolean);
    return { sku: completo ? sku : "", completo: completo, resumen: txt($("skuAlt")).replace(/^›\s*/, ""), bom: bom };
  }

  function vista() {
    var ds = $("dsView");
    return ds && getComputedStyle(ds).display !== "none" ? "datasheet" : "config";
  }

  function enviar(force) {
    var e = estado();
    e.vista = vista();
    var key = JSON.stringify(e);
    if (!force && key === last) return;
    last = key;
    e.source = "ingpro-configurador";
    e.type = "estado";
    window.parent.postMessage(e, ORIGIN);
  }

  function abrirDatasheet() {
    var api = window.INGPRO_CONFIG;
    if (api && typeof api.datasheet === "function") return api.datasheet();
    var b = $("btnGen");
    if (b && !b.disabled) b.click();
  }
  function volver() {
    var api = window.INGPRO_CONFIG;
    if (api && typeof api.volver === "function") return api.volver();
    var b = $("btnBack");
    if (b) b.click();
  }

  // Descarga el datasheet de la configuración actual (lo arma si no está abierto)
  function descargar() {
    var ok = false;
    try {
      var api = window.INGPRO_CONFIG;
      if (api && typeof api.descargar === "function") { api.descargar(); ok = true; }
      else {
        var abierto = vista() === "datasheet";
        if (!abierto) abrirDatasheet();
        var dl = $("btnDl");
        if (dl && vista() === "datasheet") { dl.click(); ok = true; }
        if (!abierto) volver();
      }
    } catch (err) { ok = false; }
    setTimeout(function () {
      window.parent.postMessage({ source: "ingpro-configurador", type: "descargado", ok: ok, sku: estado().sku }, ORIGIN);
    }, 700);
  }

  // Botón "Solicitar cotización" dentro de la barra del datasheet
  function agregarBotonCotizar() {
    var bar = document.querySelector(".ds-bar");
    if (!bar || bar.querySelector(".ingpro-cotizar")) return;
    var b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-p ingpro-cotizar";
    b.textContent = LANG_EN ? "Request a quote" : "Solicitar cotización";
    b.style.marginLeft = "auto";
    b.onclick = function () {
      enviar(true);
      window.parent.postMessage({ source: "ingpro-configurador", type: "cotizar" }, ORIGIN);
    };
    var lang = bar.querySelector(".lang-bar");
    bar.insertBefore(b, lang || null);
  }

  window.addEventListener("message", function (ev) {
    if (ev.origin !== ORIGIN || !ev.data || ev.data.source !== "ingpro-web") return;
    if (ev.data.cmd === "datasheet") abrirDatasheet();
    else if (ev.data.cmd === "config") volver();
    else if (ev.data.cmd === "estado") enviar(true);
    else if (ev.data.cmd === "descargar") descargar();
  });

  var pend = false;
  function programar() {
    if (pend) return;
    pend = true;
    setTimeout(function () { pend = false; enviar(false); }, 120);
  }

  function iniciar() {
    agregarBotonCotizar();
    new MutationObserver(programar).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class", "style"] });
    enviar(true);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
