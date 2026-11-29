export const PERSISTENCE_SCHEMA_VERSION = 1
export const PERSISTENCE_BUSTER = `aegis-public-query-schema-${PERSISTENCE_SCHEMA_VERSION}`
export const PERSISTENCE_MAX_AGE = 30 * 60_000
export const CATEGORY_PERSISTENCE_MAX_AGE = 30 * 60_000
export const PRODUCT_LIST_PERSISTENCE_MAX_AGE = 2 * 60_000

const QUERY_POLICIES = {
  categories: {
    dataVersion: 'public-categories-v1',
    maxAge: CATEGORY_PERSISTENCE_MAX_AGE,
    revalidateOnRestore: false,
  },
  products: {
    dataVersion: 'public-product-list-v1',
    maxAge: PRODUCT_LIST_PERSISTENCE_MAX_AGE,
    revalidateOnRestore: true,
  },
}

function policyForKey(queryKey = []) {
  if (
    queryKey.length === 2 &&
    queryKey[0] === 'categories' &&
    queryKey[1] === 'public'
  ) {
    return { type: 'categories', ...QUERY_POLICIES.categories }
  }

  if (
    queryKey.length === 4 &&
    queryKey[0] === 'products' &&
    queryKey[1] === 'public' &&
    queryKey[2] === 'list' &&
    queryKey[3] !== null &&
    typeof queryKey[3] === 'object' &&
    !Array.isArray(queryKey[3]) &&
    !queryKey[3].busqueda &&
    !queryKey[3].ciudad
  ) {
    return { type: 'products', ...QUERY_POLICIES.products }
  }

  return null
}

function hasExpectedMetadata(query, policy) {
  const persistence = query.meta?.localPersistence
  return (
    query.meta?.privacy === 'public' &&
    persistence?.scope === 'public' &&
    persistence?.type === policy.type &&
    persistence?.dataVersion === policy.dataVersion &&
    persistence?.maxAge === policy.maxAge &&
    persistence?.revalidateOnRestore === policy.revalidateOnRestore
  )
}

export function shouldPersistQuery(query) {
  if (!query || typeof query !== 'object') return false
  const policy = policyForKey(query.queryKey)
  return Boolean(
    policy &&
    query.state?.status === 'success' &&
    query.state.data !== undefined &&
    hasExpectedMetadata(query, policy),
  )
}

function retainQuery(query, now, revalidate) {
  if (!shouldPersistQuery(query)) return null

  const policy = policyForKey(query.queryKey)
  const updatedAt = query.state.dataUpdatedAt
  if (
    !Number.isFinite(updatedAt) ||
    updatedAt <= 0 ||
    updatedAt > now + 60_000 ||
    now - updatedAt > policy.maxAge
  ) {
    return null
  }

  if (!revalidate || !policy.revalidateOnRestore) return query

  return {
    ...query,
    state: {
      ...query.state,
      isInvalidated: true,
    },
  }
}

export function filterRestoredClient(client, now = Date.now()) {
  if (
    !client ||
    client.buster !== PERSISTENCE_BUSTER ||
    !Array.isArray(client.clientState?.queries)
  ) {
    return undefined
  }

  return {
    ...client,
    clientState: {
      ...client.clientState,
      mutations: [],
      queries: client.clientState.queries
        .map((query) => retainQuery(query, now, true))
        .filter(Boolean),
    },
  }
}

export function filterPersistedClient(client, now = Date.now()) {
  if (!client || !Array.isArray(client.clientState?.queries)) return undefined

  const filtered = {
    ...client,
    clientState: {
      ...client.clientState,
      mutations: [],
      queries: client.clientState.queries
        .filter(shouldPersistQuery)
        .map((query) => retainQuery(query, now, false))
        .filter(Boolean),
    },
  }

  return filtered.clientState.queries.length ? filtered : undefined
}
