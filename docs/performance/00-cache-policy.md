# PERF-00 — Política de caché candidata

Propuesta para PERF-01, no implementación. Estado actual: caché backend de `GET /inicio` durante 60 s; invalidación en dos caminos de `ProductoController`. El cliente usa Fetch y estado local React; no hay caché compartida de respuestas. Theme, sesión y borradores locales no son una caché general de API.

## Reglas comunes

1. Un solo mecanismo de server-state frontend (preferir una única query cache en memoria; evaluar TanStack Query frente a los requisitos antes de añadir la dependencia). No duplicar cada query en Context, Redux, `localStorage` ni un wrapper manual de Fetch.
2. La URL es la fuente de verdad para búsqueda, filtro, orden, cursor y paginación reproducibles. Estado modal/draft de composición sigue siendo estado de UI, no query cache.
3. Las claves incluyen dominio, ID y parámetros normalizados. Cualquier respuesta personal se particiona por identidad autenticada y se limpia al cerrar sesión/cambiar cuenta.
4. Ningún mensaje, notificación, sesión, favorito privado, respuesta administrativa o dato personal se persiste en `localStorage`, `sessionStorage`, Cache API ni service worker como parte de esta fase.
5. Cache stale-while-revalidate solo para lecturas idempotentes, públicas y autorizadas. Para datos privados, “fresh” no equivale a autorización: volver a validar permisos en backend en cada request.
6. Las mutaciones actualizan/invalidad las mismas claves, no crean una segunda copia de la verdad. Cancelar solicitudes obsoletas al cambiar de filtro/ruta.

## Matriz por dominio

| Datos / claves sugeridas | Política cliente candidata | Política backend candidata | Invalidación y persistencia |
|---|---|---|---|
| Inicio público: `['home', 'public']` | Fresh 30–60 s; conservar en memoria al navegar atrás; precargar al entrar al shell, no bloquear layout. | Reusar cache existente de `/inicio` 60 s; auditar y unificar payload repetido con lista de productos antes de ampliar. | Crear/actualizar/retirar producto, oferta/promo. Solo memoria. |
| Marketplace: `['products','list', normalizedFilters, page/cursor]` | Fresh 15–30 s; mantener datos anteriores mientras llega la nueva página/filtro. Categorías `['categories']` fresh 10–30 min. | Cache breve solo para búsquedas públicas normalizadas si medición lo justifica. | Crear/editar/eliminar producto, cambio de inventario/estado. Filtros en URL, no query cache persistida. |
| Detalle: `['product','detail', id]` | Fresh 30–60 s; precargar desde tarjeta al hover/focus cuando navegación sea probable. | TTL breve; invalidar/versionar al actualizar o cambiar disponibilidad. | Mutación y preguntas/ofertas pueden invalidar las partes relacionadas. |
| Foro/publicación: `['forum','feed',tab,cursor]`, `['forum','post',id]` | Feed fresh 10–20 s; conservar páginas en memoria; detalle 30–60 s. | Cache solo lectura pública, cursor y filtro forman parte de la clave. | Crear/editar/archivar/comentar/reaccionar; invalidar detalle y primera página/feed afectado. |
| Comunidades: `['communities',filters]`, `['community',id,tab,cursor]` | 30–60 s para catálogo; detalle más corto si tiene actividad. | Público cacheable por filtros; separar permiso y estado de membresía. | Join/leave/moderar; invalidar agregados del usuario y comunidad. |
| Perfil público: `['profile',id]`, `['profile',id,'tab',tab,page]` | 30–120 s; aislar tabs/paginación. | Cache breve pública por ID; nunca mezclar detalles privados. | Editar perfil público, publicar/quitar anuncio, reseña/seguimiento. |
| Historias: `['stories','public']`, `['stories','following',userId]` | 5–15 s; evitar persistencia porque expiran y pueden depender de seguimiento. | TTL muy corto o sin cache si autorización/visibilidad personalizada; claves por audiencia. | Crear/eliminar/expirar historia. |
| Favoritos: `['saved',userId,filters]` | Solo memoria privada, no stale prolongado; evitar UI hasta existir ruta. | Respuesta privada; no cache compartida. | Guardar/quitar y cambio de cuenta/logout. |
| Notificaciones: `['notifications',userId,'inbox']`, `['notifications',userId,'unread']` | Solo memoria; stale corto (0–10 s) o invalidación puntual; header y página comparten la misma query. | Cache privada por usuario solamente si el backend ofrece un store seguro; preferir no cache backend compartida. | Leer/archivar/crear; evento invalida bandeja y contador. |
| Chat: `['messages',userId,'inbox']`, `['messages',userId,conversationId,cursor]` | Memoria efímera por usuario/conversación, stale 0–5 s; no persistir mensajes. Un poll, no poll duplicado por cada consumidor; pausar al ocultar pestaña. | No cache compartida; DB conserva la verdad. | Envío/lectura/recepción; evento WS futuro invalida/añade una sola vez. |
| Puntos físicos: `['physical-points',city,filters,page]` | 5–15 min si datos y disponibilidad lo permiten; por ciudad/filtros. | Cache pública moderada con invalidación explícita de cambios geográficos. | Crear/editar/desactivar punto. |
| Tiendas/directorio: `['stores',filters,page]`; gestión `['store-owner',userId,...]` | Directorio público 1–5 min; gestión privada no persistida. | Cache público solo; control de permisos separado. | Crear/editar tienda y transferencia de propietario. |
| Administración: `['admin',userId,resource,filters]` | En memoria, 0–15 s para conteos; listas según filtro. No persistir al disco. | Cache de agregados 5–15 s solo si medición lo soporta; cache key debe incluir el ámbito de permiso. | Cualquier write administrativo pertinente; logout/permiso revocado. |
| Auth/datos personales | Sin cache persistente de respuesta/token; estado de sesión sigue el contrato existente. | No almacenar autorización en cache de datos pública. | Login/logout/expiración/rotación; limpiar todo el namespace privado. |

Los TTL son hipótesis iniciales y deben ajustarse con frescura aceptable, frecuencia de mutación y hit rate medidos. No son configuración aprobada para producción.

## Precarga e invalidación

- Precargar solo en enlaces/cards que ya exponen un destino, con cancelación y presupuesto de red. Prioridad: detalle de producto desde tarjeta; publicación desde foro; no precargar feeds completos.
- Mutaciones devuelven el recurso actualizado cuando el contrato ya lo permita; actualizar ese objeto en cache y luego invalidar listados/agregados afectados. No cambiar contrato API en PERF-00.
- No se recomienda invalidación global de todas las queries ante cualquier write.
- API de guardados existe pero no la ruta; no crear query de pantalla antes de decidir el flujo.

## Persistencia y sincronización

- Mantener solo datos de servidor no sensibles en memoria. No introducir persistencia de query cache en esta fase.
- Preferencias de tema y borrador de formulario son estado local distinto del server state; evaluar borradores del perfil por sensibilidad/ciclo de vida antes de conservarlos.
- Sincronización entre pestañas: inicialmente propagar solo eventos de invalidación (dominio, usuario, versión) mediante `BroadcastChannel`; jamás emitir payload privado ni tokens. Limpiar cuando cambia la cuenta.
- Evitar que pestañas distintas sostengan mensajes/notificaciones obsoletos: invalidar al recibir evento, foco o visibilidad; limitar frecuencia de actualización.

## Backend y evolución a WebSocket

- Mantener la cache actual de `/inicio` hasta medir; documentar dueño de cada clave y caminos de invalidación.
- No añadir Redis en PERF-00. `CACHE_STORE=database` es el default documentado, pero driver y conexión efectiva dependen de entorno.
- Futuro WebSocket: evento autorizado contiene ID de recurso/conversación y versión; el cliente actualiza o invalida la query correspondiente, sin crear una segunda store de mensajes. Mantener polling como fallback solo mientras sea necesario y evitar simultaneidad de ambos mecanismos.
