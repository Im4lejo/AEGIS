export const HEADER_LINKS = [
  { href: '/productos', label: 'Marketplace', icon: 'marketplace' },
  { href: '/productos/crear', label: 'Publicar Producto', icon: 'publish' },
  { href: '/foro', label: 'Foro', icon: 'forum' },
  { href: '/puntos-fisicos', label: 'Puntos Físicos', icon: 'points' },
]

const STORE_LINK = { href: '/tiendas', label: 'Tiendas', icon: 'store' }
const OWN_STORE_LINK = { href: '/mi-tienda', label: 'Mi tienda', icon: 'store' }

export function headerLinksFor(auth) {
  return [...HEADER_LINKS, auth?.isOwner ? OWN_STORE_LINK : STORE_LINK]
}
