import { cleanup, fireEvent, screen } from '@testing-library/react'
import { QueryClient } from '@tanstack/react-query'
import { renderWithQueryClient as render } from '../../../test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Index from './Index'
import { productApi } from '../../../services/api'
import { queryKeys } from '../../../query/queryKeys'

vi.mock('../../../services/api', () => ({
  productApi: {
    categories: vi.fn(),
    list: vi.fn(),
    compare: vi.fn(),
  },
}))

vi.mock('../../layouts/Header', () => ({ default: () => null }))
vi.mock('../../layouts/WorkspaceChrome', () => ({
  default: ({ children }) => children,
}))
vi.mock('../../layouts/Footer', () => ({ default: () => null }))

afterEach(cleanup)

beforeEach(() => {
  vi.clearAllMocks()
  productApi.categories.mockResolvedValue({ data: [] })
  productApi.list.mockResolvedValue({
    data: [
      {
        id: 101,
        titulo: 'Audífonos con descuento',
        precio: 120000,
        descuento: 15,
        estado_producto: 'nuevo',
        categoria: { nombre: 'Audio' },
        imagenes: [],
        vendedor: { nombre: 'Tienda A' },
      },
      {
        id: 102,
        titulo: 'Teclado sin descuento',
        precio: 80000,
        descuento: 0,
        estado_producto: 'nuevo',
        categoria: { nombre: 'Periféricos' },
        imagenes: [],
        vendedor: { nombre: 'Tienda B' },
      },
    ],
  })
})

describe('catálogo de ofertas', () => {
  it('filtra los productos sin descuento y permite quitar el filtro', async () => {
    const onNavigate = vi.fn()
    render(
      <Index
        auth={null}
        filtros={{ filtro: 'ofertas' }}
        onNavigate={onNavigate}
        vista="/productos"
      />,
    )

    expect(
      await screen.findByRole('heading', { name: 'Audífonos con descuento' }),
    ).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Productos en oferta' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Teclado sin descuento' })).toBeNull()
    expect(window.location.hash).toContain('filtro=ofertas')

    fireEvent.click(screen.getByRole('button', { name: /Solo productos en oferta/ }))
    expect(onNavigate).toHaveBeenCalledWith('/productos')
  })
})

describe('búsqueda de productos', () => {
  it('solicita al marketplace los productos de la categoría seleccionada', async () => {
    productApi.list.mockResolvedValueOnce({
      data: [{
        id: 104,
        titulo: 'Cámara',
        precio: 100000,
        estado_producto: 'nuevo',
        categoria: { nombre: 'Foto y vídeo' },
        imagenes: [],
        vendedor: { nombre: 'Tienda D' },
      }],
    })
    render(<Index auth={null} filtros={{ categoria: 'Foto y vídeo' }} onNavigate={vi.fn()} vista="/productos" />)

    expect(await screen.findByRole('heading', { name: 'Cámara' })).toBeTruthy()
    expect(productApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ cat: 'Foto y vídeo' }),
      { signal: expect.any(AbortSignal) },
    )
  })

  it('solicita y muestra los productos para el término recibido desde la barra', async () => {
    productApi.list.mockResolvedValueOnce({
      data: [
        {
          id: 103,
          titulo: 'Reloj inteligente',
          precio: 180000,
          descuento: 0,
          estado_producto: 'nuevo',
          categoria: { nombre: 'Relojes' },
          imagenes: [],
          vendedor: { nombre: 'Tienda C' },
        },
      ],
    })

    render(
      <Index
        auth={null}
        filtros={{ busqueda: 'reloj inteligente' }}
        onNavigate={vi.fn()}
        vista="/productos"
      />,
    )

    expect(await screen.findByRole('heading', { name: 'Reloj inteligente' })).toBeTruthy()
    expect(productApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ busqueda: 'reloj inteligente' }),
      { signal: expect.any(AbortSignal) },
    )
  })

  it('muestra la lista en caché al regresar al marketplace', async () => {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, staleTime: 60_000, gcTime: 60_000 },
      },
    })
    const props = {
      auth: null,
      filtros: {},
      onNavigate: vi.fn(),
      vista: '/productos',
    }

    const firstVisit = render(<Index {...props} />, { queryClient })
    expect(
      await screen.findByRole('heading', { name: 'Audífonos con descuento' }),
    ).toBeTruthy()
    firstVisit.unmount()

    render(<Index {...props} />, { queryClient })

    expect(
      screen.getByRole('heading', { name: 'Audífonos con descuento' }),
    ).toBeTruthy()
    expect(productApi.list).toHaveBeenCalledTimes(1)
    queryClient.clear()
  })

  it('mantiene productos visibles mientras revalida una lista caducada', () => {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, staleTime: 60_000, gcTime: 60_000 },
      },
    })
    const filters = {
      busqueda: '',
      cat: '',
      estado: 'todo',
      precio_max: undefined,
      precio_min: undefined,
      ciudad: '',
      marca: '',
      dias: undefined,
      sort: 'reciente',
      per_page: 50,
    }
    queryClient.setQueryData(
      queryKeys.products.list(filters),
      {
        data: [{
          id: 501,
          titulo: 'Producto conservado en caché',
          precio: 100000,
          descuento: 0,
          estado_producto: 'nuevo',
          categoria: { nombre: 'Audio' },
          imagenes: [],
          vendedor: { nombre: 'Tienda A' },
        }],
        meta: {},
      },
      { updatedAt: Date.now() - 61_000 },
    )
    productApi.list.mockImplementation(
      () => new Promise(() => {}),
    )

    render(
      <Index
        auth={null}
        filtros={{}}
        onNavigate={vi.fn()}
        vista="/productos"
      />,
      { queryClient },
    )

    expect(
      screen.getByRole('heading', { name: 'Producto conservado en caché' }),
    ).toBeTruthy()
    expect(productApi.list).toHaveBeenCalledTimes(1)
    queryClient.clear()
  })
})
