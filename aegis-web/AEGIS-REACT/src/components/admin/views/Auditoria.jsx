import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import PageFrame from '../../shared/PageFrame'
import { adminApi } from '../../../services/api'
import { useAdministrationQuery } from '../../../query/queries'
import { queryKeys } from '../../../query/queryKeys'

export default function Auditoria({ auth }) {
  const queryClient = useQueryClient()
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const auditQuery = useAdministrationQuery(
    auth?.user?.id,
    'audit',
    {},
    (signal) => adminApi.audit({}, auth?.token, { signal }),
  )
  const rows = Array.isArray(auditQuery.data?.data)
    ? auditQuery.data.data
    : []

  const exportAudit = async () => {
    try {
      await adminApi.exportAudit(auth.token)
      setMessage('La exportación fue registrada y autorizada por el servidor.')
      queryClient.invalidateQueries({
        queryKey: queryKeys.administration.resourceRoot(
          auth?.user?.id,
          'audit',
        ),
      })
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <PageFrame title="AEGIS | Auditoría" auth={auth}>
      <main className="table-page">
        <h1>Auditoría administrativa</h1>
        {(error || auditQuery.error) && (
          <p role={rows.length ? 'status' : 'alert'}>
            {error || auditQuery.error.message}
          </p>
        )}
        {auditQuery.isPending && !auditQuery.data && (
          <p role="status">Cargando auditoría...</p>
        )}
        {message && <p role="status">{message}</p>}
        {(auth?.isAdmin || auth?.capabilities?.admin_auditoria_exportar) && (
          <button type="button" onClick={exportAudit}>Exportar CSV controlada</button>
        )}
        {rows.length === 0
          ? <p>No hay registros visibles.</p>
          : <table><thead><tr><th>Fecha</th><th>Actor</th><th>Acción</th><th>Recurso</th><th>Hash</th></tr></thead>
              <tbody>{rows.map((row) => <tr key={row.id}><td>{row.fecha}</td><td>{row.actor}</td><td>{row.accion}</td><td>{row.recurso_tipo} #{row.recurso_id}</td><td><code>{row.hash?.slice(0, 12)}</code></td></tr>)}</tbody></table>}
      </main>
    </PageFrame>
  )
}
