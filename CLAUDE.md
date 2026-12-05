# Web INGPRO Suppliers — guía para Claude

## Dónde vive cada cosa
| Carpeta del repo | En el servidor (Banahosting, /home/rqzyijcx) | Qué es |
|---|---|---|
| `frontend/` | `public_html/frontend/` | Página pública: HTML/CSS/JS estático, sin compilar |
| `backend/` | `public_html/backend_api/` | API Node (Express), corre con Passenger desde `backend_api/src/server.js` |
| `backend-strapi/` | `cms.ingprosuppliers.com` / `sales.ingprosuppliers.com` | Strapi 4 (contenido de productos y secciones) |

Carpetas que existen solo en el servidor y no están en el repo (no tocarlas): `public_html/imagenes`, `public_html/wp-content`, `public_html/.htaccess`.

## Publicación
- `frontend/`: al hacer push a `main` con cambios en `frontend/`, el workflow `.github/workflows/deploy-frontend.yml` lo sube por FTP a `public_html/frontend/`.
- `backend/`: todavía no hay despliegue automático. Necesita subir archivos y reiniciar la app Node (tocar `tmp/restart.txt` o reiniciar desde "Setup Node.js App" en cPanel).
- El contenido de productos (fichas, especificaciones, tablas, secciones) se cambia en Strapi con el conector `ingpro-strapi`, no en este repo.

## Reglas
- Los cambios grandes van primero a una rama y se pasan a `main` solo cuando el usuario diga que se publique. Lo que entra a `main` en `frontend/` sale en vivo.
- Nunca subir `.env` ni credenciales. Usar `backend/.env.example` solo para documentar los nombres de las variables.
- Diseño: paleta INGPRO (títulos `#073b7a`, acentos `#0757c9`, texto `#64748b`, fondo `#f8fbff`, bordes `#dce7f5`), fuente Segoe UI/Arial.
- Las páginas en español están en `frontend/pages/` y las de inglés en `frontend/pages_us/`: si se cambia una, revisar la otra.
