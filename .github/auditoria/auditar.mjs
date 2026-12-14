// Recorre páginas en tamaños de celular y tablet: capturas + elementos que se salen de la pantalla
import { chromium } from "playwright";
import fs from "node:fs";
const B = "http://127.0.0.1:5530";
const PAGINAS = [
  ["inicio-es", "/es"], ["inicio-en", "/"],
  ["catalogo", "/pages/productos.html?section=inicio"], ["catalogo-busqueda", "/pages/productos.html?q=fluke"],
  ["busquedas", "/pages/busquedas.html?q=generador"], ["marcas", "/pages/brands.html"],
  ["ficha-grupo-1125", "/producto/cummins/v007ing-d-1/generators"], ["ficha-motor-1598", "/producto/cummins/e005a-cum-gdrive/diesel-engines"],
  ["ficha-baldwin-1605", "/producto/baldwin/e006f-bal-fuel-so/engine-parts-filters"], ["ficha-solar-1607", "/producto/ingpro/d004h-ing-sol/solar-power-kits"],
  ["ficha-en-1125", "/product/cummins/v007ing-d-1/generators"],
  ["configurador-1158", "/pages/opciones.html", { selectedProduct: { item_id: "1158" } }],
  ["carrito", "/pages/carrito.html"], ["login", "/pages/login.html"], ["usuario", "/pages/usuario.html"],
];
const TAMANOS = [["cel360", 360, 780, true], ["cel390", 390, 844, true], ["tablet768", 768, 1024, true], ["tablet1024", 1024, 768, false]];
const soloPaginas = (process.env.PAGINAS || "").split(",").filter(Boolean);
fs.mkdirSync("auditoria-salida/capturas", { recursive: true });
const informe = [];
const navegador = await chromium.launch();
for (const [nombre, ruta, ls] of PAGINAS) {
  if (soloPaginas.length && !soloPaginas.includes(nombre)) continue;
  for (const [tam, w, h, movil] of TAMANOS) {
    const ctx = await navegador.newContext({ viewport: { width: w, height: h }, isMobile: movil, hasTouch: movil, deviceScaleFactor: 1 });
    await ctx.addInitScript((ls) => { try { localStorage.setItem("ingy-off", "1"); if (ls) for (const k in ls) localStorage.setItem(k, JSON.stringify(ls[k])); } catch {} }, ls || null);
    const pg = await ctx.newPage();
    const errores = [];
    pg.on("pageerror", (e) => errores.push(String(e).slice(0, 200)));
    try {
      await pg.goto(B + ruta, { waitUntil: "networkidle", timeout: 45000 });
    } catch (e) { errores.push("goto: " + String(e).slice(0, 120)); }
    await pg.waitForTimeout(2500);
    const datos = await pg.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const recorta = (el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const cs = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(cs.overflowX)) { const r = p.getBoundingClientRect(); if (r.right <= vw + 1) return true; } } return false; };
      const ruta = (el) => { const partes = []; for (let e = el; e && e !== document.body && partes.length < 4; e = e.parentElement) { let s = e.tagName.toLowerCase(); if (e.id) s += "#" + e.id; else if (e.classList.length) s += "." + [...e.classList].slice(0, 2).join("."); partes.unshift(s); } return partes.join(" > "); };
      const fuera = [];
      for (const el of document.querySelectorAll("body *")) {
        const cs = getComputedStyle(el); if (cs.display === "none" || cs.visibility === "hidden" || cs.position === "fixed") continue;
        const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
        if ((r.right > vw + 2 || r.left < -2) && !recorta(el)) fuera.push({ el: ruta(el), izq: Math.round(r.left), der: Math.round(r.right), ancho: Math.round(r.width) });
      }
      // quedarse con los más externos
      const externos = fuera.filter((a) => !fuera.some((b) => b !== a && a.el.startsWith(b.el + " > ") && b.der >= a.der));
      const textoChico = [...document.querySelectorAll("p, li, td, span, a, label, button")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && e.textContent.trim().length > 2 && parseFloat(getComputedStyle(e).fontSize) < 11; }).length;
      return { vw, anchoDoc: document.documentElement.scrollWidth, scrollHorizontal: document.documentElement.scrollWidth > vw + 1, fuera: externos.slice(0, 25), totalFuera: fuera.length, textoChico, alto: document.documentElement.scrollHeight };
    });
    const archivo = `auditoria-salida/capturas/${nombre}__${tam}.jpg`;
    try { await pg.screenshot({ path: archivo, fullPage: true, type: "jpeg", quality: 55, clip: { x: 0, y: 0, width: w, height: Math.min(datos.alto, 9000) } }); } catch (e) { errores.push("captura: " + String(e).slice(0, 100)); }
    informe.push({ pagina: nombre, ruta, tam, ...datos, errores });
    console.log(nombre, tam, "scrollH:", datos.scrollHorizontal, "anchoDoc:", datos.anchoDoc, "fuera:", datos.totalFuera, "errores:", errores.length);
    await ctx.close();
  }
}
await navegador.close();
fs.writeFileSync("auditoria-salida/informe.json", JSON.stringify(informe, null, 2));
