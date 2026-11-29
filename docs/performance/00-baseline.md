# PERF-00 — Línea base de rendimiento

Fecha de inspección: 2026-11-28. Auditoría de solo lectura; no se modificaron código, base de datos ni migraciones.

## Alcance y control Git

- Rama activa: `axolotl`.
- Árbol de trabajo: limpio al iniciar y tras la auditoría; no se cambió de rama.
- No existe la etiqueta literal `6.0.0`; existe `v6.0.0` (`bcca92a90e92f7b1001a01e2763f80ac392026b6`) y es ancestro de `HEAD` (`bc339c3bfed99167601eb2bd0b98521233174c00`). Se trató como referencia histórica, no como punto de restauración.
- No se ejecutaron comandos Git destructivos.

## Entorno y evidencia de producción

Frontend React 19/Vite 8, construido con `npm run build` en modo producción: **éxito**, 111 módulos transformados, 5.28 s de build. El directorio `dist` contiene 41 chunks JavaScript y 21 CSS, con 606,286 bytes JS y 204,408 bytes CSS sin comprimir. El entry JavaScript actual es 252.31 kB (78.86 kB gzip); el chunk `Header` es 64.25 kB (21.43 kB gzip). El hook Babel ocupó 4.8 s de los 5.3 s totales contabilizados por Vite; es tiempo de compilación, no latencia del usuario.

Se sirvió ese `dist` sin modificarlo con Python HTTP local, en Chromium integrado, a 360×800. En la primera carga observada:

| Medición | Resultado | Interpretación |
|---|---:|---|
| `DOMContentLoaded` | 147 ms | Documento y JavaScript estáticos locales; sin throttling ni repetición controlada. |
| `load` | 147 ms | No incluye disponibilidad de contenido remoto útil. |
| HTML transferido | 1,593 bytes | Medición del navegador para la navegación observada. |
| Solicitudes API del Home | 3 únicas: `/api/inicio`, `/api/productos`, `/api/historias` | Una navegación, sin duplicados observados en esa muestra. |
| Resultado API desde Chromium | 3 fallidas, `ERR_CONNECTION_REFUSED`, aproximadamente 2,037–2,052 ms | No se obtuvo contenido útil; no es una medición de latencia de respuesta del servidor. |

Se guardaron ocho capturas full-page del Home actual a 360×800, 768×1024, 1280×800 y 1440×900, verificando temas claro y oscuro; son el estado offline descrito arriba. Ver [baseline visual](00-visual-baseline.md).

En una comprobación separada, PowerShell realizó GET públicos locales secuenciales; todos devolvieron HTTP 200. Las duraciones incluyen cliente local, HTTP y aplicación, son una sola muestra por endpoint y no constituyen percentiles:

| GET público | HTTP | Duración | Respuesta |
|---|---:|---:|---:|
| `/api/inicio` | 200 | 664 ms | 10,682 bytes |
| `/api/productos?per_page=5&sort=reciente` | 200 | 330 ms | 7,379 bytes |
| `/api/categorias` | 200 | 306 ms | 696 bytes |
| `/api/foro?per_page=5` | 200 | 326 ms | 8,124 bytes |
| `/api/comunidades?per_page=5` | 200 | 295 ms | 2,096 bytes |
| `/api/tiendas?per_page=5` | 200 | 322 ms | 2,772 bytes |
| `/api/puntos-fisicos/directorio?per_page=5` | 200 | 280 ms | 1,069 bytes |

La diferencia entre PowerShell y Chromium (y la posterior indisponibilidad del puerto local) impide usar esas observaciones para comparar backend o declarar una latencia representativa. No se imprimieron respuestas ni información de cuenta. En el primer intento, servir el frontend en el puerto 4173 también produjo un bloqueo CORS; no se cambió la configuración.

### Flujos críticos

| Flujo solicitado | Línea base medida | Evidencia/cobertura disponible |
|---|---|---|
| A. Login y carga inicial | No medido con usuario | No se usaron credenciales. El proveedor valida sesión existente al inicio; ver matriz de rutas. |
| B. Inicio → Marketplace → producto → Marketplace | Solo carga Home descrita arriba | El servicio API dejó de aceptar conexiones desde el navegador; no se pudo completar una ruta con datos ni contar revisitas. |
| C. Inicio → Foro → publicación → Foro | No medido | Sin datos/API disponibles en Chromium. |
| D. Perfil → publicaciones → perfil | No medido | Requiere identidad y/o datos no disponibles en el flujo de navegador observado. |
| E. Guardar producto → favoritos | No medido; no hay ruta frontend de favoritos registrada | No se ejecutaron mutaciones. API existente identificada en la matriz. |
| F. Crear publicación → feed | No medido | Se omitieron escrituras deliberadamente; no se modificó información local. |
| G. Owner → administración de punto | No medido; no se encontró ruta owner independiente | `/tiendas` no se considera prueba de un panel de owner. |
| H. Conversaciones y mensajes | No medido en navegador | El código de Mensajes consulta bandeja y conversación cada 5 s; no se generaron mensajes. |

No se obtuvieron LCP/INP/CLS, tiempo a contenido útil, percentiles de API, tamaño de payload real en el navegador, duplicados por flujo autenticado ni duración de navegación entre rutas. Tampoco se realizaron pruebas con perfiles/fixtures de usuario ni throttling. No inferir disponibilidad de producción a partir de este entorno.

## Reproducibilidad y límites de herramientas

Comandos de build ejecutados desde `aegis-web\AEGIS-REACT`:

```powershell
npm.cmd run build
npm.cmd test
npm.cmd ci
```

`npm.cmd run build` pasó antes de cualquier intento de restaurar dependencias. `npm.cmd test` no pudo iniciar: no estaba instalado `vitest`. El intento de `npm.cmd ci` falló con `EPERM` al quitar `@rolldown\binding-win32-x64-msvc\rolldown-binding.win32-x64-msvc.node`; luego también faltaron los ejecutables locales de Vite/Playwright. No se hicieron reintentos destructivos ni cambios al manifiesto/lockfile. No hubo suite de rendimiento Playwright ejecutable en este entorno.

Para repetir con datos comparables: restaurar dependencias declaradas en un entorno de trabajo sin archivos nativos bloqueados; ejecutar build y pruebas existentes; servir `dist` en origen permitido por CORS; disponer de API y fixtures/cuentas autorizadas aisladas; registrar por navegación HAR, duplicados, bytes, estados, `performance.getEntriesByType('navigation')`, LCP/INP/CLS y tiempo a contenido útil. Repetir al menos tres veces en frío y caliente, con viewport, tema y throttling fijados, y comparar medianas y p95. No medir con datos reales de producción.

## Lectura principal

El build divide las vistas en chunks, pero el estado de datos vive principalmente dentro de cada vista y los GET se disparan en efectos de montaje. Volver a una ruta puede repetir solicitudes aun cuando el chunk JavaScript ya esté descargado en caché del navegador. La ausencia de una caché de respuestas/deduplicación compartida está comprobada en el cliente frontend; los efectos de montaje y polling están en `aegis-web\AEGIS-REACT\src\components\...`. Ver [rutas y consultas](00-routes-and-queries.md), [auditoría backend](00-backend-audit.md) y [política candidata](00-cache-policy.md).
