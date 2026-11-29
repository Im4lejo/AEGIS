import { useEffect, useState } from 'react'
import Header from '../../layouts/Header'
import WorkspaceChrome from '../../layouts/WorkspaceChrome'
import Footer from '../../layouts/Footer'
import '../css/verificados.css'
import { usePhysicalPointsQuery } from '../../../query/queries'
import { storeDetailPath } from '../../tiendas/js/storeUi'

function InfoLugar({ punto, onNavigate }) {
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
      {punto.tienda_id && (
        <button
          type="button"
          className="pv-ver-tienda"
          onClick={() => onNavigate?.(storeDetailPath(punto.tienda_id))}
        >
          Ver tienda
        </button>
      )}
    </div>
  )
}

export default function Index({ auth, onNavigate, filtros = {}, id }) {
  const [selectedId, setSelectedId] = useState(id || null)
  const [city, setCity] = useState(filtros.ciudad || '')
  const pointsQuery = usePhysicalPointsQuery({
    ciudad: city.trim(),
    per_page: 50,
  })
  const points = pointsQuery.data?.data || []
  const loading = pointsQuery.isPending
  const error = pointsQuery.error?.message || ''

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
                      <InfoLugar punto={point} onNavigate={onNavigate} />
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
