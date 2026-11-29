import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithQueryClient as render } from '../../../test-utils'
import { setActiveQueryUser } from '../../../query/queryClient'
import { messageApi, negotiationApi, productApi, savedApi } from '../../../services/api'
import Detalle from './Detalle'

vi.mock('../../../services/api', () => ({
  productApi: { show: vi.fn(), ask: vi.fn() },
  negotiationApi: { create: vi.fn() },
  messageApi: { openDirect: vi.fn(), send: vi.fn() },
  savedApi: { list: vi.fn(), save: vi.fn() },
}))
vi.mock('../../layouts/Header', () => ({ default: () => null }))
vi.mock('../../layouts/WorkspaceChrome', () => ({ default: ({ children }) => children }))
vi.mock('../../layouts/Footer', () => ({ default: () => null }))

const auth = { user: { id: 7 }, token: 'token', isAuthenticated: true }

beforeEach(() => {
  vi.clearAllMocks()
  setActiveQueryUser(7)
  productApi.show.mockResolvedValue({
    data: { id: 42, usuario_id: 9, titulo: 'Audífonos', precio: 125000, vendedor: { nombre: 'Vendedor' }, imagenes: [] },
  })
  savedApi.list.mockResolvedValue({ data: [], meta: { current_page: 1, last_page: 1, total: 0 } })
})
afterEach(() => {
  cleanup()
  setActiveQueryUser(null)
})

describe('contacto y favoritos del producto', () => {
  it('envía una oferta con chat y abre la conversación devuelta', async () => {
    negotiationApi.create.mockResolvedValue({ data: { conversacion_id: 18 } })
    const onNavigate = vi.fn()
    render(<Detalle id={42} auth={auth} onNavigate={onNavigate} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Contactar vendedor' }))
    fireEvent.change(screen.getByLabelText('Monto COP'), { target: { value: '90000' } })
    fireEvent.change(screen.getByLabelText('Mensaje'), { target: { value: '¿Disponible?' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }))
    await waitFor(() => expect(negotiationApi.create).toHaveBeenCalledWith(
      { producto_id: 42, monto: '90000', mensaje: '¿Disponible?', contactar_vendedor: true }, 'token',
    ))
    await waitFor(() => expect(onNavigate).toHaveBeenCalledWith('/mensajes?conversation=18'))
    expect(screen.queryByRole('button', { name: 'Agregar al Carrito' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull()
  })

  it('mantiene el formulario abierto y muestra el error si falla la oferta', async () => {
    negotiationApi.create.mockRejectedValue(new Error('No puedes iniciar una conversación'))
    const onNavigate = vi.fn()
    render(<Detalle id={42} auth={auth} onNavigate={onNavigate} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Contactar vendedor' }))
    fireEvent.change(screen.getByLabelText('Monto COP'), { target: { value: '90000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }))
    expect((await screen.findByRole('alert')).textContent).toContain('No puedes iniciar una conversación')
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('informa si la oferta fue creada pero la respuesta no identifica el chat', async () => {
    negotiationApi.create.mockResolvedValue({ data: {} })
    const onNavigate = vi.fn()
    render(<Detalle id={42} auth={auth} onNavigate={onNavigate} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Contactar vendedor' }))
    fireEvent.change(screen.getByLabelText('Monto COP'), { target: { value: '90000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }))
    expect(await screen.findByText(/La oferta fue enviada, pero no se pudo abrir el chat/)).toBeTruthy()
    expect(onNavigate).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('no abre el chat si cambia la cuenta mientras se envía la oferta', async () => {
    let resolveOffer
    negotiationApi.create.mockReturnValue(new Promise((resolve) => { resolveOffer = resolve }))
    const onNavigate = vi.fn()
    render(<Detalle id={42} auth={auth} onNavigate={onNavigate} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Contactar vendedor' }))
    fireEvent.change(screen.getByLabelText('Monto COP'), { target: { value: '90000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }))
    setActiveQueryUser(8)
    await act(async () => { resolveOffer({ data: { conversacion_id: 18 } }) })
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('envía solo un mensaje al vendedor sin crear una oferta', async () => {
    messageApi.openDirect.mockResolvedValue({ data: { id: 18 } })
    messageApi.send.mockResolvedValue({ data: { id: 5 } })
    const onNavigate = vi.fn()
    render(<Detalle id={42} auth={auth} onNavigate={onNavigate} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Contactar vendedor' }))
    expect(screen.getByRole('heading', { name: 'Crear oferta' })).toBeTruthy()
    expect(screen.getByText('Opcional')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Mensaje'), { target: { value: '  ¿Disponible?  ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }))

    await waitFor(() => expect(messageApi.openDirect).toHaveBeenCalledWith(9, 42, 'token'))
    await waitFor(() => expect(messageApi.send).toHaveBeenCalledWith(18, { contenido: '¿Disponible?' }, 'token'))
    expect(negotiationApi.create).not.toHaveBeenCalled()
    await waitFor(() => expect(onNavigate).toHaveBeenCalledWith('/mensajes?conversation=18'))
  })

  it('exige un mensaje o monto antes de contactar', async () => {
    render(<Detalle id={42} auth={auth} onNavigate={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Contactar vendedor' }))
    fireEvent.change(screen.getByLabelText('Mensaje'), { target: { value: '   ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }))
    expect(screen.getByRole('alert').textContent).toContain('Escribe un mensaje o indica un monto')
    expect(messageApi.openDirect).not.toHaveBeenCalled()
    expect(negotiationApi.create).not.toHaveBeenCalled()
  })

  it('considera cero como monto de oferta y no envía un mensaje separado', async () => {
    negotiationApi.create.mockResolvedValue({ data: { conversacion_id: 18 } })
    render(<Detalle id={42} auth={auth} onNavigate={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Contactar vendedor' }))
    fireEvent.change(screen.getByLabelText('Monto COP'), { target: { value: '0' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }))
    await waitFor(() => expect(negotiationApi.create).toHaveBeenCalledWith(
      { producto_id: 42, monto: '0', mensaje: '', contactar_vendedor: true }, 'token',
    ))
    expect(messageApi.send).not.toHaveBeenCalled()
  })

  it('conserva el mensaje y muestra el error cuando falla el envío', async () => {
    messageApi.openDirect.mockResolvedValue({ data: { id: 18 } })
    messageApi.send.mockRejectedValue(new Error('No se pudo enviar'))
    const onNavigate = vi.fn()
    render(<Detalle id={42} auth={auth} onNavigate={onNavigate} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Contactar vendedor' }))
    fireEvent.change(screen.getByLabelText('Mensaje'), { target: { value: 'Hola' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }))
    expect((await screen.findByRole('alert')).textContent).toContain('No se pudo enviar')
    expect(screen.getByLabelText('Mensaje').value).toBe('Hola')
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('no envía el mensaje si cambia la cuenta al abrir el chat', async () => {
    let resolveOpen
    messageApi.openDirect.mockReturnValue(new Promise((resolve) => { resolveOpen = resolve }))
    const onNavigate = vi.fn()
    render(<Detalle id={42} auth={auth} onNavigate={onNavigate} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Contactar vendedor' }))
    fireEvent.change(screen.getByLabelText('Mensaje'), { target: { value: 'Hola' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }))
    setActiveQueryUser(8)
    await act(async () => { resolveOpen({ data: { id: 18 } }) })
    expect(messageApi.send).not.toHaveBeenCalled()
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('consulta los favoritos de la cuenta en todas las páginas', async () => {
    savedApi.list.mockImplementation(async ({ page }) => page === 1
      ? { data: [], meta: { current_page: 1, last_page: 2, total: 1 } }
      : { data: [{ id: 3, recurso_id: 42 }], meta: { current_page: 2, last_page: 2, total: 1 } })
    render(<Detalle id={42} auth={auth} onNavigate={vi.fn()} />)
    const saved = await screen.findByRole('button', { name: 'En favoritos' })
    expect(saved.disabled).toBe(true)
    expect(savedApi.list).toHaveBeenCalledTimes(2)
  })

  it('solicita iniciar sesión antes de contactar o añadir favoritos', async () => {
    const onNavigate = vi.fn()
    render(<Detalle id={42} auth={{ isAuthenticated: false }} onNavigate={onNavigate} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Agregar a favoritos' }))
    fireEvent.click(screen.getByRole('button', { name: 'Contactar vendedor' }))
    expect(onNavigate).toHaveBeenCalledTimes(2)
    expect(onNavigate).toHaveBeenCalledWith('/login')
  })
})
