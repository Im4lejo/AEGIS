# PERF-03 — Caché e invalidación del backend

## Alcance y decisión sobre Redis

Se tomó como referencia [PERF-00](./00-backend-audit.md), [PERF-01](./01-client-cache.md)
y [PERF-02](./02-browser-persistence.md). Los resultados previos no incluyen
percentiles, conteos SQL por endpoint ni planes `EXPLAIN` sobre datos
representativos. Por ello, no se añaden índices ni se cambia el driver de caché
por una mejora de rendimiento que todavía no está medida.

La comprobación local encontró `CACHE_STORE=database` y `DB_CONNECTION=mysql`.
El ejemplo `.env.example` contiene opciones Redis de Laravel, pero el proceso
PHP no tiene cargada la extensión PhpRedis, Predis no está instalado y
`127.0.0.1:6379` no acepta conexiones. La configuración de ejemplo no acredita
que Redis esté instalado o activo. No se instaló un servidor ni una dependencia,
no se cambió la conexión efectiva y no se ejecutaron migraciones contra MySQL.

Laravel ya configura conexiones Redis separadas para caché y colas. Cuando haya
una instancia real y una medición que justifique adoptarla, la configuración
local puede optar por:

```dotenv
CACHE_STORE=redis
CACHE_PREFIX=aegis-cache-
REDIS_CLIENT=phpredis
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
REDIS_CACHE_CONNECTION=cache
QUEUE_CONNECTION=database
```

`REDIS_CLIENT` debe corresponder al driver disponible en PHP. Mantener
`QUEUE_CONNECTION=database` evita mover colas como efecto lateral de activar
Redis para caché. No se documentan contraseñas; usa el mecanismo local de
secretos del entorno. Después de configurar el proceso PHP, verifica la
conectividad real desde Laravel:

```powershell
php artisan tinker --execute="var_export(app('redis')->connection('cache')->ping());"
```

Un fallo de conexión debe corregirse antes de declarar Redis operativo. En
Windows/XAMPP, instalar y ejecutar PhpRedis/Predis depende de la versión y
arquitectura de PHP; no se prescribe un daemon Linux.

## Caché pública implementada

| Recurso | Clave lógica | TTL | Autorización / dueño | Invalidación y riesgo |
|---|---|---:|---|---|
| Productos destacados de inicio | `aegis:home:featured:v1` más una generación entera | 60 s | Solo `estado_publicacion=activo` y `visibilidad=publica`; la consulta no depende de la identidad. `HomeFeaturedProductsCache` es dueño de la lectura y la generación. | Cambios Eloquent que afecten una versión pública invalidan después del commit. Cambios de imágenes y finalización de negociación invalidan después de la escritura. Si el store no responde, se omite la caché y se consulta SQL; los errores del store se reportan. |

La respuesta JSON no cambia. El endpoint conserva `data` y los mismos campos
del recurso, pero ahora selecciona solo las columnas que consume
`ProductoResource`. Se excluyen productos privados, incluso si su estado es
activo. El detalle de producto y sus comprobaciones de autorización no se
cachean.

La generación evita que una lectura iniciada antes de una mutación repueble la
clave vigente con una instantánea anterior: el lector escribe bajo la
generación que obtuvo al comenzar; la escritura incrementa la generación. Las
entradas viejas expiran en 60 s. Si el incremento del store falla, el error se
reporta; mientras el store siga indisponible se leen los datos desde SQL. Si
una invalidación falla y el store vuelve antes de expirar una entrada anterior,
la antigüedad máxima residual queda acotada por el TTL.

No se cachean autorizaciones, detalles privados, sesión, tokens, negociación,
QR, datos administrativos, mensajes ni notificaciones. No se usan tags.

## Invalidación y eventos

`ProductoObserver` maneja eventos Eloquent después del commit y cubre creación,
edición, cambio de estado/visibilidad y eliminación si el producto era o pasa a
ser público y activo. La mutación de imágenes invalida la misma representación
pública. La actualización masiva del producto al completar una operación
comercial también invalida la generación, ya que las actualizaciones masivas no
disparan eventos Eloquent. Los cambios de estado y su historial, la eliminación
y auditoría, y la finalización de operación/reserva se completan en una única
transacción antes de invalidar; si la transacción revierte, no se emite la
invalidación diferida.

El contrato interno `PublicProductChanged` contiene únicamente `productId` y
`change` (`created`, `updated` o `deleted`). Se emite para cambios que afectan
un producto público, después del commit, también al cambiar su media; no
contiene datos personales ni payload de producto. Aún no implementa
`ShouldBroadcast`, canales ni autorización de Reverb. Un futuro transporte
deberá mantener la política de visibilidad, y el cliente podrá invalidar el
detalle/listado correspondiente. No se incorporó un bus de eventos genérico
para dominios sin una integración actual.

## SQL, índices y HTTP

- El listado de inicio conserva límite de ocho, eager loading acotado y orden
  por fecha. La migración existente
  `2026_11_23_000030_add_performance_indexes.php` ya define
  `productos_ruta_publica_fecha_idx` sobre estado, visibilidad, fecha e ID.
- No se crea ni elimina ningún índice: PERF-00 no obtuvo `EXPLAIN` ni datos
  representativos para justificar el costo de escritura/almacenamiento.
- No se cambió búsqueda, paginación ni serialización de otros dominios. PERF-00
  no demostró un N+1 concreto y no se amplió la optimización a ciegas.
- No se añadieron encabezados HTTP públicos; cualquier cabecera de caché
  requeriría revisar autenticación y semántica de cada endpoint por separado.

## Operación y benchmark

La prueba funcional mide consultas de la ruta con caché fría y caliente: la
primera ejecuta consultas para productos y relaciones; una segunda solicitud
caliente no debe emitir SELECT SQL. También se cubren expiración, caída del
store, mutaciones e invalidación, separación de productos privados y una carrera
de repoblación.

No se presentan medianas/p95 ni una comparación de latencia de producción:
PERF-00 solo dispone de una muestra local por ruta (por ejemplo, 664 ms para
`/api/inicio`) y advierte que no es comparable ni representativa. Tampoco se
ejecutó `EXPLAIN` sobre la base MySQL activa ni se midió memoria Redis, porque
no hay Redis local disponible. Para cerrar esos indicadores hacen falta datos
de prueba aislados, repeticiones frías/calientes, query logging acotado y una
instancia Redis accesible desde el mismo proceso PHP.

Pruebas dirigidas:

```powershell
cd aegis-backend-laravel\back-end
php artisan test --filter=BackendCacheTest
php artisan test --filter=MarketplaceLifecycleTest
php artisan test --filter=OfferTransactionTest
```

Los tests Laravel usan SQLite `:memory:` y `CACHE_STORE=array` según
`phpunit.xml`; no modifican la base local MySQL. No se requiere cambio en React:
la respuesta API no varía y todavía no hay transporte de eventos al navegador.

## Verificación integrada posterior

La rama `axolotl` se sincronizó completa hasta `e27fca9`. Al integrar PERF-01,
PERF-02 y PERF-03 se comprobaron y cerraron estas discrepancias:

- El test de verificación de correo era dependiente de `.env`; `phpunit.xml`
  fija ahora `FRONTEND_URL=http://localhost:5173` para que la suite sea
  reproducible sin alterar la configuración local de ejecución.
- El detalle podía marcar un favorito optimísticamente sin reconstruir su
  estado real. Ahora consulta la lista propia de guardados y permite quitarlo
  con rollback.
- La búsqueda actualizaba sugerencias desde el efecto de forma síncrona y el
  proveedor de tema conservaba un import no utilizado. Ambos problemas se
  corrigieron; `npm run lint` queda limpio.

Verificación final:

- Frontend: 62 pruebas Vitest + 8 pruebas Node.
- Persistencia PERF-02: 4 pruebas Playwright en build de producción.
- Backend: 135 pruebas Laravel, 755 assertions.
- PERF-03 y regresiones relacionadas: 17 pruebas, 73 assertions.
- Build de producción y lint aprobados.

Medición local con MySQL + `CACHE_STORE=database`:

- `/api/inicio`: 453,7 ms promedio en tres cargas frías; 411,2 ms promedio en
  diez cargas calientes (p90 424,9 ms). La mejora es moderada porque el store
  database también consulta SQL; elimina serialización/consultas de productos,
  pero no ofrece la latencia de un Redis en memoria.
- Producción React: Home visible en 450 ms, Marketplace inicial 1.870 ms,
  detalle 878 ms.
- Retorno Marketplace: 23 ms y **0 solicitudes API**; PERF-00 registró una
  revisita con solicitudes y aproximadamente 1.360 ms.

Estas cifras son muestras locales de un único proceso, no SLA ni percentiles de
producción. Redis sigue sin estar operativo: no hay extensión PhpRedis en el
proceso y `127.0.0.1:6379` no escucha. No se instaló ni activó por compatibilidad;
la primera integración usó el fallback database validado; la sección siguiente
documenta la activación posterior de Redis en este equipo.

## Activación local verificada el 29-11-2026

Se activó Redis en el entorno de desarrollo actual con los siguientes
componentes ya compatibles con esta instalación:

- Servidor incluido en Laragon: Redis 5.0.14.1.
- Configuración del servidor: `bind 127.0.0.1`, `protected-mode yes`,
  puerto 6379.
- PHP CLI: 8.3.33, x64, Thread Safety habilitado, VS16.
- PhpRedis oficial: 6.3.0, binario 8.3 TS VS16 x64.
- Hash SHA-256 del DLL instalado:
  `776A77ECB7AE095F0A87E222783C24C0A30B5C30D65D686CAA8617C85C4404F9`.

La extensión se añadió al `php.ini` de Laragon y el archivo anterior quedó
respaldado como `php.ini.redis-backup-20261129`. Redis escucha únicamente en
`127.0.0.1:6379`; no se expuso a interfaces externas.

Laravel usa ahora `CACHE_STORE=redis` en `.env` local. La conectividad se
comprobó desde PhpRedis y desde la conexión Laravel `cache`:

```text
redis-cli PING  -> PONG
cache.default   -> redis
connection ping -> true
Cache::put/get  -> true / ok
```

Benchmark local posterior, sin throttling, con MySQL y `artisan serve`:

| Escenario | database store anterior | Redis |
|---|---:|---:|
| Carga fría `/api/inicio`, promedio 3 | 453,7 ms | 445,2 ms |
| Carga caliente, promedio 10 | 411,2 ms | 393,9 ms |
| Carga caliente, p90 10 | 424,9 ms | 403,8 ms |

Redis reduce el costo de la caché en memoria aproximadamente 17 ms en
promedio caliente en este equipo. La mejora porcentual es moderada porque el
servidor PHP de desarrollo, la red local y la respuesta HTTP dominan la muestra.
La prueba funcional PERF-03 sigue demostrando que el hit caliente no ejecuta
los SELECT de productos y relaciones.

El cambio de `php.ini` y el DLL son configuración de la máquina Laragon, no
artefactos versionables del repositorio. En otro equipo se deben instalar la
versión PhpRedis compatible con su PHP exacto, iniciar el servidor Redis,
validar `PING` y establecer `CACHE_STORE=redis`; no basta con copiar `.env`.
