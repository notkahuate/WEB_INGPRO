// Prueba visual de INGY con WebGL por software
import { chromium } from "playwright";
import fs from "node:fs";
const OUT = "auditoria-salida/ingy"; fs.mkdirSync(OUT, { recursive: true });
const nav = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--use-gl=angle"] });
const informe = {};
for (const [tam, w, h] of [["pc", 1366, 768], ["cel", 390, 844]]) {
  const ctx = await nav.newContext({ viewport: { width: w, height: h }, isMobile: tam === "cel", hasTouch: tam === "cel" });
  const pg = await ctx.newPage(); const log = [];
  pg.on("console", (m) => { if (/error|warn/i.test(m.type())) log.push(m.type() + ": " + m.text().slice(0, 200)); });
  pg.on("pageerror", (e) => log.push("pageerror: " + String(e).slice(0, 200)));
  await pg.goto("http://127.0.0.1:5530/es", { waitUntil: "load", timeout: 60000 });
  let ok = false;
  try { await pg.waitForFunction(() => window.ingy && window.ingy.acts && Object.keys(window.ingy.acts).length > 0, null, { timeout: 60000 }); ok = true; } catch {}
  await pg.waitForTimeout(7000);
  await pg.screenshot({ path: `${OUT}/${tam}_pagina.jpg`, type: "jpeg", quality: 70 });
  const st = await pg.$("#ingy-stage");
  const clips = ok ? await pg.evaluate(() => Object.keys(window.ingy.acts)) : [];
  if (ok && st && tam === "pc") {
    for (const g of ["Idle", "Wave", "Point_Left", "Point_Right", "Happy", "Thinking", "Celebrate", "Look_Up", "Sleep", "Wake_Up", "Talk"]) {
      await pg.evaluate((g) => window.ingy.gesto(g), g);
      await pg.waitForTimeout(700);
      try { await st.screenshot({ path: `${OUT}/gesto_${g}.png` }); } catch (e) { log.push("cap " + g); }
      await pg.waitForTimeout(1500);
    }
  } else if (st) { try { await st.screenshot({ path: `${OUT}/${tam}_ingy.png` }); } catch {} }
  informe[tam] = { ok, clips: clips.length, log };
  await ctx.close();
}
fs.writeFileSync(`${OUT}/informe.json`, JSON.stringify(informe, null, 1));
console.log(JSON.stringify(informe));
await nav.close();
