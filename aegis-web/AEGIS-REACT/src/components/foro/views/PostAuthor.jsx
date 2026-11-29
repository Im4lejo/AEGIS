import { useState } from 'react'
import { messageApi } from '../../../services/api'

export default function PostAuthor({ userId, name, avatar, date, auth, token, onNavigate, onError }) {
  const [opening, setOpening] = useState(false)
  const own = Boolean(userId) && String(auth?.user?.id) === String(userId)
  const profilePath = !userId || own ? '/perfil' : `/perfil?id=${encodeURIComponent(userId)}`

  // Conversación convencional: sin producto, distinta a los chats de "Contactar vendedor".
  const contact = async () => {
    if (!auth?.isAuthenticated) {
      onNavigate?.('/login')
      return
    }
    setOpening(true)
    try {
      const { data } = await messageApi.openDirect(userId, null, token)
      onNavigate?.(`/mensajes?conversation=${encodeURIComponent(data.id)}`)
    } catch (error) {
      onError?.(error.message)
    } finally {
      setOpening(false)
    }
  }

  return (
    <>
      <div className="foro-post-avatar">
        <button
          type="button"
          className="foro-post-avatar-btn"
          aria-label={`Ver perfil de ${name}`}
          onClick={() => onNavigate?.(profilePath)}
        >
          <img src={avatar || '/avatar-defecto.svg'} alt={name} />
        </button>
      </div>
      <div>
        <div className="foro-post-author-row">
          <button className="foro-post-author foro-post-author--link" type="button" onClick={() => onNavigate?.(profilePath)}>
            {name}
          </button>
          {!own && userId && (
            <button type="button" className="foro-post-contact" disabled={opening} onClick={contact}>
              <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              Contactar
            </button>
          )}
        </div>
        <div className="foro-post-date">{date}</div>
      </div>
    </>
  )
}
