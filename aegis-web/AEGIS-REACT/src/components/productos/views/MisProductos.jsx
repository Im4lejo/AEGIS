import { useState } from 'react'
import PageFrame from '../../shared/PageFrame'
import { formatCurrency, route } from '../../shared/presentation'
import {
  useMyProductsQuery,
  useSellerStatsQuery,
} from '../../../query/queries'
import { useTransitionProductMutation } from '../../../query/mutations'
import '../css/misProductos.css'

const ESTADOS = ['todos', 'borrador', 'activo', 'pausado', 'reservado', 'vendido', 'archivado']

export default function MisProductos({ auth, onNavigate, filtros = {} }) {
  const requestedEstado = ESTADOS.includes(filtros.estado)
    ? filtros.estado
    : 'todos'
  const periodos = ['7d', '30d', '90d']
  const requestedPeriodo = periodos.includes(filtros.periodo)
    ? filtros.periodo
    : '30d'
  const routeFilterKey = `${requestedEstado}:${requestedPeriodo}`
  const [filterSelection, setFilterSelection] = useState({
    routeKey: routeFilterKey,
    estado: requestedEstado,
    periodo: requestedPeriodo,
  })
  const currentFilters = filterSelection.routeKey === routeFilterKey
    ? filterSelection
    : { estado: requestedEstado, periodo: requestedPeriodo }
  const estado = currentFilters.estado
  const periodo = currentFilters.periodo
  const [mutationError, setMutationError] = useState('')
  const userId = auth?.user?.id
  const productsQuery = useMyProductsQuery(userId, auth?.token, {
    estado,
    page: 1,
    per_page: 24,
  })
  const statsQuery = useSellerStatsQuery(userId, auth?.token, periodo)
  const transitionMutation = useTransitionProductMutation(userId, auth?.token)
  const productos = Array.isArray(productsQuery.data?.data)
    ? productsQuery.data.data
    : []
  const stats = statsQuery.data?.data
  const error =
    mutationError ||
    productsQuery.error?.message ||
    statsQuery.error?.message ||
    ''

  const updateFilters = (nextEstado, nextPeriodo) => {
    setFilterSelection({
      routeKey: routeFilterKey,
      estado: nextEstado,
      periodo: nextPeriodo,
    })
    const params = new URLSearchParams()
    if (nextEstado !== 'todos') params.set('estado', nextEstado)
    if (nextPeriodo !== '30d') params.set('periodo', nextPeriodo)
    const query = params.toString()
    onNavigate?.(
      `/productos/mis-productos${query ? `?${query}` : ''}`,
    )
  }

  const cambiarEstado = async (producto, nuevoEstado) => {
    try {
      await transitionMutation.mutateAsync({
        productId: producto.id,
        estado: nuevoEstado,
      })
      setMutationError('')
    } catch (requestError) {
      setMutationError(requestError.message)
    }
  }

  return (
    <PageFrame title="AEGIS | Mis productos" auth={auth}>
      <main className="table-page">
        <div className="page-heading">
          <h1>Mis productos</h1>
          <a href={route('/productos/crear')}>Nuevo</a>
        </div>
        {stats && (
          <>
            <label>
              Periodo
              <select value={periodo} onChange={(event) => updateFilters(estado, event.target.value)}>
                <option value="7d">Últimos 7 días</option>
                <option value="30d">Últimos 30 días</option>
                <option value="90d">Últimos 90 días</option>
              </select>
            </label>
            <div className="mis-productos-stats">
              <span>Total {stats.total}</span>
              <span>Activos {stats.activos}</span>
              <span>Vistas válidas {stats.vistas_validas ?? 0}</span>
              <span>Contactos {stats.contactos ?? 0}</span>
              <span>Ofertas {stats.ofertas ?? 0}</span>
              <span>Reservas {stats.reservas ?? 0}</span>
              <span>Vendidos {stats.vendidos_periodo ?? stats.vendidos ?? 0}</span>
            </div>
          </>
        )}
        {productsQuery.isPending && !productsQuery.data && (
          <p role="status">Cargando tus productos...</p>
        )}
        {statsQuery.isPending && !statsQuery.data && (
          <p role="status">Cargando estadísticas...</p>
        )}
        <nav className="mis-productos-tabs" aria-label="Estado de anuncios">
          {ESTADOS.map((value) => (
            <button type="button" key={value} className={estado === value ? 'active' : ''} onClick={() => updateFilters(value, periodo)}>
              {value}
            </button>
          ))}
        </nav>
        {error && (
          <p role={productos.length || stats ? 'status' : 'alert'}>{error}</p>
        )}
        <p className="table-scroll-hint" id="mis-productos-table-hint">
          Desliza horizontalmente para ver todas las columnas.
        </p>
        <div
          className="table-scroll-region"
          role="region"
          aria-label="Productos propios"
          aria-describedby="mis-productos-table-hint"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return
            const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
            if (direction) {
              event.preventDefault()
              event.currentTarget.scrollBy({ left: direction * Math.max(80, event.currentTarget.clientWidth * 0.8) })
            }
          }}
        >
          <table>
            <thead><tr><th>Título</th><th>Precio</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>
              {productos.map((product) => (
                <tr key={product.id}>
                  <td>{product.titulo}</td>
                  <td>COP {formatCurrency(product.precio)}</td>
                  <td>{product.estado_publicacion}</td>
                  <td>
                    <div className="mis-productos-actions">
                      <button type="button" onClick={() => onNavigate?.(`/productos/detalle?id=${product.id}`)}>Ver</button>
                      {product.estado_publicacion === 'borrador' && (
                        <button type="button" disabled={transitionMutation.isPending} onClick={() => cambiarEstado(product, 'activo')}>Publicar</button>
                      )}
                      {product.estado_publicacion === 'activo' && (
                        <button type="button" disabled={transitionMutation.isPending} onClick={() => cambiarEstado(product, 'pausado')}>Pausar</button>
                      )}
                      {product.estado_publicacion === 'pausado' && (
                        <button type="button" disabled={transitionMutation.isPending} onClick={() => cambiarEstado(product, 'activo')}>Reactivar</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </PageFrame>
  )
}