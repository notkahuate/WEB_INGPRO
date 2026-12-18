/* Configuradores HTML subidos en Strapi (campo "configurador").
 * opciones.js / opciones_us.js llaman a ingproConfigurador.montar(...) cuando el
 * producto tiene configurador HTML: se muestra a ancho completo, el SKU llega a
 * ".part-number" (el carrito y la cotización siguen igual) y el botón de
 * datasheet abre el datasheet del configurador (imprimir/PDF y descargar).
 */
(function () {
  function parseJson(v) {
    if (!v) return null;
    if (typeof v === "object") return v;
    try { return JSON.parse(v); } catch (e) { return null; }
  }

  function tieneConfigurador(data) {
    if (!data) return false;
    if (data.configurador_url && String(data.configurador_url).trim()) return true;
    var cfg = parseJson(data.config_options);
    return !!(cfg && (cfg.configurador_url || cfg.configurador));
  }

  var CSS = [
    ".configurator-container.cfg-embed{display:flex;flex-direction:column;gap:16px}",
    ".cfg-embed .summary-panel{order:-1;position:static;scroll-margin-top:84px}",
    ".cfg-embed .product-summary{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;padding:12px 16px;border-radius:10px;box-shadow:0 6px 18px rgba(2,48,123,.12)}",
    ".cfg-embed .product-image,.cfg-embed .need-help{display:none}",
    ".cfg-embed .product-title{margin:0;text-align:left;flex:1 1 220px;font-size:16px}",
    ".cfg-embed .configured-part{margin:0;padding:8px 12px;flex:2 1 260px}",
    ".cfg-embed .part-number{margin:0;font-family:'Courier New',monospace;word-break:break-all}",
    ".cfg-embed .part-number.cfg-pending{background:#eef2f7;color:#6a7890;font-family:inherit;font-weight:600}",
    ".cfg-embed .product-summary>a,.cfg-embed .product-summary>button{margin:0;width:auto}",
    ".cfg-embed .product-summary button{width:auto;margin:0;white-space:nowrap}",
    ".cfg-embed .options-panel{padding:0;background:none}",
    ".cfg-embed .options-panel>h1,.cfg-embed .config-navigation{display:none}",
    ".cfg-frame{display:block;width:100%;height:calc(100vh - 230px);min-height:560px;border:1px solid #d6e2f3;border-radius:10px;background:#fff}",
    ".cfg-ds-btn{background:linear-gradient(135deg,#02307b,#004be4);color:#fff;border:0;border-radius:6px;padding:11px 16px;font-weight:700;cursor:pointer;font-size:14px}",
    ".cfg-ds-btn:disabled{opacity:.45;cursor:not-allowed}",
    ".cfg-ds-btn.cfg-ready{animation:cfgPulse 1.6s ease-in-out 3}",
    "@keyframes cfgPulse{0%,100%{box-shadow:0 0 0 0 rgba(0,75,228,.45)}50%{box-shadow:0 0 0 8px rgba(0,75,228,0)}}",
    ".cfg-msg{width:100%;font-size:13px;color:#45566f;margin:0}",
    ".cfg-msg.ok{color:#0a7a3d;font-weight:700}",
    ".cfg-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:9999;background:#13223a;color:#fff;padding:12px 20px;border-radius:8px;font-weight:700;box-shadow:0 8px 24px rgba(0,0,0,.25)}",
    ".cfg-toast.ok{background:#0a7a3d}",
    "@media (max-width:768px){.cfg-frame{height:85vh;min-height:520px}}"
  ].join("\n");

  function montar(opts) {
    var data = opts.data, itemId = opts.itemId, en = opts.lang === "en";
    var T = function (es, eng) { return en ? eng : es; };
    var container = document.querySelector(".configurator-container");
    var sections = document.querySelector(".option-sections");
    var partEl = document.querySelector(".part-number");
    var summary = document.querySelector(".product-summary");
    var cartBtn = document.querySelector(".add-to-cart-btn");
    var nextBtn = document.getElementById("nextBtn");
    var prevBtn = document.getElementById("prevBtn");
    if (!container || !sections || !partEl) return false;

    var st = document.createElement("style");
    st.textContent = CSS;
    document.head.appendChild(st);
    container.classList.add("cfg-embed");
    if (nextBtn) nextBtn.style.display = "none";
    if (prevBtn) prevBtn.style.display = "none";

    var estado = { completo: false, sku: "", resumen: "", bom: [], vista: "config" };
    var pendiente = T("Complete la configuración para obtener el SKU", "Complete the configuration to get the SKU");
    partEl.textContent = pendiente;
    partEl.classList.add("cfg-pending");

    // Botón de datasheet + mensaje de estado
    var dsBtn = document.createElement("button");
    dsBtn.type = "button";
    dsBtn.className = "cfg-ds-btn";
    dsBtn.disabled = true;
    dsBtn.textContent = T("📄 Ver y descargar datasheet", "📄 View & download datasheet");
    var msg = document.createElement("p");
    msg.className = "cfg-msg";
    msg.textContent = T("Elija las opciones en el configurador; el SKU y el datasheet se generan al completar.", "Choose the options in the configurator; the SKU and datasheet are generated when complete.");
    var anchor = cartBtn ? (cartBtn.closest("a") || cartBtn) : null;
    if (summary) {
      if (anchor && anchor.parentNode === summary) summary.insertBefore(dsBtn, anchor);
      else summary.appendChild(dsBtn);
      summary.appendChild(msg);
    }

    var frame = document.createElement("iframe");
    frame.className = "cfg-frame";
    frame.title = T("Configurador", "Configurator") + " " + (data.name || "");
    frame.setAttribute("allow", "clipboard-write");
    var preset = "";
    try { preset = String(new URLSearchParams(location.search).get("m") || "").replace(/[^A-Za-z0-9._-]/g, ""); } catch (e) {}
    frame.src = "/api/products/" + encodeURIComponent(itemId) + "/configurador?lang=" + (en ? "en" : "es") + (preset ? "&m=" + encodeURIComponent(preset) : "");
    sections.innerHTML = "";
    sections.appendChild(frame);

    function enviar(cmd) {
      if (frame.contentWindow) frame.contentWindow.postMessage({ source: "ingpro-web", cmd: cmd }, location.origin);
    }
    dsBtn.addEventListener("click", function () {
      if (estado.vista === "datasheet") enviar("config"); else enviar("datasheet");
      (document.querySelector(".summary-panel") || frame).scrollIntoView({ behavior: "smooth", block: "start" });
    });
    frame.addEventListener("load", function () { enviar("estado"); });

    function pintar() {
      if (estado.completo && estado.sku) {
        partEl.textContent = estado.sku;
        partEl.classList.remove("cfg-pending");
        if (dsBtn.disabled) { dsBtn.classList.remove("cfg-ready"); void dsBtn.offsetWidth; dsBtn.classList.add("cfg-ready"); }
        dsBtn.disabled = false;
        msg.className = "cfg-msg ok";
        msg.textContent = (estado.vista === "datasheet")
          ? T("Datasheet listo: use «Imprimir / Guardar PDF» o «Descargar» en la barra del datasheet.", "Datasheet ready: use “Print / Save PDF” or “Download” in the datasheet bar.")
          : T("✓ Configuración completa", "✓ Configuration complete") + (estado.resumen ? " · " + estado.resumen : "");
      } else {
        partEl.textContent = pendiente;
        partEl.classList.add("cfg-pending");
        dsBtn.disabled = true;
        msg.className = "cfg-msg";
        msg.textContent = estado.resumen || T("Elija las opciones en el configurador; el SKU y el datasheet se generan al completar.", "Choose the options in the configurator; the SKU and datasheet are generated when complete.");
      }
      dsBtn.textContent = estado.vista === "datasheet"
        ? T("← Volver al configurador", "← Back to configurator")
        : T("📄 Ver y descargar datasheet", "📄 View & download datasheet");
    }

    window.addEventListener("message", function (ev) {
      if (ev.origin !== location.origin || ev.source !== frame.contentWindow) return;
      var d = ev.data;
      if (!d || d.source !== "ingpro-configurador") return;
      if (d.type === "estado") {
        estado = { completo: !!d.completo, sku: d.sku || "", resumen: d.resumen || "", bom: d.bom || [], vista: d.vista || "config" };
        pintar();
      } else if (d.type === "cotizar" && cartBtn) {
        cartBtn.click();
      }
    });

    // Solicitar cotización: exige configuración completa, descarga el datasheet
    // de la configuración, confirma el SKU enviado y sigue el flujo normal del carrito.
    var paso = false, esperando = false;
    function toast(texto, ok) {
      var t = document.createElement("div");
      t.className = "cfg-toast" + (ok ? " ok" : "");
      t.textContent = texto;
      document.body.appendChild(t);
      setTimeout(function () { t.remove(); }, 3500);
    }
    function guardarDetalle(sku) {
      var det = { resumen: estado.resumen, bom: estado.bom, datasheet_descargado: true };
      setTimeout(function () {
        try {
          var cart = JSON.parse(sessionStorage.getItem("cartItems")) || [];
          cart.forEach(function (p) { if (p.partNumber === sku) p.configuracion = det; });
          sessionStorage.setItem("cartItems", JSON.stringify(cart));
        } catch (err) {}
      }, 0);
    }
    window.addEventListener("message", function (ev) {
      if (ev.origin !== location.origin || ev.source !== frame.contentWindow) return;
      var d = ev.data;
      if (!d || d.source !== "ingpro-configurador" || d.type !== "descargado" || !esperando) return;
      esperando = false;
      var sku = estado.sku;
      msg.className = "cfg-msg ok";
      msg.textContent = d.ok
        ? T("✓ Datasheet descargado · SKU " + sku + " enviado correctamente a la cotización", "✓ Datasheet downloaded · SKU " + sku + " sent correctly to the quote")
        : T("✓ SKU " + sku + " enviado correctamente a la cotización", "✓ SKU " + sku + " sent correctly to the quote");
      toast(T("✅ SKU " + sku + " enviado correctamente", "✅ SKU " + sku + " sent correctly"), true);
      paso = true;
      partEl.textContent = sku;
      cartBtn.click();
    });
    document.addEventListener("click", function (e) {
      if (!cartBtn || !e.target.closest || !e.target.closest(".add-to-cart-btn")) return;
      if (!estado.completo || !estado.sku) {
        e.preventDefault();
        e.stopPropagation();
        msg.className = "cfg-msg";
        msg.textContent = T("Complete la configuración antes de solicitar la cotización.", "Complete the configuration before requesting a quote.");
        (document.querySelector(".summary-panel") || frame).scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      if (!paso) {
        // 1) descargar datasheet; al confirmar, se vuelve a pulsar el botón (paso = true)
        e.preventDefault();
        e.stopPropagation();
        if (esperando) return;
        esperando = true;
        msg.className = "cfg-msg";
        msg.textContent = T("Generando datasheet de " + estado.sku + "…", "Generating datasheet for " + estado.sku + "…");
        enviar("descargar");
        setTimeout(function () { if (esperando) { esperando = false; paso = true; cartBtn.click(); } }, 5000);
        return;
      }
      // 2) flujo normal del carrito con el SKU de la configuración
      paso = false;
      partEl.textContent = estado.sku;
      guardarDetalle(estado.sku);
    }, true);

    pintar();
    return true;
  }

  window.ingproConfigurador = { tieneConfigurador: tieneConfigurador, montar: montar };
})();
