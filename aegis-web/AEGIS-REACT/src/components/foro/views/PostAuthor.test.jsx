import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PostAuthor from './PostAuthor'
import { messageApi } from '../../../services/api'

vi.mock('../../../services/api', () => ({ messageApi: { openDirect: vi.fn() } }))

const auth = { isAuthenticated: true, user: { id: 1 } }

function renderAuthor(props = {}) {
  const onNavigate = vi.fn()
  render(<PostAuthor userId={7} name="ana" date="hoy" auth={auth} token="t" onNavigate={onNavigate} {...props} />)
  return onNavigate
}

describe('PostAuthor', () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(cleanup)

  it('lleva al perfil del autor desde el nombre y la foto', () => {
    const onNavigate = renderAuthor()
    fireEvent.click(screen.getByRole('button', { name: 'ana' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ver perfil de ana' }))
    expect(onNavigate).toHaveBeenNthCalledWith(1, '/perfil?id=7')
    expect(onNavigate).toHaveBeenNthCalledWith(2, '/perfil?id=7')
  })

  it('abre un chat convencional sin producto al contactar', async () => {
    messageApi.openDirect.mockResolvedValue({ data: { id: 55 } })
    const onNavigate = renderAuthor()
    fireEvent.click(screen.getByRole('button', { name: /Contactar/ }))
    await waitFor(() => expect(onNavigate).toHaveBeenCalledWith('/mensajes?conversation=55'))
    expect(messageApi.openDirect).toHaveBeenCalledWith(7, null, 't')
  })

  it('no ofrece contactar en publicaciones propias', () => {
    renderAuthor({ userId: 1 })
    expect(screen.queryByRole('button', { name: /Contactar/ })).toBeNull()
  })
})
