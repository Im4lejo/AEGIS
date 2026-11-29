import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { renderWithQueryClient as render } from '../../test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { productApi } from '../../services/api'
import Sidebar from './Sidebar'

vi.mock('../../services/api', () => ({
  productApi: { categories: vi.fn() },
}))

afterEach(cleanup)
beforeEach(() => {
  vi.clearAllMocks()
  productApi.categories.mockResolvedValue({ data: [] })
})

describe('navegación contextual del foro', () => {
  it('muestra Comunidades bajo Popular con el mismo estilo y navega a la página', () => {
    const onNavigate = vi.fn()
    const { container } = render(
      <Sidebar
        busqueda=""
        onNavigate={onNavigate}
        orden="populares"
        setBusqueda={vi.fn()}
        setOrden={vi.fn()}
      />,
    )
    const nav = container.querySelector('.foro-side-nav')
    const links = nav.querySelectorAll('.foro-side-link')

    expect([...links].map((link) => link.textContent.trim())).toEqual([
      'Principal',
      'Popular',
      'Comunidades',
    ])
    expect(links[2].classList.contains('foro-side-link')).toBe(true)

    fireEvent.click(within(nav).getByRole('link', { name: 'Comunidades' }))
    expect(onNavigate).toHaveBeenCalledWith('/comunidades')
  })

  it('carga las categorías y permite seleccionar las que aparecen en Más', async () => {
    productApi.categories.mockResolvedValue({
      data: [
        { id: 1, nombre: 'Audio' },
        { id: 2, nombre: 'Celulares' },
        { id: 3, nombre: 'Computadores' },
        { id: 4, nombre: 'Foto y vídeo' },
        { id: 5, nombre: 'Televisores' },
      ],
    })
    const onSelectTema = vi.fn()
    render(<Sidebar busqueda="" setBusqueda={vi.fn()} orden="recientes" setOrden={vi.fn()} temaActivo="1" onSelectTema={onSelectTema} />)

    const audio = await screen.findByRole('button', { name: 'Audio' })
    expect(audio.getAttribute('aria-pressed')).toBe('true')
    expect(screen.queryByRole('button', { name: 'Foto y vídeo' })).toBeNull()
    const toggle = screen.getByRole('button', { name: 'Más' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(toggle)
    expect(screen.getByRole('button', { name: 'Menos' }).getAttribute('aria-expanded')).toBe('true')
    const foto = screen.getByRole('button', { name: 'Foto y vídeo' })
    expect(screen.getByRole('button', { name: 'Televisores' })).toBeTruthy()
    const topicButtons = foto.parentElement.querySelectorAll('button')
    expect(topicButtons[topicButtons.length - 1].textContent).toContain('Menos')
    fireEvent.click(foto)
    expect(onSelectTema).toHaveBeenCalledWith('4')
    fireEvent.click(screen.getByRole('button', { name: 'Todos' }))
    expect(onSelectTema).toHaveBeenCalledWith(null)
    fireEvent.click(screen.getByRole('button', { name: 'Menos' }))
    expect(screen.queryByRole('button', { name: 'Foto y vídeo' })).toBeNull()
  })

  it('informa si la consulta de categorías falla', async () => {
    productApi.categories.mockRejectedValue(new Error('Error de conexión'))
    render(<Sidebar busqueda="" setBusqueda={vi.fn()} orden="recientes" setOrden={vi.fn()} />)
    expect((await screen.findByRole('alert')).textContent).toContain('No se pudieron cargar las categorías')
    expect(screen.queryByRole('button', { name: 'Celulares' })).toBeNull()
  })

  it('informa cuando no hay categorías', async () => {
    render(<Sidebar busqueda="" setBusqueda={vi.fn()} orden="recientes" setOrden={vi.fn()} />)
    expect(await screen.findByText('No hay categorías disponibles.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Más' })).toBeNull()
  })
})
