import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { messageApi, savedApi } from '../services/api'
import {
  clearPrivateQueryCache,
  setActiveQueryUser,
} from './queryClient'
import { queryKeys } from './queryKeys'
import {
  useSaveProductMutation,
  useSendMessageMutation,
} from './mutations'

vi.mock('../services/api', () => ({
  forumApi: {},
  notificationApi: {},
  productApi: {},
  messageApi: { send: vi.fn() },
  savedApi: { save: vi.fn(), unsave: vi.fn() },
}))

afterEach(() => {
  setActiveQueryUser(null)
  vi.clearAllMocks()
})

describe('favorite mutation', () => {
  it('updates the cached icon state immediately and restores it when save fails', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const stateKey = queryKeys.favorites.productState(7, 42)
    setActiveQueryUser(7)
    client.setQueryData(stateKey, false)
    let rejectSave
    savedApi.save.mockImplementation(
      () => new Promise((_resolve, reject) => { rejectSave = reject }),
    )
    const wrapper = ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(
      () => useSaveProductMutation(7, 'token', 42),
      { wrapper },
    )
    let mutation

    await act(async () => {
      mutation = result.current.mutateAsync({ producto_id: 42 })
    })
    await waitFor(() => expect(client.getQueryData(stateKey)).toBe(true))

    await act(async () => {
      rejectSave(new Error('No se pudo guardar'))
      await expect(mutation).rejects.toThrow('No se pudo guardar')
    })

    expect(client.getQueryData(stateKey)).toBe(false)
    client.clear()
  })

  it('removes a saved product optimistically and restores it on failure', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const stateKey = queryKeys.favorites.productState(7, 42)
    setActiveQueryUser(7)
    client.setQueryData(stateKey, true)
    let rejectUnsave
    savedApi.unsave.mockImplementation(
      () => new Promise((_resolve, reject) => { rejectUnsave = reject }),
    )
    const wrapper = ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(
      () => useSaveProductMutation(7, 'token', 42),
      { wrapper },
    )
    let mutation

    await act(async () => {
      mutation = result.current.mutateAsync({
        saved: true,
        recurso_tipo: 'producto',
        recurso_id: 42,
      })
    })
    await waitFor(() => expect(client.getQueryData(stateKey)).toBe(false))
    expect(savedApi.unsave).toHaveBeenCalledWith(
      { recurso_tipo: 'producto', recurso_id: 42 },
      'token',
    )

    await act(async () => {
      rejectUnsave(new Error('No se pudo retirar'))
      await expect(mutation).rejects.toThrow('No se pudo retirar')
    })

    expect(client.getQueryData(stateKey)).toBe(true)
    client.clear()
  })

  it('does not repopulate private messages when a send resolves after logout', async () => {
    const client = new QueryClient()
    const conversationKey = queryKeys.messages.conversation(
      7,
      42,
      { per_page: 30 },
    )
    setActiveQueryUser(7)
    client.setQueryData(conversationKey, {
      pages: [{ data: [{ id: 1 }] }],
      pageParams: [null],
    })
    let resolveSend
    messageApi.send.mockImplementation(
      () => new Promise((resolve) => { resolveSend = resolve }),
    )
    const wrapper = ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(
      () => useSendMessageMutation(7, 42, 'token'),
      { wrapper },
    )
    let mutation

    await act(async () => {
      mutation = result.current.mutateAsync({ contenido: 'Hola' })
    })
    await waitFor(() => expect(messageApi.send).toHaveBeenCalled())
    await clearPrivateQueryCache(client)
    setActiveQueryUser(null)

    await act(async () => {
      resolveSend({ data: { id: 2, contenido: 'Hola' } })
      await mutation
    })

    expect(client.getQueryData(conversationKey)).toBeUndefined()
    client.clear()
  })
})
