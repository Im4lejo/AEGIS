export function filterCatalogProducts(products, query, categoryId) {
    const normalizedQuery = query.trim().toLocaleLowerCase();

    return products.filter((product) => {
        if (categoryId && String(product.categoria_id) !== String(categoryId)) {
            return false;
        }

        return !normalizedQuery || [
            product.titulo,
            product.descripcion,
            product.categoria?.nombre,
            product.estado_producto,
            product.ciudad,
        ]
            .filter(Boolean)
            .some((value) =>
                String(value).toLocaleLowerCase().includes(normalizedQuery)
            );
    });
}
