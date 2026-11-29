import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import PageFrame from '../../shared/PageFrame'
import { adminApi } from '../../../services/api'
import { useAdministrationQuery } from '../../../query/queries'
import { queryKeys } from '../../../query/queryKeys'

export default function Configuracion({ auth }) {
  const queryClient = useQueryClient()
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [draft, setDraft] = useState({ clave: '', valor: '', tipo: 'string', version: 1 })
  const [section, setSection] = useState(
    auth?.isAdmin || auth?.capabilities?.admin_configuracion
      ? 'configuracion'
      : auth?.capabilities?.admin_categorias
        ? 'categorias'
        : 'avisos',
  )
  const [resources, setResources] = useState({
    categories: [],
    notices: [],
    permissions: [],
  })
  const configurationQuery = useAdministrationQuery(
    auth?.user?.id,
    'configuration',
    {},
    (signal) => adminApi.configuration(auth?.token, { signal }),
    auth?.isAdmin || auth?.capabilities?.admin_configuracion,
  )
  const items = Array.isArray(configurationQuery.data?.data)
    ? configurationQuery.data.data
    : []

  useEffect(() => {
    const loadResources = async () => {
      try {
        if (section === 'categorias') {
          const response = await adminApi.categories(auth.token)
          setResources((current) => ({ ...current, categories: response.data || [] }))
        } else if (section === 'avisos') {
          const response = await adminApi.notices(auth.token)
          setResources((current) => ({ ...current, notices: response.data || [] }))
        } else if (section === 'permisos' && auth?.isAdmin) {
          const response = await adminApi.permissions(auth.token)
          setResources((current) => ({ ...current, permissions: response.data || [] }))
        }
      } catch (requestError) {
        setError(requestError.message)
      }
    }
    loadResources()
  }, [section, auth?.token, auth?.isAdmin])

  const save = async (event) => {
    event.preventDefault()
    if (!window.confirm('¿Confirmar el cambio global de configuración?')) return
    try {
      await adminApi.updateConfiguration(draft, auth.token)
      setMessage('Configuración versionada y registrada.')
      setDraft({ clave: '', valor: '', tipo: 'string', version: 1 })
      queryClient.invalidateQueries({
        queryKey: queryKeys.administration.resourceRoot(
          auth?.user?.id,
          'configuration',
        ),
      })
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <PageFrame title="AEGIS | Configuración" auth={auth}>
      <main className="table-page">
        <h1>Operación administrativa</h1>
        {(error || configurationQuery.error) && (
          <p role={items.length ? 'status' : 'alert'}>
            {error || configurationQuery.error.message}
          </p>
        )}
        {configurationQuery.isPending && !configurationQuery.data && (
          <p role="status">Cargando configuración...</p>
        )}
        {message && <p role="status">{message}</p>}
        <nav className="admin-operation-tabs" aria-label="Herramientas administrativas">
          {[
            ['configuracion', 'Configuración', auth?.capabilities?.admin_configuracion],
            ['categorias', 'Categorías', auth?.capabilities?.admin_categorias],
            ['avisos', 'Avisos', auth?.capabilities?.admin_avisos],
            ['permisos', 'Permisos', auth?.isAdmin],
          ].filter(([, , allowed]) => auth?.isAdmin || allowed).map(([id, label]) => (
            <button
              type="button"
              className={section === id ? 'active' : ''}
              key={id}
              onClick={() => setSection(id)}
            >
              {label}
            </button>
          ))}
        </nav>
        {section === 'configuracion' && <>
        <form onSubmit={save}>
          <input required placeholder="clave.config" value={draft.clave} onChange={(event) => setDraft({ ...draft, clave: event.target.value })} />
          <input required placeholder="Valor" value={draft.valor} onChange={(event) => setDraft({ ...draft, valor: event.target.value })} />
          <select value={draft.tipo} onChange={(event) => setDraft({ ...draft, tipo: event.target.value })}><option value="string">Texto</option><option value="integer">Entero</option><option value="boolean">Booleano</option><option value="json">JSON</option></select>
          <input type="number" min="1" value={draft.version} onChange={(event) => setDraft({ ...draft, version: Number(event.target.value) })} />
          <button type="submit">Guardar con confirmación</button>
        </form>
        {items.length === 0
          ? <p>No hay parámetros configurados.</p>
          : <table><thead><tr><th>Clave</th><th>Tipo</th><th>Versión</th><th>Valor</th></tr></thead><tbody>{items.map((item) => <tr key={item.clave}><td>{item.clave}</td><td>{item.tipo}</td><td>{item.version}</td><td>{item.valor}</td></tr>)}</tbody></table>}
        </>}
        {section === 'categorias' && (
          <section className="admin-operation-panel">
            <h2>Categorías</h2>
            <form
              onSubmit={async (event) => {
                event.preventDefault()
                const values = Object.fromEntries(new FormData(event.currentTarget))
                try {
                  await adminApi.createCategory({
                    ...values,
                    estado: values.estado || 'activa',
                    orden: Number(values.orden || 0),
                  }, auth.token)
                  const response = await adminApi.categories(auth.token)
                  setResources((current) => ({ ...current, categories: response.data || [] }))
                  event.currentTarget.reset()
                } catch (requestError) { setError(requestError.message) }
              }}
            >
              <input name="nombre" required maxLength={100} placeholder="Nombre" />
              <input name="descripcion" maxLength={1000} placeholder="Descripción" />
              <input name="orden" type="number" min="0" defaultValue="0" />
              <select name="estado"><option value="activa">Activa</option><option value="inactiva">Inactiva</option></select>
              <button type="submit">Crear categoría</button>
            </form>
            <div className="admin-operation-grid">
              {resources.categories.map((category) => (
                <article key={category.id}>
                  <strong>{category.nombre}</strong>
                  <span>{category.descripcion || 'Sin descripción'}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await adminApi.updateCategory(
                          category.id,
                          { estado: category.estado === 'activa' ? 'inactiva' : 'activa' },
                          auth.token,
                        )
                        const response = await adminApi.categories(auth.token)
                        setResources((current) => ({ ...current, categories: response.data || [] }))
                      } catch (requestError) { setError(requestError.message) }
                    }}
                  >
                    {category.estado === 'activa' ? 'Desactivar' : 'Activar'}
                  </button>
                </article>
              ))}
            </div>
          </section>
        )}
        {section === 'avisos' && (
          <section className="admin-operation-panel">
            <h2>Avisos del sistema</h2>
            <form
              onSubmit={async (event) => {
                event.preventDefault()
                const values = Object.fromEntries(new FormData(event.currentTarget))
                try {
                  await adminApi.createNotice(values, auth.token)
                  const response = await adminApi.notices(auth.token)
                  setResources((current) => ({ ...current, notices: response.data || [] }))
                  event.currentTarget.reset()
                } catch (requestError) { setError(requestError.message) }
              }}
            >
              <input name="titulo" required maxLength={150} placeholder="Título" />
              <textarea name="contenido" required maxLength={5000} placeholder="Contenido" />
              <select name="nivel"><option value="info">Información</option><option value="advertencia">Advertencia</option><option value="critico">Crítico</option></select>
              <select name="estado"><option value="borrador">Borrador</option><option value="publicado">Publicado</option><option value="archivado">Archivado</option></select>
              <button type="submit">Crear aviso</button>
            </form>
            <div className="admin-operation-grid">
              {resources.notices.map((notice) => (
                <article key={notice.id}>
                  <strong>{notice.titulo}</strong>
                  <span>{notice.nivel} · {notice.estado}</span>
                  <p>{notice.contenido}</p>
                </article>
              ))}
            </div>
          </section>
        )}
        {section === 'permisos' && auth?.isAdmin && (
          <section className="admin-operation-panel">
            <h2>Permisos operativos</h2>
            <form
              onSubmit={async (event) => {
                event.preventDefault()
                const values = Object.fromEntries(new FormData(event.currentTarget))
                try {
                  await adminApi.grantPermission({
                    ...values,
                    usuario_id: Number(values.usuario_id),
                    alcance: values.alcance || 'global',
                  }, auth.token)
                  const response = await adminApi.permissions(auth.token)
                  setResources((current) => ({ ...current, permissions: response.data || [] }))
                  event.currentTarget.reset()
                } catch (requestError) { setError(requestError.message) }
              }}
            >
              <input name="usuario_id" type="number" min="1" required placeholder="ID usuario" />
              <select name="capacidad">
                {['dashboard', 'usuarios', 'categorias', 'avisos', 'configuracion', 'auditoria', 'auditoria_exportar'].map((capability) => <option key={capability}>{capability}</option>)}
              </select>
              <input name="alcance" maxLength={80} placeholder="global" />
              <button type="submit">Otorgar permiso</button>
            </form>
            <div className="admin-operation-grid">
              {resources.permissions.map((permission) => (
                <article key={permission.id}>
                  <strong>@{permission.username || permission.usuario_id}</strong>
                  <span>{permission.capacidad} · {permission.alcance}</span>
                  <button type="button" onClick={async () => {
                    try {
                      await adminApi.revokePermission(permission.id, auth.token)
                      const response = await adminApi.permissions(auth.token)
                      setResources((current) => ({ ...current, permissions: response.data || [] }))
                    } catch (requestError) { setError(requestError.message) }
                  }}>Revocar</button>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>
    </PageFrame>
  )
}
