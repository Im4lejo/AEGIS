import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithQueryClient as render } from '../../../test-utils'
import { messageApi, productApi } from '../../../services/api'
import Mensajes from './Mensajes'

vi.mock('../../../auth/useAuth', () => ({ useAuth: () => ({ token: 'token' }) }))
vi.mock('../../../services/api', () => ({
  productApi: { show: vi.fn() },
  messageApi: { inbox: vi.fn(), openDirect: vi.fn(), messages: vi.fn(), markRead: vi.fn() },
}))
vi.mock('../../layouts/Header', () => ({ default: () => null }))
vi.mock('../../layouts/WorkspaceChrome', () => ({ default: ({ children }) => children }))

const auth = { user: { id: 7 }, token: 'token', isAuthenticated: true }

beforeEach(() => {
  vi.clearAllMocks()
  productApi.show.mockResolvedValue({ data: { id: 42, usuario_id: 9 } })
  messageApi.inbox.mockResolvedValue({ data: [
    { id: 10, tipo: 'directa', usuarios: [{ id: 9, nombre: 'Otro chat' }] },
    { id: 18, tipo: 'directa', usuarios: [{ id: 9, nombre: 'Vendedor' }], producto: { id: 42, titulo: 'Audífonos', precio: 100 } },
  ] })
  messageApi.openDirect.mockResolvedValue({ data: { id: 18 } })
  messageApi.messages.mockImplementation(async (id) => ({
    data: id === 18 ? [{ id: 1, autor_id: 9, contenido: 'Conversación existente' }] : [],
    meta: { has_more: false },
  }))
  messageApi.markRead.mockResolvedValue({})
})

afterEach(cleanup)

describe('conversación desde un producto favorito', () => {
  it('abre y selecciona la conversación existente del producto', async () => {
    render(<Mensajes id="42" auth={auth} />)
    await waitFor(() => expect(messageApi.openDirect).toHaveBeenCalledWith(9, '42', 'token'))
    expect(await screen.findByText('Conversación existente')).toBeTruthy()
    expect(messageApi.messages).toHaveBeenCalledWith(18, 'token', null, 30, expect.any(Object))
  })

  it('muestra un error si no se puede abrir el chat', async () => {
    messageApi.openDirect.mockRejectedValue(new Error('Mensajes restringidos'))
    render(<Mensajes id="42" auth={auth} />)
    expect((await screen.findByRole('alert')).textContent).toContain('Mensajes restringidos')
  })
})
