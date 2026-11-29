import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import Header from '../../layouts/Header'
import WorkspaceChrome from '../../layouts/WorkspaceChrome'
import { useAuth } from '../../../auth/useAuth'
import { messageApi } from '../../../services/api'
import {
  useConversationMessagesQuery,
  useMessagesInboxQuery,
  useProductQuery,
} from '../../../query/queries'
import { useSendMessageMutation } from '../../../query/mutations'
import { queryKeys } from '../../../query/queryKeys'
import '../css/mensajes.css'

const EMPTY_CONVERSATIONS = []

export default function Mensajes({ id, auth, onNavigate, filtros = {} }) {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  const userId = auth?.user?.id
  const routeConversationId = filtros.conversation || null
  const [conversationSelection, setConversationSelection] = useState({
    userId,
    routeConversationId,
    id: routeConversationId,
    autoSelect: !routeConversationId,
  })
  const [texto, setTexto] = useState('')
  const [busqueda, setBusqueda] = useState(filtros.busqueda || '')
  const [adjuntos, setAdjuntos] = useState([])
  const [error, setError] = useState('')
  const zoneRef = useRef(null)
  const fileRef = useRef(null)
  const openedProductId = useRef(null)
  const inboxQuery = useMessagesInboxQuery(userId, token)
  const conversations = inboxQuery.data?.data || EMPTY_CONVERSATIONS
  const selectionMatchesUser = String(conversationSelection.userId) === String(userId)
  const currentSelection = !selectionMatchesUser
    ? { id: null, autoSelect: true }
    : conversationSelection.routeConversationId !== routeConversationId
      ? {
          id: routeConversationId,
          autoSelect: !routeConversationId,
        }
      : conversationSelection
  const scopedActiveId =
    currentSelection.id ||
    (currentSelection.autoSelect && inboxQuery.data
      ? conversations[0]?.id || null
      : null)
  const messagesQuery = useConversationMessagesQuery(
    userId,
    scopedActiveId,
    token,
  )
  const messagePages = messagesQuery.data?.pages || []
  const messages = messagePages
    .slice()
    .reverse()
    .flatMap((page) => page.data || [])
  const lastMessagePage = messagePages[messagePages.length - 1]
  const hasMore = Boolean(lastMessagePage?.meta?.has_more)
  const loading = inboxQuery.isPending
  const productQuery = useProductQuery(id)
  const product = productQuery.data?.data
  const active = conversations.find(
    (item) => String(item.id) === String(scopedActiveId),
  )
  const sendMessageMutation = useSendMessageMutation(
    userId,
    scopedActiveId,
    token,
  )

  const selectConversation = useCallback(
    (conversationId, autoSelect = false) => {
      setConversationSelection({
        userId,
        routeConversationId,
        id: conversationId,
        autoSelect,
      })
    },
    [routeConversationId, userId],
  )

  useEffect(() => {
    if (
      !id ||
      !token ||
      !product ||
      !product.usuario_id ||
      String(product.usuario_id) === String(userId) ||
      openedProductId.current === String(id)
    ) return
    openedProductId.current = String(id)
    let active = true
    let pending = true
    messageApi.openDirect(product.usuario_id, id, token)
      .then((result) => {
        if (!active) return
        if (!result?.data?.id) {
          setError('No se pudo identificar la conversación del producto.')
          return
        }
        selectConversation(result.data.id)
        queryClient.invalidateQueries({
          queryKey: queryKeys.messages.inbox(userId),
        })
      })
      .catch((requestError) => {
        if (active) {
          openedProductId.current = null
          setError(requestError.message)
        }
      })
      .finally(() => { pending = false })
    return () => {
      active = false
      if (pending && openedProductId.current === String(id)) openedProductId.current = null
    }
  }, [
    id,
    product,
    queryClient,
    selectConversation,
    token,
    userId,
  ])

  useEffect(() => {
    if (!scopedActiveId || !token) return
    let active = true
    messageApi.markRead(scopedActiveId, token)
      .then(() =>
        queryClient.invalidateQueries({
          queryKey: queryKeys.messages.inbox(userId),
        }),
      )
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
    return () => { active = false }
  }, [queryClient, scopedActiveId, token, userId])

  useEffect(() => {
    const params = new URLSearchParams()
    if (scopedActiveId) params.set('conversation', String(scopedActiveId))
    if (busqueda.trim()) params.set('buscar', busqueda.trim())
    const base = window.location.hash.split('?')[0] || '#/mensajes'
    const query = params.toString()
    window.history.replaceState(
      window.history.state,
      '',
      query ? `${base}?${query}` : base,
    )
  }, [busqueda, scopedActiveId])

  const submit = async (event) => {
    event.preventDefault()
    if (!scopedActiveId || (!texto.trim() && adjuntos.length === 0)) return
    try {
      await sendMessageMutation.mutateAsync({
        contenido: texto.trim(),
        adjuntos,
      })
      setTexto('')
      setAdjuntos([])
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const search = async (event) => {
    const value = event.target.value
    setBusqueda(value)
  }

  const loadPrevious = async () => {
    if (!hasMore || messagesQuery.isFetchingNextPage) return
    try {
      await messagesQuery.fetchNextPage()
    } catch (requestError) {
      setError(requestError.message)
    }
  }
  const requestError =
    error || (id && productQuery.error?.message) || inboxQuery.error?.message || messagesQuery.error?.message

  return (
    <div className="page-layout mensajes-layout">
      <Header title="AEGIS | Mensajes" auth={auth} onNavigate={onNavigate} />
      <WorkspaceChrome auth={auth} onNavigate={onNavigate}>
      <main className={`msg-pagina ${scopedActiveId ? 'msg-pagina--conversation' : 'msg-pagina--list'}`}>
        <aside className="msg-lista">
          <div className="msg-lista-top">
            <h1 className="msg-titulo">Mensajes</h1>
          </div>
          <div className="msg-buscar">
            <input
              type="search"
              aria-label="Buscar conversaciones"
              placeholder="Buscar conversaciones..."
              value={busqueda}
              onChange={search}
            />
          </div>
          {loading && !inboxQuery.data ? (
            <p className="msg-vacio">Cargando conversaciones...</p>
          ) : inboxQuery.error && !inboxQuery.data ? (
            <p className="msg-vacio" role="alert">{inboxQuery.error.message}</p>
          ) : conversations.length === 0 ? (
            <p className="msg-vacio">No tienes conversaciones.</p>
          ) : (
            <div className="msg-conversaciones">
              {conversations.map((conversation) => (
                <button
                  type="button"
                  key={conversation.id}
                  className={String(conversation.id) === String(scopedActiveId) ? 'msg-item msg-item-activo' : 'msg-item'}
                  onClick={() => {
                    selectConversation(conversation.id)
                  }}
                >
                  <span className="msg-item-info">
                    <strong>{conversation.tipo === 'directa'
                      ? (conversation.usuarios?.find((user) => user.id !== auth?.user?.id)?.nombre || 'Conversación')
                      : conversation.titulo}</strong>
                    {conversation.producto && (
                      <span>{conversation.producto.titulo} · COP {Number(conversation.producto.precio || 0).toLocaleString('es-CO')}</span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          )}
        </aside>

        <section className="msg-chat">
          <button
            type="button"
            className="msg-back"
            onClick={() => selectConversation(null)}
          >
            Volver a conversaciones
          </button>
          {!scopedActiveId && (
            <p className="msg-chat-empty">Selecciona una conversación para ver los mensajes.</p>
          )}
          {active?.producto && (
            <div className="msg-producto">
              <div className="msg-producto-info">
                <h2>{active.producto.titulo}</h2>
                <p>COP {Number(active.producto.precio || 0).toLocaleString('es-CO')}</p>
                <p>Estado: {active.producto.estado_publicacion}</p>
              </div>
              <button type="button" onClick={() => onNavigate?.(`/productos/detalle?id=${active.producto.id}`)}>
                Ver producto
              </button>
            </div>
          )}
          <div className="msg-seguridad">
            Mantén conversaciones y pagos dentro de AEGIS.
          </div>
          {requestError && <p className="msg-vacio" role="alert">{requestError}</p>}
          {hasMore && (
            <button
              type="button"
              onClick={loadPrevious}
              disabled={messagesQuery.isFetchingNextPage}
            >
              {messagesQuery.isFetchingNextPage
                ? 'Cargando mensajes anteriores...'
                : 'Cargar mensajes anteriores'}
            </button>
          )}
          <div className="msg-zona" ref={zoneRef}>
            {scopedActiveId &&
              messagesQuery.isPending &&
              !messagesQuery.data && (
              <p role="status">Cargando mensajes...</p>
              )}
            {messages.map((message) => (
              <div key={message.id} className={message.autor_id === auth?.user?.id ? 'msg-fila msg-fila-mio' : 'msg-fila'}>
                <div className="msg-burbuja">
                  {message.contenido && <p>{message.estado === 'eliminado' ? 'Mensaje eliminado' : message.contenido}</p>}
                  {(message.adjuntos || []).map((adjunto) => (
                    <a key={adjunto.id} href={adjunto.url} target="_blank" rel="noreferrer">
                      {adjunto.nombre_original || 'Adjunto'}
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <form className="msg-composer" onSubmit={submit}>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" multiple hidden
              onChange={(event) => setAdjuntos(Array.from(event.target.files || []))} />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={!scopedActiveId}>Adjuntar</button>
            <input type="text" aria-label="Escribe un mensaje" value={texto} onChange={(event) => setTexto(event.target.value)} placeholder="Escribe un mensaje..." />
            <button type="submit" disabled={!scopedActiveId || sendMessageMutation.isPending}>
              {sendMessageMutation.isPending ? 'Enviando...' : 'Enviar'}
            </button>
          </form>
        </section>
      </main>
      </WorkspaceChrome>
    </div>
  )
}
