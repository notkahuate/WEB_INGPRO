/* Página de inicio (español e inglés): buscador en vivo de la portada y contador del carrito.
   Menú, idioma, sesión y barra del celular los maneja site-layout.js. */
(function () {
  "use strict";

  const EN = document.documentElement.lang === "en";
  const BUSQUEDA = EN ? "/pages_us/productos_us.html?q=" : "/pages/productos.html?q=";
  const SIN_FOTO = "/img/image.png";

  const normalizar = (t) =>
    String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[®™©"”“]/g, "").replace(/-/g, " ").replace(/\s+/g, " ").trim();

  const slug = (t) =>
    String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

  const nombreDe = (p) => (EN && p.cf_item) || p.name || (EN ? "Product" : "Producto");

  /* URL de la ficha: /producto/{marca}/{modelo}/{categoria}. Misma regla que el catálogo (buildProductUrl). */
  function urlFicha(p) {
    const marca = slug(p.brand || p.cf_marca || p.marca) || "marca";
    let modelo = String(p.modelo || p.model || p.cf_modelo || "").trim();
    if (!modelo) {
      const limpio = String(p.name || "").replace(/[™®©]/g, " ").replace(/\s+/g, " ").trim();
      const m =
        limpio.match(/\b(\d{1,4}(?:-[A-Za-z][A-Za-z0-9]{0,9}){1,4})\b/) ||
        limpio.match(/\b([A-Za-z]{1,8}-?\d{2,6}[A-Za-z0-9-]{0,16})\b/) ||
        limpio.match(/\b(\d{3,6}[A-Za-z]{1,6}\d{0,4}[A-Za-z0-9-]{0,12})\b/);
      modelo = (m && m[1]) ||
        limpio.split(/[\s,/|]+/).map((t) => t.replace(/[^A-Za-z0-9-]/g, ""))
          .find((t) => /[A-Za-z]/.test(t) && /\d/.test(t) && t.length >= 3 && t.length <= 28) || "";
    }
    if (!modelo) {
      const codigo = String(p.sku || p.cf_codigo || p.codigo || p.code || "").trim();
      const opaco = /^[a-f0-9]{10,}$/i.test(codigo) || /^\d{8,}$/.test(codigo);
      modelo = codigo && !opaco ? codigo : String(p.item_id || p.id || "modelo");
    }
    const cat = String(p.categoria || p.cf_categoria || p.cf_category || p.category || "general")
      .replace(/[\s\-_/]*[(\[]?\s*[A-Za-z]{1,3}\d{2,5}[A-Za-z]{0,2}\s*[)\]]?\s*$/g, "")
      .replace(/\s*[|–—-]\s*[A-Za-z]{1,3}\d{2,5}[A-Za-z]{0,2}\s*$/g, "").trim();
    const categoria = (slug(cat) || "general").replace(/-[a-z]{1,3}\d{2,5}[a-z]{0,2}$/i, "") || "general";
    return `/${EN ? "product" : "producto"}/${marca}/${slug(modelo) || "modelo"}/${categoria}`;
  }

  function fotoDe(p) {
    if (p.imagen_url && String(p.imagen_url).trim()) return String(p.imagen_url).trim();
    try {
      const l = typeof p.imagenes_url === "string" ? JSON.parse(p.imagenes_url) : p.imagenes_url;
      const f = Array.isArray(l) ? l[0] : l;
      return (typeof f === "string" ? f : f && f.url) || SIN_FOTO;
    } catch (_) {
      return SIN_FOTO;
    }
  }

  /* El catálogo se pide una sola vez, cuando la persona va a usar el buscador */
  let catalogo = null;
  function cargarCatalogo() {
    if (!catalogo) {
      catalogo = fetch("/api/products")
        .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        .then((d) => (Array.isArray(d) ? d : d.products || d.data || []).filter((p) => p.status !== "inactive"))
        .then((l) => l.map((p) => ({ p, texto: normalizar([p.name, p.cf_item, p.cf_marca, p.brand, p.sku].join(" ")) })))
        .catch((e) => { catalogo = null; console.warn("Catálogo no disponible:", e.message); return null; });
    }
    return catalogo;
  }

  const form = document.getElementById("buscadorInicio");
  const campo = document.getElementById("searchInput");
  const lista = document.getElementById("searchResults");

  function cerrar() { lista.style.display = "none"; }

  function fila(p) {
    const a = document.createElement("a");
    a.className = "result-item";
    a.href = urlFicha(p);
    const img = document.createElement("img");
    img.src = fotoDe(p); img.alt = ""; img.loading = "lazy";
    const info = document.createElement("div");
    info.className = "result-info";
    const n = document.createElement("strong"), m = document.createElement("span");
    n.textContent = nombreDe(p);
    m.textContent = p.cf_marca || p.brand || "INGPRO";
    info.append(n, m);
    a.append(img, info);
    a.addEventListener("click", () => {
      try { localStorage.setItem("selectedProduct", JSON.stringify(p)); } catch (_) {}
    });
    return a;
  }

  async function sugerir() {
    const pedido = campo.value;
    const palabras = normalizar(pedido).split(" ").filter(Boolean);
    if (!palabras.length) return cerrar();
    const datos = await cargarCatalogo();
    if (campo.value !== pedido || !datos) return;
    const hallados = datos.filter((x) => palabras.every((w) => x.texto.includes(w))).slice(0, 7);
    lista.replaceChildren(...hallados.map((x) => fila(x.p)));
    if (!hallados.length) {
      const a = document.createElement("a");
      a.className = "result-item";
      a.href = "https://wa.me/14842634627?text=" + encodeURIComponent((EN ? "Hello, I am looking for: " : "Hola, busco: ") + pedido);
      a.textContent = EN ? "Not in the catalog yet. Ask us on WhatsApp" : "No está en el catálogo. Pregúntanos por WhatsApp";
      lista.append(a);
    }
    lista.style.display = "block";
  }

  if (form && campo && lista) {
    campo.addEventListener("focus", cargarCatalogo, { once: true });
    campo.addEventListener("input", sugerir);
    campo.addEventListener("focus", () => { if (campo.value.trim()) sugerir(); });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const q = campo.value.trim();
      if (q) window.location.href = BUSQUEDA + encodeURIComponent(q);
      else campo.focus();
    });
    form.addEventListener("keydown", (e) => { if (e.key === "Escape") { cerrar(); campo.focus(); } });
    document.addEventListener("click", (e) => { if (!form.contains(e.target)) cerrar(); });
  }

  /* Marca si la página está arriba del todo (lo usa inicio.css para el globo de INGY) */
  const marcarArriba = () => document.body.classList.toggle("ini-arriba", window.scrollY < 260);
  marcarArriba();
  window.addEventListener("scroll", marcarArriba, { passive: true });

  function contarCarrito() {
    const el = document.getElementById("cartCount");
    if (!el) return;
    let n = 0;
    try { n = (JSON.parse(sessionStorage.getItem("cartItems")) || []).reduce((s, p) => s + (Number(p.quantity) || 1), 0); } catch (_) {}
    el.textContent = `${EN ? "Cart" : "Carrito"} (${n})`;
  }
  contarCarrito();
  window.addEventListener("pageshow", contarCarrito);
})();
