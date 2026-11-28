# PERF-00 — Decisiones arquitectónicas propuestas

Decisiones para PERF-01; no implementadas ni dependencias instaladas en esta auditoría.

## AD-01 — Separar server state de estado de interfaz

Adoptar una sola query cache cliente en memoria para respuestas remotas, claves declarativas, deduplicación de consultas simultáneas, stale time por dominio, cancelación y prefetch selectivo. Elegir e integrar un único mecanismo; no mantener además copias de respuestas en Context, estado global y almacenamiento persistente. El router existente `react-router-dom` permanece sin cambios.

La aplicación actualmente no declara TanStack Query/SWR en `package.json`; evaluar el coste/beneficio e instalación como decisión de PERF-01. No crear un framework de navegación ni una capa manual paralela si se adopta una query cache.

## AD-02 — Claves estables y URL como estado navegable

Usar las claves por dominio de [00-cache-policy.md](00-cache-policy.md), con filtros normalizados, cursor, audiencia e ID de usuario cuando aplique. Los filtros/paginación que deban sobrevivir navegación o compartir enlace se serializan en la URL; estado temporal de drawer/modal/formulario permanece local. Reaprovechar estado de memoria al volver atrás y restaurar scroll de forma compatible con la UX actual, sin forzar scroll-top en navegación histórica.

## AD-03 — Identidad, autorización y privacidad

Cache privada aislada por user ID, nunca por token como clave/log. Vaciar todo el namespace privado al logout, cambio de usuario o expiración. No persistir datos personales, mensajes, notificaciones, favoritos, datos admin o respuestas de autorización en storage de navegador. El backend sigue autorizando cada request independientemente de lo que conserve el cliente.

## AD-04 — Invalidación explícita por mutación

Cada write declara las queries que afecta (por ejemplo, publicar producto → detalle si existe + listados Marketplace + agregados Home; mensaje enviado → conversación + inbox; marcar notificación → inbox + unread). Evitar refetch general y mutaciones optimistas en operaciones donde el resultado o autorización sea incierto. La invalidación de `/inicio` existente se mantiene y se verifica contra todos los caminos de escritura.

## AD-05 — Backend medido primero

Instrumentar requests, número/tiempo de SQL y bytes de respuestas en entorno aislado. Solo después optimizar consultas, payloads, paginación o índices. La cache backend se limita a lecturas idempotentes con clave, TTL, dueño e invalidación documentados. No usar una cache compartida para resultados con diferente autorización. `database` es el default de cache/queue documentado; confirmar la conexión efectiva por entorno antes de proponer infraestructura.

## AD-06 — Coordinación de pestañas y tiempo real futuro

Usar `BroadcastChannel` para avisos de invalidación mínimos, no duplicar payloads privados entre pestañas. En mensajería/notificaciones, evaluar primero reducción/visibilidad del polling actual; WebSocket futuro sería fuente de eventos que parchea/invalida la misma query cache. No ejecutar a la vez polling y suscripción redundantes sin estrategia de fallback.

## Dependencias técnicas y criterios de PERF-01

1. Resolver entorno reproducible de paquetes: `npm ci` falló por `EPERM` en el binario Rolldown y faltan Vitest/Playwright; no tocar manifiestos/lockfile por este diagnóstico.
2. API local/fixture operativa desde navegador y origen CORS permitido; cuentas sintéticas para visitante, comprador, vendedor, owner y admin.
3. Definir qué pantallas owner existen: no se confirmó una ruta dedicada ni la cobertura completa del panel.
4. Confirmar queries principales, paginación y límites de frescura aceptables con dueños funcionales; claves y TTL de esta auditoría son candidatos.
5. Acordar instrumentación común (HAR, Web Vitals, query count/SQL timing, payload bytes) y repetir build de producción en condiciones fijadas.
6. Reutilizar UI-05 como referencia visual sin actualizarla automáticamente; preservar tema, layout y flujos en pruebas.
7. Asegurar invalidación para writes y retiro de datos privados al logout antes de habilitar persistencia o cache compartida.

No se requiere cambio de arquitectura en PERF-00; la implementación del cache y sus dependencias queda para PERF-01.
