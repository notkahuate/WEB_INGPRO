// Audita en celular las secciones CMS (Strapi) y el resto de la ficha de producto
import { chromium } from "playwright";
import fs from "node:fs";
const B = "http://127.0.0.1:5530";
const OUT = "auditoria-salida";
fs.mkdirSync(OUT + "/secciones", { recursive: true });
const limpia = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
async function txt(u) { const r = await fetch(u); return r.ok ? r.text() : ""; }
// 1) Todas las secciones de Strapi (con su HTML)
const todas = [];
for (let p = 1; p < 40; p++) {
  const j = JSON.parse(await txt(`https://sales.ingprosuppliers.com/api/secciones?populate[producto][fields][0]=item_id&populate[producto][fields][1]=sku&populate[producto][fields][2]=name&pagination[pageSize]=100&pagination[page]=${p}`) || "{}");
  for (const d of j.data || []) { const a = d.attributes || d; const pr = a.producto?.data?.attributes || a.producto || {}; todas.push({ id: d.id, titulo: a.titulo, orden: a.orden, item_id: pr.item_id, sku: pr.sku, nombre: pr.name, informacion: a.informacion || "" }); }
  if (!j.meta || p >= (j.meta.pagination?.pageCount || 1)) break;
}
fs.writeFileSync(OUT + "/secciones.json", JSON.stringify(todas, null, 1));
console.log("secciones:", todas.length);
// 2) URLs de fichas desde el sitemap
let mapa = await txt("https://ingprosuppliers.com/sitemap.xml");
const subs = [...mapa.matchAll(/<loc>([^<]+sitemap[^<]*\.xml)<\/loc>/g)].map((m) => m[1]);
for (const s of subs) mapa += await txt(s);
const urls = [...new Set([...mapa.matchAll(/<loc>https?:\/\/[^/]+(\/producto\/[^<]+)<\/loc>/g)].map((m) => m[1]))];
console.log("fichas en sitemap:", urls.length);
const porProducto = {};
for (const s of todas) { if (!s.sku) continue; (porProducto[s.sku] ||= { sku: s.sku, item_id: s.item_id, nombre: s.nombre, n: 0, html: 0 }).n++; if (/<(div|section|table)/i.test(s.informacion)) porProducto[s.sku].html++; }
const elegidos = Object.values(porProducto).filter((p) => p.sku && p.sku !== "None").map((p) => ({ ...p, url: urls.find((u) => limpia(u.split("/")[3]) === limpia(p.sku)) })).filter((p) => p.url).sort((a, b) => b.html - a.html || b.n - a.n).slice(0, Number(process.env.MAXFICHAS || 10));
fs.writeFileSync(OUT + "/fichas.json", JSON.stringify(elegidos, null, 1));
console.log("fichas a revisar:", elegidos.length);
// 3) Recorrer cada ficha en celular
const informe = [];
const nav = await chromium.launch();
for (const f of elegidos) {
  for (const [tam, w, h] of [["cel390", 390, 844], ["cel360", 360, 780]]) {
    const ctx = await nav.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => { try { localStorage.setItem("ingy-off", "1"); } catch {} });
    await ctx.route("https://sales.ingprosuppliers.com/**", async (r) => { try { const res = await r.fetch(); await r.fulfill({ response: res, headers: { ...res.headers(), "access-control-allow-origin": "*" } }); } catch { await r.abort(); } });
    const pg = await ctx.newPage(); const errores = [];
    pg.on("pageerror", (e) => errores.push(String(e).slice(0, 160)));
    try { await pg.goto(B + f.url, { waitUntil: "networkidle", timeout: 45000 }); } catch (e) { errores.push("goto " + String(e).slice(0, 80)); }
    await pg.waitForTimeout(2000);
    // bajar poco a poco para que carguen las imágenes
    const alto0 = await pg.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < alto0; y += 700) { await pg.evaluate((y) => window.scrollTo(0, y), y); await pg.waitForTimeout(120); }
    await pg.evaluate(() => window.scrollTo(0, 0)); await pg.waitForTimeout(1200);
    const datos = await pg.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const ruta = (el) => { const p = []; for (let e = el; e && e !== document.body && p.length < 5; e = e.parentElement) { let s = e.tagName.toLowerCase(); if (e.id) s += "#" + e.id; else if (e.classList.length) s += "." + [...e.classList].slice(0, 2).join("."); p.unshift(s); } return p.join(" > "); };
      const vis = (el) => { const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 1 && r.height > 1; };
      const tarjetas = [...document.querySelectorAll(".cms-seccion-card")];
      const secc = tarjetas.map((c, i) => {
        const cr = c.getBoundingClientRect(); const prob = [];
        for (const el of c.querySelectorAll("*")) {
          if (!vis(el)) continue; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
          if (r.right > cr.right + 2 || r.left < cr.left - 2) prob.push({ t: "sale", el: ruta(el), ancho: Math.round(r.width), der: Math.round(r.right - cr.right), estilo: (el.getAttribute("style") || "").slice(0, 160) });
          else if (/(hidden|clip)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 4 && el.textContent.trim()) prob.push({ t: "cortado", el: ruta(el), sw: el.scrollWidth, cw: el.clientWidth });
          if (cs.display === "grid") { const cols = cs.gridTemplateColumns.split(" ").filter(Boolean); const mins = cols.map(parseFloat); if (cols.length >= 3 || mins.some((m) => m < 120)) prob.push({ t: "grid-estrecho", el: ruta(el), cols: cs.gridTemplateColumns, estilo: (el.getAttribute("style") || "").slice(0, 160) }); }
          if (cs.display === "flex" && cs.flexWrap === "nowrap" && el.scrollWidth > el.clientWidth + 4) prob.push({ t: "flex-sin-wrap", el: ruta(el), sw: el.scrollWidth, cw: el.clientWidth });
          if (el.childElementCount === 0 && el.textContent.trim().length > 2 && parseFloat(cs.fontSize) < 11.5) prob.push({ t: "texto-chico", el: ruta(el), px: cs.fontSize, texto: el.textContent.trim().slice(0, 40) });
          if (el.childElementCount === 0 && el.textContent.trim().length > 1 && r.width < 60 && r.height > 3 * parseFloat(cs.lineHeight || 16)) prob.push({ t: "columna-angosta", el: ruta(el), ancho: Math.round(r.width), alto: Math.round(r.height) });
          if (el.childElementCount === 0 && el.textContent.trim().length > 2 && parseFloat(cs.fontSize) > 34) prob.push({ t: "texto-gigante", el: ruta(el), px: cs.fontSize, texto: el.textContent.trim().slice(0, 40) });
        }
        const titulo = c.querySelector(".cms-seccion-title")?.textContent.trim().slice(0, 60) || "(sin título)";
        const pad = getComputedStyle(c).paddingLeft;
        return { i, titulo, ancho: Math.round(cr.width), padding: pad, alto: Math.round(cr.height), problemas: prob.slice(0, 30), total: prob.length };
      });
      // resto de la ficha: elementos que se salen de la pantalla aunque estén recortados
      const fuera = [];
      for (const el of document.querySelectorAll(".compras-page-content *")) { if (!vis(el) || el.closest(".cms-seccion-card")) continue; const r = el.getBoundingClientRect(); if (getComputedStyle(el).position === "fixed") continue; if (r.right > vw + 2 || r.left < -2) { let rec = false; for (let p = el.parentElement; p; p = p.parentElement) { if (/(auto|scroll)/.test(getComputedStyle(p).overflowX)) { rec = true; break; } } if (!rec) fuera.push({ el: ruta(el), izq: Math.round(r.left), der: Math.round(r.right) }); } }
      const ext = fuera.filter((a) => !fuera.some((b) => b !== a && a.el.startsWith(b.el + " > ")));
      return { vw, alto: document.documentElement.scrollHeight, secciones: secc, fueraFicha: ext.slice(0, 30), totalFuera: fuera.length };
    });
    const nombre = f.sku.replace(/[^a-z0-9-]/gi, "_");
    if (tam === "cel390") {
      // capturas de cada sección
      const cards = await pg.$$(".cms-seccion-card");
      for (let i = 0; i < cards.length && i < 14; i++) { try { await cards[i].scrollIntoViewIfNeeded(); await pg.waitForTimeout(250); await cards[i].screenshot({ path: `${OUT}/secciones/${nombre}__s${String(i).padStart(2, "0")}.jpg`, type: "jpeg", quality: 60 }); } catch (e) { errores.push("cap " + i); } }
      // ficha completa en tramos
      const alto = datos.alto;
      for (let y = 0, k = 0; y < alto && k < 10; y += 4000, k++) { try { await pg.screenshot({ path: `${OUT}/secciones/${nombre}__pagina${k}.jpg`, type: "jpeg", quality: 50, fullPage: true, clip: { x: 0, y, width: w, height: Math.min(4000, alto - y) } }); } catch (e) { errores.push("pag " + k); } }
    }
    informe.push({ ...f, tam, ...datos, errores });
    console.log(f.sku, tam, "secciones:", datos.secciones.length, "problemas:", datos.secciones.reduce((a, s) => a + s.total, 0), "fueraFicha:", datos.totalFuera);
    await ctx.close();
  }
}
await nav.close();
fs.writeFileSync(OUT + "/informe-secciones.json", JSON.stringify(informe, null, 1));
