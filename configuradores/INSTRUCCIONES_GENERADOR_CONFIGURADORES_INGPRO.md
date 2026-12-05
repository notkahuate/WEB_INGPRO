# Instrucciones: configuradores HTML compatibles con la web INGPRO Suppliers

Estas reglas aplican a TODO configurador + datasheet que generes para INGPRO.
El archivo se sube en Strapi (sales.ingprosuppliers.com → Producto → campo **configurador**) y la web
(ingprosuppliers.com, página de opciones) lo muestra dentro de un iframe del mismo dominio. La web lee el SKU,
abre o descarga el datasheet y envía el SKU a la cotización. Si no cumples este contrato, la web no podrá leer el SKU.

Referencia de diseño y estructura: **York_4-14_ET_Configurator_V15.html** (configurador + datasheet en un solo archivo).

---

## 1. Archivo

- Un solo `.html` **autocontenido**: CSS y JS embebidos, sin librerías externas obligatorias.
- Imágenes en **base64** (data URI) o con URL **https absoluta**. Nada de rutas relativas.
- `<meta charset="UTF-8">` y `<meta name="viewport" content="width=device-width, initial-scale=1">`.
- Nombre del archivo: `<Marca>_<Modelo>_Configurator_V<n>.html`.
- Tamaño recomendado: menos de 5 MB (comprime las fotos antes de pasarlas a base64).

## 2. NO incluir datos del cliente

- **No** pongas formulario de cliente: nada de Cliente, Empresa, País de destino, Correo, Móvil/indicativo ni Cantidad.
  La web pide esos datos más adelante, en el carrito y la cotización.
- **No** pongas botón de "Enviar por correo" (mailto).
- **No** bloquees ningún botón exigiendo datos del cliente.
- Sí se permite un campo opcional **Observaciones** (`<textarea id="f_obs">`), que se imprime en el datasheet si tiene texto.
- El datasheet **no** debe mostrar filas de cliente vacías.

## 3. Estructura obligatoria (ids exactos)

| Elemento | Requisito |
|---|---|
| `#app` | Contenedor de la vista del configurador. |
| `#steps` | Pasos de la configuración (tarjetas numeradas). |
| `#sku` | Muestra el **SKU final**. Mientras la configuración esté incompleta lleva la clase **`pending`** y un texto como "Complete la configuración". Al completarse, quita `pending` y muestra **solo el SKU** (sin texto adicional). |
| `#skuAlt` | Resumen corto de la opción elegida (ej. "› Opción 1 · Avance eléctrico…"). |
| `#bom` | `<ul>` con la lista de pedido: un `<li>` por línea (cantidad × P/N descripción). Si está vacía, un `<li class="miss">`. |
| `#btnGen` | Botón "Generar datasheet". Con `disabled` mientras no esté completo. |
| `#btnQuote` | Botón "Solicitar cotización", **oculto** (`style="display:none"`) y con `disabled` mientras no esté completo. Solo se muestra cuando el archivo está dentro de la web (ver punto 5). |
| `#btnCopy` | (Opcional) Copiar la lista de pedido. Sin exigir datos del cliente. |
| `#btnReset` | Restablecer la configuración. |
| `#dsView` | Vista del datasheet: `display:none` en el configurador y `display:block` al mostrar el datasheet. |
| `.ds-bar` | Barra superior del datasheet, dentro de `#dsView`. |
| `#btnBack` | En `.ds-bar`: volver al configurador. |
| `#btnPrint` | En `.ds-bar`: `window.print()` (Imprimir / Guardar PDF). |
| `#btnDl` | En `.ds-bar`: descarga el datasheet como `.html` autocontenido. |
| `#ds` | Contenedor de las páginas del datasheet. |
| `.lang-bar` | (Recomendado) Botones ESP/ENG dentro de `.ds-bar`. |

Nombre de la descarga: `INGPRO_Datasheet_<Producto>_<SKU>_<ESP|ENG>.html`
(reemplaza los caracteres raros del SKU por `_`).

## 4. Idioma

- Bilingüe ES/EN con botones **ESP / ENG**.
- Leer `?lang=es|en` de la URL **primero** (la web lo envía); si no viene, usar `localStorage('ingpro_lang')` y, si no, `es`.
- Todo el texto de la interfaz y del datasheet debe cambiar con el idioma.

## 5. API para la web (obligatorio)

Al final del script, antes de inicializar, expón exactamente esto (adaptando los nombres de tus funciones):

```js
// ===== Integración con la web INGPRO (iframe en opciones.html) =====
window.INGPRO_CONFIG = {
  estado(){ const ok = complete(); return { sku: ok ? code() : '', completo: ok,
    resumen: (($('skuAlt')||{}).textContent||'').replace(/^›\s*/,'').trim(),
    bom: bom().map(l => `${l[0]}× ${l[1]} ${l[2]}`) }; },
  datasheet(){ if (complete()) showDatasheet(); },
  volver(){ backToConfig(); },
  descargar(){ const abierto = $('dsView').style.display==='block';
    if (!abierto) showDatasheet(true); downloadHtml(); if (!abierto) backToConfig(); }
};
const EMBED = (() => { try { return window.parent !== window; } catch(e){ return true; } })();
if (EMBED){
  document.body.classList.add('ingpro-embed');
  $('btnQuote').style.display = '';
  $('btnQuote').onclick = () => { try { window.parent.postMessage({ source:'ingpro-configurador', type:'cotizar' }, location.origin); } catch(e){} };
}
```

Funciones que debes tener (o equivalentes que usa la API):
- `complete()` → `true` cuando la configuración es válida y completa.
- `code()` → el SKU.
- `bom()` → arreglo de líneas `[cantidad, P/N, descripción, tipo]`.
- `showDatasheet(keep)`, `backToConfig()`, `downloadHtml()`.

En cada cambio, `update()` debe: actualizar `#sku` (con o sin `pending`), `#skuAlt` y `#bom`, y habilitar o deshabilitar
`#btnGen`, `#btnCopy` y `#btnQuote` (siempre con `if ($(id))`).

## 6. Reglas de comportamiento

- No usar `window.top`, no redirigir la página padre y no usar `alert()` al cargar.
- No usar `localStorage` para nada más que `ingpro_lang`.
- El datasheet debe salir con: SKU, opción elegida, lista de pedido, especificaciones de los componentes elegidos
  y notas, listo para A4/Carta (`@media print`, `print-color-adjust: exact`).
- El SKU debe ser **determinístico**: la misma configuración siempre da el mismo SKU.
- Se permiten validaciones de compatibilidad (opciones deshabilitadas con el motivo visible).

## 7. Diseño (mantener la línea INGPRO)

- Encabezado azul degradado (#02307b → #004be4) con el logo
  `https://ingprosuppliers.com/imagenes/logo_blanco.png`, título del producto y botones ESP/ENG.
- Primera tarjeta: "Arme su sistema paso a paso" con una explicación corta (sin formulario de cliente).
- Pasos en tarjetas blancas numeradas (radio/opciones con código y descripción, estado COMPLETO/PENDIENTE).
- Columna derecha fija: "CÓDIGO DE CONFIGURACIÓN INGPRO" con el SKU, el resumen, la lista de pedido,
  "Precio: RFQ Required", el cuadro de compatibilidad y los botones
  (Solicitar cotización naranja, Generar datasheet azul, Copiar y Restablecer secundarios).
- Datasheet con el mismo estilo de los datasheets INGPRO 2026 (encabezado azul, chips, tarjetas de datos y tablas).
- Responsivo: en pantallas menores de 900 px, una sola columna.

## 8. Checklist antes de entregar

- [ ] Sin campos de cliente (Cliente, Empresa, País, Correo, Móvil, Cantidad) ni botón de correo.
- [ ] `#sku` lleva `pending` mientras está incompleto y muestra solo el SKU al completarse.
- [ ] `#skuAlt`, `#bom`, `#btnGen`, `#btnQuote` (oculto), `#dsView`, `.ds-bar`, `#btnBack`, `#btnPrint`, `#btnDl` presentes.
- [ ] `window.INGPRO_CONFIG` con `estado`, `datasheet`, `volver` y `descargar`.
- [ ] La descarga del datasheet lleva el SKU en el nombre.
- [ ] `?lang=en` abre en inglés.
- [ ] Sin errores en la consola, abierto solo y dentro de un iframe.
- [ ] Un único archivo `.html` autocontenido.
