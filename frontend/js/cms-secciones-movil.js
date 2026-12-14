/* =========================================================================
   INGPRO · Secciones de la ficha (HTML de Strapi) adaptadas a celular
   Strapi no se toca. En pantallas de 600 px o menos, cada sección:
   - pasa las columnas a 1 o 2,
   - reduce rellenos, separaciones y títulos muy grandes,
   - sube los textos diminutos a 12 px,
   - acomoda las tablas al ancho (con desplazamiento lateral si no caben),
   - y, si algo todavía no cabe, se reduce proporcionalmente (zoom) hasta caber.
   En pantallas más grandes se devuelve todo a como venía de Strapi.
   ========================================================================= */
(function () {
  "use strict";
  var MQ = window.matchMedia("(max-width: 600px)");
  var ORIG = "data-cms-movil";
  var CONTENEDOR = "cmsSeccionesContainer";

  // Los cambios no se escriben en el atributo style (las secciones de Strapi traen reglas que
  // buscan ese texto exacto, p. ej. section[style*="max-width:1200px"]); van en una hoja propia por sección.
  var hoja = null, reglas = null, cuenta = 0;
  function poner(el, prop, valor) {
    var id = el.getAttribute(ORIG);
    if (!id) { id = String(++cuenta); el.setAttribute(ORIG, id); }
    (reglas[id] || (reglas[id] = {}))[prop] = valor;
  }
  function volcar() {
    var css = "";
    for (var id in reglas) {
      var d = reglas[id], cuerpo = "";
      for (var k in d) cuerpo += k + ":" + d[k] + " !important;";
      css += "#" + CONTENEDOR + " [" + ORIG + '="' + id + '"]{' + cuerpo + "}\n";
    }
    hoja.textContent = css;
  }
  function restaurar(raiz) {
    raiz.querySelectorAll("style[data-cms-movil-hoja]").forEach(function (h) { h.remove(); });
    raiz.querySelectorAll("[" + ORIG + "]").forEach(function (el) { el.removeAttribute(ORIG); });
    raiz.removeAttribute(ORIG);
  }
  function textoPropio(el) {
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3 && n.textContent.trim().length > 1) return true;
    }
    return false;
  }
  function escalar(v, f, minimo) {
    return Math.max(minimo, Math.round(v * f));
  }
  // ¿Los hijos de la rejilla son tarjetas cortas (cifras, etiquetas)? Entonces caben 2 por fila.
  function hijosCortos(grid) {
    var hijos = grid.children;
    if (!hijos.length) return false;
    for (var i = 0; i < hijos.length; i++) {
      if (hijos[i].textContent.trim().length > 70) return false;
      if (hijos[i].querySelector("table, img[width], svg[width]") && hijos[i].textContent.trim().length > 40) return false;
    }
    return true;
  }

  function adaptarSeccion(html) {
    var W = html.clientWidth;
    if (!W) return false;
    reglas = {};
    hoja = document.createElement("style");
    hoja.setAttribute("data-cms-movil-hoja", "");
    html.appendChild(hoja);
    var els = Array.prototype.slice.call(html.querySelectorAll("*")).filter(function (e) { return e.tagName !== "STYLE"; });
    // 1) leer todo primero (sin escribir) para no recalcular estilos en cada paso
    var datos = els.map(function (el) {
      var cs = getComputedStyle(el);
      return {
        el: el,
        tag: el.tagName,
        display: cs.display,
        pos: cs.position,
        cols: cs.display.indexOf("grid") >= 0 ? cs.gridTemplateColumns.split(" ").filter(Boolean).length : 0,
        areas: cs.gridTemplateAreas,
        pl: parseFloat(cs.paddingLeft) || 0,
        pr: parseFloat(cs.paddingRight) || 0,
        pt: parseFloat(cs.paddingTop) || 0,
        pb: parseFloat(cs.paddingBottom) || 0,
        gap: parseFloat(cs.columnGap) || 0,
        rgap: parseFloat(cs.rowGap) || 0,
        fs: parseFloat(cs.fontSize) || 16,
        minW: parseFloat(cs.minWidth) || 0,
        ancho: el.getBoundingClientRect().width,
        flexFila: cs.display.indexOf("flex") >= 0 && cs.flexDirection.indexOf("row") === 0 && cs.flexWrap === "nowrap",
        texto: textoPropio(el),
        // hijos colocados con position:absolute suelen usar el relleno como espacio: ese relleno no se toca
        conAbsolutos: Array.prototype.some.call(el.children, function (h) { var p = getComputedStyle(h).position; return p === "absolute"; }),
        // números o adornos que sobresalen hacia la izquierda con margen negativo
        conMargenNeg: Array.prototype.some.call(el.children, function (h) { return parseFloat(getComputedStyle(h).marginLeft) < 0; }),
      };
    });
    // 2) escribir
    datos.forEach(function (d) {
      var el = d.el;
      if (d.display === "none" || d.tag === "STYLE" || d.tag === "svg" || el.closest("svg")) return;
      var absoluto = d.pos === "absolute" || d.pos === "fixed";
      if (!absoluto && !d.conAbsolutos && !d.conMargenNeg && d.tag !== "TD" && d.tag !== "TH") {
        if (Math.max(d.pl, d.pr) > 14) {
          poner(el, "padding-left", escalar(d.pl, 0.55, 10) + "px");
          poner(el, "padding-right", escalar(d.pr, 0.55, 10) + "px");
        }
        if (Math.max(d.pt, d.pb) > 16) {
          poner(el, "padding-top", escalar(d.pt, 0.6, 10) + "px");
          poner(el, "padding-bottom", escalar(d.pb, 0.6, 10) + "px");
        }
      }
      if (d.gap > 14) poner(el, "column-gap", escalar(d.gap, 0.6, 10) + "px");
      if (d.rgap > 14) poner(el, "row-gap", escalar(d.rgap, 0.6, 10) + "px");
      // títulos enormes → más pequeños; textos diminutos → legibles
      if (d.fs > 25 && (d.texto || /^H[1-6]$/.test(d.tag))) {
        poner(el, "font-size", Math.max(20, Math.round(d.fs * 0.72)) + "px");
        poner(el, "line-height", "1.2");
      } else if (d.fs < 11.5 && d.texto) {
        poner(el, "font-size", "12px");
      }
      // anchos mínimos o fijos más anchos que la pantalla
      if (d.minW > W * 0.8) poner(el, "min-width", "0");
      if (!absoluto && d.ancho > W + 1 && d.tag !== "TABLE") poner(el, "max-width", "100%");
      // rejillas: 1 columna, o 2 si son tarjetas cortas o venían 4 o más
      if (d.cols >= 2) {
        var dos = d.cols >= 4 || hijosCortos(el);
        poner(el, "grid-template-columns", dos ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)");
        if (d.areas && d.areas !== "none") {
          poner(el, "grid-template-areas", "none");
          Array.prototype.forEach.call(el.children, function (h) { poner(h, "grid-area", "auto"); });
        }
        Array.prototype.forEach.call(el.children, function (h) {
          var hs = getComputedStyle(h);
          if (hs.gridColumnStart !== "auto" || hs.gridColumnEnd !== "auto") poner(h, "grid-column", dos && hs.gridColumnEnd.indexOf("span") < 0 ? "auto" : "1 / -1");
          poner(h, "min-width", "0");
        });
      }
    });
    volcar();
    // tablas: al ancho disponible, letra compacta; si aún no caben, se desplazan de lado
    html.querySelectorAll("table").forEach(function (t) {
      poner(t, "min-width", "0");
      poner(t, "font-size", "12.5px");
      t.querySelectorAll("th, td").forEach(function (c) {
        poner(c, "padding", "7px 8px");
      });
    });
    volcar();
    // filas flex que no caben → que bajen a otra línea
    datos.forEach(function (d) {
      if (d.flexFila && d.el.scrollWidth > d.el.clientWidth + 2) poner(d.el, "flex-wrap", "wrap");
    });
    html.querySelectorAll("table").forEach(function (t) {
      var p = t.parentElement;
      if (p && t.getBoundingClientRect().width > p.clientWidth + 2) {
        poner(p, "overflow-x", "auto");
        poner(p, "-webkit-overflow-scrolling", "touch");
      }
    });
    volcar();
    // filas lado a lado donde un bloque con texto quedó muy angosto → apilar
    html.querySelectorAll("*").forEach(function (el) {
      if (el.tagName === "STYLE" || el.closest("svg") || el.children.length < 2) return;
      var cs = getComputedStyle(el);
      if (cs.display.indexOf("flex") < 0 || cs.flexDirection.indexOf("row") !== 0) return;
      var angosto = Array.prototype.some.call(el.children, function (h) {
        var r = h.getBoundingClientRect();
        return r.width > 0 && r.width < 140 && h.textContent.trim().length > 50;
      });
      if (!angosto) return;
      poner(el, "flex-wrap", "wrap");
      Array.prototype.forEach.call(el.children, function (h) {
        if (/(absolute|fixed)/.test(getComputedStyle(h).position)) return;
        poner(h, "flex", "1 1 100%");
        poner(h, "max-width", "100%");
        poner(h, "width", "auto");
      });
    });
    volcar();
    // contenido recortado por un contenedor con overflow:hidden → que ese contenedor se desplace de lado
    var desplazar = [];
    html.querySelectorAll("*").forEach(function (el) {
      if (el.tagName === "STYLE" || el.closest("svg")) return;
      var cs = getComputedStyle(el);
      if (/(absolute|fixed)/.test(cs.position) || cs.display === "none") return;
      var r = el.getBoundingClientRect();
      if (r.width < 2) return;
      for (var p = el.parentElement; p && p !== html.parentElement; p = p.parentElement) {
        var ps = getComputedStyle(p);
        if (/(auto|scroll)/.test(ps.overflowX)) return;
        if (/(hidden|clip)/.test(ps.overflowX)) {
          if (r.right > p.getBoundingClientRect().right + 4 && desplazar.indexOf(p) < 0) desplazar.push(p);
          return;
        }
      }
    });
    desplazar.forEach(function (p) {
      poner(p, "overflow-x", "auto");
      poner(p, "-webkit-overflow-scrolling", "touch");
    });
    // tablas que aún no caben: desplazamiento lateral en el contenedor más cercano que sea más angosto
    html.querySelectorAll("table").forEach(function (t) {
      var tw = t.getBoundingClientRect().width;
      for (var p = t.parentElement; p && p !== html.parentElement; p = p.parentElement) {
        if (p.clientWidth < tw - 2) { poner(p, "overflow-x", "auto"); break; }
      }
    });
    volcar();
    // 3) lo que todavía se salga → reducir la sección completa hasta que quepa
    var ancho = anchoReal(html);
    if (ancho > W + 2) {
      var z = Math.max(0.55, Math.floor((W / ancho) * 100) / 100);
      poner(html, "zoom", String(z));
      volcar();
    }
    return true;
  }

  // Ancho que ocupa de verdad el contenido (ignora lo que ya se desplaza de lado y los adornos recortados)
  function anchoReal(html) {
    var r0 = html.getBoundingClientRect();
    var max = r0.width;
    html.querySelectorAll("*").forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.width < 2 || r.right <= r0.right + 2) return;
      var cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") return;
      for (var p = el.parentElement; p && p !== html; p = p.parentElement) {
        var ps = getComputedStyle(p);
        if (/(auto|scroll)/.test(ps.overflowX)) return;
        if (cs.position === "absolute" && /(hidden|clip)/.test(ps.overflowX)) return;
      }
      max = Math.max(max, r.right - r0.left);
    });
    return max;
  }

  var pendiente = 0;
  function aplicar() {
    pendiente = 0;
    var cont = document.getElementById(CONTENEDOR);
    if (!cont) return;
    var secciones = cont.querySelectorAll(".cms-seccion-html");
    if (!MQ.matches) {
      secciones.forEach(restaurar);
      return;
    }
    secciones.forEach(function (s) {
      if (s.getAttribute("data-cms-adaptada") === String(s.clientWidth)) return;
      restaurar(s);
      if (adaptarSeccion(s)) s.setAttribute("data-cms-adaptada", String(s.clientWidth));
    });
  }
  function programar() {
    if (pendiente) return;
    pendiente = window.requestAnimationFrame ? requestAnimationFrame(aplicar) : setTimeout(aplicar, 16);
  }
  window.adaptarSeccionesCms = aplicar;

  function iniciar() {
    var cont = document.getElementById(CONTENEDOR);
    if (!cont) return;
    new MutationObserver(function (cambios) {
      // solo cuando Strapi pinta secciones nuevas (no por nuestros propios cambios de estilo)
      if (cambios.some(function (c) { return c.type === "childList"; })) programar();
    }).observe(cont, { childList: true });
    if (window.ResizeObserver) new ResizeObserver(programar).observe(cont);
    if (MQ.addEventListener) MQ.addEventListener("change", function () {
      cont.querySelectorAll(".cms-seccion-html").forEach(function (s) { s.removeAttribute("data-cms-adaptada"); });
      programar();
    });
    // imágenes que cargan tarde pueden cambiar el ancho
    window.addEventListener("load", function () {
      cont.querySelectorAll(".cms-seccion-html").forEach(function (s) { s.removeAttribute("data-cms-adaptada"); });
      programar();
    });
    programar();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
