import { useCallback, useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError, authApi } from '../services/api'
import {
  clearPrivateQueryCache,
  setActiveQueryUser,
} from '../query/queryClient'
import { AuthContext } from './AuthContext'

const TOKEN_KEY = 'aegis.web.token.v1'
const LEGACY_KEYS = [
  'aegisToken',
  'aegisUser',
  'perfilAegis',
  'camposPerfilAegis',
  'ajustesPerfilAegis',
]
const STORAGE_WARNING =
  'El navegador no pudo guardar la sesión de forma temporal. Mantén esta pestaña abierta.'
const LEGACY_STORAGE_WARNING =
  'No se pudo borrar información local anterior en este navegador.'

function isStorageError(error) {
  return ['SecurityError', 'QuotaExceededError'].includes(error?.name)
}

function removeLegacyBrowserData() {
  try {
    LEGACY_KEYS.forEach((key) => window.localStorage.removeItem(key))
    return ''
  } catch (error) {
    if (!isStorageError(error)) throw error
    return LEGACY_STORAGE_WARNING
  }
}

function readInitialState() {
  let token = null
  let storageWarning = ''

  try {
    token = window.sessionStorage.getItem(TOKEN_KEY)
  } catch (error) {
    if (!isStorageError(error)) throw error
    storageWarning = STORAGE_WARNING
  }

  storageWarning = removeLegacyBrowserData() || storageWarning

  return { token, storageWarning }
}

function removeStoredToken() {
  try {
    window.sessionStorage.removeItem(TOKEN_KEY)
    return ''
  } catch (error) {
    if (!isStorageError(error)) throw error
    return STORAGE_WARNING
  }
}

export function AuthProvider({ children }) {
  const queryClient = useQueryClient()
  const [initialState] = useState(readInitialState)
  const [token, setToken] = useState(initialState.token)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(Boolean(initialState.token))
  const [error, setError] = useState('')
  const [storageWarning, setStorageWarning] = useState(
    initialState.storageWarning,
  )
  const [refreshVersion, setRefreshVersion] = useState(0)

  const saveSession = useCallback((session) => {
<<<<<<< HEAD
    const accountChanged =
      String(user?.id ?? '') !== String(session.usuario?.id ?? '')
    if (token !== session.token || accountChanged) {
      clearPrivateQueryCache(queryClient)
    }
    setActiveQueryUser(session.usuario?.id)
    let warning = accountChanged ? removeLegacyBrowserData() : ''
=======
    if (
      token !== session.token ||
      String(user?.id) !== String(session.usuario?.id)
    ) {
      clearPrivateQueryCache(queryClient)
    }
    setActiveQueryUser(session.usuario?.id)
    let warning = ''
>>>>>>> 439bfe24a7fb17073786886262aa5b110a5bd413
    try {
      window.sessionStorage.setItem(TOKEN_KEY, session.token)
    } catch (storageError) {
      if (!isStorageError(storageError)) throw storageError
      warning = [warning, STORAGE_WARNING].filter(Boolean).join(' ')
    }

    setToken(session.token)
    setUser(session.usuario)
    setError('')
    setStorageWarning(warning)
  }, [queryClient, token, user?.id])

  const clearSession = useCallback(() => {
    setActiveQueryUser(null)
    clearPrivateQueryCache(queryClient)
<<<<<<< HEAD
    setStorageWarning(
      [removeLegacyBrowserData(), removeStoredToken()].filter(Boolean).join(' '),
    )
=======
    setStorageWarning(removeStoredToken())
>>>>>>> 439bfe24a7fb17073786886262aa5b110a5bd413
    setToken(null)
    setUser(null)
    setLoading(false)
    setError('')
  }, [queryClient])

  useEffect(() => {
    if (!token) return undefined

    let active = true
    authApi
      .me(token)
      .then(({ usuario }) => {
        if (active) {
          setActiveQueryUser(usuario.id)
          setUser(usuario)
        }
      })
      .catch((requestError) => {
        if (!active) return
        if (requestError instanceof ApiError && requestError.status === 401) {
          setActiveQueryUser(null)
          clearPrivateQueryCache(queryClient)
          setStorageWarning(removeStoredToken())
          setToken(null)
          setUser(null)
        } else {
          setActiveQueryUser(null)
          setUser(null)
          setError(requestError.message)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [token, refreshVersion, queryClient])

  const login = useCallback(
    async (credentials) => {
      const session = await authApi.login(credentials)
      saveSession(session)
      return session.usuario
    },
    [saveSession],
  )

  const register = useCallback((details) => authApi.register(details), [])

  const logout = useCallback(async () => {
    const currentToken = token
    clearSession()
    if (currentToken) {
      try {
        await authApi.logout(currentToken)
      } catch (requestError) {
        setError(
          `La sesión se cerró en esta pestaña, pero el servidor no confirmó el cierre: ${requestError.message}`,
        )
        throw requestError
      }
    }
  }, [clearSession, token])

  const retrySession = useCallback(() => {
    if (!token) return
    setLoading(true)
    setRefreshVersion((version) => version + 1)
  }, [token])

  const value = useMemo(
    () => ({
      token,
      user,
      loading,
      error,
      storageWarning,
      isAuthenticated: Boolean(token && user),
      login,
      register,
      logout,
      clearSession,
      retrySession,
    }),
    [
      token,
      user,
      loading,
      error,
      storageWarning,
      login,
      register,
      logout,
      clearSession,
      retrySession,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
