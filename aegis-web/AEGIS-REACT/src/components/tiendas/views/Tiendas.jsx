import { useEffect, useState } from 'react'
import Header from '../../layouts/Header'
import WorkspaceChrome from '../../layouts/WorkspaceChrome'
import Footer from '../../layouts/Footer'
import { EmptyState, ErrorState, LoadingState } from '../../shared/ApiState'
import { route } from '../../shared/presentation'
import { storeApi } from '../../../services/api'
import { STORE_TYPE_LABELS, storeDetailPath } from '../js/storeUi'
import '../css/tiendas.css'

const EMPTY_FILTERS = { busqueda: '', tipo: '', ciudad: '', categoria: '', verificada: false }

export default function Tiendas({ auth, onNavigate }) {
  const [draft, setDraft] = useState(EMPTY_FILTERS)
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [stores, setStores] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let active = true
    const params = { per_page: 50 }
    if (filters.busqueda.trim()) params.busqueda = filters.busqueda.trim()
    if (filters.tipo) params.tipo = filters.tipo
    if (filters.ciudad.trim()) params.ciudad = filters.ciudad.trim()
    if (filters.categoria.trim()) params.categoria = filters.categoria.trim()
    if (filters.verificada) params.verificada = 1
    storeApi.list(params)
      .then(({ data }) => {
        if (!active) return
        setStores(Array.isArray(data) ? data : [])
        setError(null)
      })
      .catch((requestError) => {
        if (active) setError(requestError)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [filters])

  const applyFilters = (event) => {
    event.preventDefault()
    setLoading(true)
    setFilters(draft)
  }

  const clearFilters = () => {
    setLoading(true)
    setDraft(EMPTY_FILTERS)
    setFilters(EMPTY_FILTERS)
  }

  return (
    <div className="page-layout tiendas-layout">
      <Header title="AEGIS | Tiendas" auth={auth} onNavigate={onNavigate} />
      <WorkspaceChrome auth={auth} onNavigate={onNavigate}>
        <main className="tiendas-page tiendas-page--split">
          <aside className="tiendas-sidebar" aria-label="Filtros de tiendas">
            <form onSubmit={applyFilters}>
              <h2>Buscar tiendas</h2>
              <label>
                Nombre o descripción
                <input
                  maxLength={100}
                  type="search"
                  value={draft.busqueda}
                  onChange={(event) => setDraft({ ...draft, busqueda: event.target.value })}
                />
              </label>
              <label>
                Tipo
                <select
                  value={draft.tipo}
                  onChange={(event) => setDraft({ ...draft, tipo: event.target.value })}
                >
                  <option value="">Todos</option>
                  {Object.entries(STORE_TYPE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>
              <label>
                Ciudad
                <input
                  maxLength={100}
                  value={draft.ciudad}
                  onChange={(event) => setDraft({ ...draft, ciudad: event.target.value })}
                />
              </label>
              <label>
                Categoría
                <input
                  maxLength={100}
                  value={draft.categoria}
                  onChange={(event) => setDraft({ ...draft, categoria: event.target.value })}
                />
              </label>
              <label className="tiendas-check">
                <input
                  checked={draft.verificada}
                  type="checkbox"
                  onChange={(event) => setDraft({ ...draft, verificada: event.target.checked })}
                />
                Solo tiendas verificadas
              </label>
              <div className="tiendas-sidebar__actions">
                <button className="tiendas-primary" type="submit">Buscar</button>
                <button type="button" onClick={clearFilters}>Limpiar</button>
              </div>
            </form>
          </aside>

          <section className="tiendas-results" aria-label="Listado de tiendas">
            <div className="tiendas-heading">
              <div>
                <p>Vendedores y establecimientos</p>
                <h1>Tiendas</h1>
              </div>
            </div>

            {error && <ErrorState error={error} compact />}
            {loading ? (
              <LoadingState message="Cargando tiendas..." />
            ) : stores.length === 0 ? (
              <EmptyState title="Sin tiendas" message="No hay tiendas para esta búsqueda." />
            ) : (
              <ul className="tiendas-list">
                {stores.map((store) => (
                  <li className="tienda-row" key={store.id}>
                    <div className="tienda-card__logo">
                      {store.logo_url
                        ? <img src={store.logo_url} alt={`Logo de ${store.nombre}`} />
                        : <span>{store.nombre?.[0]}</span>}
                    </div>
                    <div className="tienda-row__body">
                      <h2>{store.nombre}</h2>
                      <p>{store.descripcion || 'Sin descripción.'}</p>
                      <div className="tienda-card__meta">
                        <span>{STORE_TYPE_LABELS[store.tipo] || store.tipo}</span>
                        {store.ciudad_aprox && <span>{store.ciudad_aprox}</span>}
                        <span>{store.productos_activos_count ?? 0} productos</span>
                        {store.estado_verificacion === 'aprobada' && <strong>Verificada</strong>}
                      </div>
                    </div>
                    <a
                      className="tienda-row__action"
                      href={route(storeDetailPath(store.id))}
                      onClick={(event) => {
                        event.preventDefault()
                        onNavigate?.(storeDetailPath(store.id))
                      }}
                    >
                      Ver tienda
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </main>
      </WorkspaceChrome>
      <Footer onNavigate={onNavigate} />
    </div>
  )
}
