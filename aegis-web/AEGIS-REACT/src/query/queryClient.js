import { QueryClient } from '@tanstack/react-query'
<<<<<<< HEAD
import { PERSISTENCE_MAX_AGE } from './persistencePolicy'
=======
>>>>>>> 439bfe24a7fb17073786886262aa5b110a5bd413

let activeQueryUserId = null

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
<<<<<<< HEAD
      gcTime: PERSISTENCE_MAX_AGE,
=======
      gcTime: 5 * 60_000,
>>>>>>> 439bfe24a7fb17073786886262aa5b110a5bd413
      refetchOnWindowFocus: true,
      retry: (failureCount, error) =>
        error?.name !== 'AbortError' &&
        error?.status !== 0 &&
        ![401, 403, 404, 422].includes(error?.status) &&
        failureCount < 1,
    },
    mutations: {
      retry: false,
    },
  },
})

export function setActiveQueryUser(userId) {
  activeQueryUserId = userId == null ? null : String(userId)
}

export function isActiveQueryUser(userId) {
  return activeQueryUserId !== null && activeQueryUserId === String(userId)
}

export function isPrivateQuery(query) {
  return query.queryKey[1] === 'private'
}

export function clearPrivateQueryCache(client = queryClient) {
  const filters = { predicate: isPrivateQuery }
  const cancellation = client.cancelQueries(filters)
  client.removeQueries(filters)
  const privateMutations = client.getMutationCache().findAll({
    predicate: (mutation) => mutation.options.meta?.privacy === 'private',
  })
  privateMutations.forEach((mutation) =>
    client.getMutationCache().remove(mutation),
  )
  return cancellation
}
