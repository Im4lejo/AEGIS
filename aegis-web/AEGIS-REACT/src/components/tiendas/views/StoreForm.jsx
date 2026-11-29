import { STORE_TYPE_LABELS } from '../js/storeUi'
import '../css/tiendas.css'

export default function StoreForm({ form, onChange, onSubmit, saving, submitLabel, intro }) {
  const update = (field) => (event) => onChange({ ...form, [field]: event.target.value })

  return (
    <form className="tienda-form" onSubmit={onSubmit}>
      {intro && <p>{intro}</p>}
      <label>
        Nombre
        <input required maxLength={150} value={form.nombre} onChange={update('nombre')} />
      </label>
      <label>
        Tipo
        <select value={form.tipo} onChange={update('tipo')}>
          {Object.entries(STORE_TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      <label>
        Logo (URL)
        <input type="url" maxLength={2048} value={form.logo_url} onChange={update('logo_url')} />
      </label>
      <label>
        Portada (URL)
        <input type="url" maxLength={2048} value={form.portada_url} onChange={update('portada_url')} />
      </label>
      <label>
        Descripción
        <textarea maxLength={5000} value={form.descripcion} onChange={update('descripcion')} />
      </label>
      <label>
        Políticas
        <textarea maxLength={10000} value={form.politicas} onChange={update('politicas')} />
      </label>
      <label>
        Ciudad aproximada
        <input maxLength={100} value={form.ciudad_aprox} onChange={update('ciudad_aprox')} />
      </label>
      <label>
        Contacto permitido
        <input maxLength={255} value={form.contacto_permitido} onChange={update('contacto_permitido')} />
      </label>
      <label>
        Categorías (separadas por coma)
        <input value={form.categorias} onChange={update('categorias')} />
      </label>
      <label>
        Enlaces (uno por línea)
        <textarea value={form.enlaces} onChange={update('enlaces')} />
      </label>
      <button className="tiendas-primary" disabled={saving} type="submit">
        {saving ? 'Guardando...' : submitLabel}
      </button>
    </form>
  )
}
