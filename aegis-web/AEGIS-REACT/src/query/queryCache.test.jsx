import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { clearPrivateQueryCache, queryClient } from './queryClient'
import { queryKeys } from './queryKeys'

describe('query keys and private cache', () => {
  it('normalizes equivalent product filters', () => {
    expect(
      queryKeys.products.list({ sort: ' reciente ', categoria: 'audio' }),
    ).toEqual(
      queryKeys.products.list({ categoria: 'audio', sort: 'reciente' }),
    )
  })

  it('isolates private data by user and clears it without removing public data', async () => {
    const client = new QueryClient()
    const publicKey = queryKeys.products.list({ sort: 'reciente' })
    const firstUserKey = queryKeys.messages.inbox(12)
    const secondUserKey = queryKeys.messages.inbox(13)
    client.setQueryData(publicKey, ['public'])
    client.setQueryData(firstUserKey, ['first user'])
    client.setQueryData(secondUserKey, ['second user'])

    await clearPrivateQueryCache(client)

    expect(client.getQueryData(publicKey)).toEqual(['public'])
    expect(client.getQueryData(firstUserKey)).toBeUndefined()
    expect(client.getQueryData(secondUserKey)).toBeUndefined()
    client.clear()
  })

  it('does not retry requests when the network is unavailable', () => {
    const retry = queryClient.getDefaultOptions().queries.retry
    expect(retry(0, { name: 'ApiError', status: 0 })).toBe(false)
    expect(retry(0, { status: 500 })).toBe(true)
  })
})
