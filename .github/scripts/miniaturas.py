"""Genera miniaturas livianas (webp, máx. 520 px) de las fotos de productos.

Lee los productos de https://ingprosuppliers.com/api/products, toma la misma foto
que muestra la tarjeta (getProductImageUrl en frontend/js/productos.js) y guarda
frontend/thumbs/<hash>.webp. El hash es FNV-1a de 32 bits sobre la URL, igual que
_thumbName() en productos.js / productos_us.js. Si una miniatura falta, la web
carga la foto original, así que nunca se rompe una imagen.
"""
import io
import json
import os
import struct
import sys
import urllib.parse
import urllib.request

from PIL import Image

API = "https://ingprosuppliers.com/api/products"
OUT = os.path.join("frontend", "thumbs")
MAX = 520
UA = {"User-Agent": "ingpro-miniaturas/1.0"}


def normalize(src):
    t = str(src or "").strip()
    if not t:
        return ""
    low = t.lower()
    if low.startswith("http://") or low.startswith("https://"):
        return t
    if t.startswith("//"):
        return "https:" + t
    return "https://ingprosuppliers.com/" + t.lstrip("/")


def image_url(p):
    for k in ("image_url", "imagen_url"):
        v = p.get(k)
        if isinstance(v, str) and v.strip():
            return normalize(v)
    imgs = p.get("images")
    if isinstance(imgs, list) and imgs:
        f = imgs[0] or {}
        for k in ("image_url", "url"):
            v = f.get(k)
            if isinstance(v, str) and v.strip():
                return normalize(v)
    v = p.get("imagenes_url")
    if v:
        try:
            parsed = json.loads(v) if isinstance(v, str) else v
            if isinstance(parsed, list) and parsed:
                return normalize(parsed[0])
            if isinstance(parsed, str) and parsed.strip():
                return normalize(parsed)
        except Exception:
            if isinstance(v, str) and v.strip():
                return normalize(v)
    n = p.get("image_name")
    if isinstance(n, str) and n.strip():
        return normalize("imagenes/productos/" + n.strip())
    return ""


def thumb_name(url):
    # FNV-1a 32 bits sobre unidades UTF-16 (igual que charCodeAt en JavaScript)
    b = url.encode("utf-16-le")
    h = 0x811C9DC5
    for (u,) in struct.iter_unpack("<H", b):
        h ^= u
        h = (h * 0x01000193) & 0xFFFFFFFF
    return "%08x" % h


def get(url, timeout=40):
    with urllib.request.urlopen(urllib.request.Request(urllib.parse.quote(url, safe=":/?&=%#+,;@"), headers=UA), timeout=timeout) as r:
        return r.read()


def main():
    data = json.loads(get(API, 90))
    lst = data if isinstance(data, list) else (data.get("products") or data.get("data") or [])
    if len(lst) < 50:
        sys.exit(f"La API devolvió solo {len(lst)} productos; no toco nada.")
    os.makedirs(OUT, exist_ok=True)

    wanted = {}
    for p in lst:
        u = image_url(p)
        if u:
            wanted[thumb_name(u) + ".webp"] = u

    nuevas = fallos = antes = despues = 0
    for name, url in sorted(wanted.items()):
        dest = os.path.join(OUT, name)
        if os.path.exists(dest):
            continue
        try:
            raw = get(url)
            im = Image.open(io.BytesIO(raw))
            im.load()
            if im.mode not in ("RGB", "RGBA"):
                im = im.convert("RGBA" if "A" in im.getbands() or im.mode == "P" else "RGB")
            im.thumbnail((MAX, MAX), Image.LANCZOS)
            buf = io.BytesIO()
            im.save(buf, "WEBP", quality=78, method=6)
            if buf.tell() >= len(raw):
                # La original ya es más liviana: no vale la pena miniatura
                continue
            with open(dest, "wb") as f:
                f.write(buf.getvalue())
            nuevas += 1
            antes += len(raw)
            despues += buf.tell()
        except Exception as e:
            fallos += 1
            print(f"  no se pudo: {url} ({e})")

    sobrantes = [f for f in os.listdir(OUT) if f.endswith(".webp") and f not in wanted]
    for f in sobrantes:
        os.remove(os.path.join(OUT, f))

    print(f"Productos con foto: {len(wanted)}")
    print(f"Miniaturas nuevas: {nuevas}  fallidas: {fallos}  eliminadas (producto ya no está): {len(sobrantes)}")
    if nuevas:
        print(f"Peso originales: {antes/1e6:.1f} MB -> miniaturas: {despues/1e6:.1f} MB ({100*(1-despues/antes):.0f}% menos)")


if __name__ == "__main__":
    main()
