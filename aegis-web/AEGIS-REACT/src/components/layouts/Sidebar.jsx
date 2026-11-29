import { useState } from 'react'
import { useCategoriesQuery } from '../../query/queries'
import { navigateTo, route } from '../shared/presentation'

const IconSearch = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="11" cy="11" r="7" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
)

const IconHome = () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
)

const IconTrend = () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
        <polyline points="17 6 23 6 23 12" />
    </svg>
)

const IconCommunities = () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="9" cy="8" r="3" />
        <path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 3 4.6" />
    </svg>
)

export default function Sidebar({ busqueda, setBusqueda, orden, setOrden, temaActivo, marketplaceActivo, onSelectTema, onNavigate }) {
    const [masAbierto, setMasAbierto] = useState(false)
    const categoriesQuery = useCategoriesQuery()
    const categorias = categoriesQuery.data?.data || []
    const categoriaButton = (categoria) => (
        <button
            key={categoria.id}
            type="button"
            className={`foro-topic-link ${String(temaActivo) === String(categoria.id) ? 'active' : ''}`}
            aria-pressed={String(temaActivo) === String(categoria.id)}
            onClick={() => onSelectTema(String(categoria.id))}
        >
            {categoria.nombre}
        </button>
    )

    return (
        <aside className="foro-sidebar">
            <div className="foro-search">
                <input
                    type="text"
                    aria-label="Buscar conversación"
                    placeholder="Buscar Conversación"
                    value={busqueda}
                    onChange={(event) => setBusqueda(event.target.value)}
                />
                <span className="foro-search-icon"><IconSearch /></span>
            </div>

            <nav className="foro-side-nav">
                <button
                    type="button"
                    className={`foro-side-link ${!busqueda && !temaActivo && !marketplaceActivo ? 'active' : ''}`}
                    onClick={() => {
                        setBusqueda('')
                        onSelectTema(null, false)
                    }}
                >
                    <IconHome /> Principal
                </button>
                <button
                    type="button"
                    className={`foro-side-link ${orden === 'populares' ? 'active' : ''}`}
                    onClick={() => setOrden('populares')}
                >
                    <IconTrend /> Popular
                </button>
                <a
                    className="foro-side-link"
                    href={route('/comunidades')}
                    onClick={(event) => {
                        event.preventDefault()
                        navigateTo('/comunidades', onNavigate)
                    }}
                >
                    <IconCommunities /> Comunidades
                </a>
            </nav>

            <hr className="foro-side-divider" />

            <div className="foro-side-section-title">Temas</div>
            <div className="foro-side-nav">
                <button
                    type="button"
                    className={`foro-topic-link ${marketplaceActivo && !temaActivo ? 'active' : ''}`}
                    aria-pressed={Boolean(marketplaceActivo && !temaActivo)}
                    onClick={() => onSelectTema(null)}
                >
                    Todos
                </button>
                {categoriesQuery.isPending && <span className="foro-topic-status">Cargando categorías...</span>}
                {categoriesQuery.isError && <span className="foro-topic-status" role="alert">No se pudieron cargar las categorías.</span>}
                {categoriesQuery.isSuccess && categorias.length === 0 && <span className="foro-topic-status">No hay categorías disponibles.</span>}
                {categorias.slice(0, 3).map(categoriaButton)}
                {masAbierto && categorias.slice(3).map(categoriaButton)}
                {categorias.length > 3 && (
                    <button
                        type="button"
                        className="foro-topic-link foro-topic-toggle"
                        aria-expanded={masAbierto}
                        onClick={() => setMasAbierto(!masAbierto)}
                    >
                        {masAbierto ? 'Menos' : 'Más'} <span aria-hidden="true">{masAbierto ? '▴' : '▾'}</span>
                    </button>
                )}
            </div>

            <hr className="foro-side-divider" />

            <div className="foro-side-nav">
                <button type="button" className="foro-info-link" disabled title="Contenido próximamente">
                    Reglas del foro
                </button>
                <button type="button" className="foro-info-link" disabled title="Contenido próximamente">
                    Política Privacidad
                </button>
                <button type="button" className="foro-info-link" disabled title="Contenido próximamente">
                    Terminos y Condiciones
                </button>
                <button type="button" className="foro-info-link" disabled title="Contenido próximamente">
                    Ayuda
                </button>
            </div>
        </aside>
    )
}
