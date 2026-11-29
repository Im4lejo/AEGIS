# PERF-02 — Persistencia local del navegador

## Alcance y dependencias

Implementación basada en [PERF-00](./00-cache-policy.md) y [PERF-01](./01-client-cache.md), comprobada contra el código actual de `aegis-web/AEGIS-REACT`. Se mantuvo la rama `axolotl`; `v6.0.0` es ancestro de `HEAD` y se usó solo como referencia. No se modificaron Laravel, endpoints ni la base de datos.

La persistencia amplía la query cache única en memoria de PERF-01; no introduce una segunda caché de respuestas. El estado de formularios, UI y autenticación continúa fuera de IndexedDB.

## Inventario de almacenamiento

| Mecanismo                      | Uso verificado                                                                                                                                                              | Tratamiento en PERF-02                                                                                                                                                                                                                                                  |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sessionStorage`               | Token web en `src/auth/AuthProvider.jsx`.                                                                                                                                   | Se conserva el ciclo de vida existente; no se copia a IndexedDB. Se elimina en logout.                                                                                                                                                                                  |
| `localStorage`                 | Preferencia de tema en `src/theme/ThemeProvider.jsx`; claves heredadas del editor de perfil; almacenamiento de la feature demo `src/components/productos/productosDemo.js`. | El tema sigue siendo síncrono para evitar un destello de tema incorrecto. Se purgan `perfilAegis`, `camposPerfilAegis` y `ajustesPerfilAegis` al iniciar y en el ciclo de cuenta/logout. El almacenamiento demo no se usa como caché de la API y permanece sin cambios. |
| IndexedDB                      | No existía antes de este incremento.                                                                                                                                        | Base versionada `aegis-web-browser-state`; contiene solo instantáneas de queries públicas aprobadas.                                                                                                                                                                    |
| Cache API / Service Worker     | No se encontró una implementación activa en el frontend.                                                                                                                    | No se añadieron; no se almacenan respuestas autenticadas de forma genérica.                                                                                                                                                                                             |
| Persistencia de TanStack Query | PERF-01 mantenía el estado remoto solo en memoria.                                                                                                                          | Se usa el mecanismo oficial `@tanstack/react-query-persist-client` con un persister IndexedDB selectivo.                                                                                                                                                                |

El editor ya no guarda perfil, campos personales ni ajustes mezclados en almacenamiento global del navegador. Los campos sin persistencia disponible en el backend solo se aplican en la vista actual y se identifican como tales. Las operaciones que sí tienen endpoint mantienen la confirmación del servidor.

## Política implementada

La allowlist vive en `src/query/persistencePolicy.js`; la apertura, validación, lectura y escritura están en `src/query/indexedDbPersister.js`.

| Dominio       | Se persiste                                                                                                                                     | Límite | Restauración                                                                                                                                                |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -----: | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Categorías    | Únicamente `['categories', 'public']` con metadatos de privacidad y versión esperados.                                                          | 30 min | Se presenta como dato fresco dentro del límite; después la query se revalida según su `staleTime` de 30 min.                                                |
| Marketplace   | Solo listados de productos con namespace público; se excluyen búsquedas libres y filtros de ciudad.                                             |  2 min | Se muestra inmediatamente y queda invalidado para revalidar en segundo plano. Si la entrada expiró o su versión no coincide, se descarta antes de hidratar. |
| Todo lo demás | No. Esto incluye detalles, perfiles, mensajes, favoritos, ofertas, notificaciones, administración, moderación, consultas privadas y mutaciones. |      — | Se obtiene de la API o de la caché en memoria existente de PERF-01.                                                                                         |

Las claves de lista mantienen filtros normalizados de PERF-01. El filtro por texto o ciudad no se persiste para no guardar términos o ubicaciones introducidos por la persona usuaria. Los filtros y páginas de Marketplace, así como las pestañas de perfil, continúan en la URL; no se duplica su almacenamiento en IndexedDB. El tema conserva su clave síncrona existente para aplicarse antes de montar React.

La base incluye stores `metadata`, `entries` y `preferences`; el último queda disponible para preferencias serializables no sensibles, pero no se usa porque el estado de navegación existente ya usa URL y el tema requiere lectura síncrona. No se almacenan credenciales, tokens, mensajes, permisos como autoridad, datos administrativos, evidencias ni campos personales.

## Versionado, caducidad y aislamiento

- `PERSISTENCE_SCHEMA_VERSION` versiona la estructura de IndexedDB; una actualización incompatible limpia las entradas y preferencias locales durante `onupgradeneeded`.
- El `buster` descarta snapshots de TanStack Query con versión de aplicación incompatible. Los datos tienen además `dataVersion` por dominio.
- El persister valida metadatos, scope público, versión, tipo y expiración de cada registro. Un registro incompatible o corrupto se elimina antes de hidratarse.
- `maxAge` global es 30 min y `gcTime` global de QueryClient coincide con ese máximo. Las queries conservan sus propios overrides de `gcTime`; `staleTime` sigue representando frescura, no retención.
- Se valida la antigüedad de cada query al persistir y restaurar. La expiración física del envelope y la antigüedad del resultado son controles separados.
- No se persisten queries privadas, por lo que la restauración no depende de una identidad ni puede hidratar respuestas de otra cuenta. El aislamiento y la limpieza de la caché privada en memoria al cerrar sesión/cambiar de usuario siguen siendo responsabilidad de PERF-01.
- Una restauración no sustituye las comprobaciones del servidor. Los listados se revalidan inmediatamente; la respuesta exitosa nueva sustituye el resultado conservado.

## Resiliencia y experiencia visual

IndexedDB no bloquea la inicialización de la aplicación. Si el navegador no lo ofrece, el acceso está bloqueado, hay corrupción o se rechaza una escritura —incluida cuota excedida— el persister informa una advertencia única y desactiva la persistencia para esa sesión. La app continúa con la caché en memoria y la API. No se simula una cola offline ni se muestran escrituras locales como confirmadas.

`index.html` lee la preferencia del tema antes del bundle React; `ThemeProvider` mantiene el tema sincronizado en un layout effect. El error de almacenamiento vuelve al tema del sistema. Esto evita que la restauración de queries afecte al primer tema visible.

## Archivos afectados

| Archivo                                                                                         | Cambio                                                                                                 |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `aegis-web/AEGIS-REACT/src/query/persistencePolicy.js`                                          | Allowlist, versiones, caducidad y filtros de hidratación/deshidratación.                               |
| `aegis-web/AEGIS-REACT/src/query/indexedDbPersister.js`                                         | Base IndexedDB y fallback ante errores de almacenamiento.                                              |
| `aegis-web/AEGIS-REACT/src/App.jsx`                                                             | Provider persistente de TanStack Query.                                                                |
| `aegis-web/AEGIS-REACT/src/query/queries.js`                                                    | Metadatos de persistencia únicamente en categorías públicas y lista pública de productos.              |
| `aegis-web/AEGIS-REACT/src/query/queryClient.js`                                                | `gcTime` global compatible con `maxAge`.                                                               |
| `aegis-web/AEGIS-REACT/src/auth/AuthProvider.jsx`                                               | Limpieza de claves personales heredadas en ciclo de sesión/cuenta.                                     |
| `aegis-web/AEGIS-REACT/src/components/perfil/views/Editar.jsx`                                  | Retira persistencia local de campos personales; no presenta campos locales como guardados en servidor. |
| `aegis-web/AEGIS-REACT/src/theme/ThemeProvider.jsx`, `index.html`                               | Aplicación temprana del tema y fallback de almacenamiento.                                             |
| `aegis-web/AEGIS-REACT/package.json`, `package-lock.json`                                       | Paquete oficial de persistencia y comando `test:persistence`.                                          |
| `aegis-web/AEGIS-REACT/src/query/persistencePolicy.test.jsx`                                    | Allowlist, expiración, versión, corrupción y fallback sin almacenamiento.                              |
| `aegis-web/AEGIS-REACT/playwright.persistence.config.cjs`, `tests/perf-02.persistence.spec.cjs` | Casos Chromium sobre build de producción.                                                              |

## Verificación y comparación con PERF-01

Comandos ejecutados desde `aegis-web/AEGIS-REACT`:

- `npm.cmd test`: 16 archivos Vitest y 61 pruebas pasaron; además 8 pruebas Node pasaron.
- `npm.cmd run test:persistence`: compiló y sirvió `dist` localmente; los 4 casos Chromium pasaron:
  1. Marketplace restaura el listado durante una recarga mientras la petición de revalidación queda bloqueada.
  2. Un resultado expirado no se muestra antes de la respuesta de red.
  3. Una entrada con versión de esquema incompatible se descarta antes de hidratarse.
  4. La aplicación carga sin IndexedDB, purga claves heredadas y aplica el tema configurado.
- En el caso de recarga, el endpoint de productos recibió una petición en la visita inicial y otra al recargar: la persistencia mejora el tiempo a contenido útil, pero no elimina la revalidación de productos. El test también comprueba que la recarga no duplica la petición de categorías ya consultadas.
- ESLint dirigido a los módulos modificados pasó, excluyendo `ThemeProvider.jsx`, que conserva un import `preferenceApi` sin uso anterior a este incremento. La comprobación amplia de Prettier señala archivos preexistentes y modificados fuera de su formato; los cinco archivos nuevos se formatearon y su chequeo específico pasó.

No se ejecutó el conjunto visual responsive de PERF-00 ni se generaron capturas comparables. Los tests usan Chromium en build de producción con fixtures de API, no una API real: no miden transferencia total, memoria, LCP/INP/CLS, latencia de servidor ni autorización real. Las verificaciones de tema cubren el arranque en el test automatizado, pero no son una comparación visual pixel a pixel.

## Riesgos y pendientes

- Los listados de productos son datos públicos, volátiles y restringibles. Se limitan a 2 minutos y se revalidan al restaurar; si una API responde con error, el comportamiento de error con datos conservados de PERF-01 puede mantener temporalmente la última lista en memoria. No debe tratarse como autorización ni como dato confirmado; una prueba integrada con restricciones reales de visibilidad sigue pendiente.
- No se añadieron sincronización entre pestañas, persistencia de preferencias en IndexedDB, caché de assets ni soporte offline. No son necesarios para esta allowlist y podrían duplicar mecanismos existentes.
- Las pruebas de cuenta, logout y mutaciones privadas no vuelven a ejercitar backend real; la política demuestra que queries privadas no son serializables y la limpieza en memoria se cubre en la suite de PERF-01.
- Cambios futuros de formato deben actualizar el `buster`/versión de datos; cambios estructurales de stores deben incrementar `PERSISTENCE_SCHEMA_VERSION`.
