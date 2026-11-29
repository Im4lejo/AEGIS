import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithQueryClient as render } from '../../test-utils'
import { setActiveQueryUser } from '../../query/queryClient'
import { productApi, savedApi } from '../../services/api'
import CarritoPanel from './CarritoPanel'

vi.mock('../../services/api', () => ({
  productApi: { show: vi.fn() },
  savedApi: { list: vi.fn(), unsave: vi.fn() },
}))

const auth = { user: { id: 7 }, token: 'token', isAuthenticated: true }
const product = { id: 42, usuario_id: 9, titulo: 'Audífonos', precio: 125000, imagen_principal: '/audifonos.jpg' }

beforeEach(() => {
  vi.clearAllMocks()
  setActiveQueryUser(7)
  savedApi.list.mockResolvedValue({
    data: [{ id: 1, recurso_id: 42 }],
    meta: { current_page: 1, last_page: 1, total: 1 },
  })
  productApi.show.mockResolvedValue({ data: product })
  savedApi.unsave.mockResolvedValue({ message: 'Eliminado' })
})

afterEach(() => {
  cleanup()
  setActiveQueryUser(null)
})

describe('panel de favoritos', () => {
  it('muestra el producto guardado y abre el chat contextual', async () => {
    const onNavigate = vi.fn()
    const onCerrar = vi.fn()
    render(<CarritoPanel auth={auth} onCerrar={onCerrar} onNavigate={onNavigate} />)

    const item = (await screen.findByRole('button', { name: 'Audífonos' })).closest('.car-item')
    expect(within(item).getByText('COP 125.000')).toBeTruthy()
    expect(item.querySelector('img').getAttribute('src')).toBe('/audifonos.jpg')
    fireEvent.click(within(item).getByRole('button', { name: 'Contactar vendedor' }))
    expect(onCerrar).toHaveBeenCalled()
    expect(onNavigate).toHaveBeenCalledWith('/mensajes?id=42')
  })

  it('elimina el favorito y actualiza la lista', async () => {
    const empty = { data: [], meta: { current_page: 1, last_page: 1, total: 0 } }
    savedApi.unsave.mockImplementation(async () => {
      savedApi.list.mockResolvedValue(empty)
      return { message: 'Eliminado' }
    })
    render(<CarritoPanel auth={auth} onCerrar={vi.fn()} onNavigate={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Eliminar de favoritos' }))
    await waitFor(() => expect(savedApi.unsave).toHaveBeenCalledWith(
      { recurso_tipo: 'producto', recurso_id: 42 }, 'token',
    ))
    expect(await screen.findByText('Aún no tienes productos en favoritos.')).toBeTruthy()
  })

  it('muestra errores al cargar o eliminar en lugar de ocultar el fallo', async () => {
    savedApi.unsave.mockRejectedValue(new Error('No se pudo eliminar'))
    render(<CarritoPanel auth={auth} onCerrar={vi.fn()} onNavigate={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Eliminar de favoritos' }))
    expect((await screen.findByRole('alert')).textContent).toContain('No se pudo eliminar')
  })

  it('permite cargar todas las páginas de favoritos', async () => {
    savedApi.list.mockImplementation(async ({ page }) => page === 1
      ? { data: [{ id: 1, recurso_id: 42 }], meta: { current_page: 1, last_page: 2, total: 2 } }
      : { data: [{ id: 2, recurso_id: 43 }], meta: { current_page: 2, last_page: 2, total: 2 } })
    productApi.show.mockImplementation(async (id) => ({ data: { ...product, id, titulo: id === 43 ? 'Cámara' : 'Audífonos' } }))
    render(<CarritoPanel auth={auth} onCerrar={vi.fn()} onNavigate={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Cargar más' }))
    expect(await screen.findByRole('button', { name: 'Cámara' })).toBeTruthy()
  })

  it('informa si la paginación de favoritos es inválida', async () => {
    savedApi.list.mockResolvedValue({ data: [], meta: {} })
    render(<CarritoPanel auth={auth} onCerrar={vi.fn()} onNavigate={vi.fn()} />)
    expect((await screen.findByRole('alert')).textContent).toContain('lista válida de favoritos')
  })
})
