import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithQueryClient as render } from '../../../test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Foro from './Foro'
import { forumApi, productApi, videoApi } from '../../../services/api'

vi.mock('../../../auth/useAuth', () => ({
  useAuth: () => ({ token: null }),
}))

vi.mock('../../../services/api', () => ({
  forumApi: { list: vi.fn(), create: vi.fn() },
  productApi: { categories: vi.fn() },
  savedApi: { report: vi.fn() },
  videoApi: { capabilities: vi.fn() },
}))

vi.mock('../../layouts/Header', () => ({ default: () => null }))
vi.mock('../../layouts/WorkspaceChrome', () => ({
  default: ({ children }) => children,
}))
vi.mock('../../layouts/Footer', () => ({ default: () => null }))

afterEach(cleanup)

beforeEach(() => {
  vi.clearAllMocks()
  forumApi.list.mockResolvedValue({ data: [], meta: {} })
  productApi.categories.mockResolvedValue({ data: [{ id: 4, nombre: 'Componentes' }, { id: 7, nombre: 'Celulares' }] })
  videoApi.capabilities.mockResolvedValue({ vod: false, live: false })
  window.history.replaceState(null, '', '#/foro')
})

describe('temas del foro', () => {
  it('selecciona Marketplace y solicita publicaciones del tema, sin salir del foro', async () => {
    const onNavigate = vi.fn()
    render(<Foro auth={null} onNavigate={onNavigate} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Celulares' }))
    await waitFor(() => expect(forumApi.list).toHaveBeenCalledWith(
      'marketplace', null, 20, { signal: expect.any(AbortSignal) }, '7',
    ))
    expect(screen.getByRole('button', { name: 'Marketplace' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('button', { name: 'Celulares' }).getAttribute('aria-pressed')).toBe('true')
    expect(window.location.hash).toContain('tema=7')
    expect(onNavigate).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Recientes' }))
    await waitFor(() => expect(forumApi.list).toHaveBeenCalledWith(
      'recientes', null, 20, { signal: expect.any(AbortSignal) }, undefined,
    ))
    expect(window.location.hash).not.toContain('tema=')
  })

  it('guarda el tema seleccionado al crear una publicación', async () => {
    forumApi.create.mockResolvedValue({ data: { id: 42, titulo: 'Consulta', contenido: 'Consulta' } })
    render(<Foro auth={{ isAuthenticated: true, user: { username: 'test' } }} onNavigate={vi.fn()} />)
    const tema = await screen.findByRole('combobox', { name: 'Temas' })
    fireEvent.change(tema, { target: { value: '4' } })
    fireEvent.focus(screen.getByRole('textbox', { name: 'Crear publicación' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Título de la publicación' }), { target: { value: 'Consulta' } })
    fireEvent.click(screen.getByRole('button', { name: 'Publicar' }))
    await waitFor(() => expect(forumApi.create).toHaveBeenCalledWith(
      expect.objectContaining({ etiquetas: ['categoria:4'] }), null,
    ))
    await waitFor(() => expect(tema.value).toBe(''))
  })

  it('mantiene el tema al cargar más y cambia los resultados al seleccionar otra categoría', async () => {
    const post = (id, titulo) => ({ id, titulo, contenido: `Detalles de ${titulo}`, usuario: { nombre: 'Autor' } })
    forumApi.list.mockImplementation(async (tab, cursor, _size, _options, category) => {
      if (category === '7') {
        return cursor
          ? { data: [post(2, 'Teléfono adicional')], meta: {} }
          : { data: [post(1, 'Teléfono')], meta: { next_cursor: 'pagina-2' } }
      }
      if (category === '4') return { data: [post(3, 'Tarjeta gráfica')], meta: {} }
      return { data: [], meta: {} }
    })
    render(<Foro auth={null} onNavigate={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Celulares' }))
    expect(await screen.findByText('Teléfono')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cargar más' }))
    expect(await screen.findByText('Teléfono adicional')).toBeTruthy()
    expect(forumApi.list).toHaveBeenCalledWith(
      'marketplace', 'pagina-2', 20, { signal: expect.any(AbortSignal) }, '7',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Componentes' }))
    expect(await screen.findByText('Tarjeta gráfica')).toBeTruthy()
    expect(screen.queryByText('Teléfono')).toBeNull()
  })

  it('restaura el tema y la pestaña Marketplace desde los filtros de la URL', async () => {
    render(<Foro auth={null} onNavigate={vi.fn()} filtros={{ tab: 'marketplace', tema: '7' }} />)
    await waitFor(() => expect(forumApi.list).toHaveBeenCalledWith(
      'marketplace', null, 20, { signal: expect.any(AbortSignal) }, '7',
    ))
    expect((await screen.findByRole('button', { name: 'Celulares' })).getAttribute('aria-pressed')).toBe('true')
  })

  it('Todos abre Marketplace y elimina el filtro de categoría seleccionado', async () => {
    forumApi.list.mockImplementation(async (tab, _cursor, _size, _options, category) => ({
      data: tab === 'marketplace' && !category
        ? [{ id: 8, titulo: 'Publicación de otra categoría', contenido: 'Detalles', usuario: { nombre: 'Autor' } }]
        : [],
      meta: {},
    }))
    render(<Foro auth={null} onNavigate={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Celulares' }))
    await waitFor(() => expect(forumApi.list).toHaveBeenCalledWith(
      'marketplace', null, 20, { signal: expect.any(AbortSignal) }, '7',
    ))
    fireEvent.click(screen.getByRole('button', { name: 'Todos' }))
    await waitFor(() => expect(forumApi.list).toHaveBeenCalledWith(
      'marketplace', null, 20, { signal: expect.any(AbortSignal) }, undefined,
    ))
    expect(await screen.findByText('Publicación de otra categoría')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Todos' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'Celulares' }).getAttribute('aria-pressed')).toBe('false')
    expect(window.location.hash).not.toContain('tema=')
  })

  it('Todos abre Marketplace desde otra pestaña incluso sin tema previo', async () => {
    render(<Foro auth={null} onNavigate={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Todos' }))
    await waitFor(() => expect(forumApi.list).toHaveBeenCalledWith(
      'marketplace', null, 20, { signal: expect.any(AbortSignal) }, undefined,
    ))
    expect(screen.getByRole('button', { name: 'Marketplace' }).getAttribute('aria-current')).toBe('page')
  })
})

describe('banners del foro', () => {
  it('lleva cada banner al Marketplace', async () => {
    const onNavigate = vi.fn()
    render(<Foro auth={null} onNavigate={onNavigate} />)

    const banners = await screen.findAllByRole('link', {
      name: 'OFERTAS INCREÍBLES HASTA -50% DTO.',
    })
    expect(banners).toHaveLength(2)
    expect(banners[0].getAttribute('href')).toBe('#/productos')

    fireEvent.click(banners[0])
    expect(onNavigate).toHaveBeenCalledWith('/productos')
  })
})
