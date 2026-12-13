/* INGY · cargador del asistente animado de INGPRO Suppliers
 * Se incluye en todas las páginas (antes de </body>) junto con el importmap de Three.js.
 * Apagar INGY para todos: cambiar ACTIVO a false y publicar.
 * Apagar/encender solo en tu navegador: abrir cualquier página con ?ingy=0 o ?ingy=1
 */
(function () {
  var ACTIVO = true;
  var VERSION = "20261213a";
  var BASE = "/ingy/";

  try {
    var q = location.search;
    if (/[?&]ingy=0\b/.test(q)) localStorage.setItem("ingy-off", "1");
    if (/[?&]ingy=1\b/.test(q)) localStorage.removeItem("ingy-off");
    if (localStorage.getItem("ingy-off") === "1" && !/[?&]ingy=1\b/.test(q)) return;
  } catch (e) {}
  if (!ACTIVO && !/[?&]ingy=1\b/.test(location.search)) return;
  if (window.__ingyCargado) return;
  window.__ingyCargado = true;

  // Sin WebGL o en ventanas muy pequeñas no se muestra
  function hayWebGL() {
    try { var c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); }
    catch (e) { return false; }
  }
  if (!hayWebGL() || Math.min(window.innerWidth, window.innerHeight) < 320) return;
  if (!("noModule" in HTMLScriptElement.prototype)) return; // navegador sin módulos ES

  window.INGY_CONFIG = Object.assign({ base: BASE, version: VERSION }, window.INGY_CONFIG || {});

  function cargar() {
    var css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = BASE + "ingy.css?v=" + VERSION;
    document.head.appendChild(css);
    var js = document.createElement("script");
    js.type = "module";
    js.src = BASE + "ingy.js?v=" + VERSION;
    document.body.appendChild(js);
  }
  // Después de que la página cargue y el navegador esté libre: no frena la web
  function cuandoLibre() {
    if (window.requestIdleCallback) requestIdleCallback(cargar, { timeout: 3000 });
    else setTimeout(cargar, 1200);
  }
  if (document.readyState === "complete") cuandoLibre();
  else window.addEventListener("load", cuandoLibre, { once: true });
})();
