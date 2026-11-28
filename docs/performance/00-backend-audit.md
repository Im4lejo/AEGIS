# PERF-00 — Auditoría de backend, consultas y persistencia

Revisión estática de `aegis-backend-laravel\back-end`; no hubo acceso a filas de la base, `EXPLAIN`, migraciones ni cambios de esquema. Los hallazgos de complejidad potencial no se presentan como defectos de rendimiento medidos.

## Mapa de endpoints y acceso

- Descubrimiento público: inicio, categorías, búsqueda, productos, foro, perfiles, puntos físicos, historias/eventos, reseñas, tiendas y comunidades (`routes\api.php:29-58`).
- Autenticación/Sanctum: registro/login y web-auth (`:60-87`); `/me`, actividad, estadísticas de vendedor y privacidad se encuentran en grupo protegido (`:89-99`).
- Operaciones autenticadas: notificaciones, mensajería, negociación, tiendas, moderación y administración (`:89-260`). Algunas mutaciones de producto/comunidad/foro agregan `account.active` y/o `verified.web` (`:150-205`).
- La presencia de middleware en rutas no sustituye la verificación de políticas/authorization dentro de los controladores; esa revisión exhaustiva no fue parte de esta auditoría de rendimiento.

## Evidencia por consulta/dominio

| Dominio / código | Evidencia actual | Evaluación |
|---|---|---|
| Inicio | `InicioController` usa cache por 60 s (`app\Http\Controllers\Api\InicioController.php:14`). `ProductoController` limpia esa clave en dos caminos (`:95,471`). | Existe cache backend útil, pero TTL/invalidación cubren el endpoint de inicio; no se demostró cobertura de todos los writes o dependencias del payload. |
| Búsqueda | `BusquedaController::index` ejecuta consultas de producto, publicación, persona y comunidad, con límites por tipo (`app\Http\Controllers\Api\BusquedaController.php:28-136`). Productos eager-load de relaciones (`:42-45`); filtros de texto usan `LIKE '%…%'` (`:31-38,64-67`). | Cuatro conjuntos de consulta por request son visibles. `LIKE` con comodín inicial puede impedir uso de índice B-tree de prefijo; impacto no probado. `total` cuenta filas ya limitadas (`:134`), no total global de coincidencias. |
| Foro | Feed usa `with`, `withCount` y filas `perPage + 1` para “has more” (`app\Http\Controllers\Api\ForoController.php:64-68,137-140`). | Se observan cargas relacionadas y lectura acotada/cursor-like; no se concluye N+1 en todas las rutas de serialización. |
| Administración | Dashboard calcula varios totales/contadores por request (`app\Http\Controllers\Api\AdminCenterController.php:62-80`). Lista usuarios valida `per_page` con máximo 50 y pagina (`:87-112`). | Agregados repetidos comprobados en código; coste dependiente de cardinalidad/índices. La paginación de usuarios sí está acotada. |
| Productos / índices | Migración inicial declara columnas y FKs sin índices explícitos de estado/fecha, ciudad o título (`database\migrations\2026_10_11_000002_create_productos_table.php:11-24`). | No equivale a afirmar ausencia total: hay que revisar migraciones posteriores e índices creados por la base activa. |
| Otras listas | Controladores de comunidad, encuentro y mensaje tienen ejemplos de `paginate`, `limit` o cursor; algunos endpoints usan `get()`. | Hay que verificar validación y máximo por endpoint; un `get()` aislado no demuestra crecimiento no acotado sin contexto y datos. |
| Serialización | Búsqueda compone arrays compactos (`BusquedaController.php:49-62`); otras respuestas pueden devolver models/resources con relaciones cargadas. | No se hizo auditoría de exposición de campos ni conteo de bytes por endpoint. Revisar payloads reales con fixtures. |

**N+1:** no se verificó un N+1 concreto a partir de la evidencia recogida. La presencia de eager loading en algunas rutas no prueba que todas estén libres de N+1. No optimizar a ciegas: instrumentar cantidad de queries por request y medir con cardinalidad reproducible.

## Caché, colas y base de datos

- Caché Laravel predeterminada: `database` (`config\cache.php:18`).
- Queue predeterminada: `database` (`config\queue.php:16`); conexión usa la conexión configurada salvo override (`config\queue.php:38-47`).
- Driver predeterminado de DB en configuración: `env('DB_CONNECTION', 'sqlite')`; archivo `database/database.sqlite` es fallback (`config\database.php:20,32-39`). No se leyó `.env` ni se imprimieron credenciales; por tanto, la conexión efectiva no queda demostrada. El hecho de existir `database.sqlite` no confirma que la aplicación la use.
- No se inspeccionaron tablas ni se ejecutaron comandos de migración, `db:wipe`, seeders o consultas destructivas.
- Cache calls encontrados bajo `app`: `InicioController` y su invalidación en `ProductoController`; no se hallaron otras llamadas `Cache/remember` en ese árbol durante el rastreo.

## Línea base y mediciones seguras

El test `tests\Feature\MarketplaceDiscoveryTest.php:108-130` genera un workload sintético de 500 productos y valida un umbral de 1.5 s. Sirve como prueba acotada del escenario, no como medición de producción ni justificación de un índice sin plan de consulta.

No se ejecutaron `php artisan test`, listeners SQL, `EXPLAIN` ni benchmark Laravel durante PERF-00. La línea base observable de API está en [00-baseline.md](00-baseline.md): siete GET públicos, una muestra por endpoint, 200 y 280–664 ms observados por PowerShell; el navegador no logró mantener conexión local. No hay resultados de query count o SQL execution time.

Para medir después, en entorno desechable o staging:

1. Confirmar solo el nombre/driver de conexión efectiva sin mostrar `.env` ni credenciales.
2. Usar fixtures sintéticos y volumen fijo, ejecutar warm/cold por separado.
3. Registrar endpoint, parámetros, tiempo total, tiempo SQL, número de consultas, filas devueltas y bytes de respuesta; no guardar cuerpos personales en logs.
4. Aplicar `EXPLAIN`/`EXPLAIN ANALYZE` solo en una base no productiva y en consultas concretas.
5. Antes de añadir índice, confirmar plan y filtros/ordenamiento dominantes con cargas representativas; medir escritura y tamaño del índice.
6. Probar invalidación de `/inicio` frente a todas las mutaciones que modifican su contenido.

## Recomendaciones no ejecutadas

- Medir búsqueda y dashboard por separado; validar búsqueda prefix/full-text como decisión de producto/DB solo después de comprobar el plan y semántica esperada.
- Confirmar índices en migraciones posteriores para filtros más ordenamientos reales; no crear índices por nombre de columna sin medición.
- Asegurar límites/paginación para endpoints de mayor cardinalidad, y seleccionar campos/Resources con payloads mínimos.
- Instrumentar cache hit/miss y su invalidación sin exponer claves personales.
- Mantener colas para trabajo no bloqueante si hay procesos costosos; no se identificó aquí una operación concreta que justifique cambiar su arquitectura.

No se instaló Redis, no se cambió de motor y no se modificó la base de datos.
