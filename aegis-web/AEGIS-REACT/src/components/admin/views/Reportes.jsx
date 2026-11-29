import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import PageFrame from '../../shared/PageFrame'
import { moderationApi } from '../../../services/api'
import { useModerationQuery } from '../../../query/queries'
import { queryKeys } from '../../../query/queryKeys'

export default function Reportes({ auth }) {
  const queryClient = useQueryClient()
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const userId = auth?.user?.id
  const reportsQuery = useModerationQuery(
    userId,
    'reports',
    {},
    (signal) => moderationApi.queue({}, auth?.token, { signal }),
  )
  const appealsQuery = useModerationQuery(
    userId,
    'appeals',
    {},
    (signal) => moderationApi.appealQueue({}, auth?.token, { signal }),
  )
  const fraudQuery = useModerationQuery(
    userId,
    'fraud',
    {},
    (signal) => moderationApi.fraudQueue(auth?.token, { signal }),
  )
  const reports = Array.isArray(reportsQuery.data?.data)
    ? reportsQuery.data.data
    : []
  const appeals = Array.isArray(appealsQuery.data?.data)
    ? appealsQuery.data.data
    : []
  const fraud = Array.isArray(fraudQuery.data?.data)
    ? fraudQuery.data.data
    : []
  const queryError = reportsQuery.error || appealsQuery.error || fraudQuery.error
  const hasModerationData = Boolean(
    reportsQuery.data || appealsQuery.data || fraudQuery.data,
  )

  const refreshModerationData = () =>
    queryClient.invalidateQueries({
      queryKey: queryKeys.moderation.all(userId),
    })

  const assign = async (id) => {
    try {
      await moderationApi.assign(id, auth.token)
      setMessage('Reporte asignado.')
      setError('')
      refreshModerationData()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const resolve = async (id, accion) => {
    const razon = window.prompt('Escribe una razón clara y respetuosa:')
    if (!razon || razon.trim().length < 10) return
    try {
      await moderationApi.resolve(id, {
        resultado: accion,
        razon: razon.trim(),
        sancion: accion === 'resuelto' ? 'ninguna' : null,
      }, auth.token)
      setMessage('Resolución registrada.')
      setError('')
      refreshModerationData()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const resolveAppeal = async (id, resultado) => {
    const resolucion = window.prompt('Indica la resolución de la apelación:')
    if (!resolucion || resolucion.trim().length < 10) return
    try {
      await moderationApi.resolveAppeal(id, { resultado, resolucion: resolucion.trim() }, auth.token)
      setMessage('Apelación revisada.')
      setError('')
      refreshModerationData()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <PageFrame title="AEGIS | Reportes" auth={auth}>
      <main className="table-page">
        <h1>Moderación y denuncias</h1>
        {(error || queryError) && (
          <p role={hasModerationData ? 'status' : 'alert'}>
            {error || queryError.message}
          </p>
        )}
        {message && <p role="status">{message}</p>}

        <h2>Bandeja</h2>
        {reportsQuery.isPending && !reportsQuery.data
          ? <p role="status">Cargando reportes...</p>
          : reports.length === 0
          ? <p>No hay reportes pendientes.</p>
          : (
            <table>
              <thead>
                <tr>
                  <th>ID</th><th>Prioridad</th><th>Motivo</th><th>Estado</th><th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((report) => (
                  <tr key={report.id}>
                    <td>{report.id}</td>
                    <td>{report.prioridad}</td>
                    <td>{report.motivo}</td>
                    <td>{report.estado}</td>
                    <td>
                      <button type="button" onClick={() => assign(report.id)}>Asignar</button>
                      <button type="button" onClick={() => resolve(report.id, 'resuelto')}>Resolver</button>
                      <button type="button" onClick={() => resolve(report.id, 'descartado')}>Descartar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

        <h2>Apelaciones</h2>
        {appealsQuery.isPending && !appealsQuery.data
          ? <p role="status">Cargando apelaciones...</p>
          : appeals.length === 0
          ? <p>No hay apelaciones.</p>
          : appeals.map((appeal) => (
              <article key={appeal.id}>
                <p>{appeal.argumento}</p>
                <span>{appeal.estado}</span>
                {appeal.estado === 'pendiente' && (
                  <>
                    <button type="button" onClick={() => resolveAppeal(appeal.id, 'aceptada')}>Aceptar</button>
                    <button type="button" onClick={() => resolveAppeal(appeal.id, 'rechazada')}>Rechazar</button>
                  </>
                )}
              </article>
            ))}

        <h2>Señales antifraude</h2>
        {fraudQuery.isPending && !fraudQuery.data
          ? <p role="status">Cargando señales antifraude...</p>
          : fraud.length === 0
          ? <p>No hay señales interpretables pendientes.</p>
          : fraud.map((signal) => (
              <article key={signal.id}>
                <strong>{signal.regla}</strong> · puntaje {signal.puntaje}
                <p>Señal heurística para revisión; no constituye una decisión automática.</p>
              </article>
            ))}
      </main>
    </PageFrame>
  )
}