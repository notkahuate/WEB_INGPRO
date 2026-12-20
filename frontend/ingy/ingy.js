// INGY · asesor virtual animado de INGPRO Suppliers (VISTA LOCAL, no se publica)
// Modelo: INGY_Robot.glb (robot flotante con esqueleto propio: cabeza, brazos, orejas, cola y ojos; 43 clips hechos en Blender). Three.js 0.170.0 por importmap (jsDelivr).
// Los clips usan lados de PANTALLA: Point_Left / Fly_Left = hacia la izquierda de la pantalla.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/* =========================================================================
   Contexto de la página
   ========================================================================= */
const CFG = Object.assign({ base: "/__ingy/", vidaPropia: true, entradaVolando: true }, window.INGY_CONFIG || {});
const BASE = CFG.base;
const WA_NUM = "14842634627";
const CONTACTO = { tel: "+1 (484) 263-4627", mail: "sales@ingprosuppliers.com", dir: "30 N Gould St, Sheridan, WY 82801" };
const ruta = location.pathname;
const EN = (document.documentElement.lang || "").toLowerCase().startsWith("en") || /pages_us|^\/product\/|^\/products|^\/$/.test(ruta);
const t = (es, en) => (EN ? en : es);
const reducido = matchMedia("(prefers-reduced-motion: reduce)").matches;
const movil = () => innerWidth < 768;

const tipoPagina =
  /opciones/i.test(ruta) ? "config" :
  /compras|^\/product\/|^\/producto\//i.test(ruta) ? "ficha" :
  /carrito/i.test(ruta) ? "carrito" :
  /login|usuario/i.test(ruta) ? "cuenta" :
  /productos|subcategorias|filtrado|brands|busqueda|opciones|^\/products|^\/productos/i.test(ruta) ? "catalogo" : "inicio";

const URLS = {
  categorias: EN ? "/pages_us/productos_us.html?section=inicio" : "/pages/productos.html?section=inicio",
  buscar: (q) => (EN ? "/pages_us/productos_us.html?q=" : "/pages/productos.html?q=") + encodeURIComponent(q),
  carrito: EN ? "/pages_us/carrito_us.html" : "/pages/carrito.html",
};

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
  sget(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
  sset(k, v) { try { sessionStorage.setItem(k, v); } catch {} },
};
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/* =========================================================================
   DOM
   ========================================================================= */
const ICON_ENVIAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z"/></svg>';
const root = document.createElement("div");
root.id = "ingy-root";
root.className = "ingy-cargando";
root.innerHTML = `
  <div id="ingy-tip" role="status" aria-live="polite">
    <button type="button" class="ingy-x" aria-label="${t("Cerrar", "Close")}">×</button>
    <div id="ingy-tip-txt"></div>
    <div id="ingy-tip-acc"></div>
  </div>
  <button type="button" id="ingy-min" title="${t("Ocultar a INGY", "Hide INGY")}" aria-label="${t("Ocultar a INGY", "Hide INGY")}">–</button>
  <div id="ingy-stage" tabindex="0" role="button" aria-label="${t("INGY, asesor virtual de INGPRO. Abrir chat", "INGY, INGPRO virtual advisor. Open chat")}"></div>
  <button type="button" id="ingy-dock" aria-label="${t("Mostrar a INGY", "Show INGY")}" title="INGY"></button>`;

const panel = document.createElement("section");
panel.id = "ingy-panel";
panel.setAttribute("aria-label", t("Chat con INGY", "Chat with INGY"));
panel.innerHTML = `
  <header>
    <span class="ingy-avatar" aria-hidden="true"></span>
    <div><strong>INGY</strong><small><i></i>${t("Asesor virtual · INGPRO Suppliers", "Virtual advisor · INGPRO Suppliers")}</small></div>
    <button type="button" class="ingy-x" data-accion="cerrar" aria-label="${t("Cerrar chat", "Close chat")}">×</button>
  </header>
  <div id="ingy-msgs" aria-live="polite"></div>
  <form id="ingy-form" autocomplete="off">
    <input id="ingy-input" type="text" maxlength="160" placeholder="${t("Escribe qué necesitas: equipo, marca o SKU…", "Tell me what you need: product, brand or SKU…")}" aria-label="${t("Mensaje para INGY", "Message for INGY")}">
    <button type="submit" aria-label="${t("Enviar", "Send")}">${ICON_ENVIAR}</button>
  </form>
  <footer>${t("¿Prefieres una persona?", "Prefer a person?")}
    <a href="#" data-accion="humano">${t("Hablar con un asesor", "Talk to an advisor")}</a></footer>`;

const foco = document.createElement("div"); // resaltado durante el tour
foco.id = "ingy-foco";
document.body.append(root, panel, foco);

const $ = (s, el = document) => el.querySelector(s);
const stage = $("#ingy-stage", root), tip = $("#ingy-tip", root), tipTxt = $("#ingy-tip-txt", root), tipAcc = $("#ingy-tip-acc", root);
const msgs = $("#ingy-msgs", panel), form = $("#ingy-form", panel), input = $("#ingy-input", panel);

/* =========================================================================
   Three.js: escena, clips, expresiones, mirada
   ========================================================================= */
let renderer, scene, camera, mixer, modelo, head;
// Huesos que además reciben movimiento en vivo (mirada e inercia del vuelo) encima del clip
const HUESOS = ["Cuerpo", "Head", "Cola", "Brazo_I", "Brazo_D", "Antena_I", "Antena_D"], huesos = {};
let ojos = null;
const acts = {}, caras = new Map(), matOjos = new Set(), matEnergia = new Set();
let ANIM = {};
let actual = null, turno = 0, ocupado = false, dormido = false, visible = true;
let caraForzada = "", caraHasta = 0, energia = 0; // 0 normal · 1 pensando
const clock = new THREE.Clock();
let pos = { x: 0, y: 0 }; // desplazamiento de INGY en la página (px)

async function iniciar3D() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 768 ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  stage.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const sala = new RoomEnvironment();
  scene.environment = pmrem.fromScene(sala, 0.05).texture;
  sala.dispose(); pmrem.dispose();
  const key = new THREE.DirectionalLight(0xffffff, 1.2); key.position.set(2, 3, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0x5ab0ff, 1.3); rim.position.set(-3, 2, -3); scene.add(rim);
  camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100);

  const [gltf, anim] = await Promise.all([
    new GLTFLoader().loadAsync(BASE + (CFG.modelo || "INGY_Robot.glb") + (CFG.version ? "?v=" + CFG.version : "")),
    fetch(BASE + "animations.json" + (CFG.version ? "?v=" + CFG.version : "")).then((r) => r.json()).catch(() => ({})),
  ]);
  ANIM = anim;
  const clips = gltf.animations;
  modelo = gltf.scene;
  head = modelo.getObjectByName("Head");
  scene.add(modelo);
  ojos = modelo.getObjectByName("Ojos") || null;
  for (const n of HUESOS) { const b = modelo.getObjectByName(n); if (b) { huesos[n] = b; b.userData.q = b.quaternion.clone(); } }
  modelo.traverse((o) => {
    if (o.name.startsWith("Expr_")) { o.userData.escala = o.scale.x; caras.set(o.name.slice(5), o); }
    if (!o.isMesh) return;
    o.frustumCulled = false; // los saltos y las piezas sueltas no deben recortar el modelo
    for (const m of [o.material].flat()) {
      if (m.name === "Ojos digitales") matOjos.add(m);
      if (m.name === "Núcleo de energía" || m.name === "Anillos magnéticos") { m.userData.base = m.emissiveIntensity; matEnergia.add(m); }
    }
  });
  for (const m of matOjos) m.userData.color = m.emissive.clone();

  mixer = new THREE.AnimationMixer(modelo);
  for (const c of clips) acts[c.name] = mixer.clipAction(c);
  // Las caras son formas de los ojos, no clips de esqueleto: se listan igual en la galería
  const idle = clips.find((c) => c.name === "Idle");
  if (idle) for (const n of Object.keys(ANIM)) if (!acts[n] && n.startsWith("Expression_")) { const c = idle.clone(); c.name = n; acts[n] = mixer.clipAction(c); }

  // Encuadre con la pose de reposo
  acts.Idle?.play(); mixer.update(0);
  const caja = new THREE.Box3().setFromObject(modelo);
  const tam = caja.getSize(new THREE.Vector3()), centro = caja.getCenter(new THREE.Vector3());
  const alto = Math.max(tam.y, tam.x * 0.95) * 1.38;
  const dist = alto / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  camera.position.set(centro.x, centro.y + tam.y * 0.1, centro.z + dist);
  camera.lookAt(centro.x, centro.y + tam.y * 0.03, centro.z);
  camera.near = dist / 50; camera.far = dist * 10; camera.updateProjectionMatrix();
  acts.Idle?.stop();

  ajustarTamano();
  new ResizeObserver(ajustarTamano).observe(stage);
  renderer.setAnimationLoop(dibujar);
}
function ajustarTamano() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h || !renderer) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}

// Mirada: sigue al puntero o a un elemento (tarjeta, destino del tour)
const mira = { x: 0, y: 0, tx: 0, ty: 0, peso: 1, objetivo: null };
const qMira = new THREE.Quaternion(), eMira = new THREE.Euler();
const CLIPS_SIN_MIRADA = /^(Look_|Rotate_360|Spin|Disassemble|Assemble|Transform|Sleep|Power_Off|Point_|Goodbye|Celebrate|Magnetic_Orbit|Fly|Takeoff|Landing)/;
function mirarA(x, y) {
  const r = stage.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height * 0.35;
  mira.tx = THREE.MathUtils.clamp((x - cx) / (innerWidth * 0.45), -1, 1);
  mira.ty = THREE.MathUtils.clamp((y - cy) / (innerHeight * 0.55), -1, 1);
}
addEventListener("pointermove", (e) => { if (!mira.objetivo) mirarA(e.clientX, e.clientY); actividad(); }, { passive: true });

let acumulado = 0;
function dibujar() {
  if (!visible) return;
  // En celulares dibuja a 30 cuadros por segundo para cuidar la batería
  acumulado += clock.getDelta();
  if (acumulado < (innerWidth < 768 ? 1 / 30 : 1 / 61)) return;
  const dt = Math.min(acumulado, 0.05), ahora = performance.now();
  acumulado = 0;
  // Se quita lo añadido en vivo en el cuadro anterior antes de que el clip mueva los huesos
  for (const n in huesos) huesos[n].quaternion.copy(huesos[n].userData.q);
  mixer.update(dt);
  for (const n in huesos) huesos[n].userData.q.copy(huesos[n].quaternion);

  if (ojos) animarCara(dt, ahora);
  else { // modelos anteriores: la cara va dentro de los clips
    if (caraForzada && ahora < caraHasta) for (const [n, g] of caras) g.scale.setScalar(n === caraForzada ? 1 : 0.00001);
    else if (caraForzada) { caraForzada = ""; for (const g of caras.values()) g.scale.setScalar(g.userData.escala ?? 1); }
  }

  // Energía: anillos y núcleo laten cuando INGY "piensa"
  for (const m of matEnergia) m.emissiveIntensity = m.userData.base * (1 + 0.18 * Math.sin(ahora / 900) + energia * (0.9 + 0.6 * Math.sin(ahora / 120)));

  // Mirada
  if (mira.objetivo) { const r = rectDe(mira.objetivo); mirarA(r.left + r.width / 2, r.top + r.height / 2); }
  const nombre = actual?.getClip().name || "";
  const pesoObj = dormido || CLIPS_SIN_MIRADA.test(nombre) ? 0 : 1;
  mira.peso += (pesoObj - mira.peso) * Math.min(1, dt * 4);
  mira.x += (mira.tx - mira.x) * Math.min(1, dt * 6);
  mira.y += (mira.ty - mira.y) * Math.min(1, dt * 6);
  if (head && mira.peso > 0.001) head.quaternion.multiply(qMira.setFromEuler(eMira.set(mira.y * 0.3 * mira.peso, mira.x * 0.5 * mira.peso, 0, "YXZ")));
  if (ojos) ojos.rotation.set(mira.y * 0.07 * mira.peso, mira.x * 0.1 * mira.peso, 0);
  inercia(dt);

  renderer.render(scene, camera);
}
/* ---------- Cara: los ojos cambian de forma cerrándose y abriéndose, como un parpadeo ---------- */
const CARA_CLIP = { Wave: "Happy", Welcome: "Happy", Goodbye: "Happy", Happy: "Happy", Thumbs_Up: "Wink", Celebrate: "Excited", Thinking: "Thinking",
  Analyze: "Analyzing", Scan: "Analyzing", Curious: "Confused", Confused: "Confused", Alert: "Surprised", Takeoff: "Neutral", Fly_Fast: "Alert",
  Disassemble: "Surprised", Energy_Charge: "Alert", Talk: "Talking" };
function caraDelClip() {
  if (dormido) return "Sleeping";
  const n = actual?.getClip().name || "", s = actual?.time || 0;
  if (n === "Sleep" || n === "Power_Off") return s < 0.6 ? "Neutral" : s < 1.2 ? "Analyzing" : "Sleeping";
  if (n === "Wake_Up") return s < 0.55 ? "Sleeping" : s < 1.2 ? "Surprised" : "Neutral";
  if (n === "Power_On") return s < 0.6 ? "Sleeping" : "Neutral";
  return CARA_CLIP[n] || "Neutral";
}
let caraVista = "Neutral", parpado = 1, velParpado = 0, cerrando = false, proxParpadeo = 0;
function animarCara(dt, ahora) {
  if (caraForzada && ahora >= caraHasta) caraForzada = "";
  let quiere = caraForzada || caraDelClip();
  if (!caras.has(quiere)) quiere = "Neutral";
  const cerrados = caraVista === "Sleeping" || caraVista === "Happy" || caraVista === "Excited";
  if (!proxParpadeo) proxParpadeo = ahora + 2500;
  if (quiere !== caraVista) cerrando = true;
  else if (ahora > proxParpadeo) { if (!cerrados) cerrando = true; proxParpadeo = ahora + (Math.random() < 0.18 ? 260 : 2200 + Math.random() * 3600); }
  if (cerrando) {
    parpado -= dt * 15; velParpado = 0;
    if (parpado <= 0.06) { parpado = 0.06; cerrando = false; caraVista = quiere; }
  } else { // se abre con un pequeño rebote
    const pasos = Math.max(1, Math.ceil(dt / 0.008)), h = dt / pasos; // pasos cortos: estable también a pocos cuadros por segundo
    for (let i = 0; i < pasos; i++) { velParpado += ((1 - parpado) * 620 - velParpado * 30) * h; parpado += velParpado * h; }
    parpado = Math.min(1.15, Math.max(0.04, parpado));
  }
  for (const [n, g] of caras) g.visible = n === caraVista;
  const g = caras.get(caraVista), habla = caraVista === "Talking" ? 1 - 0.1 * Math.abs(Math.sin(ahora / 95)) : 1;
  g.scale.set(1 + (1 - Math.min(1, parpado)) * 0.1, Math.max(0.04, parpado) * habla, 1);
}

/* ---------- Inercia: al volar por la página, cuerpo, brazos, orejas y cola se quedan atrás y rebotan ---------- */
const lag = { x: 0, y: 0, vx: 0, vy: 0 }, qIn = new THREE.Quaternion(), EJE_Z = new THREE.Vector3(0, 0, 1);
const girarZ = (n, a) => { if (huesos[n]) huesos[n].quaternion.premultiply(qIn.setFromAxisAngle(EJE_Z, a)); };
function inercia(dt) {
  const H = stage.clientHeight || 160, px = pos.x / H, py = pos.y / H, pasos = Math.max(1, Math.ceil(dt / 0.008)), h = dt / pasos;
  for (let i = 0; i < pasos; i++) {
    lag.vx += ((px - lag.x) * 110 - lag.vx * 9) * h; lag.x += lag.vx * h;
    lag.vy += ((py - lag.y) * 110 - lag.vy * 9) * h; lag.y += lag.vy * h;
  }
  if (reducido) { lag.x = px; lag.y = py; lag.vx = lag.vy = 0; return; }
  const dx = Math.tanh((lag.x - px) * 1.6), dy = Math.tanh((lag.y - py) * 1.6);
  if (Math.abs(dx) + Math.abs(dy) < 0.0005) return;
  girarZ("Cuerpo", dx * 0.16); girarZ("Head", -dx * 0.1); girarZ("Cola", dx * 0.35);
  girarZ("Brazo_D", dx * 0.3 - dy * 0.45); girarZ("Brazo_I", dx * 0.3 + dy * 0.45);
  girarZ("Antena_D", -dx * 0.45); girarZ("Antena_I", -dx * 0.45);
}
document.addEventListener("visibilitychange", () => { visible = !document.hidden && !root.classList.contains("ingy-minimizado"); clock.getDelta(); });

function cara(nombre, ms = 2500) { if (caras.has(nombre)) { caraForzada = nombre; caraHasta = performance.now() + ms; } }
function colorOjos(hex) { for (const m of matOjos) { if (hex) { m.emissive.set(hex); m.color.set(hex); } else { m.emissive.copy(m.userData.color); m.color.copy(m.userData.color); } } }

/* ---------- Animaciones ---------- */
function reproducir(nombre, { bucle } = {}) {
  const a = acts[nombre];
  if (!a) return Promise.resolve(false);
  const once = bucle === undefined ? !ANIM[nombre]?.loop : !bucle;
  if (!once && actual === a && a.isRunning()) return Promise.resolve(true); // ya está en ese bucle: sin saltos
  a.reset();
  a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
  a.clampWhenFinished = true;
  a.setEffectiveTimeScale(1).setEffectiveWeight(1).play();
  if (actual && actual !== a) a.crossFadeFrom(actual, 0.3, false);
  actual = a;
  if (!once) return Promise.resolve(true);
  return new Promise((res) => {
    let hecho = false;
    const listo = (v) => { if (hecho) return; hecho = true; mixer.removeEventListener("finished", fin); res(v); };
    const fin = (e) => { if (e.action === a) listo(true); };
    mixer.addEventListener("finished", fin);
    // Respaldo: si otra animación lo interrumpe o la pestaña está oculta, la secuencia no se queda colgada
    setTimeout(() => listo(false), (a.getClip().duration + 0.8) * 1000);
  });
}
const baseLoop = () => (enTour || enVuelo ? "Hover" : reducido ? "Idle" : Math.random() < 0.65 ? "Hover" : "Idle");
function reposo() { ocupado = false; return mixer && reproducir(baseLoop(), { bucle: true }); }
async function gesto(...nombres) {
  if (!mixer) return;
  if (dormido) { dormido = false; nombres.unshift("Wake_Up"); }
  const mio = ++turno; ocupado = true;
  for (const n of nombres) { await reproducir(n, { bucle: false }); if (mio !== turno) return; }
  reposo();
}
function bucle(nombre) { if (!mixer) return; ++turno; ocupado = true; dormido = false; reproducir(nombre, { bucle: true }); }
function parpadeoAuto() {
  setTimeout(() => {
    const n = actual?.getClip().name;
    if (mixer && !ojos && !ocupado && !dormido && !caraForzada && (n === "Idle" || n === "Hover") && acts.Blink) {
      const b = acts.Blink; b.reset(); b.setLoop(THREE.LoopOnce, 1); b.clampWhenFinished = false; b.setEffectiveWeight(1).play();
    }
    parpadeoAuto();
  }, 2500 + Math.random() * 3500);
}
// Hablar durante un rato proporcional al texto
let timerHabla = null;
function hablar(texto) {
  if (reducido || !mixer) return;
  clearTimeout(timerHabla);
  if (!ocupado || actual?.getClip().name === "Talk") bucle("Talk");
  timerHabla = setTimeout(() => { if (actual?.getClip().name === "Talk") reposo(); }, Math.min(3800, 600 + texto.length * 32));
}

/* =========================================================================
   Globo corto (avisos proactivos)
   ========================================================================= */
let tokenTip = 0, timerTip = null;
tip.addEventListener("mouseenter", () => clearTimeout(timerTip));
tip.addEventListener("mouseleave", () => programarTip(4000));
$(".ingy-x", tip).addEventListener("click", (e) => { e.stopPropagation(); ocultarTip(); });
function programarTip(ms) { clearTimeout(timerTip); if (ms) timerTip = setTimeout(ocultarTip, ms); }
function ocultarTip() { tokenTip++; tip.classList.remove("visible"); clearTimeout(timerTip); }
async function avisar(html, botones = [], { antes, despues, ms = 9000, hablando = true, ancho = false } = {}) {
  if (panelAbierto() && !enTour && !guia) return; // en el chat ya habla en el panel
  const mio = ++tokenTip;
  tip.classList.toggle("ancho", ancho);
  tipTxt.innerHTML = ""; tipAcc.innerHTML = "";
  tip.classList.add("visible"); clearTimeout(timerTip);
  colocarTip();
  if (antes) { gesto(antes); await esperar(450); }
  if (mio !== tokenTip) return;
  const plano = html.replace(/<[^>]+>/g, "");
  if (!reducido && plano.length < 200) {
    if (!antes && hablando) hablar(plano);
    const span = document.createElement("span"); span.className = "ingy-escribiendo"; tipTxt.appendChild(span);
    for (let i = 1; i <= plano.length; i++) { if (mio !== tokenTip) return; span.textContent = plano.slice(0, i); await esperar(/[.?!]/.test(plano[i - 1]) ? 110 : 15); }
  }
  if (mio !== tokenTip) return;
  tipTxt.innerHTML = html;
  for (const b of botones) tipAcc.appendChild(boton(b));
  if (despues) gesto(despues);
  programarTip(botones.length ? ms + 6000 : ms);
}
function boton({ txt, href, accion, principal, nueva, q }) {
  const el = document.createElement(href ? "a" : "button");
  el.innerHTML = txt;
  if (principal) el.className = "ingy-principal";
  if (href) { el.href = href; if (nueva) { el.target = "_blank"; el.rel = "noopener"; } } else el.type = "button";
  el.addEventListener("click", (e) => { e.stopPropagation(); if (q) { abrirPanel(true); preguntar(q); } else accion?.(e); if (!href) ocultarTip(); });
  return el;
}
function colocarTip() {
  const r = stage.getBoundingClientRect();
  root.classList.toggle("ingy-izq", r.left + r.width / 2 > innerWidth * 0.55);
  root.classList.toggle("ingy-abajo", r.top < 190);
}

/* =========================================================================
   Catálogo y búsqueda (v2): índice, sinónimos, corrección de errores,
   marcas recomendadas y contexto de conversación
   ========================================================================= */
let catalogo = null, indice = null;
const CAT_KEY = "ingy-cat-v2", CAT_TTL = 30 * 60 * 1000;
const CAMPOS = ["item_id", "name", "brand", "cf_marca", "sku", "categoria", "cf_categoria", "cf_category", "cf_item", "origen", "imagen_url", "image_url", "imagenes_url", "image_name", "status"];
function cargarCatalogo() {
  if (catalogo) return catalogo;
  catalogo = (async () => {
    try { // caché de la sesión: no se descarga en cada página
      const c = JSON.parse(store.sget(CAT_KEY) || "null");
      if (c && Date.now() - c.t < CAT_TTL && Array.isArray(c.d) && c.d.length) return prepararCatalogo(c.d);
    } catch {}
    for (const url of ["/api/products", "https://ingprosuppliers.com/api/products"]) {
      try {
        const r = await fetch(url); if (!r.ok) continue;
        const d = await r.json(); const l = Array.isArray(d) ? d : d.products || d.data || [];
        if (!l.length) continue;
        const compacto = l.filter((p) => p && p.name && String(p.status || "active") !== "inactive")
          .map((p) => Object.fromEntries(CAMPOS.filter((k) => p[k] != null && p[k] !== "" && p[k] !== "null").map((k) => [k, p[k]])));
        try { store.sset(CAT_KEY, JSON.stringify({ t: Date.now(), d: compacto })); } catch {}
        return prepararCatalogo(compacto);
      } catch {}
    }
    catalogo = null; // reintentar la próxima vez
    return [];
  })();
  return catalogo;
}
const norm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/[®™©"”“]/g, "").replace(/[-_/|,;:()[\]]/g, " ").replace(/[^a-z0-9.+ ]/g, " ").replace(/\s+/g, " ").trim();
const limpiarCat = (c) => String(c || "").replace(/\s*[-–—|]\s*[A-Za-z]{1,3}\d{2,5}[A-Za-z]{0,2}\s*$/, "").trim();
const vacio = (v) => !v || v === "null" || v === "undefined";
// Singular simple (español/inglés): bombas→bomba, filtros→filtro, generadores→generador, batteries→battery
const raiz = (w) => w.length > 4 && /[^aeiou]es$/.test(w) ? w.slice(0, -2) : w.length > 4 && /ies$/.test(w) ? w.slice(0, -3) + "y" : w.length > 3 && /s$/.test(w) && !/ss$/.test(w) ? w.slice(0, -1) : w;

function indexar(p) {
  const marca = vacio(p.cf_marca) ? (vacio(p.brand) ? "" : p.brand) : p.cf_marca;
  const cat = limpiarCat(vacio(p.categoria) ? "" : p.categoria);
  const nombre = norm(p.name);
  const catTxt = norm([cat, p.cf_categoria, p.cf_category, p.cf_item].filter((x) => !vacio(x)).join(" "));
  const palabras = new Set((nombre + " " + catTxt).split(" ").filter((w) => w.length > 1).map(raiz));
  return {
    p, marca: String(marca).trim(), cat, origen: vacio(p.origen) ? "" : String(p.origen).trim(),
    n: { nombre: " " + nombre + " ", marca: norm(marca), sku: norm(vacio(p.sku) ? "" : p.sku), skuJ: norm(vacio(p.sku) ? "" : p.sku).replace(/ /g, ""), id: norm(p.item_id), cat: " " + catTxt + " ", palabras },
  };
}
function prepararCatalogo(lista) {
  const items = lista.map(indexar);
  const vocab = new Map(); // palabra → veces (para corregir errores de escritura)
  const marcas = new Map(); // marca normalizada → nombre visible
  for (const i of items) {
    for (const w of i.n.palabras) if (w.length > 3) vocab.set(w, (vocab.get(w) || 0) + 1);
    if (i.n.marca) marcas.set(i.n.marca, i.marca);
  }
  indice = { items, vocab, marcas, marcasOrden: [...marcas.keys()].sort((a, b) => b.length - a.length) };
  return items;
}

// Sinónimos español ↔ inglés de términos industriales frecuentes
const SINONIMOS = [
  ["multimetro", "multimeter", "tester digital", "polimetro", "multimetros"], ["pinza amperimetrica", "pinza voltiamperimetrica", "pinza", "amperimetro", "clamp meter", "clamp"],
  ["camara termica", "camara termografica", "termografica", "termografia", "thermal imaging", "thermal camera", "infrared camera", "termografo", "thermal", "infrarroja"],
  ["planta electrica", "planta de luz", "generador", "grupo electrogeno", "grupo generador", "generator", "genset", "generator set"], ["motor", "engine"],
  ["bomba", "pump"], ["filtro", "filter"], ["soldadora", "motosoldador", "soldar", "soldadura", "welding", "welder"], ["ventilador", "extractor", "fan", "ventilator"],
  ["alternador", "alternator"], ["controlador", "modulo de control", "controller", "control module", "tablero de control", "panel de control"], ["bateria", "battery"],
  ["transmisor de presion", "pressure transmitter"], ["transmisor de nivel", "level transmitter"], ["manometro", "pressure gauge", "gauge"],
  ["caudalimetro", "flujometro", "medidor de flujo", "medidor de caudal", "flow meter", "flowmeter"],
  ["detector de gas", "detector de gases", "gas detector", "monitor de gas"], ["hidrolavadora", "lavadora a presion", "pressure washer", "high pressure cleaner"],
  ["ponchadora", "crimpadora", "crimping", "crimp", "engarzadora", "prensa terminal"], ["dinamometro", "dynamometer", "pull tester"], ["banco de carga", "load bank"],
  ["panel solar", "modulo solar", "modulo fotovoltaico", "fotovoltaico", "solar panel", "pv module"], ["solar"], ["inversor", "inverter"],
  ["luminaria", "lampara", "iluminacion", "lighting", "luminaire", "reflector", "floodlight", "farola"], ["taladro", "drill"], ["cortadora", "cutting machine", "cutter"],
  ["dobladora", "bending", "bender"], ["arco electrico", "arc flash"], ["celular", "smartphone", "telefono"], ["valvula", "valve"], ["manguera", "hose"],
  ["llave", "wrench"], ["detector de voltaje", "voltage detector", "detector de tension"], ["vibracion", "vibration", "analizador de vibraciones"], ["alineador", "alignment", "alineacion"],
  ["compresor", "compressor"], ["torre de iluminacion", "light tower"], ["seguridad", "safety", "hse", "epp"], ["sensor", "sensors"],
  ["medidor", "meter"], ["herramienta", "tool", "tools"], ["hidraulico", "hydraulic", "hidraulica"], ["repuesto", "spare part", "parts", "partes"],
  ["mandrinadora", "line boring", "boring bar"], ["calibrador", "calibrator"], ["megger", "megohmetro", "medidor de aislamiento", "insulation tester"],
  ["telurometro", "earth tester", "medidor de tierra", "resistencia de tierra"], ["osciloscopio", "oscilloscope"], ["analizador de redes", "power analyzer", "power quality", "calidad de energia"],
  ["gato hidraulico", "jack", "cilindro hidraulico", "cylinder"], ["termometro", "thermometer", "pirometro"], ["anemometro", "anemometer"], ["dron", "drone"],
];
const STOP = new Set(("busco buscar buscando necesito quiero quisiera tienen tienes tiene venden vende hay me un una unos unas de del el la los las con para por que y o en mi " +
  "algo sobre equipo equipos producto productos favor porfa porfavor gracias hola please i need want looking look for a an the of to some do you have sell any is are my with " +
  "precio precios cuanto cuesta vale cotizar cotizacion price prices quote cost how much recomienda recomiendame recomendacion mejor bueno buena cual cuales muestrame dame ver " +
  "recommend best good which show me marca marcas brand brands tipo tipos modelo modelos opciones options tienen hay").split(" "));

// Distancia de edición con transposición (máx. 2) para corregir errores de escritura
function distancia(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let minFila = max + 1;
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      minFila = Math.min(minFila, d[i][j]);
    }
    if (minFila > max) return max + 1;
  }
  return d[a.length][b.length];
}
function corregir(w) {
  if (!indice || w.length < 4 || /\d/.test(w) || indice.vocab.has(w)) return w;
  const max = w.length >= 7 ? 2 : 1;
  let mejor = w, mejorD = max + 1, mejorN = 0;
  for (const [v, n] of indice.vocab) {
    if (Math.abs(v.length - w.length) > max || v[0] !== w[0] && max === 1) continue;
    const dd = distancia(w, v, max);
    if (dd < mejorD || (dd === mejorD && n > mejorN)) { mejor = v; mejorD = dd; mejorN = n; }
  }
  return mejorD <= max ? mejor : w;
}

function interpretar(texto) {
  let q = " " + norm(texto) + " ";
  const conceptos = [], correcciones = [];
  let marca = null;
  // 1) Marca (también de varias palabras: "deep sea", "leroy somer")
  if (indice) for (const m of indice.marcasOrden) {
    if (m.length > 1 && q.includes(" " + m + " ")) { marca = m; q = q.split(" " + m + " ").join(" "); break; }
  }
  // 2) Corrige errores de escritura palabra por palabra (no toca códigos con números)
  q = " " + q.trim().split(" ").map((w) => { const c = STOP.has(w) ? w : corregir(raiz(w)); if (c !== raiz(w) && c !== w) correcciones.push([w, c]); return c; }).join(" ") + " ";
  if (!marca && indice) for (const m of indice.marcasOrden) { if (m.length > 2 && q.includes(" " + m + " ")) { marca = m; q = q.split(" " + m + " ").join(" "); break; } }
  // 3) Conceptos con sinónimos
  for (const g of SINONIMOS) {
    const hit = g.find((w) => q.includes(" " + w + " ") || q.includes(" " + raiz(w) + " "));
    if (hit) { conceptos.push(g); for (const w of g) { q = q.split(" " + w + " ").join(" "); q = q.split(" " + raiz(w) + " ").join(" "); } }
  }
  const palabras = q.split(" ").filter((w) => w.length > 1 && !STOP.has(w));
  return { conceptos, palabras, marca, correcciones };
}
function puntuar(item, { conceptos, palabras, marca }) {
  if (marca && item.n.marca !== marca && !item.n.marca.includes(marca)) return 0;
  let s = marca ? 6 : 0, ok = 0;
  const total = conceptos.length + palabras.length;
  const enNombre = (w) => item.n.nombre.includes(" " + w);
  for (const g of conceptos) {
    let m = 0;
    for (const w of g) {
      const r = raiz(w);
      if (enNombre(w) || enNombre(r)) m = Math.max(m, 3.2);
      else if (item.n.cat.includes(" " + w) || item.n.cat.includes(" " + r)) m = Math.max(m, 2.6);
      else if (w.length > 4 && item.n.nombre.includes(r)) m = Math.max(m, 1.4);
    }
    if (m) { ok++; s += m; }
  }
  for (const w of palabras) {
    let m = 0;
    if (item.n.skuJ && (item.n.skuJ === w.replace(/ /g, ""))) m = 12;
    else if (item.n.id === w) m = 12;
    else if (/\d/.test(w) && item.n.nombre.includes(w)) m = 6; // modelo: 789, 3051c, 6bta5.9
    else if (item.n.sku.includes(w) && w.length > 2) m = 4;
    else if (item.n.marca === w) m = 5;
    else if (enNombre(w)) m = 3;
    else if (item.n.palabras.has(raiz(w))) m = 2.6;
    else if (w.length > 3 && item.n.nombre.includes(w)) m = 1.8;
    else if (w.length > 3 && item.n.cat.includes(w)) m = 1.4;
    if (m) { ok++; s += m; }
  }
  if (!total) return marca ? s + (vacio(item.p.imagen_url) ? 0 : 0.3) : 0;
  if (ok < Math.max(1, Math.ceil(total * 0.6))) return 0;
  return s + ok * 2 + (ok === total ? 3 : 0) + (vacio(item.p.imagen_url) && vacio(item.p.imagenes_url) ? 0 : 0.4);
}
async function buscar(texto) {
  const lista = await cargarCatalogo();
  const exacto = norm(texto).replace(/ /g, "");
  const directos = lista.filter((i) => (i.n.skuJ && i.n.skuJ === exacto) || i.n.id === exacto);
  if (directos.length) return { res: directos, consulta: interpretar(texto), marcas: resumenMarcas(directos) };
  const consulta = interpretar(texto);
  const res = lista.map((i) => ({ i, s: puntuar(i, consulta) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.i);
  return { res, consulta, marcas: resumenMarcas(res) };
}
// Marcas presentes en los resultados: cuántos modelos y de qué país
function resumenMarcas(res) {
  const m = new Map();
  for (const i of res) {
    const k = i.marca || "INGPRO";
    const e = m.get(k) || { marca: k, n: 0, paises: new Map(), items: [] };
    e.n++; e.items.push(i);
    if (i.origen) e.paises.set(i.origen, (e.paises.get(i.origen) || 0) + 1);
    m.set(k, e);
  }
  return [...m.values()].map((e) => ({ ...e, pais: [...e.paises.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "" })).sort((a, b) => b.n - a.n);
}
// Muestra variedad: alterna marcas en las primeras tarjetas
function variados(res, n, conMarca) {
  if (conMarca || res.length <= n) return res.slice(0, n);
  const porMarca = new Map();
  for (const i of res.slice(0, 40)) { const k = i.marca || "INGPRO"; if (!porMarca.has(k)) porMarca.set(k, []); porMarca.get(k).push(i); }
  const out = [], colas = [...porMarca.values()];
  while (out.length < n && colas.some((c) => c.length)) for (const c of colas) { if (c.length && out.length < n) out.push(c.shift()); }
  return out;
}

// Enlaces y miniaturas (mismo formato que la web)
const slug = (v) => String(v || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
function urlProducto(p) {
  const brand = slug(p.brand || p.cf_marca || p.marca) || "marca";
  let modelRaw = String(p.modelo || p.model || p.cf_modelo || "").trim();
  if (!modelRaw) {
    const cleaned = String(p.name || "").replace(/[™®©]/g, " ").replace(/\s+/g, " ").trim();
    const m = cleaned.match(/\b(\d{1,4}(?:-[A-Za-z][A-Za-z0-9]{0,9}){1,4})\b/) || cleaned.match(/\b([A-Za-z]{1,8}-?\d{2,6}[A-Za-z0-9-]{0,16})\b/) || cleaned.match(/\b(\d{3,6}[A-Za-z]{1,6}\d{0,4}[A-Za-z0-9-]{0,12})\b/);
    modelRaw = (m && m[1]) || cleaned.split(/[\s,/|]+/).map((x) => x.replace(/[^A-Za-z0-9-]/g, "")).find((x) => /[A-Za-z]/.test(x) && /\d/.test(x) && x.length >= 3 && x.length <= 28) || "";
  }
  if (!modelRaw) {
    const code = String(p.sku || p.cf_codigo || p.codigo || p.code || "").trim();
    modelRaw = code && !(/^[a-f0-9]{10,}$/i.test(code) || /^\d{8,}$/.test(code)) ? code : String(p.item_id || p.id || "modelo");
  }
  let cat = String(p.categoria || p.cf_categoria || p.cf_category || p.category || "general")
    .replace(/[\s\-_/]*[(\[]?\s*[A-Za-z]{1,3}\d{2,5}[A-Za-z]{0,2}\s*[)\]]?\s*$/g, "").replace(/\s*[|–—-]\s*[A-Za-z]{1,3}\d{2,5}[A-Za-z]{0,2}\s*$/g, "").trim();
  cat = (slug(cat) || "general").replace(/-[a-z]{1,3}\d{2,5}[a-z]{0,2}$/i, "") || "general";
  return `${EN ? "/product" : "/producto"}/${brand}/${slug(modelRaw) || "modelo"}/${cat}`;
}
const urlPublica = (u) => u.replace(/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/, "https://ingprosuppliers.com");
function waLink(texto) { return `https://wa.me/${WA_NUM}?text=${encodeURIComponent(texto)}`; }
function waProducto(p) {
  return waLink(t(`Hola INGPRO, quiero cotizar: ${p.name}${vacio(p.sku) ? "" : " (SKU " + p.sku + ")"}\n${urlPublica(location.origin + urlProducto(p))}`,
                  `Hello INGPRO, I'd like a quote for: ${p.name}${vacio(p.sku) ? "" : " (SKU " + p.sku + ")"}\n${urlPublica(location.origin + urlProducto(p))}`));
}
const chip = (txt, attrs) => `<button type="button" class="ingy-chip" ${attrs}>${txt}</button>`;
const chipQ = (txt, q) => chip(txt, `data-q="${esc(q ?? txt.replace(/<[^>]+>/g, ""))}"`);
const chipA = (txt, accion, extra = "") => chip(txt, `data-accion="${accion}" ${extra}`);
const chipsHtml = (lista) => `<div class="ingy-chips">${lista.filter(Boolean).join("")}</div>`;

// Miniatura liviana generada por la Action "Miniaturas de productos" (mismo nombre FNV-1a que productos.js)
function fotoOriginal(p) {
  const abs = (u) => { u = String(u || "").trim(); if (!u) return ""; if (/^(https?:)?\/\//i.test(u)) return u.startsWith("//") ? "https:" + u : u; return "https://ingprosuppliers.com/" + u.replace(/^\/*/, ""); };
  for (const k of ["image_url", "imagen_url"]) if (!vacio(p[k]) && String(p[k]).trim()) return abs(p[k]);
  if (p.imagenes_url) {
    try { const a = typeof p.imagenes_url === "string" ? JSON.parse(p.imagenes_url) : p.imagenes_url; if (Array.isArray(a) && a.length) return abs(typeof a[0] === "string" ? a[0] : a[0].url); if (typeof a === "string") return abs(a); }
    catch { if (typeof p.imagenes_url === "string") return abs(p.imagenes_url); }
  }
  if (!vacio(p.image_name)) return abs("imagenes/productos/" + String(p.image_name).trim());
  return "";
}
function nombreMini(url) { let h = 0x811c9dc5; for (let i = 0; i < url.length; i++) { h ^= url.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, "0"); }
window.INGY_SIN_FOTO = undefined;
const SIN_FOTO = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='10' fill='%23f8fbff'/%3E%3Crect x='16' y='20' width='32' height='24' rx='4' fill='none' stroke='%23dce7f5' stroke-width='3'/%3E%3Ccircle cx='26' cy='29' r='3' fill='%23dce7f5'/%3E%3C/svg%3E";
window.INGY_SIN_FOTO = SIN_FOTO;
function miniatura(p) { const u = fotoOriginal(p); return { mini: u ? `/frontend/thumbs/${nombreMini(u)}.webp` : SIN_FOTO, orig: u || SIN_FOTO }; }

function tarjeta(item, n) {
  const p = item.p, f = miniatura(p);
  return `<article class="ingy-card" data-mirar>
    <img src="${esc(f.mini)}" data-orig="${esc(f.orig)}" alt="" loading="lazy" onerror="if(this.dataset.orig&&this.src.indexOf(this.dataset.orig)<0){this.src=this.dataset.orig}else{this.onerror=null;this.src=window.INGY_SIN_FOTO}">
    <div>${n ? `<em class="ingy-n">${n}</em>` : ""}<strong>${esc(p.name)}</strong>
      <span>${esc(item.marca || "INGPRO")}${vacio(p.sku) ? "" : " · " + esc(p.sku)}${item.origen ? " · " + esc(item.origen) : ""}</span>
      <div class="ingy-card-acc"><a href="${esc(urlProducto(p))}" data-gesto="Thumbs_Up">${t("Ver ficha", "View")}</a>
      <button type="button" data-accion="detalle" data-id="${esc(p.item_id)}">${t("Detalles", "Details")}</button>
      <a href="${esc(waProducto(p))}" target="_blank" rel="noopener" class="ingy-principal" data-gesto="Happy">${t("Cotizar", "Quote")}</a></div>
    </div></article>`;
}

// Contexto: la última búsqueda, para "solo Fluke", "más", "¿cuál me recomiendas?", "detalles del 2"
let ultima = null; // { texto, res, consulta, marcas, mostrados, filtro }

function textoMarcas(marcas, total) {
  const top = marcas.slice(0, 3);
  const linea = (m) => `<li><b>${esc(m.marca)}</b>${m.pais ? ` · ${esc(m.pais)}` : ""} · ${m.n} ${m.n === 1 ? t("modelo", "model") : t("modelos", "models")}${m.marca.toUpperCase() === "INGPRO" ? ` <small>(${t("marca propia", "our own brand")})</small>` : ""}</li>`;
  return `<p class="ingy-sub">${t("Marcas que te recomiendo para esto:", "Brands I'd recommend for this:")}</p><ul class="ingy-marcas">${top.map(linea).join("")}</ul>` +
    (marcas.length > 3 ? `<p class="ingy-sub">${t(`y ${marcas.length - 3} marca(s) más entre ${total} productos.`, `plus ${marcas.length - 3} more brand(s) across ${total} products.`)}</p>` : "");
}
function chipsSeguimiento(r, texto) {
  const c = [];
  if (!r.filtro && r.marcas.length > 1) for (const m of r.marcas.slice(0, 4)) c.push(chip(`${t("Solo", "Only")} ${esc(m.marca)} <small>${m.n}</small>`, `data-accion="filtromarca" data-marca="${esc(m.marca)}"`));
  if (r.filtro) c.push(chipA(t("↩ Todas las marcas", "↩ All brands"), "todasmarcas"));
  if (r.res.length > r.mostrados) c.push(chipA(t(`➕ Más opciones (${r.res.length - r.mostrados})`, `➕ More options (${r.res.length - r.mostrados})`), "mas"));
  if (r.res.length > 1) c.push(chipA(t("⭐ ¿Cuál me recomiendas?", "⭐ Which do you recommend?"), "recomendar"));
  if (r.res.length > 8) c.push(`<a class="ingy-chip" href="${esc(URLS.buscar(texto))}">${t(`Ver los ${r.res.length} en el catálogo →`, `See all ${r.res.length} in the catalog →`)}</a>`);
  return c;
}

async function responderBusqueda(texto, { sinPensar = false } = {}) {
  const cargado = !!indice;
  if (!sinPensar) await pensar(cargado ? 900 : 1500);
  const r = await buscar(texto);
  if (!indice) {
    gesto("Confused");
    return decirChat(t("No pude cargar el catálogo en este momento. Intenta de nuevo en un minuto, o escríbenos y un asesor te ayuda.", "I couldn't load the catalog right now. Try again in a minute, or message us and an advisor will help.") +
      chipsHtml([chipA(t("🎧 Hablar con un asesor", "🎧 Talk to an advisor"), "humano")]));
  }
  const corr = r.consulta.correcciones.length ? `<p class="ingy-sub">${t("Busqué", "I searched for")} ${r.consulta.correcciones.map(([a, b]) => `<b>${esc(b)}</b>`).join(", ")} ${t(`(escribiste “${esc(r.consulta.correcciones.map(([a]) => a).join(" "))}”)`, `(you typed “${esc(r.consulta.correcciones.map(([a]) => a).join(" "))}”)`)}.</p>` : "";
  if (!r.res.length) {
    ultima = null;
    gesto("Confused"); setTimeout(() => cara("Sad", 1500), 600);
    // Sugerencias: lo más parecido aunque no cumpla todo
    const parcial = r.consulta.conceptos.length || r.consulta.palabras.length ? (await buscar(r.consulta.palabras.slice(0, 1).join(" ") || r.consulta.conceptos[0]?.[0] || "")).res.slice(0, 2) : [];
    decirChat(corr + t(`No encuentro <b>“${esc(texto)}”</b> en el catálogo publicado. Conseguimos mucho más de lo que se ve en la web: un asesor te lo busca y te cotiza.`,
                       `I can't find <b>“${esc(texto)}”</b> in the published catalog. We source much more than what's online: an advisor can find and quote it.`) +
      (parcial.length ? `<p class="ingy-sub">${t("Lo más parecido que tengo:", "The closest I have:")}</p><div class="ingy-cards">${parcial.map((i) => tarjeta(i)).join("")}</div>` : "") +
      chipsHtml([
        `<a class="ingy-chip ingy-principal" href="${esc(waLink(t("Hola INGPRO, estoy buscando: ", "Hello INGPRO, I'm looking for: ") + texto))}" target="_blank" rel="noopener" data-gesto="Thumbs_Up">💬 ${t("Pedirlo a un asesor", "Ask an advisor")}</a>`,
        chipA(t("🏷️ Ver marcas", "🏷️ See brands"), "marcas"), chipA(t("📂 Ver categorías", "📂 See categories"), "categorias"),
      ]), { gestoTras: null });
    return;
  }
  const conMarca = !!r.consulta.marca;
  ultima = { texto, res: r.res, consulta: r.consulta, marcas: r.marcas, mostrados: 0, filtro: conMarca ? r.marcas[0]?.marca : null };
  const top = variados(r.res, 4, conMarca);
  ultima.mostrados = top.length; ultima.vistos = top;
  let intro;
  if (r.res.length === 1) intro = t("¡Lo encontré! 🎯", "Found it! 🎯");
  else if (conMarca) intro = t(`Tenemos <b>${r.res.length}</b> productos de <b>${esc(r.marcas[0].marca)}</b> para esto:`, `We have <b>${r.res.length}</b> <b>${esc(r.marcas[0].marca)}</b> products for this:`);
  else intro = t(`Encontré <b>${r.res.length}</b> opciones de <b>${r.marcas.length}</b> ${r.marcas.length === 1 ? "marca" : "marcas"}.`, `I found <b>${r.res.length}</b> options from <b>${r.marcas.length}</b> brand${r.marcas.length === 1 ? "" : "s"}.`);
  const recomendacion = !conMarca && r.marcas.length > 1 ? textoMarcas(r.marcas, r.res.length) : "";
  const el = decirChat(corr + intro + recomendacion + `<div class="ingy-cards">${top.map((i, k) => tarjeta(i, k + 1)).join("")}</div>` +
    chipsHtml([...chipsSeguimiento(ultima, texto), chipA(t("🎧 Que me asesore una persona", "🎧 Have a person help me"), "humano")]),
    { gestoTras: r.res.length === 1 ? "Thumbs_Up" : "Present", caraTras: r.res.length > 6 ? "Excited" : "Happy" });
  mira.objetivo = el.querySelector(".ingy-card"); setTimeout(() => (mira.objetivo = null), 2600);
}

function filtrarMarca(marca) {
  if (!ultima) return;
  const base = ultima.todos || ultima.res;
  const res = base.filter((i) => (i.marca || "INGPRO").toLowerCase() === String(marca).toLowerCase());
  if (!res.length) return;
  ultima = { ...ultima, todos: base, res, filtro: res[0].marca || "INGPRO", marcas: resumenMarcas(res) };
  const top = res.slice(0, 4); ultima.mostrados = top.length; ultima.vistos = top;
  decirChat(t(`Solo <b>${esc(ultima.filtro)}</b>: ${res.length} ${res.length === 1 ? "producto" : "productos"}.`, `Only <b>${esc(ultima.filtro)}</b>: ${res.length} product${res.length === 1 ? "" : "s"}.`) +
    `<div class="ingy-cards">${top.map((i, k) => tarjeta(i, k + 1)).join("")}</div>` + chipsHtml(chipsSeguimiento(ultima, ultima.texto)), { gestoTras: "Thumbs_Up" });
}
function todasMarcas() {
  if (!ultima?.todos) return;
  const res = ultima.todos;
  ultima = { ...ultima, res, todos: null, filtro: null, marcas: resumenMarcas(res) };
  const top = variados(res, 4, false); ultima.mostrados = top.length; ultima.vistos = top;
  decirChat(t("De nuevo todas las marcas:", "All brands again:") + `<div class="ingy-cards">${top.map((i, k) => tarjeta(i, k + 1)).join("")}</div>` + chipsHtml(chipsSeguimiento(ultima, ultima.texto)), { gestoTras: "Present" });
}
function masOpciones() {
  if (!ultima) return decirChat(t("Dime primero qué equipo buscas. 🙂", "Tell me first what you're looking for. 🙂"));
  const vistos = new Set(ultima.vistos || []);
  const sig = ultima.res.filter((i) => !vistos.has(i)).slice(0, 4);
  if (!sig.length) return decirChat(t("Esas son todas las opciones que tengo publicadas. Un asesor puede conseguirte más.", "Those are all the options I have online. An advisor can source more.") + chipsHtml([chipA(t("🎧 Hablar con un asesor", "🎧 Talk to an advisor"), "humano")]));
  ultima.vistos = [...(ultima.vistos || []), ...sig]; ultima.mostrados = ultima.vistos.length;
  decirChat(t("Más opciones:", "More options:") + `<div class="ingy-cards">${sig.map((i, k) => tarjeta(i, ultima.mostrados - sig.length + k + 1)).join("")}</div>` + chipsHtml(chipsSeguimiento(ultima, ultima.texto)), { gestoTras: "Present" });
}
function recomendar() {
  if (!ultima || !ultima.res.length) return decirChat(t("Cuéntame qué necesitas (equipo, marca o aplicación) y te recomiendo opciones. 🙂", "Tell me what you need (product, brand or application) and I'll recommend options. 🙂"));
  const m = ultima.marcas[0], mejor = (ultima.vistos && ultima.vistos[0]) || ultima.res[0];
  const lista = (ultima.vistos || ultima.res).slice(0, 3).map((i) => `• ${i.p.name}${vacio(i.p.sku) ? "" : " (" + i.p.sku + ")"}`).join("\n");
  const wa = waLink(t(`Hola INGPRO, busco ${ultima.texto}. Me interesan:\n${lista}\n¿Cuál me recomiendan para mi aplicación?`, `Hello INGPRO, I'm looking for ${ultima.texto}. I'm interested in:\n${lista}\nWhich one do you recommend for my application?`));
  decirChat(t(`Para empezar te sugiero <b>${esc(mejor.p.name)}</b>, la opción que mejor coincide con lo que escribiste.`, `To start, I'd suggest <b>${esc(mejor.p.name)}</b>, the closest match to what you typed.`) +
    (ultima.marcas.length > 1 ? `<p>${t(`Si prefieres comparar marcas, <b>${esc(m.marca)}</b> es la que más modelos tiene aquí (${m.n}).`, `If you'd like to compare brands, <b>${esc(m.marca)}</b> has the most models here (${m.n}).`)}</p>` : "") +
    `<p>${t("Para elegir el modelo exacto conviene saber el rango, la aplicación y el país de uso: un asesor te lo confirma con precio y entrega.", "To pick the exact model it helps to know the range, application and country of use: an advisor confirms it with price and lead time.")}</p>` +
    `<div class="ingy-cards">${tarjeta(mejor, 1)}</div>` +
    chipsHtml([`<a class="ingy-chip ingy-principal" href="${esc(wa)}" target="_blank" rel="noopener" data-gesto="Thumbs_Up">💬 ${t("Pedir recomendación a un asesor", "Ask an advisor to recommend")}</a>`, ...chipsSeguimiento(ultima, ultima.texto).filter((c) => !c.includes('"recomendar"'))]),
    { gestoTras: "Thinking", caraTras: "Happy" });
}
// Detalles: trae las especificaciones del producto
async function detalle(itemId) {
  const item = indice?.items.find((i) => String(i.p.item_id) === String(itemId));
  if (!item) return;
  await pensar(900, "Analyze", "Analyzing");
  let specs = [], desc = "";
  for (const url of [`/api/products/${encodeURIComponent(itemId)}`, `https://ingprosuppliers.com/api/products/${encodeURIComponent(itemId)}`]) {
    try {
      const r = await fetch(url); if (!r.ok) continue;
      const d = await r.json(); const p = d.data?.attributes || d.data || d;
      let e = p.especificaciones; try { if (typeof e === "string") e = JSON.parse(e); } catch {}
      const arr = Array.isArray(e) ? e : e?.especificaciones || [];
      const tx = (v) => (v && typeof v === "object" ? (EN ? v.en || v.es : v.es || v.en) : v) || "";
      specs = arr.map((s) => [tx(s.nombre ?? s.name), tx(s.valor ?? s.value)]).filter(([a, b]) => a && b && String(a).length < 60 && String(b).length < 90).slice(0, 7);
      let de = p.description; try { if (typeof de === "string" && de.trim().startsWith("{")) de = JSON.parse(de); } catch {}
      const sec = de?.secciones?.find((s) => s.tipo === "texto");
      desc = tx(sec?.contenido || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      break;
    } catch {}
  }
  const p = item.p;
  decirChat(`<b>${esc(p.name)}</b><p class="ingy-sub">${esc(item.marca || "INGPRO")}${vacio(p.sku) ? "" : " · SKU " + esc(p.sku)}${item.origen ? " · " + esc(item.origen) : ""}${item.cat ? " · " + esc(item.cat) : ""}</p>` +
    (desc ? `<p>${esc(corto(desc, 220))}</p>` : "") +
    (specs.length ? `<dl class="ingy-ficha">${specs.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join("")}</dl>` : `<p class="ingy-sub">${t("La ficha tiene todos los datos técnicos.", "The product page has the full technical data.")}</p>`) +
    chipsHtml([`<a class="ingy-chip" href="${esc(urlProducto(p))}" data-gesto="Thumbs_Up">📋 ${t("Ver ficha completa", "Full product page")}</a>`,
      `<a class="ingy-chip ingy-principal" href="${esc(waProducto(p))}" target="_blank" rel="noopener" data-gesto="Happy">💬 ${t("Cotizar", "Quote")}</a>`]),
    { gestoTras: "Present" });
}


/* =========================================================================
   Chat (panel)
   ========================================================================= */
const MAX_HIST = 40;
let historial = [];
try { historial = JSON.parse(store.sget("ingy-chat") || "[]"); } catch { historial = []; }
const panelAbierto = () => panel.classList.contains("abierto");
function guardar() { store.sset("ingy-chat", JSON.stringify(historial.slice(-MAX_HIST))); }
function pintarMensaje(quien, html, animar = true) {
  const el = document.createElement("div");
  el.className = "ingy-msg " + (quien === "yo" ? "yo" : "bot") + (animar ? " nuevo" : "");
  el.innerHTML = html;
  msgs.appendChild(el);
  msgs.scrollTop = msgs.scrollHeight;
  return el;
}
function decirChat(html, { gestoTras, caraTras } = {}) {
  historial.push({ q: "bot", h: html }); guardar();
  const el = pintarMensaje("bot", html);
  const plano = el.textContent || "";
  if (gestoTras) gesto(gestoTras); else hablar(plano);
  if (caraTras) setTimeout(() => cara(caraTras, 2200), 250);
  return el;
}
function escribiendo() {
  const el = pintarMensaje("bot", '<span class="ingy-dots"><i></i><i></i><i></i></span>');
  el.classList.add("pensando");
  return () => el.remove();
}
async function pensar(ms, clip = "Scan", expresion = "Analyzing") {
  const quitar = escribiendo();
  bucle(clip); cara(expresion, ms + 400); energia = 1; colorOjos("#7ff4ff");
  await esperar(reducido ? 200 : ms);
  quitar(); energia = 0; colorOjos(null);
}

function abrirPanel(sinSaludo = false) {
  if (panelAbierto()) return;
  ocultarTip();
  panel.classList.add("abierto"); root.classList.add("con-panel");
  if (!msgs.childElementCount) for (const m of historial) pintarMensaje(m.q === "yo" ? "yo" : "bot", m.h, false);
  if (!historial.length && !sinSaludo) saludoChat();
  else gesto("Happy");
  setTimeout(() => { msgs.scrollTop = msgs.scrollHeight; if (!movil()) input.focus({ preventScroll: true }); }, 60);
  cargarCatalogo();
}
function cerrarPanel(silencioso = false) {
  if (!panelAbierto()) return;
  panel.classList.remove("abierto"); root.classList.remove("con-panel"); mira.objetivo = null;
  if (!silencioso && !enTour) gesto("Goodbye"); // CLIPS.md: cierre del panel de ayuda
}

function saludoChat() {
  gesto("Welcome");
  decirChat(t(
    "¡Hola! Soy <strong>INGY</strong>, tu asesor virtual de INGPRO Suppliers. 🤖<br>Puedo <b>buscarte equipos</b> por nombre, marca o SKU, <b>resumirte una ficha</b>, <b>mostrarte la página</b> o pasarte con un <b>asesor humano</b>. ¿Qué necesitas?",
    "Hi! I'm <strong>INGY</strong>, your INGPRO Suppliers virtual advisor. 🤖<br>I can <b>find products</b> by name, brand or SKU, <b>summarize a datasheet</b>, <b>show you around</b> or connect you with a <b>human advisor</b>. What do you need?") +
    chipsHtml([
      tipoPagina === "ficha" ? chipA(t("📋 Resúmeme esta ficha", "📋 Summarize this page"), "resumen") : null,
      tipoPagina === "config" ? chipA(t("🧩 Guíame en la configuración", "🧩 Guide me through the setup"), "guia") : null,
      tipoPagina === "config" ? chipA(t("📋 Mi configuración", "📋 My configuration"), "miconfig") : null,
      chipQ(t("🔎 Multímetro Fluke", "🔎 Fluke multimeter")), chipQ(t("⚡ Planta eléctrica", "⚡ Generator set")),
      chipA(t("🏷️ Marcas", "🏷️ Brands"), "marcas"), chipA(t("📂 Categorías", "📂 Categories"), "categorias"),
      chipA(t("🧭 Explícame esta página", "🧭 Explain this page"), "tour"), chipA(t("🎬 Mis animaciones", "🎬 My animations"), "galeria"),
      chipA(t("🎧 Hablar con una persona", "🎧 Talk to a person"), "humano"),
    ]), { gestoTras: null });
}

form.addEventListener("submit", (e) => { e.preventDefault(); const v = input.value.trim(); if (!v) return; input.value = ""; preguntar(v); });
input.addEventListener("focus", () => { if (!ocupado) cara("Happy", 1200); });

// Intenciones simples (sin IA): palabras clave en español e inglés
const INTENCIONES = [
  ["saludo", /^(hola|buenas|buen dia|buenos dias|buenas tardes|buenas noches|hey|hi|hello|good (morning|afternoon|evening))\b/],
  ["gracias", /\b(gracias|muchas gracias|thank|thanks|genial|excelente|perfecto|super|chevere)\b/],
  ["adios", /\b(adios|chao|hasta luego|bye|goodbye|nos vemos)\b/],
  ["humano", /\b(asesor|humano|persona|agente|vendedor|hablar con|llamar|advisor|human|person|agent|sales rep|talk to)\b/],
  ["precio", /\b(precio|precios|cuanto cuesta|cuanto vale|valor|cotizar|cotizacion|presupuesto|price|prices|cost|quote|quotation|how much)\b/],
  ["envio", /\b(envio|envios|enviar|entrega|despacho|shipping|ship|delivery|deliver|tiempo de entrega|lead time)\b/],
  ["contacto", /\b(contacto|telefono|whatsapp|correo|email|direccion|donde estan|ubicacion|contact|phone|address|where are you)\b/],
  ["marcas", /^(marcas|que marcas|brands|which brands|what brands)\b/],
  ["categorias", /^(categorias|que categorias|categories|catalogo|catalog|que venden|what do you sell)\b/],
  ["tour", /\b(tour|guia|muestrame la pagina|como funciona la pagina|show me around|guide me)\b/],
  ["resumen", /\b(resum|esta ficha|este producto|this product|summar)/],
  ["ayuda", /^(ayuda|help|que puedes hacer|what can you do|quien eres|who are you)\b/],
  ["truco", /\b(baila|truco|desarmate|vuela|gira|dance|trick|fly|spin)\b/],
  ["config", /\b(configur\w*|opciones|armar|personaliz\w*|configure|configuration|options|setup)\b/],
  ["galeria", /\b(animacion\w*|animaciones|que sabes hacer|tus movimientos|movimientos|baile|demo|animations|what can you do\b.*move)\b/],
  ["ok", /^(ok|okay|vale|listo|dale|bien|entendido|got it|cool|sure)\W*$/],
];
async function preguntar(texto) {
  historial.push({ q: "yo", h: esc(texto) }); guardar();
  pintarMensaje("yo", esc(texto));
  const n = norm(texto);
  await cargarCatalogo();
  // Seguimiento de la última búsqueda
  if (ultima) {
    const mSolo = n.match(/^(solo|solamente|unicamente|de la marca|marca|de|only|just)\s+(.+)$/);
    if (mSolo && indice) { const k = indice.marcasOrden.find((m) => mSolo[2] === m || mSolo[2].startsWith(m + " ") || corregir(mSolo[2]) === m); if (k) return filtrarMarca(indice.marcas.get(k)); }
    if (/^(mas|ver mas|mas opciones|otras|otros|otras opciones|siguiente|more|show more|next)\b/.test(n)) return masOpciones();
    if (/^(todas|todas las marcas|all brands|all)$/.test(n)) return todasMarcas();
    const mDet = n.match(/\b(detalle|detalles|especificaciones|specs|details|info|ficha)\b.*?\b(\d)\b/) || n.match(/^(el|la|the)?\s*(\d)$/);
    if (mDet && ultima.vistos?.[+mDet[2] - 1]) return detalle(ultima.vistos[+mDet[2] - 1].p.item_id);
    const soloPide = interpretar(texto);
    if (/\b(recomienda|recomiendas|recomiendame|recomendacion|cual es mejor|cual me|cual escojo|cual elijo|recommend|which is best|best one|which one)\b/.test(n) && !soloPide.conceptos.length && !soloPide.palabras.length && !soloPide.marca) return recomendar();
  }
  const intencion = (INTENCIONES.find(([, re]) => re.test(n)) || [])[0];
  // Una frase con producto + "precio" se trata como búsqueda
  const consultaP = interpretar(texto);
  const pareceBusqueda = consultaP.palabras.length > 0 || consultaP.conceptos.length > 0 || !!consultaP.marca;
  if (/\b(recomienda|recomiendas|recomiendame|recomendacion|que me sugieres|recommend)\b/.test(n) && !pareceBusqueda) return recomendar();
  switch (intencion) {
    case "saludo": if (!pareceBusqueda) return responderSaludo(); break;
    case "gracias": if (!pareceBusqueda) return responderGracias(); break;
    case "adios": return responderAdios();
    case "humano": return responderHumano();
    case "envio": return responderEnvio();
    case "contacto": return responderContacto();
    case "marcas": if (!pareceBusqueda) return mostrarMarcas(); break;
    case "categorias": return mostrarCategorias();
    case "tour": return iniciarTour();
    case "resumen": if (tipoPagina === "ficha") return resumirFicha(); break;
    case "ayuda": return responderAyuda();
    case "truco": return hacerTruco();
    case "config": return responderConfig();
    case "galeria": return mostrarGaleria();
    case "ok": cara("Wink", 1800); return decirChat(t("😉 ¡Perfecto! Aquí sigo por si necesitas algo.", "😉 Great! I'm right here if you need anything."));
    case "precio": if (!pareceBusqueda) return responderPrecio(); break;
  }
  return responderBusqueda(texto);
}

function responderSaludo() {
  gesto("Wave"); cara("Happy", 2000);
  decirChat(t("¡Hola! 👋 Cuéntame qué equipo, marca o repuesto buscas y te lo encuentro.", "Hi! 👋 Tell me which product, brand or part you need and I'll find it.") +
    chipsHtml([chipA(t("🏷️ Marcas", "🏷️ Brands"), "marcas"), chipA(t("📂 Categorías", "📂 Categories"), "categorias"), chipA(t("🧭 Tour", "🧭 Tour"), "tour")]), { gestoTras: null });
}
function responderGracias() {
  gesto("Happy"); cara("Love", 2600);
  decirChat(t("¡Con gusto! 💙 Aquí estoy si necesitas algo más.", "You're welcome! 💙 I'm here if you need anything else."), { gestoTras: null });
}
async function responderAdios() {
  decirChat(t("¡Hasta pronto! Si me necesitas, haz clic en mí. 👋", "See you soon! Click me if you need me. 👋"), { gestoTras: "Goodbye" });
  await esperar(1800); cerrarPanel(true);
}
function responderHumano() {
  decirChat(t("Claro, te conecto con nuestro equipo de ventas. Elige cómo prefieres hablar:", "Sure, I'll connect you with our sales team. Choose how you'd like to talk:") +
    chipsHtml([
      `<a class="ingy-chip ingy-principal" href="${esc(waLink(t("Hola INGPRO, quiero hablar con un asesor.", "Hello INGPRO, I'd like to talk to an advisor.")))}" target="_blank" rel="noopener" data-gesto="Thumbs_Up">💬 WhatsApp</a>`,
      `<a class="ingy-chip" href="mailto:${CONTACTO.mail}">✉️ ${CONTACTO.mail}</a>`,
      `<a class="ingy-chip" href="tel:+14842634627">📞 ${CONTACTO.tel}</a>`,
    ]), { gestoTras: null });
  const wa = document.querySelector(".whatsapp-float");
  if (wa) { gesto(direccion(wa)); señalar(wa, 2600); }
}
function responderPrecio() {
  decirChat(t("Los precios se dan por <b>cotización</b>, porque dependen del modelo, la cantidad y el destino. Dime qué equipo necesitas y te armo el mensaje, o agrégalo a tu lista de cotización.",
              "Prices are given by <b>quote</b>, since they depend on model, quantity and destination. Tell me what you need and I'll prepare the message, or add it to your quote list.") +
    chipsHtml([chipA(t("🎧 Pedir cotización a un asesor", "🎧 Request a quote"), "humano"), `<a class="ingy-chip" href="${URLS.carrito}">🧾 ${t("Mi lista de cotización", "My quote list")}</a>`]),
    { gestoTras: "Present" });
}
function responderEnvio() {
  decirChat(t("Trabajamos con <b>marcas originales</b>, damos <b>soporte técnico</b> y hacemos <b>envíos internacionales</b>. El tiempo y el costo de envío dependen del producto y del destino: un asesor te los confirma en la cotización.",
              "We work with <b>original brands</b>, provide <b>technical support</b> and ship <b>internationally</b>. Shipping time and cost depend on the product and destination: an advisor confirms them in your quote.") +
    chipsHtml([chipA(t("🎧 Consultar mi envío", "🎧 Ask about my shipment"), "humano")]), { gestoTras: "Fly_Fast" });
  setTimeout(() => { if (actual?.getClip().name === "Fly_Fast") reposo(); }, 2000);
}
function responderContacto() {
  decirChat(t("Estos son nuestros datos:", "Here's how to reach us:") +
    `<ul class="ingy-lista"><li>📞 <a href="tel:+14842634627">${CONTACTO.tel}</a> (WhatsApp)</li><li>✉️ <a href="mailto:${CONTACTO.mail}">${CONTACTO.mail}</a></li><li>📍 INGPRO SUPPLIERS LLC · ${CONTACTO.dir}</li></ul>` +
    chipsHtml([chipA(t("🎧 Hablar ahora", "🎧 Talk now"), "humano")]), { gestoTras: "Present" });
}
function responderAyuda() {
  decirChat(t("Esto es lo que puedo hacer por ti:", "Here's what I can do for you:") +
    `<ul class="ingy-lista"><li>🔎 ${t("Buscar productos por nombre, marca, SKU o categoría (entiendo español e inglés).", "Find products by name, brand, SKU or category (Spanish or English).")}</li>
     <li>📋 ${t("Resumirte la ficha del producto que estás viendo.", "Summarize the product page you're on.")}</li>
     <li>💬 ${t("Armarte el mensaje de cotización por WhatsApp.", "Prepare your WhatsApp quote request.")}</li>
     <li>🧭 ${t("Volar por la página y mostrarte dónde está cada cosa.", "Fly around the page and show you where things are.")}</li>
     <li>🎧 ${t("Pasarte con un asesor humano.", "Connect you with a human advisor.")}</li></ul>` +
    chipsHtml([chipA(t("🧭 Tour", "🧭 Tour"), "tour"), chipA(t("🏷️ Marcas", "🏷️ Brands"), "marcas")]), { gestoTras: "Present" });
}
async function mostrarMarcas() {
  await pensar(600, "Analyze", "Thinking");
  const lista = await cargarCatalogo();
  const cuenta = {};
  for (const i of lista) if (i.marca) cuenta[i.marca] = (cuenta[i.marca] || 0) + 1;
  const top = Object.entries(cuenta).sort((a, b) => b[1] - a[1]).slice(0, 14);
  decirChat(t(`Trabajamos con <b>${Object.keys(cuenta).length}</b> marcas. Las que más ves en la web:`, `We work with <b>${Object.keys(cuenta).length}</b> brands. The most featured ones:`) +
    chipsHtml(top.map(([m, n]) => chipQ(`${esc(m)} <small>${n}</small>`, m))), { gestoTras: "Present" });
}
async function mostrarCategorias() {
  await pensar(600, "Analyze", "Thinking");
  const lista = await cargarCatalogo();
  const cuenta = {};
  for (const i of lista) if (i.cat) cuenta[i.cat] = (cuenta[i.cat] || 0) + 1;
  const top = Object.entries(cuenta).sort((a, b) => b[1] - a[1]).slice(0, 12);
  decirChat(t("Algunas categorías con más productos:", "Some of the categories with the most products:") +
    chipsHtml([...top.map(([c]) => chipQ("📂 " + esc(c), c)), `<a class="ingy-chip" href="${URLS.categorias}">${t("Ver todas →", "See all →")}</a>`]), { gestoTras: "Present" });
}
function hacerTruco() {
  const trucos = [["Disassemble", "Assemble"], ["Spin"], ["Magnetic_Orbit"], ["Transform"], ["Energy_Charge"], ["Takeoff", "Fly", "Landing"], ["Celebrate"]];
  const tr = trucos[Math.floor(Math.random() * trucos.length)];
  decirChat(t("¡Mira esto! ✨", "Check this out! ✨") + chipsHtml([chipA(t("🎬 Ver todas mis animaciones", "🎬 See all my animations"), "galeria")]), { gestoTras: null });
  if (tr[0] === "Takeoff") hacerClip("Fly_Left"); else ejecutarTruco(tr);
}
function ejecutarTruco(tr) {
  if (tr.length === 1 && ANIM[tr[0]]?.loop) { bucle(tr[0]); setTimeout(() => { if (actual?.getClip().name === tr[0]) reposo(); }, ANIM[tr[0]].duration * 1000); }
  else gesto(...tr);
  if (tr[0] === "Energy_Charge" || tr[0] === "Magnetic_Orbit") { energia = 1; setTimeout(() => (energia = 0), 2800); }
}

/* ---------- Resumen de la ficha que se está viendo ---------- */
function datosFicha() {
  const txt = (sel) => (document.querySelector(sel)?.textContent || "").replace(/\s+/g, " ").trim();
  const kpis = [...document.querySelectorAll("#product-specs-preview .specs-kpi-item")].slice(0, 5)
    .map((k) => [k.querySelector(".specs-kpi-label")?.textContent.trim(), k.querySelector(".specs-kpi-value")?.textContent.trim()]).filter(([a, b]) => a && b);
  if (kpis.length < 3) {
    for (const tr of document.querySelectorAll("#specsContainer tr, #specs tr")) {
      const c = tr.querySelectorAll("th, td");
      if (c.length >= 2) { const a = c[0].textContent.trim(), b = c[1].textContent.trim(); if (a && b && a.length < 60 && b.length < 80) kpis.push([a, b]); }
      if (kpis.length >= 5) break;
    }
  }
  const manuales = document.querySelectorAll("#manualsContainer a[href]").length;
  return { nombre: txt("#product-name") || txt("h1"), marca: txt("#product-brand"), sku: txt("#product-sku"), pais: txt("#product-country"), kpis, manuales };
}
async function resumirFicha() {
  const objetivo = document.querySelector("#product-info") || document.querySelector("h1");
  mira.objetivo = objetivo;
  await pensar(1700, "Analyze", "Analyzing");
  mira.objetivo = null;
  const d = datosFicha();
  if (!d.nombre) return decirChat(t("Esta página aún está cargando. Inténtalo en un segundo.", "This page is still loading. Try again in a second."));
  const filas = [
    d.marca && [t("Marca", "Brand"), d.marca], d.sku && ["SKU", d.sku], d.pais && [t("Origen", "Origin"), d.pais], ...d.kpis,
  ].filter(Boolean);
  const p = { name: d.nombre, sku: d.sku };
  const wa = waLink(t(`Hola INGPRO, quiero cotizar: ${d.nombre}${d.sku ? " (SKU " + d.sku + ")" : ""}\n${urlPublica(location.href)}`,
                      `Hello INGPRO, I'd like a quote for: ${d.nombre}${d.sku ? " (SKU " + d.sku + ")" : ""}\n${urlPublica(location.href)}`));
  decirChat(t(`Te resumo <b>${esc(d.nombre)}</b>:`, `Quick summary of <b>${esc(d.nombre)}</b>:`) +
    (filas.length ? `<dl class="ingy-ficha">${filas.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join("")}</dl>` : "") +
    (d.manuales ? `<p>📄 ${t(`Tiene <b>${d.manuales}</b> documento(s) descargable(s) (fichas o manuales).`, `It has <b>${d.manuales}</b> downloadable document(s).`)}</p>` : "") +
    chipsHtml([
      `<a class="ingy-chip ingy-principal" href="${esc(wa)}" target="_blank" rel="noopener" data-gesto="Thumbs_Up">💬 ${t("Cotizar este equipo", "Quote this item")}</a>`,
      chipA(t("📋 Ir a especificaciones", "📋 Go to specs"), "ir", 'data-sel="#specs, #description"'),
      d.manuales ? chipA(t("📄 Ver documentos", "📄 Documents"), "ir", 'data-sel="#manuals"') : null,
      chipA(t("🔁 Ver similares", "🔁 Similar items"), "similares"),
    ]), { gestoTras: "Present", caraTras: "Happy" });
  void p;
}
async function similares() {
  const d = datosFicha();
  await pensar(900, "Analyze", "Thinking");
  const lista = await cargarCatalogo();
  const yo = lista.find((i) => (d.sku && i.p.sku === d.sku)) || lista.find((i) => norm(i.p.name) === norm(d.nombre));
  if (!yo || !yo.cat) return responderBusqueda(d.marca || d.nombre);
  const otros = lista.filter((i) => i !== yo && i.cat === yo.cat).slice(0, 4);
  if (!otros.length) return responderBusqueda(yo.cat);
  decirChat(t(`Otros productos de <b>${esc(yo.cat)}</b>:`, `Other products in <b>${esc(yo.cat)}</b>:`) +
    `<div class="ingy-cards">${otros.map(tarjeta).join("")}</div>`, { gestoTras: "Present" });
}

// Acciones de botones (delegadas: funcionan también en mensajes restaurados)
function manejarAccion(el, e) {
  const g = el.getAttribute("data-gesto");
  if (g) { gesto(g); cara(g === "Happy" ? "Love" : "Happy", 1800); }
  const q = el.getAttribute("data-q");
  if (q) { e.preventDefault(); abrirPanel(true); return preguntar(q.replace(/\s+\d+$/, "")); }
  const a = el.getAttribute("data-accion");
  if (!a) return;
  e.preventDefault();
  ({
    cerrar: () => cerrarPanel(), humano: () => { abrirPanel(true); preguntar(t("Quiero hablar con un asesor", "I want to talk to an advisor")); },
    marcas: mostrarMarcas, categorias: mostrarCategorias, tour: iniciarTour, resumen: resumirFicha, similares,
    guia: () => iniciarGuia(), miconfig: () => resumenConfig(), galeria: () => mostrarGaleria(),
    detalle: () => detalle(el.getAttribute("data-id")), filtromarca: () => filtrarMarca(el.getAttribute("data-marca")),
    todasmarcas: () => todasMarcas(), mas: () => masOpciones(), recomendar: () => recomendar(),
    clip: () => hacerClip(el.getAttribute("data-clip")),
    cfgds: () => cfgClick(".cfg-ds-btn"), cfgcotizar: () => cfgClick(".add-to-cart-btn"),
    ir: () => irA(el.getAttribute("data-sel")),
  })[a]?.();
}
panel.addEventListener("click", (e) => { const el = e.target.closest("[data-q],[data-accion],[data-gesto]"); if (el) manejarAccion(el, e); });
panel.addEventListener("pointerover", (e) => { const c = e.target.closest("[data-mirar]"); mira.objetivo = c || null; });
panel.addEventListener("pointerleave", () => (mira.objetivo = null));
addEventListener("keydown", (e) => { if (e.key === "Escape") { if (guia) salirGuia(); else if (enTour) enTour = false; else if (panelAbierto()) cerrarPanel(); } });

function irA(sel) {
  const el = sel && document.querySelector(sel);
  if (!el) return;
  document.querySelector(`[data-tab="${el.id}"], [href="#${el.id}"]`)?.click();
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  if (movil()) cerrarPanel(true);
  setTimeout(() => gesto(direccion(el).replace("Point_", "Look_")), 500);
}

/* =========================================================================
   Vuelo, tours por página y guía del configurador
   ========================================================================= */
let enTour = false, guia = null;

// Rectángulo en pantalla de un elemento, también si está dentro de un iframe (configurador)
function rectDe(el) {
  const r = el.getBoundingClientRect();
  const doc = el.ownerDocument;
  if (!doc || doc === document) return r;
  const fr = [...document.querySelectorAll("iframe")].find((f) => { try { return f.contentDocument === doc; } catch { return false; } });
  if (!fr) return r;
  const b = fr.getBoundingClientRect();
  return { left: b.left + r.left, top: b.top + r.top, right: b.left + r.right, bottom: b.top + r.bottom, width: r.width, height: r.height };
}
const visibleEl = (el) => { if (!el) return false; const r = rectDe(el); return r.width > 4 && r.height > 4 && el.ownerDocument.defaultView.getComputedStyle(el).visibility !== "hidden"; };

function moverRoot(x, y) { pos = { x, y }; root.style.transform = `translate(${x}px, ${y}px)`; }
async function volarA(dx, dy, ms) {
  const desde = { ...pos }, dist = Math.hypot(dx - desde.x, dy - desde.y);
  if (dist < 8) return;
  const lado = dx - desde.x;
  bucle(Math.abs(lado) < 60 ? (dist > 700 ? "Fly_Fast" : "Fly") : lado < 0 ? "Fly_Left" : "Fly_Right");
  ms = ms || Math.min(1900, 650 + dist * 1.05);
  const t0 = performance.now();
  await new Promise((res) => {
    let hecho = false;
    setTimeout(() => { if (!hecho) { hecho = true; moverRoot(dx, dy); res(); } }, ms + 500);
    const paso = (ahora) => {
      if (hecho) return;
      const k = Math.min(1, (ahora - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const arco = Math.sin(Math.PI * k) * Math.min(80, dist * 0.15);
      moverRoot(desde.x + (dx - desde.x) * e, desde.y + (dy - desde.y) * e - arco);
      if (k < 1) requestAnimationFrame(paso); else { hecho = true; res(); }
    };
    requestAnimationFrame(paso);
  });
}
// Secuencia de vuelo del README: Takeoff → Fly → Brake → Hover → Landing
let enVuelo = false;
async function despegar() {
  if (enVuelo) return;
  enVuelo = true; root.classList.add("en-tour"); ++turno; ocupado = true; dormido = false;
  if (!reducido) await reproducir("Takeoff", { bucle: false });
  reproducir("Hover", { bucle: true });
}
async function irVolando(el) {
  const [x, y] = destinoJunto(el);
  if (reducido || movil()) { moverRoot(x, y); return; }
  if (Math.hypot(x - pos.x, y - pos.y) < 30) return;
  await volarA(x, y);
  await reproducir("Brake", { bucle: false }); // frena al llegar al destino
  reproducir("Hover", { bucle: true });
}
async function aterrizar() {
  if (!enVuelo) { moverRoot(0, 0); return; }
  if (!reducido) { await volarA(0, 0); await reproducir("Brake", { bucle: false }); }
  moverRoot(0, 0);
  if (!reducido) await reproducir("Landing", { bucle: false });
  root.classList.remove("en-tour"); enVuelo = false;
  reposo();
}

function señalar(el, ms = 2600) {
  if (!el) return;
  const r = rectDe(el);
  if (!r.width) return;
  Object.assign(foco.style, { left: r.left - 8 + "px", top: r.top - 8 + "px", width: r.width + 16 + "px", height: r.height + 16 + "px" });
  foco.classList.add("visible");
  clearTimeout(señalar.t); señalar.t = setTimeout(() => foco.classList.remove("visible"), ms);
}
function direccion(el) {
  const r = rectDe(el), s = stage.getBoundingClientRect();
  const dx = r.left + r.width / 2 - (s.left + s.width / 2), dy = r.top + r.height / 2 - (s.top + s.height * 0.4);
  return Math.abs(dy) > Math.abs(dx) * 0.8 ? (dy < 0 ? "Point_Up" : "Point_Down") : dx < 0 ? "Point_Left" : "Point_Right";
}
function destinoJunto(el) {
  // Coloca a INGY al lado del elemento, dentro de la pantalla, sin taparlo
  const r = rectDe(el), W = stage.offsetWidth, H = stage.offsetHeight;
  const s = stage.getBoundingClientRect(), homeX = s.left - pos.x, homeY = s.top - pos.y;
  const vw = document.documentElement.clientWidth, vh = innerHeight;
  let x, y;
  if (r.width > vw * 0.55 || r.height > vh * 0.5) { // elemento grande: INGY en su borde derecho
    x = Math.min(r.right - W - 10, vw - W - 10); y = Math.min(Math.max(r.top + 10, 90), vh - H - 10);
  } else {
    x = r.left + r.width / 2 - W / 2; y = r.bottom + 14;
    if (y + H > vh - 8) y = r.top - H - 14;
    if (y < 8) { y = Math.max(8, r.top + r.height / 2 - H / 2); x = r.right + 18 + W < vw ? r.right + 18 : r.left - W - 18; }
  }
  x = Math.max(8, Math.min(vw - W - 8, x)); y = Math.max(8, Math.min(vh - H - 8, y));
  return [x - homeX, y - homeY];
}

/* ---------- Tours específicos por página ---------- */
const TOURS = {
  inicio: [
    ["#searchInput", t("<b>Buscador</b>: escribe el SKU, la marca o el equipo y ves resultados al instante. Enter abre la búsqueda completa.", "<b>Search</b>: type a SKU, brand or product to see instant results. Press Enter for the full search.")],
    ["#navbar, .navbar", t("<b>Menú</b>: entra a Productos para navegar por categorías, marcas, países e industrias.", "<b>Menu</b>: go to Products to browse by category, brand, country and industry.")],
    ["#cartCount", t("<b>Lista de cotización</b>: lo que agregues queda aquí. La envías y un asesor te responde con precio y entrega.", "<b>Quote list</b>: everything you add stays here. Send it and an advisor replies with price and lead time.")],
    ["#openLangModal", t("<b>Idioma</b>: cambia entre español e inglés.", "<b>Language</b>: switch between Spanish and English.")],
    [".whatsapp-float", t("<b>WhatsApp</b>: habla directo con ventas.", "<b>WhatsApp</b>: talk directly to sales.")],
  ],
  catalogo: [
    ["#browseCards, #browseHubPanel", t("<b>Explorar</b>: elige si quieres ver por <b>categorías, marcas, países o industrias</b>.", "<b>Browse</b>: choose to explore by <b>category, brand, country or industry</b>.")],
    ["#filtersSidebar, #brandFiltersSidebar", t("<b>Filtros</b>: combina industria, país, categoría y marca para acotar la lista.", "<b>Filters</b>: combine industry, country, category and brand to narrow the list.")],
    ["#activeFilters", t("Aquí ves los <b>filtros activos</b>; quítalos con un clic.", "Your <b>active filters</b> show here; remove them with one click.")],
    ["#sortSelect", t("<b>Ordenar</b> los resultados.", "<b>Sort</b> the results.")],
    ["#productsGrid, #brandsGrid, #categoriesGrid", t("<b>Resultados</b>: haz clic en un producto para abrir su ficha técnica.", "<b>Results</b>: click a product to open its datasheet page.")],
    ["#searchInput", t("¿Sabes el código? Búscalo directo aquí.", "Know the code? Search it directly here.")],
  ],
  ficha: [
    ["#product-info", t("<b>Identificación</b>: nombre, marca, SKU y país de origen del equipo.", "<b>Identification</b>: name, brand, SKU and country of origin.")],
    ["#product-specs-preview", t("<b>Datos clave</b> de un vistazo.", "<b>Key data</b> at a glance.")],
    ["#stickyTabs", t("<b>Pestañas</b>: salta a descripción, especificaciones, documentos y tablas.", "<b>Tabs</b>: jump to description, specs, documents and tables.")],
    ["#specs", t("<b>Especificaciones</b> técnicas completas.", "Full technical <b>specifications</b>.")],
    ["#manuals", t("<b>Documentos</b>: fichas técnicas, manuales y guías para descargar.", "<b>Documents</b>: datasheets, manuals and guides to download.")],
    ["#tablas", t("<b>Tablas</b> de modelos y series para comparar versiones.", "Model and series <b>tables</b> to compare versions.")],
    ["#ingproExplodedModule", t("<b>Despiece técnico</b>: busca repuestos por figura, sistema o número de parte y agrégalos a tu RFQ.", "<b>Exploded view</b>: find spare parts by figure, system or part number and add them to your RFQ."), { gesto: "Disassemble", despues: "Assemble" }],
    [".add-to-cart-btn", t("<b>Cotizar</b>: agrega el equipo a tu lista (si tiene opciones, te lleva al configurador).", "<b>Quote</b>: add it to your list (if it has options, it opens the configurator).")],
    [".whatsapp-float", t("¿Dudas técnicas? Escríbenos por <b>WhatsApp</b>.", "Technical questions? Message us on <b>WhatsApp</b>.")],
  ],
  config: [
    [".summary-panel", t("<b>Resumen</b>: aquí se arma el <b>SKU</b> a medida que eliges opciones.", "<b>Summary</b>: the <b>SKU</b> builds up here as you choose options.")],
    [".cfg-frame, .option-sections", t("<b>Pasos del configurador</b>: en cada tarjeta eliges una opción; las no compatibles aparecen bloqueadas con el motivo.", "<b>Configurator steps</b>: pick one option per card; incompatible ones are locked with the reason.")],
    [".cfg-ds-btn", t("<b>Datasheet</b>: al completar, genera la hoja técnica de tu configuración para imprimir o descargar.", "<b>Datasheet</b>: once complete, generate your configuration's datasheet to print or download.")],
    [".add-to-cart-btn", t("<b>Solicitar cotización</b> con tu configuración exacta.", "<b>Request a quote</b> with your exact configuration.")],
  ],
  carrito: [
    ["#cartItems", t("<b>Tu lista</b>: revisa productos y cantidades.", "<b>Your list</b>: check products and quantities.")],
    ["#quoteBtn", t("<b>Enviar solicitud</b>: un asesor te responde con precio y tiempo de entrega.", "<b>Send request</b>: an advisor replies with price and lead time.")],
    [".whatsapp-float", t("¿Urgente? Escríbenos por <b>WhatsApp</b>.", "Urgent? Message us on <b>WhatsApp</b>.")],
  ],
};
let avanzar = null;
const siguiente = () => { const f = avanzar; avanzar = null; f?.(); };
const esperarSiguiente = (ms) => new Promise((res) => { avanzar = res; setTimeout(() => { if (avanzar === res) siguiente(); }, ms); });

async function iniciarTour() {
  const lista = TOURS[tipoPagina] || TOURS.inicio;
  const pasos = lista.map(([sel, msg, extra]) => [[...document.querySelectorAll(sel)].find(visibleEl) || document.querySelector(sel), msg, extra || {}])
    .filter(([el]) => el && rectDe(el).width);
  if (!pasos.length || !mixer || enTour) return;
  if (guia) salirGuia(true);
  enTour = true;
  const habiaPanel = panelAbierto();
  cerrarPanel(true); ocultarTip();
  await despegar();
  let i = 0;
  for (const [el, msg, extra] of pasos) {
    if (!enTour) break;
    i++;
    el.scrollIntoView({ behavior: reducido ? "auto" : "smooth", block: "center" });
    await esperar(600);
    await irVolando(el);
    if (!enTour) break;
    señalar(el, 60000); mira.objetivo = el;
    gesto(extra.gesto || direccion(el));
    avisar(`<div class="ingy-guia-h">${i}/${pasos.length}</div>${msg}`,
      [{ txt: i < pasos.length ? t("Siguiente ▶", "Next ▶") : t("Terminar", "Finish"), accion: siguiente, principal: true },
       { txt: t("Salir", "Exit"), accion: () => { enTour = false; siguiente(); } }], { ms: 60000, hablando: false });
    await esperarSiguiente(9000 + msg.length * 25);
    mira.objetivo = null;
    if (extra.despues) gesto(extra.despues);
  }
  const cancelado = !enTour;
  ocultarTip(); foco.classList.remove("visible");
  enTour = false;
  await aterrizar();
  if (cancelado) { cara("Sad", 1400); return; }
  avisar(t("¡Listo! Ya conoces esta página. Haz clic en mí cuando quieras. 😊", "Done! Now you know this page. Click me anytime. 😊"),
    [tipoPagina === "config" ? { txt: t("🧩 Guíame paso a paso", "🧩 Guide me step by step"), accion: () => iniciarGuia(), principal: true }
                             : { txt: t("💬 Abrir chat", "💬 Open chat"), accion: () => abrirPanel(), principal: true }], { despues: "Thumbs_Up", ms: 8000 });
  if (habiaPanel && tipoPagina !== "config") abrirPanel(true);
}
addEventListener("resize", () => { if (!enTour && !guia) moverRoot(0, 0); });

/* ---------- Configurador: leer, explicar y acompañar ---------- */
function cfgContexto() {
  const frame = document.querySelector(".cfg-frame");
  if (frame) { let doc = null; try { doc = frame.contentDocument; } catch {} if (doc && doc.getElementById("steps")) return { tipo: "html", frame, doc }; return { tipo: "cargando", frame }; }
  if (document.querySelector(".option-section")) return { tipo: "pasos", doc: document };
  return null;
}
const texto = (el, quitar = "") => { if (!el) return ""; const c = el.cloneNode(true); if (quitar) c.querySelectorAll(quitar).forEach((n) => n.remove()); return c.textContent.replace(/\s+/g, " ").trim(); };
const corto = (s, n = 110) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s);
function cfgPasos(ctx) {
  if (ctx.tipo === "html") {
    return [...ctx.doc.querySelectorAll("#steps .grp-card")].map((card) => {
      const h2 = card.querySelector("h2"), req = h2?.querySelector(".req");
      const estado = req?.classList.contains("ok") ? "ok" : /opci|option/i.test(req?.textContent || "") ? "opc" : "pend";
      return {
        el: card, titulo: texto(h2, ".stepn, .req"), estado, hint: texto(card.querySelector(".hint")),
        opciones: [...card.querySelectorAll("label.opt")].map((o) => ({
          el: o, code: texto(o.querySelector(".c")), desc: texto(o.querySelector(".d"), ".why"),
          on: o.classList.contains("on") || !!o.querySelector("input:checked"), dis: o.classList.contains("dis"), why: texto(o.querySelector(".why")),
        })),
      };
    });
  }
  if (ctx.tipo === "pasos") {
    return [...document.querySelectorAll(".option-section")].map((sec) => {
      const opciones = [...sec.querySelectorAll(".cfg-option-row")].map((o) => ({
        el: o, code: texto(o.querySelector(".cfg-option-code")), desc: texto(o.querySelector(".cfg-option-label")),
        on: !!o.querySelector("input:checked"), dis: !!o.querySelector("input:disabled"), why: "",
      }));
      return { el: sec, titulo: texto(sec.querySelector("h3")), hint: texto(sec.querySelector(".option-section__desc")),
        estado: opciones.some((o) => o.on) ? "ok" : "pend", opciones, visible: sec.style.display !== "none" };
    });
  }
  return [];
}
function cfgEstado(ctx) {
  if (ctx?.tipo === "html") {
    const sku = ctx.doc.getElementById("sku");
    return { completo: !!(sku && !sku.classList.contains("pending") && texto(sku)), sku: texto(sku), resumen: texto(ctx.doc.getElementById("skuAlt")).replace(/^›\s*/, ""),
      bom: [...ctx.doc.querySelectorAll("#bom li:not(.miss)")].map((li) => texto(li)).filter(Boolean), aviso: texto(ctx.doc.getElementById("warn")) };
  }
  const part = document.querySelector(".part-number");
  const pasos = ctx ? cfgPasos(ctx) : [];
  return { completo: pasos.length > 0 && pasos.every((p) => p.estado === "ok"), sku: texto(part), resumen: "", bom: [], aviso: "" };
}
const cfgClick = (sel) => { const b = document.querySelector(sel); if (b && !b.disabled) { b.click(); gesto("Thumbs_Up"); } else { gesto("Confused"); avisar(t("Primero completa la configuración. 😉", "Complete the configuration first. 😉"), [], { ms: 4000 }); } };

function explicarPaso(i) {
  const ctx = cfgContexto(); if (!ctx || !guia) return;
  const pasos = cfgPasos(ctx); if (!pasos.length) return;
  guia.i = Math.max(0, Math.min(i, pasos.length - 1));
  const p = pasos[guia.i];
  const est = p.estado === "ok" ? "✅ " + t("Listo", "Done") : p.estado === "opc" ? t("Opcional", "Optional") : "⏳ " + t("Pendiente", "Pending");
  let html = `<div class="ingy-guia-h">${t("Paso", "Step")} ${guia.i + 1}/${pasos.length} · ${est}</div><b>${esc(p.titulo || t("Opciones", "Options"))}</b>`;
  const elegido = p.opciones.find((o) => o.on), libres = p.opciones.filter((o) => !o.dis), bloqueadas = p.opciones.filter((o) => o.dis && o.why);
  if (elegido) html += `<p>✅ ${t("Elegiste", "You chose")} <b>${esc(elegido.code)}</b>${elegido.desc ? " — " + esc(corto(elegido.desc)) : ""}</p>`;
  else if (libres.length) html += `<p>${t("Elige una opción:", "Pick one option:")}</p><ul class="ingy-lista">${libres.slice(0, 4).map((o) => `<li><b>${esc(o.code)}</b>${o.desc ? " — " + esc(corto(o.desc, 80)) : ""}</li>`).join("")}${libres.length > 4 ? `<li>${t(`y ${libres.length - 4} más…`, `and ${libres.length - 4} more…`)}</li>` : ""}</ul>`;
  if (bloqueadas.length) html += `<p>⛔ ${bloqueadas.slice(0, 2).map((o) => `<b>${esc(o.code)}</b>: ${esc(o.why)}`).join(" · ")}</p>`;
  if (p.hint) html += `<p>💡 ${esc(corto(p.hint, 170))}</p>`;
  const ultimo = guia.i >= pasos.length - 1;
  p.el.scrollIntoView({ behavior: reducido ? "auto" : "smooth", block: "center" });
  setTimeout(async () => {
    if (!guia) return;
    await irVolando(p.el);
    if (!guia) return;
    señalar(p.el, 60000); mira.objetivo = p.el;
    gesto(elegido ? "Thumbs_Up" : direccion(p.el));
    avisar(html, [
      guia.i > 0 ? { txt: t("◀ Anterior", "◀ Back"), accion: () => explicarPaso(guia.i - 1) } : null,
      ultimo ? { txt: t("📋 Ver resumen", "📋 Summary"), accion: () => cfgFinal(), principal: true } : { txt: t("Siguiente ▶", "Next ▶"), accion: () => cfgSiguiente(), principal: true },
      { txt: t("Salir", "Exit"), accion: () => salirGuia() },
    ].filter(Boolean), { ms: 600000, hablando: false, ancho: true });
  }, 450);
}
function cfgSiguiente() {
  const ctx = cfgContexto(); if (!ctx || !guia) return;
  if (ctx.tipo === "pasos") { const b = document.getElementById("nextBtn"); if (b && b.offsetParent) b.click(); setTimeout(() => explicarPaso(cfgPasos(ctx).findIndex((p) => p.visible)), 400); return; }
  explicarPaso(guia.i + 1);
}
async function iniciarGuia() {
  let ctx = cfgContexto();
  if (!ctx) return responderConfig();
  if (ctx.tipo === "cargando") { avisar(t("Un segundo, el configurador está cargando…", "One second, the configurator is loading…"), [], { antes: "Energy_Charge", ms: 3000 }); for (let k = 0; k < 20 && cfgContexto()?.tipo === "cargando"; k++) await esperar(500); ctx = cfgContexto(); if (!ctx || ctx.tipo === "cargando") return; }
  if (enTour) enTour = false;
  cerrarPanel(true); ocultarTip();
  guia = { i: 0 };
  await despegar();
  const pasos = cfgPasos(ctx);
  const primero = ctx.tipo === "pasos" ? Math.max(0, pasos.findIndex((p) => p.visible)) : Math.max(0, pasos.findIndex((p) => p.estado === "pend"));
  explicarPaso(primero);
}
async function salirGuia(silencioso = false) {
  if (!guia) return;
  guia = null; mira.objetivo = null; ocultarTip(); foco.classList.remove("visible");
  await aterrizar();
  if (!silencioso) cara("Sad", 1200);
}
function cfgFinal() {
  const ctx = cfgContexto(); const e = cfgEstado(ctx);
  if (!e.completo) {
    const pend = cfgPasos(ctx).findIndex((p) => p.estado === "pend");
    if (pend >= 0 && guia) { gesto("Alert"); avisar(t("Aún falta un paso por completar. Te llevo.", "There's still a step to complete. Let me take you there."), [], { ms: 2500 }); setTimeout(() => explicarPaso(pend), 1400); return; }
  }
  salirGuia(true).then(() => resumenConfig());
}
function resumenConfig() {
  const ctx = cfgContexto();
  if (!ctx || ctx.tipo === "cargando") return responderConfig();
  const e = cfgEstado(ctx), pasos = cfgPasos(ctx);
  abrirPanel(true);
  const filas = pasos.map((p) => { const o = p.opciones.find((x) => x.on); return `<dt>${esc(corto(p.titulo, 40))}</dt><dd>${o ? esc(o.code) : p.estado === "opc" ? "—" : "⏳"}</dd>`; }).join("");
  decirChat((e.completo ? t("🎉 ¡Configuración completa!", "🎉 Configuration complete!") : t("Así va tu configuración:", "Here's your configuration so far:")) +
    (e.sku ? `<p>SKU: <b>${esc(e.sku)}</b></p>` : "") + (e.resumen ? `<p>${esc(e.resumen)}</p>` : "") +
    (filas ? `<dl class="ingy-ficha">${filas}</dl>` : "") +
    (e.bom.length ? `<p><b>${t("Lista de pedido", "Order list")}</b></p><ul class="ingy-lista">${e.bom.slice(0, 8).map((b) => `<li>• ${esc(b)}</li>`).join("")}</ul>` : "") +
    chipsHtml([
      e.completo ? chipA(t("📄 Ver datasheet", "📄 View datasheet"), "cfgds") : chipA(t("🧩 Seguir configurando", "🧩 Keep configuring"), "guia"),
      e.completo ? chipA(t("🧾 Solicitar cotización", "🧾 Request a quote"), "cfgcotizar", 'class="ingy-chip ingy-principal"') : null,
      chipA(t("🎧 Ayuda de un asesor", "🎧 Help from an advisor"), "humano"),
    ]), { gestoTras: e.completo ? "Celebrate" : "Present" });
}
function responderConfig() {
  const ctx = cfgContexto();
  if (ctx) { decirChat(t("¡Claro! Te acompaño paso a paso por el configurador. 🧩", "Sure! I'll walk you through the configurator step by step. 🧩"), { gestoTras: "Transform" }); setTimeout(() => iniciarGuia(), 1200); return; }
  const boton = document.querySelector(".add-to-cart-btn");
  const lleva = boton && /opciones/i.test(boton.getAttribute("href") || "");
  decirChat(t("Algunos equipos se <b>arman por pasos</b> en el configurador: eliges cada opción (voltaje, accesorios, versión…), se genera el <b>SKU exacto</b> y un <b>datasheet</b> para cotizar. ",
              "Some products are <b>built step by step</b> in the configurator: you pick each option (voltage, accessories, version…), and it generates the <b>exact SKU</b> and a <b>datasheet</b> for your quote. ") +
    (lleva ? t("Este equipo tiene configurador: entra con el botón de cotizar.", "This product has a configurator: open it with the quote button.")
           : t("Cuando un equipo lo tenga, verás el botón para configurarlo en su ficha.", "When a product has one, you'll see the configure button on its page.")) +
    chipsHtml([lleva ? `<a class="ingy-chip ingy-principal" href="${esc(boton.getAttribute("href"))}">🧩 ${t("Ir al configurador", "Open configurator")}</a>` : null, chipA(t("🎧 Que me ayude un asesor", "🎧 Get help from an advisor"), "humano")]),
    { gestoTras: "Transform" });
}

// Reacciones en vivo a lo que el visitante elige en el configurador
let cfgFirma = "", cfgCompleto = false, cfgAviso = "", cfgObs = null, cfgDoc = null;
function vigilarConfigurador() {
  const revisar = () => {
    const ctx = cfgContexto();
    if (!ctx || ctx.tipo === "cargando") return;
    if (ctx.doc !== cfgDoc) {
      cfgObs?.disconnect(); cfgDoc = ctx.doc;
      cfgObs = new MutationObserver(() => { clearTimeout(revisar.t); revisar.t = setTimeout(revisar, 350); });
      cfgObs.observe(ctx.tipo === "html" ? ctx.doc.body : document.querySelector(".configurator-container") || document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "style"] });
      ctx.doc.addEventListener("change", () => { clearTimeout(revisar.t); revisar.t = setTimeout(revisar, 250); }, true);
      cfgFirma = ""; cfgCompleto = cfgEstado(ctx).completo; cfgAviso = cfgEstado(ctx).aviso;
    }
    const pasos = cfgPasos(ctx), e = cfgEstado(ctx);
    const firma = pasos.map((p) => p.opciones.filter((o) => o.on).map((o) => o.code).join("+")).join("|");
    if (cfgFirma && firma !== cfgFirma && !enTour) {
      gesto("Transform"); cara("Happy", 1400); // CLIPS.md: cambio de configuración
      if (guia) {
        const actual = pasos[guia.i];
        if (actual && actual.estado === "ok") { const sig = pasos.findIndex((p, k) => k > guia.i && p.estado === "pend"); setTimeout(() => guia && explicarPaso(sig >= 0 ? sig : guia.i), 1300); }
        else setTimeout(() => guia && explicarPaso(guia.i), 600);
      }
    }
    cfgFirma = firma;
    if (e.aviso && e.aviso !== cfgAviso) { gesto("Alert"); cara("Alert", 1800); if (!guia) avisar("⚠️ " + esc(corto(e.aviso, 200)), [], { ms: 8000 }); }
    cfgAviso = e.aviso;
    if (e.completo && !cfgCompleto) {
      cfgCompleto = true;
      const fin = () => { gesto("Celebrate"); cara("Excited", 2600); energia = 1; setTimeout(() => (energia = 0), 2600);
        avisar(t(`🎉 ¡Configuración completa! SKU <b>${esc(e.sku)}</b>.`, `🎉 Configuration complete! SKU <b>${esc(e.sku)}</b>.`),
          [{ txt: t("📄 Ver datasheet", "📄 View datasheet"), accion: () => cfgClick(".cfg-ds-btn"), principal: true },
           { txt: t("🧾 Cotizar", "🧾 Quote"), accion: () => cfgClick(".add-to-cart-btn") },
           { txt: t("📋 Resumen", "📋 Summary"), accion: () => resumenConfig() }], { ms: 15000, ancho: true }); };
      if (guia) salirGuia(true).then(fin); else fin();
    } else if (!e.completo) cfgCompleto = false;
  };
  setInterval(revisar, 1500);
  revisar();
}

// Despiece técnico: INGY se desarma cuando aparece la vista explotada (CLIPS.md)
function vigilarDespiece() {
  let io = null, avisado = false, desarmado = false;
  const buscarModulo = setInterval(() => {
    const m = document.getElementById("ingproExplodedModule");
    if (!m || io) return;
    clearInterval(buscarModulo);
    io = new IntersectionObserver(([en]) => {
      if (enTour || guia) return;
      if (en.isIntersecting && en.intersectionRatio > 0.3 && !desarmado) {
        desarmado = true; gesto("Disassemble");
        if (!avisado) { avisado = true; setTimeout(() => avisar(t("Esta es la <b>vista explotada</b>: busca repuestos por figura o número de parte y agrégalos a tu RFQ.", "This is the <b>exploded view</b>: find parts by figure or part number and add them to your RFQ."), [], { ms: 9000 }), 1200); }
      } else if (!en.isIntersecting && desarmado) { desarmado = false; gesto("Assemble"); }
    }, { threshold: [0, 0.3] });
    io.observe(m);
  }, 1500);
  setTimeout(() => clearInterval(buscarModulo), 30000);
}


/* =========================================================================
   Interacción con INGY (clic, doble clic, hover, minimizar, sueño)
   ========================================================================= */
let clicTimer = null;
stage.addEventListener("click", () => {
  if (enTour) { enTour = false; return; }
  clearTimeout(clicTimer);
  clicTimer = setTimeout(() => { if (dormido) despertar(); else panelAbierto() ? cerrarPanel() : abrirPanel(); }, 260);
});
stage.addEventListener("dblclick", (e) => {
  e.preventDefault(); clearTimeout(clicTimer);
  if (Math.random() < 0.35) return paseo({ clip: "Happy" });
  const trucos = [["Disassemble", "Assemble"], ["Spin"], ["Magnetic_Orbit"], ["Transform"], ["Energy_Charge"], ["Rotate_360"], ["Celebrate"]];
  ejecutarTruco(trucos[Math.floor(Math.random() * trucos.length)]);
});
stage.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); dormido ? despertar() : abrirPanel(); } });
let ultimoCurioso = 0;
stage.addEventListener("pointerenter", () => {
  if (dormido) return despertar();
  if (!ocupado && performance.now() - ultimoCurioso > 15000) { ultimoCurioso = performance.now(); gesto("Curious"); }
});

$("#ingy-min", root).addEventListener("click", (e) => { e.stopPropagation(); minimizar(); });
$("#ingy-dock", root).addEventListener("click", () => restaurar());
async function minimizar() {
  ocultarTip(); cerrarPanel(true); if (guia) salirGuia(true);
  await Promise.race([gesto("Power_Off"), esperar(1800)]);
  root.classList.add("ingy-minimizado"); visible = false; store.set("ingy-minimizado", "1");
}
function restaurar() {
  root.classList.remove("ingy-minimizado"); visible = !document.hidden; clock.getDelta(); store.set("ingy-minimizado", null);
  gesto("Power_On", "Wave");
  setTimeout(() => avisar(t("¡Volví! Haz clic en mí si necesitas algo.", "I'm back! Click me if you need anything."), [], { ms: 5000 }), 1200);
}

let timerSueno = null;
function actividad() { clearTimeout(timerSueno); timerSueno = setTimeout(dormir, 75000); }
async function dormir() {
  if (!mixer || enTour || guia || panelAbierto() || tip.classList.contains("visible") || root.classList.contains("ingy-minimizado")) return (timerSueno = setTimeout(dormir, 30000));
  ++turno; ocupado = true;
  await reproducir("Sleep", { bucle: false });
  dormido = true;
}
function despertar() { if (!dormido) return; dormido = false; gesto("Wake_Up"); cara("Surprised", 900); }
["keydown", "scroll", "touchstart"].forEach((ev) => addEventListener(ev, () => { actividad(); if (dormido && ev !== "scroll") despertar(); }, { passive: true }));

/* =========================================================================
   Reacciones a lo que hace el visitante en la página
   ========================================================================= */
function vigilarBusqueda() {
  const inp = document.getElementById("searchInput"), res = document.getElementById("searchResults");
  if (!inp) return;
  let timer = null;
  inp.addEventListener("input", () => {
    if (!mixer || enTour) return;
    if (actual?.getClip().name !== "Scan") bucle("Scan");
    cara("Analyzing", 1600);
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const q = inp.value.trim();
      if (q.length < 3) return reposo();
      const sinResultados = !res || !res.querySelector("img") || res.style.display === "none";
      if (!sinResultados) { gesto("Point_Up"); cara("Happy", 1500); return; }
      gesto("Confused");
      avisar(t(`¿No aparece <b>“${esc(q)}”</b>? Déjame buscarlo a fondo o pedírselo a un asesor.`, `Can't find <b>“${esc(q)}”</b>? Let me dig deeper or ask an advisor.`),
        [{ txt: t("🤖 Búscalo tú, INGY", "🤖 You search it, INGY"), q, principal: true },
         { txt: "💬 WhatsApp", href: waLink(t("Hola INGPRO, estoy buscando: ", "Hello INGPRO, I'm looking for: ") + q), nueva: true }], { ms: 9000 });
    }, 1300);
  });
  inp.addEventListener("blur", () => { if (actual?.getClip().name === "Scan") reposo(); });
}
function vigilarCarrito() {
  const el = document.getElementById("cartCount");
  if (!el) return;
  const num = () => parseInt((el.textContent.match(/\d+/) || ["0"])[0], 10);
  let previo = num();
  new MutationObserver(() => {
    const n = num();
    if (n > previo) {
      cara("Excited", 2500); energia = 1; setTimeout(() => (energia = 0), 2500);
      if (panelAbierto()) { decirChat(t(`¡Agregado a tu cotización! Ya llevas <b>${n}</b>. 🎉`, `Added to your quote! You now have <b>${n}</b>. 🎉`), { gestoTras: "Celebrate" }); }
      else avisar(t(`¡Agregado a tu cotización! Ya llevas <b>${n}</b>. 🎉`, `Added to your quote! You now have <b>${n}</b>. 🎉`),
        [{ txt: t("🧾 Ver mi cotización", "🧾 View my quote"), href: URLS.carrito, principal: true }], { antes: "Celebrate", ms: 7000 });
      señalar(el.closest("a") || el, 2500);
    }
    previo = n;
  }).observe(el, { childList: true, characterData: true, subtree: true });
}
function vigilarScroll() {
  let avisado = false, timer = null;
  addEventListener("scroll", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!avisado && !enTour && scrollY > innerHeight * 3 && !tip.classList.contains("visible") && !panelAbierto() && !dormido) {
        avisado = true;
        avisar(t("Llevas un buen recorrido. ¿Volvemos arriba?", "That's quite a scroll. Back to the top?"),
          [{ txt: t("⬆ Volver arriba", "⬆ Back to top"), accion: () => { gesto("Point_Up"); scrollTo({ top: 0, behavior: "smooth" }); } }], { antes: "Look_Up", ms: 7000 });
      }
    }, 1800);
  }, { passive: true });
}

function bienvenida() {
  const primera = !store.sget("ingy-visto");
  store.sset("ingy-visto", "1");
  if (tipoPagina === "config") {
    gesto(primera ? "Welcome" : "Wave");
    setTimeout(async () => {
      for (let k = 0; k < 24 && (!cfgContexto() || cfgContexto().tipo === "cargando"); k++) await esperar(500);
      if (!cfgContexto() || tip.classList.contains("visible") || panelAbierto() || guia || enTour) return;
      const n = cfgPasos(cfgContexto()).length;
      avisar(t(`Este equipo se arma en <b>${n || "varios"} pasos</b>. ¿Te guío y te explico cada opción?`, `This product is built in <b>${n || "a few"} steps</b>. Want me to guide you through each option?`),
        [{ txt: t("🧩 Guíame paso a paso", "🧩 Guide me step by step"), accion: () => iniciarGuia(), principal: true },
         { txt: t("🧭 Explícame la página", "🧭 Explain the page"), accion: () => iniciarTour() }],
        { antes: "Transform", ms: 16000 });
    }, 2500);
    return;
  }
  if (tipoPagina === "ficha") {
    gesto(primera ? "Present" : "Wave"); // CLIPS.md: apertura de ficha de producto
    setTimeout(() => {
      if (tip.classList.contains("visible") || panelAbierto()) return;
      const n = datosFicha().nombre;
      avisar(n ? t(`¿Te interesa <b>${esc(n)}</b>? Te resumo la ficha o te ayudo a cotizarlo.`, `Interested in <b>${esc(n)}</b>? I can summarize it or help you get a quote.`)
               : t("¿Te resumo esta ficha o te ayudo a cotizar?", "Want a summary of this page or a quote?"),
        [{ txt: t("📋 Resúmela", "📋 Summarize"), accion: () => { abrirPanel(true); historial.push({ q: "yo", h: t("Resúmeme esta ficha", "Summarize this page") }); pintarMensaje("yo", t("Resúmeme esta ficha", "Summarize this page")); resumirFicha(); }, principal: true },
         { txt: "💬 " + t("Cotizar", "Quote"), href: waLink(t(`Hola INGPRO, quiero cotizar: ${n}\n${urlPublica(location.href)}`, `Hello INGPRO, I'd like a quote for: ${n}\n${urlPublica(location.href)}`)), nueva: true }],
        { antes: "Present", ms: 12000 });
    }, primera ? 4500 : 8000);
    return;
  }
  if (!primera) { gesto("Wave"); return; }
  setTimeout(() => avisar(
    t("¡Hola! Soy <b>INGY</b>, tu asesor virtual. Pregúntame por cualquier equipo, marca o SKU.", "Hi! I'm <b>INGY</b>, your virtual advisor. Ask me about any product, brand or SKU."),
    [{ txt: t("💬 Preguntarle a INGY", "💬 Ask INGY"), accion: () => abrirPanel(), principal: true },
     { txt: t("🧭 Explícame esta página", "🧭 Explain this page"), accion: () => iniciarTour() }],
    { antes: "Welcome", ms: 11000 }), 500);
}


/* =========================================================================
   Vida propia y galería de animaciones (usa todos los clips de INGY-final)
   ========================================================================= */
// Interacción reciente del visitante: INGY no hace rutinas mientras alguien lee, escribe o hace scroll
let ultimaInteraccion = Date.now(), rutinasHechas = 0, paseosHechos = 0;
["scroll", "keydown", "pointerdown", "wheel", "touchstart"].forEach((ev) => addEventListener(ev, () => (ultimaInteraccion = Date.now()), { passive: true, capture: true }));
const puedeRutina = () => CFG.vidaPropia && mixer && !reducido && !enTour && !guia && !enVuelo && !panelAbierto() && !tip.classList.contains("visible") &&
  !dormido && !ocupado && !root.classList.contains("ingy-minimizado") && !document.hidden && innerWidth >= 1024 &&
  Date.now() - ultimaInteraccion > 6000 && rutinasHechas < 8;
const azar = (a) => a[Math.floor(Math.random() * a.length)];

// Vuela a inspeccionar algo visible de la página (una imagen de producto, un título) y vuelve
async function paseo({ objetivo, clip } = {}) {
  if (enVuelo || enTour || guia || !mixer) return;
  const vw = document.documentElement.clientWidth, vh = innerHeight;
  if (!objetivo) {
    const candidatos = [...document.querySelectorAll("main img, .product-card img, .Category-grid img, #productsGrid img, h1, h2")]
      .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 60 && r.height > 30 && r.top > 80 && r.bottom < vh - 40 && r.left > 0 && r.right < vw; });
    objetivo = candidatos.length ? azar(candidatos) : null;
  }
  enTour = true; // un clic en INGY lo interrumpe y aterriza
  await despegar();
  if (objetivo && enTour) await irVolando(objetivo);
  else if (enTour) { await volarA(-(180 + Math.random() * vw * 0.35), -(60 + Math.random() * vh * 0.3)); await reproducir("Brake", { bucle: false }); reproducir("Hover", { bucle: true }); }
  if (enTour) {
    if (objetivo) { mira.objetivo = objetivo; señalar(objetivo, 2600); }
    const c = clip || azar(["Scan", "Analyze", "Curious", "Look_Down", "Thinking", "Happy"]);
    if (ANIM[c]?.loop) { bucle(c); await esperar(2600); } else await reproducir(c, { bucle: false });
    mira.objetivo = null;
  }
  enTour = false;
  await aterrizar();
}
const RUTINAS = [
  [3, () => (paseosHechos++ < 2 ? paseo() : gesto("Look_Left", "Look_Right"))],
  [1, () => gesto("Look_Left", "Look_Right")],
  [1, () => gesto("Look_Up", "Curious")],
  [1, () => { bucle("Rotate_360"); setTimeout(() => actual?.getClip().name === "Rotate_360" && reposo(), 3000); }],
  [1, () => { bucle("Spin"); setTimeout(() => actual?.getClip().name === "Spin" && reposo(), 2500); }],
  [1, () => { bucle("Magnetic_Orbit"); energia = 1; setTimeout(() => { energia = 0; actual?.getClip().name === "Magnetic_Orbit" && reposo(); }, 3600); }],
  [1, () => { energia = 1; gesto("Energy_Charge"); setTimeout(() => (energia = 0), 2800); }],
  [1, () => gesto("Disassemble", "Assemble")],
  [1, () => gesto("Thinking")],
  [1, () => { gesto("Happy"); cara("Wink", 1500); }],
];
function vidaPropia() {
  setTimeout(async () => {
    if (puedeRutina()) {
      const total = RUTINAS.reduce((a, [p]) => a + p, 0);
      let r = Math.random() * total;
      const elegida = RUTINAS.find(([p]) => (r -= p) < 0) || RUTINAS[0];
      rutinasHechas++;
      try { await elegida[1](); } catch (e) { console.warn("[INGY]", e); }
    }
    vidaPropia();
  }, 25000 + Math.random() * 20000);
}
// Al entrar: despega, da una vuelta, frena, saluda en el aire y aterriza
async function entradaVolando() {
  if (!CFG.entradaVolando || reducido || innerWidth < 1024 || !mixer) return reproducir("Welcome", { bucle: false });
  const vw = document.documentElement.clientWidth;
  enTour = true;
  await despegar();
  if (enTour) { await volarA(-Math.min(260, vw * 0.25), -Math.min(170, innerHeight * 0.25)); await reproducir("Brake", { bucle: false }); }
  if (enTour) await reproducir("Welcome", { bucle: false });
  enTour = false;
  await aterrizar();
}

// Galería: todos los clips en el chat
const GALERIA = [
  [t("✈️ Vuelo", "✈️ Flight"), ["Takeoff", "Fly", "Fly_Fast", "Fly_Left", "Fly_Right", "Brake", "Landing", "Spin", "Hover"]],
  [t("👋 Gestos", "👋 Gestures"), ["Wave", "Welcome", "Goodbye", "Present", "Thumbs_Up", "Happy", "Celebrate", "Talk", "Point_Left", "Point_Right", "Point_Up", "Point_Down"]],
  [t("👀 Mirar y pensar", "👀 Look & think"), ["Idle", "Blink", "Look_Left", "Look_Right", "Look_Up", "Look_Down", "Curious", "Thinking", "Analyze", "Scan", "Confused", "Alert"]],
  [t("⚡ Especiales", "⚡ Specials"), ["Disassemble", "Assemble", "Magnetic_Orbit", "Energy_Charge", "Transform", "Rotate_360", "Power_Off", "Power_On", "Sleep", "Wake_Up"]],
  [t("😊 Caras", "😊 Faces"), Object.keys(ANIM).filter((n) => n.startsWith("Expression_"))],
];
function mostrarGaleria() {
  const nombres = new Set(Object.keys(acts));
  const html = t(`Tengo <b>${nombres.size}</b> animaciones. Toca una y la hago:`, `I have <b>${nombres.size}</b> animations. Tap one and I'll do it:`) +
    GALERIA.map(([titulo, lista]) => {
      const l = (lista.length ? lista : [...nombres].filter((n) => n.startsWith("Expression_"))).filter((n) => nombres.has(n));
      return l.length ? `<p class="ingy-gal-h">${titulo}</p>${chipsHtml(l.map((n) => chipA(n.replace("Expression_", "").replace(/_/g, " "), "clip", `data-clip="${n}"`)))}` : "";
    }).join("") +
    chipsHtml([chipA(t("🎲 Sorpréndeme", "🎲 Surprise me"), "clip", 'data-clip="__azar"')]);
  decirChat(html, { gestoTras: "Present" });
}
async function hacerClip(n) {
  if (n === "__azar") n = azar(Object.keys(acts).filter((x) => !/^(Idle|Hover|Blink)$/.test(x)));
  if (n.startsWith("Expression_")) { reposo(); cara(n.slice(11), 3000); return; }
  if (/^(Takeoff|Fly|Fly_Fast|Fly_Left|Fly_Right|Brake|Landing)$/.test(n)) {
    // Los clips de vuelo se ven mejor volando de verdad
    const vw = document.documentElement.clientWidth, dx = n === "Fly_Right" ? -60 : -Math.min(320, vw * 0.3), dy = n === "Fly_Fast" ? -40 : -140;
    enTour = true; await despegar();
    if (enTour) { if (n === "Fly_Right") { await volarA(-Math.min(320, vw * 0.3), -100); } await volarA(n === "Fly_Right" ? 0 : dx, dy, n === "Fly_Fast" ? 700 : undefined); }
    if (enTour) { await reproducir("Brake", { bucle: false }); reproducir("Hover", { bucle: true }); await esperar(600); }
    enTour = false; await aterrizar();
    return;
  }
  if (n === "Sleep") { await reproducir("Sleep", { bucle: false }); await esperar(1200); gesto("Wake_Up"); return; }
  if (n === "Power_Off") { await reproducir("Power_Off", { bucle: false }); await esperar(700); gesto("Power_On"); return; }
  if (n === "Disassemble") return gesto("Disassemble", "Assemble");
  if (ANIM[n]?.loop) { bucle(n); if (/Orbit|Charge/.test(n)) { energia = 1; } setTimeout(() => { energia = 0; if (actual?.getClip().name === n) reposo(); }, Math.max(2500, ANIM[n].duration * 1000 * (n === "Hover" || n === "Idle" ? 1 : 1.5))); return; }
  if (/Charge/.test(n)) { energia = 1; setTimeout(() => (energia = 0), 2800); }
  gesto(n);
}

/* =========================================================================
   Arranque
   ========================================================================= */
async function arrancar() {
  if (store.get("ingy-minimizado")) { root.classList.add("ingy-minimizado"); visible = false; }
  try { await iniciar3D(); }
  catch (e) { console.warn("[INGY] No se pudo cargar el modelo 3D:", e); root.remove(); panel.remove(); foco.remove(); return; }
  root.classList.remove("ingy-cargando");
  window.ingy = { gesto, cara, abrirPanel, iniciarTour, iniciarGuia, resumenConfig, preguntar, acts, paseo, hacerClip, mostrarGaleria };
  reposo(); parpadeoAuto();
  vigilarBusqueda(); vigilarCarrito(); vigilarScroll();
  if (tipoPagina === "config") vigilarConfigurador();
  if (tipoPagina === "ficha") vigilarDespiece();
  actividad();
  if (!root.classList.contains("ingy-minimizado")) {
    await reproducir("Power_On", { bucle: false });
    if (!store.sget("ingy-visto")) await entradaVolando();
    reposo();
    if (!reducido) bienvenida();
  }
  // Precarga del catálogo cuando el navegador esté libre
  (window.requestIdleCallback || ((f) => setTimeout(f, 2500)))(() => cargarCatalogo());
  vidaPropia();
  window.ingy = { paseo, hacerClip, mostrarGaleria, gesto, cara, abrirPanel, iniciarTour, iniciarGuia, resumenConfig, preguntar, acts }; // para probar desde la consola
}
if (document.readyState === "complete") setTimeout(arrancar, 300);
else addEventListener("load", () => setTimeout(arrancar, 300), { once: true });
