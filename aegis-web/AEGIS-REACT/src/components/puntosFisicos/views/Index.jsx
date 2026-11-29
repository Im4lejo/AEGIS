import { useCallback, useEffect, useState } from 'react'
import Header from '../../layouts/Header'
import WorkspaceChrome from '../../layouts/WorkspaceChrome'
import Footer from '../../layouts/Footer'
import '../css/verificados.css'
import { usePhysicalPointsQuery } from '../../../query/queries'
import { pointApi } from '../../../services/api'

function InfoLugar({ punto }) {
  const servicios = Array.isArray(punto.servicios) ? punto.servicios : []

  return (
    <div className="pv-info">
      <div className="pv-verificado">
        <i className="fa-solid fa-location-dot" aria-hidden="true" />
        <span>Punto de encuentro registrado</span>
      </div>
      <h2 className="pv-nombre">{punto.nombre}</h2>
      {punto.direccion && <p className="pv-dato">{punto.direccion}</p>}
      {punto.ciudad && <p className="pv-dato">{punto.ciudad}</p>}
      {punto.horario && <p className="pv-dato"><strong>Horario:</strong> {punto.horario}</p>}
      {servicios.map((servicio) => {
        const texto = typeof servicio === 'string' ? servicio : servicio.texto
        return (
          <p className="pv-servicio" key={texto}>
            <i className="fa-solid fa-circle-check" aria-hidden="true" />
            <span>{texto}</span>
          </p>
        )
      })}
      <p className="pv-aviso">Confirma la dirección y las condiciones del punto antes de desplazarte.</p>
    </div>
  )
}

export default function Index({ auth, onNavigate, filtros = {}, id }) {
  const [selectedId, setSelectedId] = useState(id || null)
  const [city, setCity] = useState(filtros.ciudad || '')
  const [managedPoints, setManagedPoints] = useState([])
  const [pendingPoints, setPendingPoints] = useState([])
  const [creating, setCreating] = useState(false)
  const [editingPoint, setEditingPoint] = useState(null)
  const [managementMessage, setManagementMessage] = useState('')
  const pointsQuery = usePhysicalPointsQuery({
    ciudad: city.trim(),
    per_page: 50,
  })
  const points = pointsQuery.data?.data || []
  const loading = pointsQuery.isPending
  const error = pointsQuery.error?.message || ''

  const loadManagement = useCallback(async () => {
    if (!auth?.token) return
    try {
      const requests = [pointApi.mine(auth.token)]
      if (auth?.isAdmin) {
        requests.push(
          pointApi.pending(auth.token),
        )
      }
      const [owned, pending] = await Promise.all(requests)
      setManagedPoints(owned.data || [])
      setPendingPoints(pending?.data || [])
    } catch (requestError) {
      setManagementMessage(requestError.message)
    }
  }, [auth])

  useEffect(() => {
    if (!auth?.token || (!auth?.isAdmin && !auth?.isOwner)) return undefined
    const timer = window.setTimeout(loadManagement, 0)
    return () => window.clearTimeout(timer)
  }, [auth?.isAdmin, auth?.isOwner, auth?.token, loadManagement])

  const submitPoint = async (event) => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    const details = {
      nombre: values.nombre,
      descripcion: values.descripcion || undefined,
      direccion: values.direccion,
      ciudad: values.ciudad,
      telefono: values.telefono || undefined,
      servicios: String(values.servicios || '')
        .split(',')
        .map((service) => service.trim())
        .filter(Boolean),
      reglas: values.reglas || undefined,
    }
    try {
      if (editingPoint) {
        await pointApi.update(editingPoint.id, details, auth.token)
        setEditingPoint(null)
        setManagementMessage('Punto actualizado')
      } else {
        await pointApi.create(details, auth.token)
        setCreating(false)
        setManagementMessage('Punto enviado a revisión')
      }
      await loadManagement()
    } catch (requestError) {
      setManagementMessage(requestError.message)
    }
  }

  useEffect(() => {
    const params = new URLSearchParams()
    if (city.trim()) params.set('ciudad', city.trim())
    if (selectedId) params.set('id', String(selectedId))
    const base = window.location.hash.split('?')[0] || '#/puntos-fisicos'
    const query = params.toString()
    window.history.replaceState(
      window.history.state,
      '',
      query ? `${base}?${query}` : base,
    )
  }, [city, selectedId])

  return (
    <div className="page-layout verificados-layout">
      <Header title="AEGIS | Puntos Verificados" auth={auth} onNavigate={onNavigate} />
      <WorkspaceChrome auth={auth} onNavigate={onNavigate}>
        <main className="pv-contenido">
          <header className="pv-encabezado">
            <p>Puntos físicos disponibles</p>
            <h1>Puntos de encuentro</h1>
            <p>Consulta la información publicada. La ruta y distancia no están disponibles en este momento.</p>
          </header>
          {(auth?.isAdmin || auth?.isOwner) && (
            <section className="pv-role-panel" aria-label="Gestión de puntos físicos">
              <div className="pv-role-panel__heading">
                <div>
                  <p>{auth.isAdmin ? 'Administración' : 'Tu espacio de owner'}</p>
                  <h2>Gestión de puntos</h2>
                </div>
                <button type="button" onClick={() => setCreating((value) => !value)}>
                  {creating ? 'Cancelar' : 'Registrar punto'}
                </button>
              </div>
              {managementMessage && <p role="status">{managementMessage}</p>}
              {(creating || editingPoint) && (
                <form className="pv-point-form" onSubmit={submitPoint}>
                  <h3>{editingPoint ? 'Editar punto' : 'Registrar punto'}</h3>
                  <label>Nombre<input name="nombre" required defaultValue={editingPoint?.nombre || ''} maxLength={150} /></label>
                  <label>Dirección<input name="direccion" required defaultValue={editingPoint?.direccion || ''} maxLength={255} /></label>
                  <label>Ciudad<input name="ciudad" required defaultValue={editingPoint?.ciudad || ''} maxLength={100} /></label>
                  <label>Teléfono<input name="telefono" defaultValue={editingPoint?.telefono || ''} maxLength={30} /></label>
                  <label>Descripción<textarea name="descripcion" defaultValue={editingPoint?.descripcion || ''} /></label>
                  <label>Servicios, separados por coma<input name="servicios" defaultValue={(editingPoint?.servicios || []).join(', ')} /></label>
                  <label>Reglas<textarea name="reglas" defaultValue={editingPoint?.reglas || ''} /></label>
                  <div>
                    <button type="submit">{editingPoint ? 'Guardar cambios' : 'Enviar a revisión'}</button>
                    <button type="button" onClick={() => { setCreating(false); setEditingPoint(null) }}>Cancelar</button>
                  </div>
                </form>
              )}
              {managedPoints.length > 0 && (
                <div className="pv-managed-list">
                  {managedPoints.map((point) => (
                    <article key={point.id}>
                      <div>
                        <strong>{point.nombre}</strong>
                        <span>{point.ciudad} · {point.estado_revision}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCreating(false)
                          setEditingPoint(point)
                        }}
                      >
                        Editar
                      </button>
                    </article>
                  ))}
                </div>
              )}
              {auth.isAdmin && pendingPoints.length > 0 && (
                <section className="pv-review-list" aria-label="Puntos pendientes de revisión">
                  <h3>Revisión administrativa</h3>
                  {pendingPoints.map((point) => (
                    <article key={point.id}>
                      <strong>{point.nombre}</strong>
                      <span>{point.direccion} · {point.ciudad}</span>
                      <div>
                        <button type="button" onClick={async () => {
                          await pointApi.review(point.id, 'aprobado', auth.token)
                          await loadManagement()
                        }}>Aprobar</button>
                        <button type="button" onClick={async () => {
                          await pointApi.review(point.id, 'rechazado', auth.token)
                          await loadManagement()
                        }}>Rechazar</button>
                      </div>
                    </article>
                  ))}
                </section>
              )}
            </section>
          )}
          <label className="pv-ciudad-filtro">
            Ciudad
            <input
              type="search"
              value={city}
              onChange={(event) => {
                const nextCity = event.target.value
                if (nextCity !== city) {
                  setSelectedId(null)
                  setCity(nextCity)
                }
              }}
            />
          </label>
          <div className="pv-fila">
            <section className="pv-lista" aria-label="Puntos de encuentro disponibles">
              {loading && !pointsQuery.data && <p role="status">Cargando puntos...</p>}
              {error && !points.length && <p role="alert">{error}</p>}
              {error && points.length > 0 && (
                <p role="status">No se pudo actualizar la lista: {error}</p>
              )}
              {!loading && !error && points.length === 0 && (
                <p role="status">No hay puntos registrados para esta búsqueda.</p>
              )}
              {points.map((point) => (
                <div className="pv-lugar-item" key={point.id}>
                  <button
                    type="button"
                    className={String(selectedId) === String(point.id) ? 'pv-lugar pv-lugar-activo' : 'pv-lugar'}
                    aria-expanded={String(selectedId) === String(point.id)}
                    onClick={() => setSelectedId(String(selectedId) === String(point.id) ? null : point.id)}
                  >
                    <strong>{point.nombre}</strong>
                    {point.direccion && <span>{point.direccion}</span>}
                    {point.ciudad && <span>{point.ciudad}</span>}
                    <i className={`pv-lugar-chevron fa-solid ${selectedId === point.id ? 'fa-chevron-up' : 'fa-chevron-down'}`} aria-hidden="true" />
                  </button>
                  {String(selectedId) === String(point.id) && (
                    <div className="pv-panel" id={`punto-details-${point.id}`} role="region" aria-label={`Detalles de ${point.nombre}`}>
                      <button type="button" className="pv-cerrar" onClick={() => setSelectedId(null)} aria-label="Cerrar detalles">
                        <i className="fa-solid fa-xmark" aria-hidden="true" />
                      </button>
                      <InfoLugar punto={point} />
                    </div>
                  )}
                </div>
              ))}
            </section>
            <div className="pv-mapa-placeholder" role="note">
              <i className="fa-solid fa-map-location-dot" aria-hidden="true" />
              <strong>Mapa no disponible</strong>
              <span>No se muestran marcadores ni tiempos de ruta porque el servicio de mapas no está configurado.</span>
            </div>
          </div>
        </main>
      </WorkspaceChrome>
      <Footer onNavigate={onNavigate} />
    </div>
  )
}
