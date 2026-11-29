import { useEffect, useState } from 'react'
import { Modal } from '../../shared/ui'
import StoreForm from '../../tiendas/views/StoreForm'
import { storeApi } from '../../../services/api'
import { EMPTY_STORE_FORM, storeFormToPayload, storeToForm } from '../../tiendas/js/storeForm'

export default function AdminStoreModal({ user, token, onClose, onSaved }) {
  const [initialStoreId] = useState(user.tienda_id || null)
  const [storeId, setStoreId] = useState(initialStoreId)
  const [form, setForm] = useState(EMPTY_STORE_FORM)
  const [loading, setLoading] = useState(Boolean(initialStoreId))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!initialStoreId) return undefined
    let active = true
    storeApi.show(initialStoreId)
      .then(({ data }) => {
        if (active) setForm(storeToForm(data))
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [initialStoreId])

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const payload = storeFormToPayload(form)
      if (storeId) {
        await storeApi.update(storeId, payload, token)
        setMessage('Tienda actualizada.')
      } else {
        const { data } = await storeApi.create({ ...payload, owner_id: user.id }, token)
        setStoreId(data.id)
        onSaved(data.id)
        setMessage('Tienda creada. Puedes seguir ajustando su estilo.')
      }
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={`Tienda de ${user.username}`}>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {loading ? (
        <p role="status">Cargando tienda...</p>
      ) : (
        <StoreForm
          form={form}
          onChange={setForm}
          onSubmit={submit}
          saving={saving}
          submitLabel={storeId ? 'Guardar cambios' : 'Crear tienda'}
          intro={storeId ? null : `@${user.username} aún no tiene tienda. Créala y define su estilo.`}
        />
      )}
    </Modal>
  )
}
