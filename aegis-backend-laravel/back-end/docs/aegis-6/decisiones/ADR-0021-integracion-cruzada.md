# ADR-0021: Referencias cruzadas canónicas

## Estado

Aprobada para el Incremento 19.

## Decisión

- `publicaciones_foro` conserva la publicación social.
- `referencias_publicacion` enlaza recursos explícitos sin copiar precio/stock.
- Producto es la única fuente comercial mostrada en tarjetas.
- Marketplace en feed acepta solo referencias con anuncio público activo/reservado.
- `GET /api/foro` acepta opcionalmente `categoria_id` (ID existente de categoría) para filtrar antes de paginar por la etiqueta exacta `categoria:<id>` en `publicaciones_foro.etiquetas`; un ID inválido responde 422. Sin este parámetro se mantiene el feed anterior.
- Al crear una publicación, `etiquetas` sigue siendo un arreglo opcional de cadenas; el foro web envía `categoria:<id>` para el tema seleccionado. Las etiquetas anteriores permanecen válidas.
- Productos privados/borrados/archivados/vendidos/ocultos muestran estado no disponible.

## Consecuencias

- Compartir no persiste datos contradictorios.
- El perfil conserva pestañas por identidad y audiencia.
