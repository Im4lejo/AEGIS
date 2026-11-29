export const EMPTY_STORE_FORM = {
  nombre: '',
  tipo: 'tienda',
  descripcion: '',
  politicas: '',
  ciudad_aprox: '',
  contacto_permitido: '',
  categorias: '',
  enlaces: '',
  logo_url: '',
  portada_url: '',
}

export function storeToForm(store) {
  const links = Array.isArray(store.enlaces) ? store.enlaces : Object.values(store.enlaces || {})
  return {
    nombre: store.nombre || '',
    tipo: store.tipo || 'tienda',
    descripcion: store.descripcion || '',
    politicas: store.politicas || '',
    ciudad_aprox: store.ciudad_aprox || '',
    contacto_permitido: store.contacto_permitido || '',
    categorias: (store.categorias || []).join(', '),
    enlaces: links.join('\n'),
    logo_url: store.logo_url || '',
    portada_url: store.portada_url || '',
  }
}

export function storeFormToPayload(form) {
  return {
    nombre: form.nombre.trim(),
    tipo: form.tipo,
    descripcion: form.descripcion.trim() || null,
    politicas: form.politicas.trim() || null,
    ciudad_aprox: form.ciudad_aprox.trim() || null,
    contacto_permitido: form.contacto_permitido.trim() || null,
    categorias: form.categorias.split(',').map((item) => item.trim()).filter(Boolean),
    enlaces: form.enlaces.split('\n').map((item) => item.trim()).filter(Boolean),
    logo_url: form.logo_url.trim() || null,
    portada_url: form.portada_url.trim() || null,
  }
}
