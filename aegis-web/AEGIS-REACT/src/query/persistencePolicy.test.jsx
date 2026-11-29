import { describe, expect, it, vi } from 'vitest'
import {
  CATEGORY_PERSISTENCE_MAX_AGE,
  filterPersistedClient,
  filterRestoredClient,
  PERSISTENCE_BUSTER,
  PRODUCT_LIST_PERSISTENCE_MAX_AGE,
  shouldPersistQuery,
} from './persistencePolicy'
import { createIndexedDbPersister } from './indexedDbPersister'

const now = Date.now()

function makeQuery({
  queryKey,
  type,
  dataVersion,
  maxAge,
  revalidateOnRestore,
  dataUpdatedAt = now - 1_000,
  privacy = 'public',
}) {
  return {
    queryKey,
    meta: {
      privacy,
      localPersistence: {
        scope: 'public',
        type,
        dataVersion,
        maxAge,
        revalidateOnRestore,
      },
    },
    state: {
      status: 'success',
      data: [{ id: 1 }],
      dataUpdatedAt,
      isInvalidated: false,
    },
  }
}

function categoriesQuery(overrides = {}) {
  return makeQuery({
    queryKey: ['categories', 'public'],
    type: 'categories',
    dataVersion: 'public-categories-v1',
    maxAge: CATEGORY_PERSISTENCE_MAX_AGE,
    revalidateOnRestore: false,
    ...overrides,
  })
}

function productsQuery(overrides = {}) {
  return makeQuery({
    queryKey: ['products', 'public', 'list', { sort: 'recent' }],
    type: 'products',
    dataVersion: 'public-product-list-v1',
    maxAge: PRODUCT_LIST_PERSISTENCE_MAX_AGE,
    revalidateOnRestore: true,
    ...overrides,
  })
}

function clientWith(queries, buster = PERSISTENCE_BUSTER) {
  return {
    timestamp: now,
    buster,
    clientState: { mutations: [], queries },
  }
}

describe('persistencia local selectiva', () => {
  it('solo permite categorías y listados públicos expresamente autorizados', () => {
    expect(shouldPersistQuery(categoriesQuery())).toBe(true)
    expect(shouldPersistQuery(productsQuery())).toBe(true)
    expect(
      shouldPersistQuery(
        productsQuery({
          queryKey: ['products', 'private', 'list', { sort: 'recent' }],
        }),
      ),
    ).toBe(false)
    expect(
      shouldPersistQuery(
        productsQuery({
          queryKey: ['products', 'public', 'detail', '42'],
        }),
      ),
    ).toBe(false)
    expect(
      shouldPersistQuery(
        productsQuery({
          queryKey: [
            'products',
            'public',
            'list',
            { busqueda: 'dato privado' },
          ],
        }),
      ),
    ).toBe(false)
    expect(
      shouldPersistQuery(
        productsQuery({
          queryKey: ['products', 'public', 'list', { ciudad: 'Popayán' }],
        }),
      ),
    ).toBe(false)
    expect(
      shouldPersistQuery(
        productsQuery({
          privacy: 'private',
        }),
      ),
    ).toBe(false)
  })

  it('descarta resultados expirados y obliga revalidar listados al restaurarlos', () => {
    const restored = filterRestoredClient(
      clientWith([
        categoriesQuery(),
        productsQuery(),
        productsQuery({
          queryKey: ['products', 'public', 'list', { sort: 'old' }],
          dataUpdatedAt: now - PRODUCT_LIST_PERSISTENCE_MAX_AGE - 1,
        }),
      ]),
      now,
    )

    expect(restored.clientState.queries).toHaveLength(2)
    expect(restored.clientState.queries[0].state.isInvalidated).toBe(false)
    expect(restored.clientState.queries[1].state.isInvalidated).toBe(true)
    expect(restored.clientState.mutations).toEqual([])
  })

  it('descarta una instantánea con versión incompatible', () => {
    expect(
      filterRestoredClient(clientWith([categoriesQuery()], 'old-version'), now),
    ).toBeUndefined()
    expect(
      filterRestoredClient({
        ...clientWith([categoriesQuery()]),
        clientState: { queries: null },
      }),
    ).toBeUndefined()
  })

  it('ignora registros de query corruptos sin descartar datos públicos válidos', () => {
    const restored = filterRestoredClient(
      clientWith([null, categoriesQuery()]),
      now,
    )

    expect(restored.clientState.queries).toHaveLength(1)
    expect(restored.clientState.queries[0].queryKey).toEqual([
      'categories',
      'public',
    ])
  })

  it('mantiene la fecha original del listado al escribir la caché', () => {
    const query = productsQuery()
    const persisted = filterPersistedClient(clientWith([query]), now)

    expect(persisted.clientState.queries[0].state.dataUpdatedAt).toBe(
      query.state.dataUpdatedAt,
    )
    expect(persisted.clientState.mutations).toEqual([])
  })

  it('sigue funcionando sin IndexedDB e informa el fallback una sola vez', async () => {
    const logger = { warn: vi.fn() }
    const persister = createIndexedDbPersister({
      indexedDbFactory: () => undefined,
      logger,
    })

    await expect(persister.restoreClient()).resolves.toBeUndefined()
    await persister.persistClient(clientWith([categoriesQuery()]))

    expect(logger.warn).toHaveBeenCalledTimes(1)
  })

  it('no bloquea el uso de caché en memoria si IndexedDB rechaza escrituras', async () => {
    const error = new DOMException('Storage is full.', 'QuotaExceededError')
    const store = {
      put: vi.fn(() => {
        throw error
      }),
    }
    const database = {
      transaction: () => ({
        objectStore: () => store,
      }),
    }
    const logger = { warn: vi.fn() }
    const persister = createIndexedDbPersister({
      databaseProvider: async () => database,
      logger,
    })

    await expect(
      persister.persistClient(clientWith([categoriesQuery()])),
    ).resolves.toBeUndefined()

    expect(logger.warn).toHaveBeenCalledOnce()
    expect(logger.warn.mock.calls[0][1]).toBe(error)
  })
})
