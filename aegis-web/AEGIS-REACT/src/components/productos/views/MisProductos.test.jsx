import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithQueryClient as render } from '../../../test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import MisProductos from './MisProductos'
import { personalDataApi, productApi } from '../../../services/api'

vi.mock('../../../services/api', () => ({
  personalDataApi: { sellerStats: vi.fn() },
  productApi: {
    mine: vi.fn(),
    transition: vi.fn(),
  },
}))

vi.mock('../../shared/PageFrame', () => ({
  default: ({ children }) => children,
}))

afterEach(cleanup)

beforeEach(() => {
  vi.clearAllMocks()
  productApi.mine.mockResolvedValue({
    data: [{
      id: 21,
      titulo: 'Reloj de prueba',
      precio: 120000,
      estado_publicacion: 'activo',
    }],
    meta: { current_page: 1 },
  })
  productApi.transition.mockResolvedValue({ data: { id: 21 } })
  personalDataApi.sellerStats.mockResolvedValue({
    data: { total: 1, activos: 1 },
  })
})

describe('Mis productos', () => {
  it('cancela consultas con signal, conserva el filtro y revalida tras una transición confirmada', async () => {
    const onNavigate = vi.fn()
    render(
      <MisProductos
        auth={{ user: { id: 7 }, token: 'test-token' }}
        onNavigate={onNavigate}
      />,
    )

    expect(await screen.findByText('Reloj de prueba')).toBeTruthy()
    expect(productApi.mine).toHaveBeenCalledWith(
      'todos',
      1,
      24,
      'test-token',
      { signal: expect.any(AbortSignal) },
    )
    expect(personalDataApi.sellerStats).toHaveBeenCalledWith(
      '30d',
      'test-token',
      { signal: expect.any(AbortSignal) },
    )

    fireEvent.click(screen.getByRole('button', { name: 'activo' }))
    expect(onNavigate).toHaveBeenCalledWith(
      '/productos/mis-productos?estado=activo',
    )
    await waitFor(() => {
      expect(productApi.mine).toHaveBeenLastCalledWith(
        'activo',
        1,
        24,
        'test-token',
        { signal: expect.any(AbortSignal) },
      )
    })

    fireEvent.click(await screen.findByRole('button', { name: 'Pausar' }))
    await waitFor(() => {
      expect(productApi.transition).toHaveBeenCalledWith(
        21,
        'pausado',
        'test-token',
        '',
      )
      expect(productApi.mine).toHaveBeenCalledTimes(3)
      expect(personalDataApi.sellerStats).toHaveBeenCalledTimes(2)
    })
  })
})
