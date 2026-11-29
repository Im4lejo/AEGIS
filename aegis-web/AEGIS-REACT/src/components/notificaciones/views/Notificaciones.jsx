import { useEffect, useState } from 'react'
import {
  useNotificationPreferencesQuery,
  useNotificationsQuery,
} from '../../../query/queries'
import {
  useArchiveNotificationMutation,
  useNotificationPreferenceMutation,
  useReadAllNotificationsMutation,
  useReadNotificationMutation,
} from '../../../query/mutations'
import Header from '../../layouts/Header'
import WorkspaceChrome from '../../layouts/WorkspaceChrome'
import Footer from '../../layouts/Footer'
import '../css/notificaciones.css'

export default function Notificaciones({ auth, onNavigate, filtros = {} }) {
  const [categoria, setCategoria] = useState(filtros.categoria || 'todas')
  const [estado, setEstado] = useState(filtros.estado || 'todas')
  const [error, setError] = useState('')
  const userId = auth?.user?.id
  const filters = {
    per_page: 50,
    estado,
    ...(categoria !== 'todas' ? { categoria } : {}),
  }
  const inboxQuery = useNotificationsQuery(
    filters,
    userId,
    auth?.token,
  )
  const preferencesQuery = useNotificationPreferencesQuery(
    userId,
    auth?.token,
  )
  const readMutation = useReadNotificationMutation(userId, auth?.token)
  const readAllMutation = useReadAllNotificationsMutation(userId, auth?.token)
  const archiveMutation = useArchiveNotificationMutation(userId, auth?.token)
  const preferenceMutation = useNotificationPreferenceMutation(
    userId,
    auth?.token,
  )
  const items = inboxQuery.data?.data || []
  const preferences = preferencesQuery.data?.data || []

  useEffect(() => {
    const params = new URLSearchParams()
    if (categoria !== 'todas') params.set('categoria', categoria)
    if (estado !== 'todas') params.set('estado', estado)
    const base = window.location.hash.split('?')[0] || '#/notificaciones'
    const query = params.toString()
    window.history.replaceState(
      window.history.state,
      '',
      query ? `${base}?${query}` : base,
    )
  }, [categoria, estado])

  const updatePreference = (category, field, value) => {
    preferenceMutation.mutate({
        categoria: category,
        [field]: value,
      }, {
        onError: (requestError) => setError(requestError.message),
      })
  }

  return (
    <div className="page-layout">
      <Header title="AEGIS | Notificaciones" auth={auth} onNavigate={onNavigate} />
      <WorkspaceChrome auth={auth} onNavigate={onNavigate}>
      <main className="notificaciones-page">
        <h1>Notificaciones</h1>
        {(error || inboxQuery.error || preferencesQuery.error) && (
          <p role="alert">
            {error ||
              inboxQuery.error?.message ||
              preferencesQuery.error?.message}
          </p>
        )}
        <nav className="notificaciones-filtros" aria-label="Filtros de notificaciones">
          {['todas','social','marketplace','comunidad','seguridad','sistema'].map((value) => (
            <button type="button" key={value} className={categoria === value ? 'active' : ''} onClick={() => setCategoria(value)}>
              {value}
            </button>
          ))}
          <select value={estado} onChange={(event) => setEstado(event.target.value)}>
            <option value="todas">Todas</option>
            <option value="no_leidas">No leídas</option>
            <option value="leidas">Leídas</option>
            <option value="archivadas">Archivadas</option>
          </select>
          <button
            type="button"
            disabled={readAllMutation.isPending || !auth?.token}
            onClick={() =>
              readAllMutation.mutate(categoria === 'todas' ? null : categoria, {
                onError: (requestError) => setError(requestError.message),
              })
            }
          >
            Marcar todas
          </button>
        </nav>
        <section className="notificaciones-lista" aria-live="polite">
          {inboxQuery.isPending && !inboxQuery.data ? (
            <p role="status">Cargando notificaciones...</p>
          ) : inboxQuery.isError && !inboxQuery.data ? null : items.length === 0 ? (
            <p>No hay notificaciones en este filtro.</p>
          ) : items.map((item) => (
            <article className={item.leida ? 'notificacion-item' : 'notificacion-item unread'} key={item.id}>
              <strong>{item.titulo}</strong>
              <p>{item.mensaje}</p>
              <small>{item.categoria}</small>
              <div>
                {!item.leida && (
                  <button
                    type="button"
                    disabled={readMutation.isPending || !auth?.token}
                    onClick={() =>
                      readMutation.mutate(item.id, {
                        onError: (requestError) =>
                          setError(requestError.message),
                      })
                    }
                  >
                    {readMutation.isPending &&
                    String(readMutation.variables) === String(item.id)
                      ? 'Marcando...'
                      : 'Marcar leída'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={archiveMutation.isPending || !auth?.token}
                  onClick={() =>
                    archiveMutation.mutate(item.id, {
                      onError: (requestError) => setError(requestError.message),
                    })
                  }
                >
                  {archiveMutation.isPending &&
                  String(archiveMutation.variables) === String(item.id)
                    ? 'Archivando...'
                    : 'Archivar'}
                </button>
              </div>
            </article>
          ))}
        </section>
        <section className="notificaciones-preferencias">
          <h2>Preferencias</h2>
          {preferences.map((preference) => (
            <div className="notificacion-preferencia" key={preference.categoria}>
              <strong>{preference.categoria}</strong>
              <label>
                <input type="checkbox" checked={preference.in_app} disabled={preference.categoria === 'seguridad' || preferenceMutation.isPending} onChange={(event) => updatePreference(preference.categoria, 'in_app', event.target.checked)} />
                En app
              </label>
              <label>
                <input type="checkbox" checked={preference.email} disabled={preferenceMutation.isPending} onChange={(event) => updatePreference(preference.categoria, 'email', event.target.checked)} />
                Email
              </label>
              <label>
                <input type="checkbox" checked={preference.push_web} disabled={preferenceMutation.isPending} onChange={(event) => updatePreference(preference.categoria, 'push_web', event.target.checked)} />
                Push web
              </label>
            </div>
          ))}
        </section>
      </main>
      </WorkspaceChrome>
      <Footer onNavigate={onNavigate} />
    </div>
  )
}
