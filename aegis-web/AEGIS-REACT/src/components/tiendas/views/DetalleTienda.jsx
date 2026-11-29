import { useEffect, useState } from 'react'
import Header from '../../layouts/Header'
import WorkspaceChrome from '../../layouts/WorkspaceChrome'
import Footer from '../../layouts/Footer'
import { ErrorState, LoadingState } from '../../shared/ApiState'
import { formatCurrency, imageUrl, route } from '../../shared/presentation'
import { storeApi } from '../../../services/api'
import { STORE_TYPE_LABELS } from '../js/storeUi'
import '../../perfil/css/perfil.css'
import '../css/tiendas.css'

function productImage(product) {
  const images = Array.isArray(product.imagenes) ? product.imagenes : []
  const main = images.find((image) => image.principal) || images[0]
  return imageUrl(main?.imagen)
}

export default function DetalleTienda({ id, auth, onNavigate }) {
  const [result, setResult] = useState({ id: null, data: null, products: [], error: null })

  useEffect(() => {
    if (!id) return undefined
    let active = true
    storeApi.show(id)
      .then((response) => {
        if (active) {
          setResult({
            id,
            data: response.data,
            products: response.productos?.data || [],
            error: null,
          })
        }
      })
      .catch((error) => {
        if (active) setResult({ id, data: null, products: [], error })
      })
    return () => { active = false }
  }, [id])

  const loading = Boolean(id) && result.id !== id
  const store = result.id === id ? result.data : null
  const products = result.id === id ? result.products : []
  const error = id
    ? (result.id === id ? result.error : null)
    : new Error('Selecciona una tienda desde el listado.')
  const categories = Array.isArray(store?.categorias) ? store.categorias : []
  const links = Array.isArray(store?.enlaces)
    ? store.enlaces
    : Object.values(store?.enlaces || {})

  return (
    <div className="page-layout layout-perfil">
      <Header title={`AEGIS | ${store?.nombre || 'Tienda'}`} auth={auth} onNavigate={onNavigate} />
      <WorkspaceChrome auth={auth} onNavigate={onNavigate}>
        <main className="perfil-page">
          {loading && <LoadingState message="Cargando tienda..." />}
          {error && <ErrorState error={error} compact />}
          {store && (
            <>
              <section className="perfil-card">
                <div
                  className="perfil-cover"
                  style={store.portada_url ? { backgroundImage: `url(${store.portada_url})`, backgroundSize: 'cover' } : undefined}
                />
                <div className="perfil-identity">
                  <div className="perfil-id-left">
                    <div className="perfil-avatar-wrap">
                      <img
                        className="perfil-avatar"
                        src={store.logo_url || '/avatar-defecto.svg'}
                        alt={`Logo de ${store.nombre}`}
                      />
                    </div>
                    <h1 className="perfil-name">{store.nombre}</h1>
                  </div>
                  <div className="perfil-stats">
                    <div className="perfil-stat">
                      <span className="perfil-stat-label">Tipo</span>
                      <span className="perfil-stat-badge blue">
                        {STORE_TYPE_LABELS[store.tipo] || store.tipo}
                      </span>
                    </div>
                    <div className="perfil-stat">
                      <span className="perfil-stat-label">Verificación</span>
                      <span className="perfil-stat-badge purple">
                        {store.verificada ? 'Verificada' : 'Sin verificar'}
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              <div className="perfil-grid">
                <div className="perfil-col">
                  <section className="perfil-panel">
                    <h2 className="perfil-panel-title">Descripción</h2>
                    <p className="perfil-desc-text">{store.descripcion || 'Sin descripción disponible.'}</p>
                    <div className="perfil-info-row">
                      <span className="perfil-info-label">Ubicación</span>
                      <span className="perfil-info-value">{store.ciudad_aprox || 'Sin información'}</span>
                    </div>
                    <div className="perfil-info-row">
                      <span className="perfil-info-label">Categorías</span>
                      <span className="perfil-info-value">
                        {categories.length
                          ? categories.map((category) => (
                            <span className="perfil-chip" key={category}>{category}</span>
                          ))
                          : 'Sin información'}
                      </span>
                    </div>
                    {links.length > 0 && (
                      <div className="perfil-info-row">
                        <span className="perfil-info-label">Enlaces</span>
                        <span className="perfil-info-value">
                          {links.map((link) => (
                            <a href={link} key={link} rel="noopener noreferrer" target="_blank">{link}</a>
                          ))}
                        </span>
                      </div>
                    )}
                  </section>
                  <section className="perfil-panel">
                    <h2 className="perfil-panel-title">Políticas</h2>
                    <p className="perfil-desc-text">{store.politicas || 'Sin políticas publicadas.'}</p>
                  </section>
                </div>

                <div className="perfil-col">
                  <section className="perfil-panel">
                    <h2 className="perfil-panel-title">Productos de la tienda</h2>
                    {products.length === 0 && (
                      <p className="perfil-empty">Esta tienda no tiene productos publicados.</p>
                    )}
                    <div className="perfil-products">
                      {products.map((product) => (
                        <a
                          key={product.id}
                          className="perfil-product"
                          href={route(`/productos/detalle?id=${product.id}`)}
                          onClick={(event) => {
                            event.preventDefault()
                            onNavigate?.(`/productos/detalle?id=${product.id}`)
                          }}
                        >
                          <span className="perfil-product-img">
                            <img src={productImage(product)} alt={product.titulo} />
                          </span>
                          <span className="perfil-product-body">
                            <span className="perfil-product-name">{product.titulo}</span>
                            <span className="perfil-product-price">COP {formatCurrency(product.precio)}</span>
                          </span>
                        </a>
                      ))}
                    </div>
                  </section>
                </div>
              </div>
            </>
          )}
        </main>
      </WorkspaceChrome>
      <Footer onNavigate={onNavigate} />
    </div>
  )
}
