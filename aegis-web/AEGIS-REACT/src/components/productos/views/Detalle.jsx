import { useCallback, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  useProductQuery,
  useSavedProductStateQuery,
} from '../../../query/queries'
import { useSaveProductMutation } from '../../../query/mutations'
import { queryKeys } from '../../../query/queryKeys'
import { isActiveQueryUser } from '../../../query/queryClient'
import Header from '../../layouts/Header'
import WorkspaceChrome from '../../layouts/WorkspaceChrome'
import PageFrame from '../../shared/PageFrame'
import Footer from '../../layouts/Footer'
import { avatarUrl, formatCurrency, navigateTo, route } from '../../shared/presentation'
import { Modal } from '../../shared/ui'
import { messageApi, productApi, negotiationApi } from '../../../services/api'
import '../css/detalle.css'


function formatearReputacionVendedor(reputacion) {
  const valor = Number(reputacion || 0)
  return valor > 0 ? valor.toFixed(1) : null
}

function etiquetaEstado(estado) {
  if (estado === 'nuevo') return 'Nuevo'
  if (estado === 'reacondicionado') return 'Reacondicionado'
  return 'Usado - En buen estado'
}

const CAMPOS_FICHAS = {
  cpu: 'Procesador (CPU)',
  gpu: 'Tarjeta gráfica',
  ram: 'Memoria RAM',
  almacenamiento: 'Almacenamiento',
  almacenamientoTipo: 'Tipo de almacenamiento',
  pulgadas: 'Tamaño de pantalla',
  resolucion: 'Resolución',
  panel: 'Panel',
  refresco: 'Tasa de refresco',
  sistema: 'Sistema operativo / Smart TV',
  so: 'Sistema operativo',
  camara: 'Cámara principal',
  vram: 'Memoria VRAM',
  uso: 'Uso principal',
  tipo: 'Tipo',
  conectividad: 'Conectividad',
  iluminacion: 'Iluminación',
  switch: 'Switch',
  modelo: 'Modelo',
  stock: 'Stock disponible',
}

export default function Detalle({ id, auth, onNavigate }) {
  const queryClient = useQueryClient()
  const productQuery = useProductQuery(id)
  const savedQuery = useSavedProductStateQuery(auth?.user?.id, id, auth?.token)
  const saveMutation = useSaveProductMutation(
    auth?.user?.id,
    auth?.token,
    id,
  )
  const rawProduct = productQuery.data?.data
  const producto = rawProduct
    ? {
        ...rawProduct,
        nombre: rawProduct.titulo,
        categoria: rawProduct.categoria?.nombre || '',
        estado: rawProduct.estado_producto,
        imagen:
          rawProduct.imagen_principal || rawProduct.imagenes?.[0]?.imagen || '',
        fotos: (rawProduct.imagenes || [])
          .map((image) => image.imagen)
          .filter((image) => image !== rawProduct.imagen_principal),
        vendedor: rawProduct.vendedor
          ? {
              ...rawProduct.vendedor,
              nombre: `${rawProduct.vendedor.nombre} ${rawProduct.vendedor.apellido || ''}`.trim(),
              avatar: rawProduct.vendedor.foto_perfil,
            }
          : null,
      }
    : {}
  const preguntas = rawProduct?.preguntas || []
  const cargando = productQuery.isPending
  const errorProducto = productQuery.error?.message || ''
  const [nuevaPregunta, setNuevaPregunta] = useState('')
  const [mensajeAccion, setMensajeAccion] = useState('')
  const [mensajeFavoritos, setMensajeFavoritos] = useState('')
  const [mensajeContacto, setMensajeContacto] = useState('')
  const [ofertaAbierta, setOfertaAbierta] = useState(false)
  const [montoOferta, setMontoOferta] = useState('')
  const [mensajeOferta, setMensajeOferta] = useState('')
  const [enviandoOferta, setEnviandoOferta] = useState(false)
  const [errorOferta, setErrorOferta] = useState('')
  const closeOffer = useCallback(() => {
    if (!enviandoOferta) {
      setOfertaAbierta(false)
      setErrorOferta('')
    }
  }, [enviandoOferta, setOfertaAbierta, setErrorOferta])
  const titulo = producto.nombre || producto.titulo || 'Producto'
  const imagen = producto.imagen || ''
  const infoVendedor = producto?.vendedor && producto.vendedor.nombre
    ? producto.vendedor
    : { nombre: 'Vendedor', reputacion: 0 }
  const vendedor = infoVendedor

  const reputacion = formatearReputacionVendedor(vendedor.reputacion)

  let imagenes = imagen ? [imagen] : ['']
  if (producto.fotos && producto.fotos.length > 0) imagenes = [imagen].concat(producto.fotos)

  const irVendedor = () => {
    if (String(auth?.user?.id) === String(producto.usuario_id)) {
      if (onNavigate) onNavigate('/perfil')
    }
  }

  const [indiceImagen, setIndiceImagen] = useState(0)
  const imagenActiva = Math.min(indiceImagen, imagenes.length - 1)
  const guardarProducto = () => {
    if (!auth?.isAuthenticated) {
      onNavigate?.('/login')
      return
    }
    saveMutation.mutate({
        recurso_tipo: 'producto',
        recurso_id: producto.id,
      }, {
        onSuccess: () => setMensajeFavoritos('Producto agregado a favoritos'),
        onError: (requestError) => setMensajeFavoritos(requestError.message),
      })
  }

  const enviarContacto = async (event) => {
    event.preventDefault()
    if (!auth?.isAuthenticated) {
      onNavigate?.('/login')
      return
    }
    if (enviandoOferta) return
    const texto = mensajeOferta.trim()
    if (!montoOferta && !texto) {
      setErrorOferta('Escribe un mensaje o indica un monto para crear una oferta.')
      return
    }
    setEnviandoOferta(true)
    setErrorOferta('')
    try {
      let conversationId
      if (montoOferta !== '') {
        const { data } = await negotiationApi.create({
          producto_id: producto.id,
          monto: montoOferta,
          mensaje: mensajeOferta,
          contactar_vendedor: true,
        }, auth.token)
        if (!isActiveQueryUser(auth.user.id)) return
        conversationId = data?.conversacion_id
        if (!conversationId) {
          setOfertaAbierta(false)
          setMontoOferta('')
          setMensajeOferta('')
          setMensajeContacto('La oferta fue enviada, pero no se pudo abrir el chat. Consulta tus mensajes.')
          return
        }
      } else {
        const { data } = await messageApi.openDirect(producto.usuario_id, producto.id, auth.token)
        if (!isActiveQueryUser(auth.user.id)) return
        conversationId = data?.id
        if (!conversationId) throw new Error('No se pudo identificar la conversación del producto.')
        queryClient.invalidateQueries({ queryKey: queryKeys.messages.inbox(auth.user.id) })
        await messageApi.send(conversationId, { contenido: texto }, auth.token)
      }
      if (!isActiveQueryUser(auth.user.id)) return
      setOfertaAbierta(false)
      setMontoOferta('')
      setMensajeOferta('')
      queryClient.invalidateQueries({ queryKey: queryKeys.messages.inbox(auth.user.id) })
      queryClient.invalidateQueries({ queryKey: queryKeys.messages.conversation(auth.user.id, conversationId, { per_page: 30 }) })
      navigateTo(`/mensajes?conversation=${encodeURIComponent(conversationId)}`, onNavigate)
    } catch (requestError) {
      if (isActiveQueryUser(auth.user.id)) setErrorOferta(requestError.message)
    } finally {
      setEnviandoOferta(false)
    }
  }

  const enviarPregunta = async (event) => {
    event.preventDefault()
    if (!auth?.isAuthenticated) {
      onNavigate?.('/login')
      return
    }
    const texto = nuevaPregunta.trim()
    if (!texto) return
    try {
      await productApi.ask(producto.id, texto, auth.token)
      setNuevaPregunta('')
      setMensajeAccion('Pregunta enviada al vendedor')
    } catch (requestError) {
      setMensajeAccion(requestError.message)
    }
  }

  const imagenAnterior = () =>
    setIndiceImagen((i) => (i === 0 ? imagenes.length - 1 : i - 1))
  const imagenSiguiente = () =>
    setIndiceImagen((i) => (i === imagenes.length - 1 ? 0 : i + 1))

  const caracteristicas = Object.keys(CAMPOS_FICHAS).filter((campo) => producto[campo])

  useEffect(() => {
    if (!producto?.seo) return
    document.title = producto.seo.title
    let description = document.querySelector('meta[name="description"]')
    if (!description) {
      description = document.createElement('meta')
      description.name = 'description'
      document.head.appendChild(description)
    }
    description.content = producto.seo.description
    let robots = document.querySelector('meta[name="robots"]')
    if (!robots) {
      robots = document.createElement('meta')
      robots.name = 'robots'
      document.head.appendChild(robots)
    }
    robots.content = producto.seo.robots
  }, [
    producto?.seo,
    producto?.seo?.title,
    producto?.seo?.description,
    producto?.seo?.robots,
  ])

  if (cargando) {
    return (
      <PageFrame title="AEGIS | Producto" auth={auth} onNavigate={onNavigate}>
        <main className="no-products-message" role="status">Cargando producto...</main>
      </PageFrame>
    )
  }
  if ((!producto.id && errorProducto) || (!cargando && !producto.id)) {
    return (
      <div className="page-layout">
        <Header title="AEGIS | Producto" auth={auth} onNavigate={onNavigate} />
        <WorkspaceChrome auth={auth} onNavigate={onNavigate}>
        <main className="no-products-message" role="alert">{errorProducto || 'No se encontró el producto.'}</main>
        </WorkspaceChrome>
        <Footer onNavigate={onNavigate} />
      </div>
    )
  }

  return (
    <div className="page-layout">
      <Header title={`AEGIS | ${titulo}`} auth={auth} onNavigate={onNavigate} />
      <WorkspaceChrome auth={auth} onNavigate={onNavigate}>

      <main className="product-detail-page">
        <nav className="detail-breadcrumb" aria-label="Ruta de navegación">
          <a
            href={route('/')}
            onClick={(e) => { e.preventDefault(); if (onNavigate) onNavigate('/') }}
          >
            Inicio
          </a>
          <span>/</span>
          {producto.categoria && (
            <>
              <a
                href={route(`/productos?categoria=${producto.categoria}`)}
                onClick={(e) => {
                  e.preventDefault()
                  if (onNavigate) onNavigate(`/productos?categoria=${producto.categoria}`)
                }}
              >
                {producto.categoria}
              </a>
              <span>/</span>
            </>
          )}
          <strong>{titulo}</strong>
        </nav>

        <section className="detail-top">
          <div className="detail-left">
            <article className="detail-gallery">
              <div className="detail-thumbs">
                {imagenes.map((foto, indice) => (
                  <button
                    key={indice}
                    type="button"
                    className={'detail-thumb' + (imagenActiva === indice ? ' active' : '')}
                    onClick={() => setIndiceImagen(indice)}
                  >
                    {foto
                      ? <img src={foto} alt={`Vista ${indice + 1} de ${titulo}`} />
                      : <i className="fa-regular fa-image" />}
                  </button>
                ))}
              </div>
              <div className="detail-main-image">
                <span className="detail-counter">
                  {imagenActiva + 1}/{imagenes.length}
                </span>
                <button
                  type="button"
                  className="detail-arrow left"
                  aria-label="Imagen anterior"
                  onClick={imagenAnterior}
                >
                  <i className="fa-solid fa-chevron-left" />
                </button>
                {imagenes[imagenActiva] ? <img src={imagenes[imagenActiva]} alt={titulo} /> : <i className="fa-regular fa-image" />}
                <button
                  type="button"
                  className="detail-arrow right"
                  aria-label="Imagen siguiente"
                  onClick={imagenSiguiente}
                >
                  <i className="fa-solid fa-chevron-right" />
                </button>
              </div>
            </article>

            {caracteristicas.length > 0 && (
              <section className="detail-section detail-features-section">
                <h2>Características principales</h2>
                <ul className="detail-features">
                  {caracteristicas.map((campo) => (
                    <li key={campo}>
                      <span>{CAMPOS_FICHAS[campo]}:</span> <strong>{producto[campo]}</strong>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="detail-section detail-description-section">
              <h2>Descripción</h2>
              <p className="detail-text">{producto.descripcion || 'Sin descripción disponible'}</p>
            </section>

            <section className="detail-section" aria-labelledby="preguntas-titulo">
              <h2 id="preguntas-titulo">Preguntas públicas</h2>
              {preguntas.length === 0 && (
                <p className="detail-text">Aún no hay preguntas respondidas.</p>
              )}
              {preguntas.map((pregunta) => (
                <article className="detail-question" key={pregunta.id}>
                  <strong>{pregunta.pregunta}</strong>
                  {pregunta.respuesta && <p>{pregunta.respuesta}</p>}
                </article>
              ))}
              {auth?.isAuthenticated ? (
                <form onSubmit={enviarPregunta}>
                  <label htmlFor="pregunta-producto">Pregunta al vendedor</label>
                  <textarea
                    id="pregunta-producto"
                    value={nuevaPregunta}
                    maxLength={2000}
                    onChange={(event) => setNuevaPregunta(event.target.value)}
                  />
                  <button type="submit" className="detail-btn outline">Enviar pregunta</button>
                </form>
              ) : (
                <button type="button" className="detail-btn outline" onClick={() => onNavigate?.('/login')}>
                  Inicia sesión para preguntar
                </button>
              )}
              {mensajeAccion && <p role="status">{mensajeAccion}</p>}
            </section>

            <section className="detail-section" aria-labelledby="seguridad-titulo">
              <h2 id="seguridad-titulo">Políticas y seguridad</h2>
              <p className="detail-text">{producto.politicas || 'El vendedor no ha publicado políticas adicionales.'}</p>
              <p className="detail-text">
                {producto.permite_encuentro
                  ? 'Se permite acordar punto de encuentro.'
                  : 'No se ofrece punto de encuentro para este anuncio.'}
              </p>
              <p className="detail-text">No compartas datos personales ni pagos fuera de canales seguros.</p>
            </section>

          </div>

          <aside className="detail-info">
            <div className="detail-heading">
              <p className="detail-code">Código de producto: {producto.id}</p>
              <h1 className="detail-title">{titulo}</h1>
              <p className="detail-brand">{producto.ciudad || 'Sin ciudad'}</p>
            </div>

            <div className="detail-seller">
              <img className="detail-seller-avatar" src={vendedor.avatar || avatarUrl(vendedor, 100)} alt={vendedor.nombre} />
              <div className="detail-seller-data">
                <strong className="detail-seller-name">{vendedor.nombre}</strong>
                <div className="detail-badges">
                  <span className="detail-badge rating" aria-label={reputacion ? `Reputación ${reputacion} de 5` : 'Sin valoraciones'}>
                    <i className="fa-regular fa-star" />
                    {reputacion || 'Sin valoraciones'}
                  </span>
                </div>
              </div>
              {String(auth?.user?.id) === String(producto.usuario_id) && (
                <button
                  type="button"
                  className="detail-seller-arrow"
                  aria-label="Ver mi perfil"
                  onClick={irVendedor}
                >
                  <i className="fa-solid fa-arrow-right" />
                </button>
              )}
            </div>

            <div className="detail-specs">
              <div className="detail-specs-row">
                <p><span>Categoría:</span> <strong>{producto.categoria || 'Sin categoría'}</strong></p>
                <p><span>Estado:</span> <strong>{etiquetaEstado(producto.estado)}</strong></p>
              </div>
            </div>

            <p className="detail-shipping">
              <i className="fa-solid fa-truck-fast" />
              <span>{producto.envioRapido ? 'Envío rápido disponible' : 'Envío estándar a domicilio'}</span>
            </p>

            <div className="detail-purchase-bar">
              {errorProducto && (
                <p role="status">
                  No se pudo actualizar este producto: {errorProducto}
                </p>
              )}
              <div className="detail-price">
                {producto.descuento > 0 && (
                  <span className="detail-discount">-{producto.descuento}%</span>
                )}
                <strong className="detail-price-now">COP {formatCurrency(producto.precio)}</strong>
                {producto.precioAnterior && (
                  <span className="detail-price-old">COP {formatCurrency(producto.precioAnterior)}</span>
                )}
              </div>
              <p className="detail-stock">
                {typeof producto.stock === 'number'
                  ? (producto.stock > 0 ? `(${producto.stock} disponibles)` : '(Agotado)')
                  : (producto.stock === false ? '(Agotado)' : '(Único Disponible)')}
              </p>
              <div className="detail-actions">
                <button
                  type="button"
                  className="detail-btn primary"
                  onClick={() => auth?.isAuthenticated ? setOfertaAbierta(true) : onNavigate?.('/login')}
                >
                  Contactar vendedor
                </button>
                <button
                  type="button"
                  className="detail-btn outline"
                  disabled={saveMutation.isPending || (auth?.isAuthenticated && (savedQuery.isPending || savedQuery.isError)) || savedQuery.data}
                  aria-pressed={Boolean(savedQuery.data)}
                  onClick={guardarProducto}
                >
                  {savedQuery.data
                    ? 'En favoritos'
                    : saveMutation.isPending
                      ? 'Guardando...'
                      : 'Agregar a favoritos'}
                </button>
              </div>
              {savedQuery.isError && <p role="alert">No se pudieron consultar tus favoritos: {savedQuery.error.message}</p>}
              {mensajeFavoritos && <p role="status">{mensajeFavoritos}</p>}
              {mensajeContacto && <p role="status">{mensajeContacto}</p>}
            </div>
          </aside>
        </section>
      </main>

      <Modal open={ofertaAbierta} onClose={closeOffer} title="Contactar vendedor" overlayClassName="detail-offer-modal">
          <form className="detail-offer-card" onSubmit={enviarContacto}>
            <div className="detail-offer-section">
              <h3>Crear oferta</h3>
              <p>Opcional</p>
              <label>
                Monto COP
                <input type="number" min="0" step="0.01" value={montoOferta} onChange={(event) => setMontoOferta(event.target.value)} />
              </label>
            </div>
            <label>
              Mensaje
              <textarea maxLength={2000} value={mensajeOferta} onChange={(event) => setMensajeOferta(event.target.value)} />
            </label>
            {errorOferta && <p role="alert">{errorOferta}</p>}
            <div className="detail-offer-actions">
              <button type="button" className="detail-offer-cancel" disabled={enviandoOferta} onClick={closeOffer}>Cancelar</button>
              <button type="submit" className="detail-offer-submit" disabled={enviandoOferta}>{enviandoOferta ? 'Enviando...' : 'Enviar mensaje'}</button>
            </div>
          </form>
      </Modal>

      </WorkspaceChrome>
      <Footer onNavigate={onNavigate} />
    </div>
  )
}
