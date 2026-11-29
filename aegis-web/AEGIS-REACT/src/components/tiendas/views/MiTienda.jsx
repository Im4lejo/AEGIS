import { useEffect, useState } from 'react'
import Header from '../../layouts/Header'
import WorkspaceChrome from '../../layouts/WorkspaceChrome'
import Footer from '../../layouts/Footer'
import { AccessRestrictedState } from '../../shared/ui'
import { ErrorState, LoadingState } from '../../shared/ApiState'
import { storeApi } from '../../../services/api'
import StoreForm from './StoreForm'
import { storeDetailPath } from '../js/storeUi'
import { EMPTY_STORE_FORM, storeFormToPayload, storeToForm } from '../js/storeForm'
import '../css/tiendas.css'

export default function MiTienda({ auth, onNavigate }) {
  const isOwner = Boolean(auth?.isOwner)
  const token = auth?.token
  const [store, setStore] = useState(null)
  const [form, setForm] = useState(EMPTY_STORE_FORM)
  const [loading, setLoading] = useState(isOwner)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (!isOwner || !token) return undefined
    let active = true
    storeApi.mine(token)
      .then(({ data }) => {
        if (!active) return
        setStore(data)
        setForm(storeToForm(data))
      })
      .catch((requestError) => {
        if (active && requestError.status !== 404) setError(requestError)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [isOwner, token])

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setToast('')
    try {
      const payload = storeFormToPayload(form)
      const { data } = store
        ? await storeApi.update(store.id, payload, token)
        : await storeApi.create(payload, token)
      setStore(data)
      setForm(storeToForm(data))
      setToast(store ? 'Tienda actualizada' : 'Tienda creada')
    } catch (requestError) {
      setToast(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page-layout tiendas-layout">
      <Header title="AEGIS | Mi tienda" auth={auth} onNavigate={onNavigate} />
      <WorkspaceChrome auth={auth} onNavigate={onNavigate}>
        <main className="tiendas-page">
          {!isOwner ? (
            <AccessRestrictedState message="Esta sección es solo para cuentas con rol owner." />
          ) : (
            <>
              <div className="tiendas-heading">
                <div>
                  <p>Perfil de tienda</p>
                  <h1>Mi tienda</h1>
                </div>
                {store && (
                  <button type="button" onClick={() => onNavigate?.(storeDetailPath(store.id))}>
                    Ver mi tienda
                  </button>
                )}
              </div>
              {error && <ErrorState error={error} compact />}
              {loading ? (
                <LoadingState message="Cargando tu tienda..." />
              ) : (
                <StoreForm
                  form={form}
                  onChange={setForm}
                  onSubmit={submit}
                  saving={saving}
                  submitLabel={store ? 'Guardar cambios' : 'Crear tienda'}
                  intro={store ? null : 'Aún no tienes una tienda. Completa el formulario para crearla.'}
                />
              )}
            </>
          )}
          {toast && <div className="tiendas-toast" role="status">{toast}</div>}
        </main>
      </WorkspaceChrome>
      <Footer onNavigate={onNavigate} />
    </div>
  )
}
