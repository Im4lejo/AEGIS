import { useEffect, useState } from 'react'
import Header from '../../layouts/Header'
import WorkspaceChrome from '../../layouts/WorkspaceChrome'
import Footer from '../../layouts/Footer'
import { EmptyState, ErrorState, LoadingState } from '../../shared/ApiState'
import { storeApi } from '../../../services/api'
import '../css/tiendas.css'

export default function Tiendas({ auth, onNavigate }) {
  const [stores, setStores] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selected, setSelected] = useState(null)
  const [management, setManagement] = useState(null)
  const [inventory, setInventory] = useState([])
  const [editing, setEditing] = useState(false)
  const [managing, setManaging] = useState(false)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({
    nombre: '',
    tipo: 'tienda',
    descripcion: '',
    politicas: '',
    categorias: [],
    ciudad_aprox: '',
  })
  const [toast, setToast] = useState('')

  useEffect(() => {
    let active = true
    storeApi.list({ per_page: 50 })
      .then(({ data }) => {
        if (active) setStores(data)
      })
      .catch((requestError) => {
        if (active) setError(requestError)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const openStore = async (id) => {
    try {
      const result = await storeApi.show(id, auth?.token)
      setSelected(result)
      setManagement(null)
      setInventory([])
      setEditing(false)
    } catch (requestError) {
      setError(requestError)
    }
  }

  const loadManagement = async () => {
    if (!selected?.data?.can_manage || !auth?.token) return
    setManaging(true)
    try {
      const [dashboard, stock] = await Promise.all([
        storeApi.dashboard(selected.data.id, auth.token),
        storeApi.inventory(selected.data.id, auth.token),
      ])
      setManagement(dashboard.data)
      setInventory(stock.data || [])
    } catch (requestError) {
      setToast(requestError.message)
    } finally {
      setManaging(false)
    }
  }

  const saveStore = async (event) => {
    event.preventDefault()
    const payload = Object.fromEntries(new FormData(event.currentTarget))
    try {
      const result = await storeApi.update(selected.data.id, payload, auth.token)
      setSelected((current) => ({
        ...current,
        data: { ...current.data, ...result.data },
      }))
      setStores((current) =>
        current.map((store) =>
          store.id === selected.data.id ? { ...store, ...result.data } : store,
        ),
      )
      setEditing(false)
      setToast('Tienda actualizada')
    } catch (requestError) {
      setToast(requestError.message)
    }
  }

  const adjustInventory = async (productId, quantity, tipo) => {
    try {
      await storeApi.adjustInventory(
        selected.data.id,
        productId,
        { tipo, cantidad: Number(quantity), motivo: 'Ajuste desde gestión de tienda' },
        auth.token,
      )
      await loadManagement()
      setToast('Inventario actualizado')
    } catch (requestError) {
      setToast(requestError.message)
    }
  }

  const requestVerification = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const documents = String(formData.get('documentos') || '')
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean)
    try {
      await storeApi.requestVerification(
        selected.data.id,
        documents,
        formData.get('nota') || '',
        auth.token,
      )
      const result = await storeApi.show(selected.data.id, auth.token)
      setSelected(result)
      setToast('Solicitud de verificación enviada')
    } catch (requestError) {
      setToast(requestError.message)
    }
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!auth?.isAuthenticated) {
      onNavigate?.('/login')
      return
    }
    try {
      const { data } = await storeApi.create(form, auth.token)
      setStores((actual) => [data, ...actual])
      setCreating(false)
      setToast('Tienda creada')
    } catch (requestError) {
      setToast(requestError.message)
    }
  }

  return (
    <div className="page-layout tiendas-layout">
      <Header title="AEGIS | Tiendas" auth={auth} onNavigate={onNavigate} />
      <WorkspaceChrome auth={auth} onNavigate={onNavigate}>
      <main className="tiendas-page">
        <div className="tiendas-heading">
          <div>
            <p>Vendedores y establecimientos</p>
            <h1>Tiendas</h1>
          </div>
          {auth?.isAuthenticated && (
            <button type="button" onClick={() => setCreating((value) => !value)}>
              {creating ? 'Cancelar' : 'Crear tienda'}
            </button>
          )}
        </div>

        {creating && (
          <form className="tienda-form" onSubmit={submit}>
            <label>
              Nombre
              <input required maxLength={150} value={form.nombre} onChange={(event) => setForm({ ...form, nombre: event.target.value })} />
            </label>
            <label>
              Tipo
              <select value={form.tipo} onChange={(event) => setForm({ ...form, tipo: event.target.value })}>
                <option value="particular">Particular</option>
                <option value="tienda">Tienda</option>
                <option value="establecimiento">Establecimiento físico</option>
              </select>
            </label>
            <label>
              Descripción
              <textarea maxLength={5000} value={form.descripcion} onChange={(event) => setForm({ ...form, descripcion: event.target.value })} />
            </label>
            <label>
              Políticas
              <textarea maxLength={10000} value={form.politicas} onChange={(event) => setForm({ ...form, politicas: event.target.value })} />
            </label>
            <label>
              Ciudad aproximada
              <input maxLength={100} value={form.ciudad_aprox} onChange={(event) => setForm({ ...form, ciudad_aprox: event.target.value })} />
            </label>
            <button type="submit">Crear tienda</button>
          </form>
        )}

        {error && <ErrorState error={error} compact />}
        {loading ? (
          <LoadingState message="Cargando tiendas..." />
        ) : stores.length === 0 ? (
          <EmptyState title="Sin tiendas" message="Aún no hay tiendas públicas." />
        ) : (
          <div className="tiendas-grid">
            {stores.map((store) => (
              <article className="tienda-card" key={store.id}>
                <div className="tienda-card__logo">
                  {store.logo_url
                    ? <img src={store.logo_url} alt={`Logo de ${store.nombre}`} />
                    : <span>{store.nombre[0]}</span>}
                </div>
                <h2>{store.nombre}</h2>
                <p>{store.descripcion || 'Sin descripción.'}</p>
                <div className="tienda-card__meta">
                  <span>{store.tipo}</span>
                  {store.estado_verificacion === 'aprobada' && <strong>Verificada</strong>}
                </div>
                <button type="button" onClick={() => openStore(store.id)}>Ver tienda</button>
              </article>
            ))}
          </div>
        )}

        {selected && (
          <section className="tienda-detail" aria-label={`Tienda ${selected.data.nombre}`}>
            <button type="button" onClick={() => setSelected(null)}>Cerrar</button>
            <h2>{selected.data.nombre}</h2>
            {selected.data.estado_verificacion === 'aprobada' && <strong>Verificada</strong>}
            <p>{selected.data.descripcion || 'Sin descripción.'}</p>
            <p>{selected.data.ciudad_aprox || 'Ubicación no indicada'}</p>
            {selected.productos?.data?.length > 0 && (
              <p>{selected.productos.meta.total} productos publicados</p>
            )}
            {selected.data.can_manage && (
              <div className="tienda-management-actions">
                <button type="button" onClick={loadManagement} disabled={managing}>
                  {managing ? 'Cargando panel...' : 'Abrir gestión'}
                </button>
                <button type="button" onClick={() => setEditing((value) => !value)}>
                  {editing ? 'Cancelar edición' : 'Editar tienda'}
                </button>
                <button type="button" onClick={() => onNavigate?.('/productos/mis-productos')}>
                  Mis productos
                </button>
              </div>
            )}
            {editing && (
              <form className="tienda-form tienda-form--inline" onSubmit={saveStore}>
                <label>Nombre<input name="nombre" required defaultValue={selected.data.nombre} maxLength={150} /></label>
                <label>Descripción<textarea name="descripcion" defaultValue={selected.data.descripcion || ''} maxLength={5000} /></label>
                <label>Políticas<textarea name="politicas" defaultValue={selected.data.politicas || ''} maxLength={10000} /></label>
                <label>Ciudad aproximada<input name="ciudad_aprox" defaultValue={selected.data.ciudad_aprox || ''} maxLength={100} /></label>
                <button type="submit">Guardar cambios</button>
              </form>
            )}
            {management && (
              <section className="tienda-dashboard" aria-label="Panel de gestión de tienda">
                <h3>Resumen operativo</h3>
                <div className="tienda-dashboard__stats">
                  <span>Activos <strong>{management.productos_activos}</strong></span>
                  <span>Borradores <strong>{management.borradores}</strong></span>
                  <span>Vendidos <strong>{management.vendidos}</strong></span>
                  <span>Stock <strong>{management.stock_unidades}</strong></span>
                  <span>Reservado <strong>{management.stock_reservado}</strong></span>
                </div>
                {inventory.length === 0 ? (
                  <p>No hay registros de inventario.</p>
                ) : (
                  <div className="tienda-inventory">
                    {inventory.map((item) => (
                      <article key={item.id}>
                        <div>
                          <strong>{item.producto?.titulo || `Producto ${item.producto_id}`}</strong>
                          <span>Stock {item.stock} · Reservado {item.stock_reservado}</span>
                        </div>
                        <form
                          onSubmit={(event) => {
                            event.preventDefault()
                            const fields = new FormData(event.currentTarget)
                            adjustInventory(
                              item.producto_id,
                              fields.get('cantidad'),
                              fields.get('tipo'),
                            )
                          }}
                        >
                          <select name="tipo" aria-label={`Tipo de movimiento para ${item.producto?.titulo || item.producto_id}`}>
                            <option value="entrada">Entrada</option>
                            <option value="salida">Salida</option>
                            <option value="ajuste">Ajuste exacto</option>
                            <option value="liberacion">Liberación</option>
                          </select>
                          <input name="cantidad" type="number" min="1" defaultValue="1" aria-label="Cantidad" />
                          <button type="submit">Aplicar</button>
                        </form>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}
            {selected.data.can_request_verification &&
              !['pendiente', 'aprobada'].includes(selected.data.estado_verificacion) && (
              <form className="tienda-form tienda-form--verification" onSubmit={requestVerification}>
                <h3>Solicitar verificación</h3>
                <label>URLs de documentos, una por línea<textarea name="documentos" required placeholder="https://..." /></label>
                <label>Nota<textarea name="nota" maxLength={5000} /></label>
                <button type="submit">Enviar solicitud</button>
              </form>
            )}
            {selected.data.can_review_verification && selected.data.estado_verificacion === 'pendiente' && (
              <div className="tienda-management-actions">
                <button
                  type="button"
                  onClick={async () => {
                    await storeApi.reviewVerification(selected.data.id, 'aprobada', 'Aprobada desde administración.', auth.token)
                    setSelected(await storeApi.show(selected.data.id, auth.token))
                  }}
                >
                  Aprobar verificación
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await storeApi.reviewVerification(selected.data.id, 'rechazada', 'Requiere correcciones.', auth.token)
                    setSelected(await storeApi.show(selected.data.id, auth.token))
                  }}
                >
                  Rechazar
                </button>
              </div>
            )}
          </section>
        )}

        {toast && <div className="tiendas-toast" role="status">{toast}</div>}
      </main>
      </WorkspaceChrome>
      <Footer onNavigate={onNavigate} />
    </div>
  )
}
