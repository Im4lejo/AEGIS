# PERF-01 — Caché de cliente y navegación

## Alcance y dependencias

Implementación basada en PERF-00 y contrastada con las rutas actuales de
`aegis-web/AEGIS-REACT`. PERF-00 sigue describiendo correctamente el uso anterior
de Fetch por montaje, la falta de una caché de respuestas compartida y la
ausencia de una ruta owner dedicada. El trabajo se hizo en `axolotl`, sin
cambiar de rama, modificar endpoints ni ejecutar migraciones. Se preservó el
cambio móvil preexistente.

Se añadió `@tanstack/react-query` v5 como único mecanismo compartido de
server-state en memoria. Contextos y estado local permanecen para sesión,
formularios e interacción visual. No se añadió persistencia de queries a disco,
Redis, sincronización entre pestañas ni WebSockets.

## Implementación

| Archivo | Responsabilidad |
|---|---|
| `aegis-web/AEGIS-REACT/src/query/queryClient.js` | QueryClient único, valores por defecto, aislamiento de la identidad activa y limpieza de datos privados. |
| `aegis-web/AEGIS-REACT/src/query/queryKeys.js` | Claves por dominio, filtros normalizados, separación público/privado e identidad en claves privadas. |
| `aegis-web/AEGIS-REACT/src/query/queries.js` | Hooks para lecturas compartidas e intervalos de frescura por dominio. |
| `aegis-web/AEGIS-REACT/src/query/mutations.js` | Actualizaciones optimistas e invalidación asociada a mutaciones implementadas. |
| `aegis-web/AEGIS-REACT/src/services/api.js` | Señal de cancelación, timeout y propagación uniforme de opciones a servicios de lectura. |
| `aegis-web/AEGIS-REACT/src/App.jsx` | Provider compartido, restauración de scroll por historial y estado de ruta. |
| `aegis-web/AEGIS-REACT/src/auth/AuthProvider.jsx` | Limpieza de caché al cerrar sesión/cambiar cuenta e identidad activa para proteger callbacks tardíos. |

Las vistas integradas incluyen `src/components/home/views/Home.jsx`;
`src/components/productos/views/Index.jsx`, `Detalle.jsx`,
`PublicarProducto.jsx` y `MisProductos.jsx`; `src/components/foro/views/Foro.jsx`;
`src/components/comunidades/views/Comunidades.jsx`;
`src/components/perfil/views/Perfil.jsx`;
`src/components/mensajes/views/Mensajes.jsx`;
`src/components/notificaciones/views/Notificaciones.jsx`;
`src/components/puntosFisicos/views/Index.jsx`;
`src/components/layouts/Header.jsx`; y las vistas administrativas
`Dashboard.jsx`, `Usuarios.jsx`, `Auditoria.jsx`, `Configuracion.jsx` y
`Reportes.jsx`. Se actualizaron pruebas de integración y el helper de pruebas
compartido para proveer un QueryClient aislado.

El registro `queryKeys` define namespaces para `auth`, `home`, `users`,
`profiles`, `products`, `categories`, `favorites`, `forums`, `communities`,
`messages`, `offers`, `stories`, `notifications`, `physicalPoints`, `owner`,
`moderation` y `administration`. Las claves convierten filtros equivalentes
con distinto orden de propiedades o espacios en una representación estable.
Datos públicos y privados no comparten claves.

## Frescura y retención configuradas

| Dominio | `staleTime` | `gcTime` / comportamiento |
|---|---:|---|
| Categorías públicas | 30 min | 60 min |
| Home | 45 s | Default: 5 min |
| Feed y comunidades | 45 s | Default: 5 min |
| Marketplace | 60 s | Default: 5 min |
| Detalle de producto | 30 s | Default: 5 min |
| Perfil y pestañas | 2 min | Default: 5 min |
| Productos propios y estadísticas de vendedor | 30 s | Default: 5 min; privados por usuario, filtro y período. |
| Historias | 12 s | 60 s; se excluyen y dejan de mostrarse al expirar `expira_en`. |
| Notificaciones | 20 s | Default: 5 min; refresh periódico solo con la pestaña visible. |
| Mensajes | Siempre revalidar al entrar | Default: 5 min en memoria; polling de 5 s solo en primer plano. |
| Puntos físicos | 5 min | Default: 5 min; datos públicos por filtros. |
| Administración | 10 s | 60 s; clave privada por usuario y recurso. |
| Moderación | 5 s | 30 s; clave privada por usuario y cola. |

Globalmente, las consultas reintentan una vez errores recuperables, pero no
reintentan cancelaciones, errores de autorización/validación ni fallos de
conexión (`status 0`). Se comprobó en producción local que el último caso
duplicaba cada solicitud fallida; excluirlo mantiene un error de red explícito
sin lanzar una segunda petición inútil.

`staleTime` controla cuándo revalidar; `gcTime` controla cuánto permanece una
query inactiva en memoria. Ninguna respuesta se persiste en `localStorage`,
`sessionStorage`, Cache API ni service worker. La sesión/token conserva el
ciclo de vida preexistente.

## Navegación y pantallas integradas

- Inicio, categorías, marketplace y detalle de producto usan queries con
  cancelación. Marketplace conserva el listado en memoria al desmontarse y
  restaura filtros desde parámetros de URL.
- Mis productos y estadísticas de vendedor usan claves privadas separadas;
  estado del anuncio y período seleccionado se conservan en la URL.
- El detalle se precarga solo cuando el usuario enfoca o apunta a una tarjeta;
  no se precargan todas las rutas ni feeds completos.
- Foro/feed conserva páginas por pestaña y cursor. Los parámetros de búsqueda,
  pestaña y orden se reflejan en la URL.
- Perfil conserva pestaña y página mediante URL y claves separadas; el perfil
  y sus pestañas se consultan de manera independiente.
- Header y página de notificaciones comparten la query privada cuando coinciden
  los filtros.
- Mensajes usa caché privada e infinita por usuario/conversación. Se revalida al
  entrar, se actualiza al recibir el resultado confirmado de envío y mantiene el
  sondeo existente. Al cambiar de usuario, el componente se remonta y no conserva
  selección ni borradores de la cuenta anterior.
- Puntos físicos, comunidades e historias usan claves normalizadas. Una historia
  expirada no se presenta como vigente aunque siga en datos cacheados.
- Mis productos y estadísticas del vendedor usan queries privadas separadas;
  al cambiar estado de un anuncio se espera confirmación y se invalidan lista,
  estadísticas y superficies públicas relacionadas.
- Dashboard, usuarios, auditoría, configuración y las tres colas de moderación
  usan queries privadas de vida corta. Cada cola de moderación puede fallar sin
  vaciar las otras. Los estados de permisos, auditoría, configuración y
  moderación no se actualizan optimísticamente.
- No existe una ruta owner independiente confirmada por PERF-00. No se inventó
  un panel ni se trasladó el directorio público `/tiendas` a un namespace
  privado. Ofertas/encuentros y otras operaciones críticas no se consideran
  definitivas por estar en memoria.

`RouteScrollRestoration` guarda/restaura posición por clave de historial en
navegación POP y restablece scroll en navegación nueva. No se agregó una
persistencia paralela de filtros en storage.

## Mutaciones e invalidación

| Operación | Comportamiento |
|---|---|
| Guardar/quitar producto | Reconstruye el estado inicial desde `GET /guardados?recurso_tipo=producto`, aplica el cambio optimista privado por usuario/producto, usa `POST /guardados` o `DELETE /guardados`, restaura el snapshot ante error e invalida favoritos tras éxito. |
| Leer notificación / leer todas | Actualiza inbox y contador no leído optimísticamente, conserva snapshot, revierte en error e invalida inbox. Escrituras de notificación se serializan por usuario. |
| Crear producto | Tras confirmación invalida catálogo público, Home, productos propios y perfil público relacionado. |
| Cambiar estado de producto propio | Sin optimismo; invalida lista filtrada, estadísticas del vendedor, catálogo, Home y perfil tras confirmación. |
| Crear publicación de foro | Inserta la respuesta confirmada en la primera página reciente si está disponible e invalida feeds del foro. |
| Enviar mensaje | Inserta la respuesta confirmada sin duplicarla en la conversación e invalida la bandeja. Escrituras por conversación se serializan. |
| Actualizar usuario/configuración/exportar auditoría | Sin optimismo; invalida el recurso administrativo afectado después del éxito. |
| Asignar/resolver reporte o revisar apelación | Sin optimismo; invalida las colas privadas de moderación después del éxito. |
| Logout/cambio de cuenta | Cancela y elimina queries privadas, elimina mutaciones privadas del cache y cambia la identidad activa antes de la limpieza. Callbacks tardíos de mensajes/favoritos/notificaciones no pueden volver a insertar datos privados del usuario anterior. |

No se introdujo optimismo para moderación, suspensiones, permisos, QR,
encuentros, pagos ni estados de ofertas.

## Verificación y comparación de producción

Validaciones ejecutadas desde `aegis-web/AEGIS-REACT`:

- `npm test`: 16 archivos Vitest, 62 pruebas; además 8 pruebas Node. Todo
  pasó. Se incluyeron casos de claves normalizadas, aislamiento/limpieza de
  queries privadas, reuso de Marketplace al volver, contenido visible durante
  revalidación de una lista caducada, reversión del favorito, callback tardío
  de mensajes tras logout e historia expirada.
- `npm run build`: pasó en modo producción (Vite 8.3.0, 167 módulos).
- ESLint dirigido a los módulos modificados: pasó.
- `npm run lint` completo: pasó después de cerrar la actualización síncrona de
  sugerencias en búsqueda y retirar el import no usado del proveedor de tema.

Se sirvió `dist` con `vite preview` y se abrió en Chromium integrado. La API
configurada en `127.0.0.1:8000` respondió `ERR_CONNECTION_REFUSED`; por tanto,
esta ejecución no pudo cargar datos ni completar flujos autenticados. Las
mediciones son una sola navegación estática sin throttling y no equivalen a
latencia de servidor:

| Medición | PERF-00 | PERF-01 (build final) | Lectura |
|---|---:|---:|---|
| JS de entrada, sin comprimir | 252.31 kB | 254.22 kB | +1.91 kB netos; el grafo de chunks también cambió. |
| JS de entrada, gzip | 78.86 kB | 79.85 kB | +0.99 kB netos; no es una comparación de transferencia completa. |
| `DOMContentLoaded` | 147 ms | 132 ms | Muestras únicas en ejecuciones/servidores distintos; no afirmar mejora. |
| `load` | 147 ms | 133 ms | No mide contenido remoto útil. |
| Endpoints API únicos en Home | 3 | 3 | Home sigue requiriendo inicio, productos e historias en frío. |
| Intentos API observados | 3 fallidos | 3 fallidos | En una ejecución intermedia hubo 6 por retry de red; la política final evita repetir los `status 0`. |
| Resultado API | 3 `ERR_CONNECTION_REFUSED` | 3 `ERR_CONNECTION_REFUSED` | Sin payload, transferencia API 0 y sin medición representativa de backend. |

Las mediciones de PERF-00 de DCL/`load` y bytes HTML no son comparables de forma
controlada con esta ejecución. No se midieron revisitas Marketplace/detalle,
Foro/publicación, perfil, favoritos, mutaciones ni chat en navegador; tampoco
LCP/INP/CLS, memoria, tamaños con API funcional o tiempo a contenido útil. La
prueba automatizada de remount valida reuso en memoria, pero no sustituye una
medición E2E de producción. Para cerrar la comparación hace falta API local
disponible, fixtures de prueba y, para rutas privadas, cuentas de test
autorizadas; no se usaron credenciales ni se enviaron mutaciones.

### Verificación integrada con API disponible

En el cierre de PERF-03, la API y MySQL locales estuvieron activos y se ejecutó
`scripts/perf-integrated.cjs` contra el build de producción:

| Flujo | Tiempo hasta contenido | Solicitudes API |
|---|---:|---:|
| Home inicial | 450 ms | 3 |
| Marketplace inicial | 1870 ms | 2 |
| Detalle desde Marketplace | 878 ms | 1 |
| Retorno a Marketplace | 23 ms | 0 |

El retorno mantiene filtros/posición y reutiliza el listado sin una carga
completa. En desarrollo, StrictMode duplicó los efectos iniciales, pero el
retorno conservó 62 ms y 0 solicitudes; la diferencia con producción confirma
que no debe diagnosticarse como refetch real.

## Pendientes para incrementos posteriores

- Ampliar la medición integrada de PERF-01 a Foro, perfil, mensajes, favoritos
  y mutaciones; el flujo Marketplace ya dispone de baseline real.
- Evaluar cache de módulo bajo interacción solo si una medición muestra demora
  significativa; el code splitting actual se conserva.
- Completar la integración de cualquier pantalla activa que aún haga lecturas
  directas, tras comprobar su endpoint y sensibilidad. No se creó una pantalla
  owner inexistente ni se alteraron operaciones de ofertas/encuentros.
- Sincronización cross-tab/WebSocket queda como decisión futura. Si se agrega,
  propagar invalidaciones sin payload privado y conservar esta query cache como
  única store de server-state.
