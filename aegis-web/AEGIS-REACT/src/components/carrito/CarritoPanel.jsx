import { useRef } from 'react'
import { useFavoriteProductsQuery, useProductQuery } from '../../query/queries'
import { useRemoveSavedProductMutation } from '../../query/mutations'
import { formatCurrency, navigateTo } from '../shared/presentation'
import { useDialogFocus } from '../shared/ui/useDialogFocus'
import './css/carrito.css'

function FavoriteItem({ item, auth, onCerrar, onNavigate }) {
  const productQuery = useProductQuery(item.recurso_id)
  const removeMutation = useRemoveSavedProductMutation(auth.user.id, auth.token)
  const product = productQuery.data?.data
  const propio = product && String(product.usuario_id) === String(auth.user.id)

  const navigate = (path) => {
    onCerrar()
    navigateTo(path, onNavigate)
  }

  return (
    <article className="car-item">
      {product && <img className="car-item-img" src={product.imagen_principal || product.imagenes?.[0]?.imagen || '/sin-productos.png'} alt="" />}
      <div className="car-item-info">
        {productQuery.isPending && <p role="status">Cargando producto...</p>}
        {productQuery.isError && <p role="alert">No se pudo cargar el producto {item.recurso_id}: {productQuery.error.message}</p>}
        {product && (
          <>
            <div className="car-item-fila">
              <button type="button" className="car-item-nombre car-item-link" onClick={() => navigate(`/productos/detalle?id=${item.recurso_id}`)}>{product.titulo}</button>
              <strong className="car-item-precio">COP {formatCurrency(product.precio)}</strong>
            </div>
            <button type="button" className="car-contactar" disabled={propio} onClick={() => navigate(`/mensajes?id=${encodeURIComponent(item.recurso_id)}`)}>
              {propio ? 'Es tu producto' : 'Contactar vendedor'}
            </button>
          </>
        )}
        <button type="button" className="car-item-eliminar" disabled={removeMutation.isPending} onClick={() => removeMutation.mutate(item.recurso_id)}>
          {removeMutation.isPending ? 'Eliminando...' : 'Eliminar de favoritos'}
        </button>
        {removeMutation.isError && <p role="alert">{removeMutation.error.message}</p>}
      </div>
    </article>
  )
}

export default function CarritoPanel({ auth, onCerrar, onNavigate }) {
  const panelRef = useRef(null)
  const favorites = useFavoriteProductsQuery(auth?.user?.id, auth?.token)
  const items = favorites.data?.pages.flatMap((page) => page.data) || []
  useDialogFocus(true, onCerrar, panelRef)

  return (
    <>
      <div className="car-fondo" onClick={onCerrar} />
      <aside className="car-panel" role="dialog" aria-modal="true" aria-label="Favoritos" tabIndex="-1" ref={panelRef}>
        <div className="car-cabecera">
          <h2>Favoritos</h2>
          <button type="button" className="car-cerrar" aria-label="Cerrar" onClick={onCerrar}>
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        <div className="car-cuerpo">
          {favorites.isPending && <p className="car-vacio" role="status">Cargando favoritos...</p>}
          {favorites.isError && <p role="alert">No se pudieron cargar tus favoritos: {favorites.error.message}</p>}
          {favorites.isSuccess && items.length === 0 && <p className="car-vacio">Aún no tienes productos en favoritos.</p>}
          {items.map((item) => <FavoriteItem key={item.id} item={item} auth={auth} onCerrar={onCerrar} onNavigate={onNavigate} />)}
          {favorites.hasNextPage && (
            <button type="button" className="car-contactar" disabled={favorites.isFetchingNextPage} onClick={() => favorites.fetchNextPage()}>
              {favorites.isFetchingNextPage ? 'Cargando...' : 'Cargar más'}
            </button>
          )}
        </div>
        <div className="car-pie">
          <div className="car-acciones">
            <button type="button" className="car-btn-volver" onClick={onCerrar}>Volver</button>
          </div>
        </div>
      </aside>
    </>
  )
}
