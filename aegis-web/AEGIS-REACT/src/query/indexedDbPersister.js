import {
  filterPersistedClient,
  filterRestoredClient,
  PERSISTENCE_BUSTER,
  PERSISTENCE_MAX_AGE,
  PERSISTENCE_SCHEMA_VERSION,
  shouldPersistQuery,
} from './persistencePolicy'

const DATABASE_NAME = 'aegis-web-browser-state'
const CACHE_STORE = 'entries'
const METADATA_STORE = 'metadata'
const PREFERENCES_STORE = 'preferences'
const CACHE_ENTRY_KEY = 'public-query-cache'
const SCHEMA_METADATA_KEY = 'schema'

function openDatabase(indexedDbFactory) {
  return new Promise((resolve, reject) => {
    let indexedDb
    try {
      indexedDb = indexedDbFactory()
      if (!indexedDb) throw new Error('IndexedDB is unavailable.')
    } catch (error) {
      reject(error)
      return
    }

    let request
    try {
      request = indexedDb.open(DATABASE_NAME, PERSISTENCE_SCHEMA_VERSION)
    } catch (error) {
      reject(error)
      return
    }

    let settled = false
    request.onupgradeneeded = (event) => {
      const database = request.result
      const transaction = request.transaction
      if (!database.objectStoreNames.contains(METADATA_STORE)) {
        database.createObjectStore(METADATA_STORE, { keyPath: 'key' })
      }
      if (!database.objectStoreNames.contains(CACHE_STORE)) {
        database.createObjectStore(CACHE_STORE, { keyPath: 'key' })
      }
      if (!database.objectStoreNames.contains(PREFERENCES_STORE)) {
        database.createObjectStore(PREFERENCES_STORE, { keyPath: 'key' })
      }
      if (event.oldVersion > 0) {
        transaction.objectStore(CACHE_STORE).clear()
        transaction.objectStore(PREFERENCES_STORE).clear()
      }
      transaction.objectStore(METADATA_STORE).put({
        key: SCHEMA_METADATA_KEY,
        schemaVersion: PERSISTENCE_SCHEMA_VERSION,
        updatedAt: Date.now(),
      })
    }
    request.onerror = () => {
      if (settled) return
      settled = true
      reject(request.error || new Error('Could not open IndexedDB.'))
    }
    request.onblocked = () => {
      if (settled) return
      settled = true
      reject(new Error('Opening the AEGIS local cache was blocked.'))
    }
    request.onsuccess = () => {
      if (settled) {
        request.result.close()
        return
      }
      settled = true
      resolve(request.result)
    }
  })
}

function readStoredCache(database) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      [METADATA_STORE, CACHE_STORE],
      'readonly',
    )
    let metadata
    let entry
    transaction.objectStore(METADATA_STORE).get(SCHEMA_METADATA_KEY).onsuccess =
      (event) => {
        metadata = event.target.result
      }
    transaction.objectStore(CACHE_STORE).get(CACHE_ENTRY_KEY).onsuccess = (
      event,
    ) => {
      entry = event.target.result
    }
    transaction.oncomplete = () => resolve({ metadata, entry })
    transaction.onerror = () =>
      reject(transaction.error || new Error('Could not read the local cache.'))
    transaction.onabort = () =>
      reject(
        transaction.error || new Error('Reading the local cache was aborted.'),
      )
  })
}

function writeStoredCache(database, entry) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      [METADATA_STORE, CACHE_STORE],
      'readwrite',
    )
    transaction.objectStore(METADATA_STORE).put({
      key: SCHEMA_METADATA_KEY,
      schemaVersion: PERSISTENCE_SCHEMA_VERSION,
      updatedAt: Date.now(),
    })
    transaction.objectStore(CACHE_STORE).put(entry)
    transaction.oncomplete = resolve
    transaction.onerror = () =>
      reject(transaction.error || new Error('Could not write the local cache.'))
    transaction.onabort = () =>
      reject(
        transaction.error || new Error('Writing the local cache was aborted.'),
      )
  })
}

function deleteStoredCache(database) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(CACHE_STORE, 'readwrite')
    transaction.objectStore(CACHE_STORE).delete(CACHE_ENTRY_KEY)
    transaction.oncomplete = resolve
    transaction.onerror = () =>
      reject(transaction.error || new Error('Could not clear the local cache.'))
    transaction.onabort = () =>
      reject(
        transaction.error || new Error('Clearing the local cache was aborted.'),
      )
  })
}

export function createIndexedDbPersister({
  indexedDbFactory = () => globalThis.indexedDB,
  databaseProvider = () => openDatabase(indexedDbFactory),
  logger = console,
} = {}) {
  let databasePromise
  let disabled = false
  let warningShown = false

  const disable = (error) => {
    disabled = true
    if (warningShown) return
    warningShown = true
    logger.warn(
      'AEGIS local persistence is unavailable; continuing with the in-memory cache.',
      error,
    )
  }

  const getDatabase = () => {
    if (!databasePromise) {
      databasePromise = Promise.resolve()
        .then(databaseProvider)
        .catch((error) => {
          databasePromise = undefined
          throw error
        })
    }
    return databasePromise
  }

  return {
    async persistClient(client) {
      if (disabled) return
      try {
        const filteredClient = filterPersistedClient(client)
        const database = await getDatabase()
        if (!filteredClient) {
          await deleteStoredCache(database)
          return
        }
        const now = Date.now()
        await writeStoredCache(database, {
          key: CACHE_ENTRY_KEY,
          kind: 'tanstack-query-cache',
          scope: 'public',
          schemaVersion: PERSISTENCE_SCHEMA_VERSION,
          buster: PERSISTENCE_BUSTER,
          updatedAt: now,
          expiresAt: now + PERSISTENCE_MAX_AGE,
          client: filteredClient,
        })
      } catch (error) {
        disable(error)
      }
    },

    async restoreClient() {
      if (disabled) return undefined
      try {
        const database = await getDatabase()
        const { metadata, entry } = await readStoredCache(database)
        if (!entry) return undefined
        const validEntry =
          metadata?.schemaVersion === PERSISTENCE_SCHEMA_VERSION &&
          entry.kind === 'tanstack-query-cache' &&
          entry.scope === 'public' &&
          entry.schemaVersion === PERSISTENCE_SCHEMA_VERSION &&
          entry.buster === PERSISTENCE_BUSTER &&
          Number.isFinite(entry.expiresAt) &&
          entry.expiresAt > Date.now()
        if (!validEntry) {
          await deleteStoredCache(database)
          return undefined
        }
        const restoredClient = filterRestoredClient(entry.client)
        if (!restoredClient) await deleteStoredCache(database)
        return restoredClient
      } catch (error) {
        disable(error)
        return undefined
      }
    },

    async removeClient() {
      if (disabled) return
      try {
        await deleteStoredCache(await getDatabase())
      } catch (error) {
        disable(error)
      }
    },
  }
}

export const indexedDbPersister = createIndexedDbPersister()

export const persistenceOptions = {
  persister: indexedDbPersister,
  maxAge: PERSISTENCE_MAX_AGE,
  buster: PERSISTENCE_BUSTER,
  dehydrateOptions: {
    shouldDehydrateQuery: shouldPersistQuery,
    shouldDehydrateMutation: () => false,
  },
}
