import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import PageFrame from '../../shared/PageFrame'
import { adminApi } from '../../../services/api'
import { useAdministrationQuery } from '../../../query/queries'
import { queryKeys } from '../../../query/queryKeys'

export default function Usuarios({ auth }) {
  const queryClient = useQueryClient()
  const [filters, setFilters] = useState({ q: '', rol: '', estado: '' })
  const [appliedFilters, setAppliedFilters] = useState({
    q: '',
    rol: '',
    estado: '',
  })
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const usersQuery = useAdministrationQuery(
    auth?.user?.id,
    'users',
    appliedFilters,
    (signal) => adminApi.users(appliedFilters, auth?.token, { signal }),
  )
  const users = Array.isArray(usersQuery.data?.data)
    ? usersQuery.data.data
    : []

  const update = async (user, field, value) => {
    if (!window.confirm(`¿Confirmar cambio ${field} de ${user.username}?`)) return
    try {
      await adminApi.updateUser(user.id, {
        [field]: value,
        confirmacion: 'CONFIR',
      }, auth.token)
      setMessage('Cuenta actualizada.')
      setError('')
      queryClient.invalidateQueries({
        queryKey: queryKeys.administration.resourceRoot(
          auth?.user?.id,
          'users',
        ),
      })
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <PageFrame title="AEGIS | Usuarios" auth={auth}>
      <main className="table-page">
        <h1>Administración de cuentas</h1>
        {(error || usersQuery.error) && (
          <p role={users.length ? 'status' : 'alert'}>
            {error || usersQuery.error.message}
          </p>
        )}
        {message && <p role="status">{message}</p>}
        <form onSubmit={(event) => { event.preventDefault(); setAppliedFilters(filters) }}>
          <input aria-label="Buscar" placeholder="Nombre, usuario o email" value={filters.q} onChange={(event) => setFilters({ ...filters, q: event.target.value })} />
          <select aria-label="Rol" value={filters.rol} onChange={(event) => setFilters({ ...filters, rol: event.target.value })}>
            <option value="">Todos los roles</option><option value="usuario">Usuario</option><option value="owner">Owner</option><option value="admin">Admin</option>
          </select>
          <select aria-label="Estado" value={filters.estado} onChange={(event) => setFilters({ ...filters, estado: event.target.value })}>
            <option value="">Todos los estados</option><option value="activo">Activo</option><option value="suspendido">Suspendido</option><option value="baneado">Baneado</option>
          </select>
          <button type="submit">Filtrar</button>
        </form>
        <p className="table-scroll-hint" id="admin-users-table-hint">
          Desliza horizontalmente para ver todos los datos y controles.
        </p>
        <div
          className="table-scroll-region"
          role="region"
          aria-label="Cuentas de usuario"
          aria-describedby="admin-users-table-hint"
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
            <thead><tr><th>Cuenta</th><th>Email</th><th>Rol</th><th>Estado</th></tr></thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>{user.nombre} {user.apellido}<br /><small>{user.username}</small></td>
                  <td>{user.email}</td>
                  <td>
                    <select aria-label={`Rol de ${user.username}`} value={user.rol} onChange={(event) => update(user, 'rol', event.target.value)}>
                      <option value="usuario">Usuario</option><option value="owner">Owner</option><option value="admin">Admin</option>
                    </select>
                  </td>
                  <td>
                    <select aria-label={`Estado de ${user.username}`} value={user.estado} onChange={(event) => update(user, 'estado', event.target.value)}>
                      <option value="activo">Activo</option><option value="suspendido">Suspendido</option><option value="baneado">Baneado</option>
                    </select>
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