# PERF-00 — Referencia visual y estado de capturas

## Restricción de integridad visual

PERF-00 no cambió CSS, componentes, colores, tipografía, navegación, formularios, tarjetas ni contenido. No se realizaron correcciones visuales.

## Artefactos existentes

El repositorio ya contiene la matriz Playwright **UI-05** con 190 capturas, 4 viewports (360, 768, 1280 y 1440 px), tema claro/oscuro y varias rutas/personas. Los resultados y método están en [`docs/ui-audit/reporte-final.md`](../ui-audit/reporte-final.md), con imágenes en [`docs/ui-audit/after/ui-05/`](../ui-audit/after/ui-05/). Ejemplos:

- [Home claro, 360 px](../ui-audit/after/ui-05/home-guest-light-360.png)
- [Home oscuro, 1440 px](../ui-audit/after/ui-05/home-guest-dark-1440.png)
- [Marketplace oscuro, 1440 px](../ui-audit/after/ui-05/marketplace-guest-dark-1440.png)
- [Foro claro, 360 px](../ui-audit/after/ui-05/forum-guest-light-360.png)
- [Perfil claro, 360 px](../ui-audit/after/ui-05/profile-seller-light-360.png)
- [Puntos físicos, 360 px](../ui-audit/after/ui-05/physical-points-guest-light-360.png)
- [Dashboard admin oscuro, 1440 px](../ui-audit/after/ui-05/admin-dashboard-admin-dark-1440.png)

Esas capturas son referencia visual preexistente, no se atribuyen a una nueva captura PERF-00. Según el reporte UI-05, se usaron fixtures aislados; no prueban autorización real ni comportamiento con contenido sin límite.

## Captura de inspección PERF-00 y limitaciones

Se abrió el build actual en Chromium, servido estáticamente desde `dist`. Se guardaron ocho capturas full-page del Home, con el tema comprobado en el documento:

| Viewport | Claro | Oscuro |
|---|---|---|
| 360×800 | [PNG](home-offline-light-360.png) | [PNG](home-offline-dark-360.png) |
| 768×1024 | [PNG](home-offline-light-768.png) | [PNG](home-offline-dark-768.png) |
| 1280×800 | [PNG](home-offline-light-1280.png) | [PNG](home-offline-dark-1280.png) |
| 1440×900 | [PNG](home-offline-light-1440.png) | [PNG](home-offline-dark-1440.png) |

La navegación estática del documento cargó, pero `/api/inicio`, `/api/productos` y `/api/historias` fallaron desde el navegador con `ERR_CONNECTION_REFUSED`; los PNG muestran el estado offline/error y no datos útiles. Una carga previa en el puerto 4173 fue bloqueada por CORS. No se capturaron en PERF-00 estados autenticados, imágenes reales, conversaciones, publicación de contenido ni puntos owner.

Por tanto, el estado visual detallado por pantalla se referencia a UI-05; no afirmar que toda la matriz se haya recapturado o validado en este incremento. Las nuevas capturas del Home verifican tamaño/tema de la superficie actual, pero no se consideran comparación visual aprobatoria por falta de datos remotos. Para la ejecución PERF-01 se necesita Playwright instalado desde lockfile, API en origen autorizado, fixtures estables, ambos temas explícitos, las dimensiones exactas anteriores, e imágenes persistidas por ruta/rol/tema.

## Comparación que deberá preservarse

Usar las capturas UI-05 como referencia pixel/estructura, no actualizar snapshots automáticamente. Comparar al menos Home, Marketplace, detalle, Foro, publicación, perfil, mensajes, puntos y vistas owner/admin disponibles. Registrar navegación/scroll/filtros como comportamiento junto a cada captura; una captura estática sola no valida interacción.
