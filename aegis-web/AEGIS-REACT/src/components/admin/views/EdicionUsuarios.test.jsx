import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import EdicionUsuarios from './EdicionUsuarios'
import { adminApi, storeApi } from '../../../services/api'

vi.mock('../../shared/PageFrame', () => ({ default: ({ children }) => <div>{children}</div> }))
vi.mock('../../../services/api', () => ({
  adminApi: { accounts: vi.fn(), updateAccountRole: vi.fn() },
  storeApi: { create: vi.fn(), update: vi.fn(), show: vi.fn() },
}))

const auth = { token: 'tk', user: { id: 1 } }
const users = [
  { id: 1, nombre: 'Ada', apellido: 'Admin', username: 'ada', email: 'a@x.co', rol: 'admin' },
  { id: 2, nombre: 'Uma', apellido: 'User', username: 'uma', email: 'u@x.co', rol: 'usuario' },
]

describe('EdicionUsuarios', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    adminApi.accounts.mockResolvedValue({ data: { data: users, last_page: 1 } })
    adminApi.updateAccountRole.mockResolvedValue({ data: {} })
  })
  afterEach(cleanup)

  it('cambia el rol solo al pulsar guardar cambios', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={client}><EdicionUsuarios auth={auth} /></QueryClientProvider>)

    const save = await screen.findByRole('button', { name: 'Guardar cambios de uma' })
    expect(save.disabled).toBe(true)
    expect(screen.getByLabelText('Rol de ada').disabled).toBe(true)

    fireEvent.change(screen.getByLabelText('Rol de uma'), { target: { value: 'owner' } })
    expect(adminApi.updateAccountRole).not.toHaveBeenCalled()
    fireEvent.click(save)

    await waitFor(() => expect(adminApi.updateAccountRole).toHaveBeenCalledWith(2, 'owner', 'tk'))
    expect(await screen.findByText(/aún no tiene tienda/)).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Tienda Uma' } })
    fireEvent.change(screen.getByLabelText('Logo (URL)'), { target: { value: 'https://x.co/l.png' } })
    storeApi.create.mockResolvedValue({ data: { id: 9 } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear tienda' }))
    await waitFor(() => expect(storeApi.create).toHaveBeenCalledWith(
      expect.objectContaining({ nombre: 'Tienda Uma', logo_url: 'https://x.co/l.png', owner_id: 2 }), 'tk',
    ))
  })
})
