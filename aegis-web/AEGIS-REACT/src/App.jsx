import './App.css'
import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import {
  HashRouter,
  Routes,
  Route,
  useNavigate,
  useLocation,
  useNavigationType,
  useSearchParams,
  Navigate,
} from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { useAuth } from './auth/useAuth'
import Home from './components/home/views/Home'
const Foro = lazy(() => import('./components/foro/views/Foro'))
const Publicacion = lazy(() => import('./components/foro/views/Publicacion'))
const ProductosIndex = lazy(() => import('./components/productos/views/Index'))
const PublicarProducto = lazy(() => import('./components/productos/views/PublicarProducto'))
const DetalleProducto = lazy(() => import('./components/productos/views/Detalle'))
const MisProductos = lazy(() => import('./components/productos/views/MisProductos'))
const Perfil = lazy(() => import('./components/perfil/views/Perfil'))
const EditarPerfil = lazy(() => import('./components/perfil/views/Editar'))
const Login = lazy(() => import('./components/auth/views/Login'))
const Register = lazy(() => import('./components/auth/views/Register'))
const ForgotPassword = lazy(() => import('./components/auth/views/ForgotPassword'))
const ResetPassword = lazy(() => import('./components/auth/views/ResetPassword'))
const VerifyEmail = lazy(() => import('./components/auth/views/VerifyEmail'))
const EmailVerified = lazy(() => import('./components/auth/views/EmailVerified'))
const AccountSecurity = lazy(() => import('./components/auth/views/AccountSecurity'))
const PuntosFisicos = lazy(() => import('./components/puntosFisicos/views/Index'))
const Mensajes = lazy(() => import('./components/mensajes/views/Mensajes'))
const Encuentros = lazy(() => import('./components/puntosFisicos/views/Encuentros'))
const Admin = lazy(() => import('./components/admin/views/Dashboard'))
const AdminReportes = lazy(() => import('./components/admin/views/Reportes'))
const AdminUsuarios = lazy(() => import('./components/admin/views/Usuarios'))
const AdminEdicionUsuarios = lazy(() => import('./components/admin/views/EdicionUsuarios'))
const AdminAuditoria = lazy(() => import('./components/admin/views/Auditoria'))
const AdminConfiguracion = lazy(() => import('./components/admin/views/Configuracion'))
const Plantilla = lazy(() => import('./components/shared/Plantilla'))
const Styleguide = import.meta.env.DEV
  ? lazy(() => import('./components/shared/ui/Styleguide'))
  : null
import { NotFoundPage } from './components/shared/ApiState'
import PageFrame from './components/shared/PageFrame'
import { AccessRestrictedState } from './components/shared/ui'
import { ErrorBoundary } from './components/shared/ui'
import { ThemeProvider } from './theme/ThemeProvider'
import { queryClient } from './query/queryClient'
import { persistenceOptions } from './query/indexedDbPersister'
const Comunidades = lazy(() => import('./components/comunidades/views/Comunidades'))
const Tiendas = lazy(() => import('./components/tiendas/views/Tiendas'))
const DetalleTienda = lazy(() => import('./components/tiendas/views/DetalleTienda'))
const MiTienda = lazy(() => import('./components/tiendas/views/MiTienda'))
const Negociacion = lazy(() => import('./components/negociacion/views/Negociacion'))
const Notificaciones = lazy(() => import('./components/notificaciones/views/Notificaciones'))
const Busqueda = lazy(() => import('./components/busqueda/views/Busqueda'))
const Ajustes = lazy(() => import('./components/ajustes/views/Ajustes'))
const MisReportes = lazy(() => import('./components/notificaciones/views/MisReportes'))
const DatosPersonales = lazy(() => import('./components/ajustes/views/DatosPersonales'))
import './design-system/design-system.css'

function RouteLoadingFallback() {
  return (
    <main className="route-loading" role="status" aria-live="polite">
      <div className="route-loading__bar" aria-hidden="true" />
      Cargando contenido…
    </main>
  )
}

function RouteScrollRestoration() {
  const location = useLocation()
  const navigationType = useNavigationType()
  const positions = useRef(new Map())
  const previousLocation = useRef(location)

  useLayoutEffect(() => {
    positions.current.set(previousLocation.current.key, window.scrollY)
    if (navigationType === 'POP') {
      window.scrollTo(0, positions.current.get(location.key) || 0)
    } else {
      window.scrollTo(0, 0)
    }
    previousLocation.current = location
  }, [location, navigationType])

  return null
}

function Vista({ Componente }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const [navegacion, setNavegacion] = useState(0)
  const session = useAuth()

  const onNavigate = (to, state) => {
    const actual = location.pathname + location.search
    if (to === actual) {
      setNavegacion((n) => n + 1)
    } else {
      navigate(to, state ? { state } : undefined)
    }
    window.scrollTo(0, 0)
  }

  const id = searchParams.get('id') || undefined

  const filtros = {
    busqueda: searchParams.get('buscar') || '',
    categoria: searchParams.get('categoria') || '',
    filtro: searchParams.get('filtro') || '',
    estado: searchParams.get('estado') || '',
    precio_min: searchParams.get('precio_min') || '',
    precio_max: searchParams.get('precio_max') || '',
    ciudad: searchParams.get('ciudad') || '',
    marca: searchParams.get('marca') || '',
    dias: searchParams.get('dias') || '',
    periodo: searchParams.get('periodo') || '',
    sort: searchParams.get('sort') || '',
    tab: searchParams.get('tab') || '',
    tema: searchParams.get('tema') || '',
    page: searchParams.get('page') || '',
    conversation: searchParams.get('conversation') || '',
    navegacion: navegacion,
  }

  const origen = searchParams.get('origen') || location.pathname || '/'
  const auth = {
    isAuthenticated: session.isAuthenticated,
    isAdmin: session.user?.rol === 'admin',
    isOwner: session.user?.rol === 'owner',
    isSuspended: session.user?.estado && session.user.estado !== 'activo',
    capabilities: session.user?.capabilities || {},
    user: session.user,
    token: session.token,
  }
  const requiereSesion = [
    '/productos/crear',
    '/productos/mis-productos',
    '/perfil',
    '/perfil/editar',
    '/mi-tienda',
    '/mensajes',
    '/configurar-encuentro',
    '/admin',
    '/admin/reportes',
    '/admin/usuarios',
    '/admin/edicion-usuarios',
    '/admin/auditoria',
    '/admin/configuracion',
    '/mis-reportes',
    '/datos-personales',
  ].includes(location.pathname)

  if (requiereSesion && session.loading) {
    return (
      <PageFrame title="AEGIS | Verificando sesión" auth={auth} onNavigate={onNavigate}>
        <main className="auth-loading" aria-live="polite">
          Verificando sesión...
        </main>
      </PageFrame>
    )
  }
  if (requiereSesion && session.token && session.error) {
    return (
      <PageFrame title="AEGIS | Error de sesión" auth={auth} onNavigate={onNavigate}>
        <main className="auth-loading" role="alert">
          <p>No se pudo verificar tu sesión: {session.error}</p>
          <button type="button" onClick={session.retrySession}>
            Reintentar
          </button>
        </main>
      </PageFrame>
    )
  }
  if (requiereSesion && !session.isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  if (session.isAuthenticated && session.user?.estado !== 'activo') {
    return (
      <PageFrame title="AEGIS | Acceso restringido" auth={auth} onNavigate={onNavigate}>
        <main>
          <AccessRestrictedState
            message="Cuenta suspendida: no puedes realizar operaciones ni acceder a funciones protegidas."
          />
        </main>
      </PageFrame>
    )
  }
  if (
    location.pathname.startsWith('/admin')
    && session.isAuthenticated
    && session.user?.rol !== 'admin'
  ) {
    return (
      <PageFrame title="AEGIS | Acceso restringido" auth={auth} onNavigate={onNavigate}>
        <main>
          <AccessRestrictedState
            message="Esta sección requiere permisos de administración."
          />
        </main>
      </PageFrame>
    )
  }

  return (
    <Componente
      key={location.pathname === '/mensajes'
        ? `messages-${session.user?.id || 'anonymous'}`
        : undefined}
      auth={auth}
      onNavigate={onNavigate}
      origen={origen}
      filtros={filtros}
      id={id}
      vista={location.pathname}
      message={location.state && location.state.message}
      success={location.state && location.state.message}
      returnTo={location.state && location.state.from}
    />
  )
}

function App() {
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={persistenceOptions}
    >
      <ErrorBoundary>
        <ThemeProvider>
          <AuthProvider>
            <HashRouter>
            <RouteScrollRestoration />
            <Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
              <Route path="/" element={<Vista Componente={Home} />} />
              <Route path="/home" element={<Vista Componente={Home} />} />
              <Route path="/foro" element={<Vista Componente={Foro} />} />
              <Route path="/comunidades" element={<Vista Componente={Comunidades} />} />
              <Route path="/tiendas" element={<Vista Componente={Tiendas} />} />
              <Route path="/tienda" element={<Vista Componente={DetalleTienda} />} />
              <Route path="/mi-tienda" element={<Vista Componente={MiTienda} />} />
              <Route path="/negociacion" element={<Vista Componente={Negociacion} />} />
              <Route path="/notificaciones" element={<Vista Componente={Notificaciones} />} />
              <Route path="/busqueda" element={<Vista Componente={Busqueda} />} />
              <Route path="/ajustes" element={<Vista Componente={Ajustes} />} />
              <Route path="/mis-reportes" element={<Vista Componente={MisReportes} />} />
              <Route path="/datos-personales" element={<Vista Componente={DatosPersonales} />} />
              <Route
                path="/publicacion"
                element={<Vista Componente={Publicacion} />}
              />
              <Route
                path="/productos"
                element={<Vista Componente={ProductosIndex} />}
              />
              <Route
                path="/novedades"
                element={<Vista Componente={ProductosIndex} />}
              />
              <Route
                path="/productos/crear"
                element={<Vista Componente={PublicarProducto} />}
              />
              <Route
                path="/productos/detalle"
                element={<Vista Componente={DetalleProducto} />}
              />
              <Route
                path="/productos/mis-productos"
                element={<Vista Componente={MisProductos} />}
              />
              <Route path="/perfil" element={<Vista Componente={Perfil} />} />
              <Route
                path="/perfil/editar"
                element={<Vista Componente={EditarPerfil} />}
              />
              <Route
                path="/vendedor"
                element={
                  <main role="alert" className="route-loading">
                    Esta vista requiere un identificador real de perfil. Usa el perfil público del anuncio.
                  </main>
                }
              />
              <Route
                path="/puntos-fisicos"
                element={<Vista Componente={PuntosFisicos} />}
              />
              <Route
                path="/mensajes"
                element={<Vista Componente={Mensajes} />}
              />
              <Route
                path="/configurar-encuentro"
                element={<Vista Componente={Encuentros} />}
              />
              <Route path="/admin" element={<Vista Componente={Admin} />} />
              <Route path="/admin/reportes" element={<Vista Componente={AdminReportes} />} />
              <Route path="/admin/usuarios" element={<Vista Componente={AdminUsuarios} />} />
              <Route path="/admin/edicion-usuarios" element={<Vista Componente={AdminEdicionUsuarios} />} />
              <Route path="/admin/auditoria" element={<Vista Componente={AdminAuditoria} />} />
              <Route path="/admin/configuracion" element={<Vista Componente={AdminConfiguracion} />} />
              <Route path="/login" element={<Vista Componente={Login} />} />
              <Route
                path="/forgot-password"
                element={<Vista Componente={ForgotPassword} />}
              />
              <Route
                path="/reset-password"
                element={<Vista Componente={ResetPassword} />}
              />
              <Route
                path="/verify-email"
                element={<Vista Componente={VerifyEmail} />}
              />
              <Route
                path="/email-verified"
                element={<Vista Componente={EmailVerified} />}
              />
              <Route
                path="/seguridad"
                element={<Vista Componente={AccountSecurity} />}
              />
              <Route
                path="/register"
                element={<Vista Componente={Register} />}
              />
              <Route
                path="/plantilla"
                element={<Vista Componente={Plantilla} />}
              />
              {import.meta.env.DEV && (
                <Route path="/styleguide" element={<Styleguide />} />
              )}
              <Route path="*" element={<Vista Componente={NotFoundPage} />} />
            </Routes>
            </Suspense>
            </HashRouter>
          </AuthProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </PersistQueryClientProvider>
  )
}

export default App
