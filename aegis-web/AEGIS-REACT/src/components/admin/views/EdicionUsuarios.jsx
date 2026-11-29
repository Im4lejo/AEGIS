import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import PageFrame from '../../shared/PageFrame'
import { adminApi } from '../../../services/api'
import { useAdministrationQuery } from '../../../query/queries'
import { queryKeys } from '../../../query/queryKeys'
import AdminStoreModal from './AdminStoreModal'

const ROLES = [
  { value: 'usuario', label: 'Usuario' },
  { value: 'owner', label: 'Owner' },
  { value: 'admin', label: 'Admin' },
]

export default function EdicionUsuarios({ auth }) {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({ q: '', page: 1 })
  const [drafts, setDrafts] = useState({})
  const [savingId, setSavingId] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [storeUser, setStoreUser] = useState(null)
  const adminId = auth?.user?.id
  const refresh = () => queryClient.invalidateQueries({
    queryKey: queryKeys.administration.resourceRoot(adminId, 'accounts'),
  })
  const query = useAdministrationQuery(
    adminId,
    'accounts',
    filters,
    (signal) => adminApi.accounts(filters, auth?.token, { signal }),
  )
  const paginator = query.data?.data
  const users = Array.isArray(paginator?.data) ? paginator.data : []
  const lastPage = paginator?.last_page || 1

  const save = async (user) => {
    const rol = drafts[user.id]
    if (!rol || rol === user.rol) return
    setSavingId(user.id)
    try {
      const { data: updated } = await adminApi.updateAccountRole(user.id, rol, auth.token)
      setDrafts((current) => {
        const next = { ...current }
        delete next[user.id]
        return next
      })
      setMessage(`Rol de ${user.username} actualizado a ${rol}.`)
      setError('')
      refresh()
      if (rol === 'owner' && !updated?.tienda_id) setStoreUser({ ...user, rol, tienda_id: null })
    } catch (requestError) {
      setMessage('')
      setError(requestError.message)
    } finally {
      setSavingId(null)
    }
  }

  return (
    <PageFrame title="AEGIS | Edición de usuarios" auth={auth}>
      <main className="table-page">
        <h1>Edición de usuarios</h1>
        {(error || query.error) && (
          <p role={users.length ? 'status' : 'alert'}>{error || query.error.message}</p>
        )}
        {message && <p role="status">{message}</p>}
        <form
          onSubmit={(event) => {
            event.preventDefault()
            setFilters({ q: search.trim(), page: 1 })
          }}
        >
          <input
            aria-label="Buscar"
            placeholder="Nombre, usuario o email"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <button type="submit">Buscar</button>
        </form>
        <div className="table-scroll-region" role="region" aria-label="Usuarios" tabIndex={0}>
          <table>
            <thead>
              <tr><th>Cuenta</th><th>Email</th><th>Rol</th><th /></tr>
            </thead>
            <tbody>
              {users.map((user) => {
                const draft = drafts[user.id] ?? user.rol
                const changed = draft !== user.rol
                const own = String(user.id) === String(adminId)
                return (
                  <tr key={user.id}>
                    <td>{user.nombre} {user.apellido}<br /><small>{user.username}</small></td>
                    <td>{user.email}</td>
                    <td>
                      <select
                        aria-label={`Rol de ${user.username}`}
                        value={draft}
                        disabled={own}
                        onChange={(event) => setDrafts({ ...drafts, [user.id]: event.target.value })}
                      >
                        {ROLES.map((role) => (
                          <option key={role.value} value={role.value}>{role.label}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        aria-label={`Guardar cambios de ${user.username}`}
                        disabled={!changed || savingId === user.id}
                        onClick={() => save(user)}
                      >
                        {savingId === user.id ? 'Guardando...' : 'Guardar cambios'}
                      </button>
                      {(user.rol === 'owner' || user.tienda_id) && (
                        <button type="button" onClick={() => setStoreUser(user)}>
                          {user.tienda_id ? 'Editar tienda' : 'Crear tienda'}
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!query.isPending && !users.length && <p role="status">No hay usuarios para mostrar.</p>}
        {lastPage > 1 && (
          <p>
            <button type="button" disabled={filters.page <= 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>Anterior</button>
            {' '}Página {filters.page} de {lastPage}{' '}
            <button type="button" disabled={filters.page >= lastPage} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>Siguiente</button>
          </p>
        )}
        {storeUser && (
          <AdminStoreModal
            key={storeUser.id}
            user={storeUser}
            token={auth.token}
            onClose={() => setStoreUser(null)}
            onSaved={(storeId) => {
              setStoreUser((current) => (current ? { ...current, tienda_id: storeId } : current))
              refresh()
            }}
          />
        )}
      </main>
    </PageFrame>
  )
}
