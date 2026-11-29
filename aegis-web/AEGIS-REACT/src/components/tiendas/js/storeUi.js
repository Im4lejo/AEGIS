export const STORE_TYPE_LABELS = {
  particular: 'Particular',
  tienda: 'Tienda',
  establecimiento: 'Establecimiento físico',
}

export function storeDetailPath(storeId) {
  return `/tienda?id=${encodeURIComponent(storeId)}`
}
