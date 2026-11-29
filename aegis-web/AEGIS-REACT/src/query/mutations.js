import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  forumApi,
  notificationApi,
  productApi,
  messageApi,
  savedApi,
} from '../services/api'
import { isActiveQueryUser } from './queryClient'
import { queryKeys } from './queryKeys'

export function useSaveProductMutation(userId, token, productId) {
  const queryClient = useQueryClient()
  const stateKey = queryKeys.favorites.productState(userId, productId)

  return useMutation({
    mutationFn: (details) => savedApi.save(details, token),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: stateKey, exact: true })
      if (!isActiveQueryUser(userId)) return { skipped: true }
      const previous = queryClient.getQueryData(stateKey)
      queryClient.setQueryData(stateKey, true)
      return { previous }
    },
    onError: (_error, _details, context) => {
      if (!isActiveQueryUser(userId)) return
      if (context?.previous === undefined) {
        queryClient.removeQueries({ queryKey: stateKey, exact: true })
      } else {
        queryClient.setQueryData(stateKey, context.previous)
      }
    },
    onSuccess: () => {
      if (!isActiveQueryUser(userId)) return
      queryClient.invalidateQueries({
        queryKey: queryKeys.favorites.all(userId),
      })
    },
  })
}

export function useRemoveSavedProductMutation(userId, token) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (productId) => savedApi.unsave({ recurso_tipo: 'producto', recurso_id: productId }, token),
    onSuccess: (_response, productId) => {
      if (!isActiveQueryUser(userId)) return
      queryClient.setQueryData(queryKeys.favorites.productState(userId, productId), false)
      queryClient.invalidateQueries({ queryKey: queryKeys.favorites.all(userId) })
    },
    meta: { privacy: 'private' },
  })
}

export function useCreateProductMutation(userId, token) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (product) => productApi.create(product, token),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products', 'public'] })
      queryClient.invalidateQueries({ queryKey: queryKeys.home.public() })
      queryClient.invalidateQueries({
        queryKey: queryKeys.products.mineRoot(userId),
      })
      queryClient.invalidateQueries({
        queryKey: queryKeys.profiles.public(userId),
      })
    },
    meta: { privacy: 'private' },
  })
}

export function useTransitionProductMutation(userId, token) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ productId, estado, motivo = '' }) =>
      productApi.transition(productId, estado, token, motivo),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.products.mineRoot(userId),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.users.sellerStatsRoot(userId),
        }),
        queryClient.invalidateQueries({
          queryKey: ['products', 'public'],
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.home.public(),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.profiles.public(userId),
        }),
      ]),
    meta: { privacy: 'private' },
  })
}

export function useCreateForumPostMutation(token) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (post) => forumApi.create(post, token),
    onSuccess: (response) => {
      const recentKey = queryKeys.forums.feed({
        tab: 'recientes',
        per_page: 20,
      })
      queryClient.setQueryData(recentKey, (current) => {
        if (!current?.pages?.length || !response?.data) return current
        const [first, ...rest] = current.pages
        return {
          ...current,
          pages: [{ ...first, data: [response.data, ...first.data] }, ...rest],
        }
      })
      queryClient.invalidateQueries({ queryKey: ['forums', 'public', 'feed'] })
    },
    meta: { privacy: 'private' },
  })
}

function isInboxQuery(query, userId) {
  return (
    query.queryKey[0] === 'notifications' &&
    query.queryKey[1] === 'private' &&
    query.queryKey[2] === String(userId) &&
    query.queryKey[3] === 'inbox'
  )
}

function updateInboxData(response, update, variables) {
  if (!response || !Array.isArray(response.data)) return response
  const { data, decrement = 0 } = update(response.data, variables)
  return {
    ...response,
    data,
    meta: {
      ...response.meta,
      no_leidas: Math.max(0, (response.meta?.no_leidas || 0) - decrement),
    },
  }
}

async function updateNotificationQueries(
  queryClient,
  userId,
  update,
  variables,
) {
  const filter = { predicate: (query) => isInboxQuery(query, userId) }
  await queryClient.cancelQueries(filter)
  if (!isActiveQueryUser(userId)) return { previous: [] }
  const previous = queryClient.getQueriesData(filter)
  queryClient.setQueriesData(filter, (response) =>
    updateInboxData(response, update, variables),
  )
  return { previous }
}

function restoreNotificationQueries(queryClient, userId, context) {
  if (!isActiveQueryUser(userId)) return
  context?.previous?.forEach(([key, data]) => {
    queryClient.setQueryData(key, data)
  })
}

function useNotificationMutation(userId, mutationFn, update) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onMutate: (variables) =>
      updateNotificationQueries(queryClient, userId, update, variables),
    onError: (_error, _variables, context) =>
      restoreNotificationQueries(queryClient, userId, context),
    onSettled: () => {
      if (!isActiveQueryUser(userId)) return undefined
      return queryClient.invalidateQueries({
        queryKey: [
          ...queryKeys.notifications.all(userId),
          'inbox',
        ],
      })
    },
    meta: { privacy: 'private' },
    scope: { id: `notification-write-${userId}` },
  })
}

export function useReadNotificationMutation(userId, token) {
  return useNotificationMutation(
    userId,
    (id) => notificationApi.read(id, token),
    (items, id) => {
      let decrement = 0
      const data = items.map((item) => {
        if (String(item.id) !== String(id) || item.leida) return item
        decrement += 1
        return { ...item, leida: true }
      })
      return { data, decrement }
    },
  )
}

export function useReadAllNotificationsMutation(userId, token) {
  return useNotificationMutation(
    userId,
    (category) => notificationApi.readAll(category, token),
    (items, category) => {
      let decrement = 0
      const data = items.map((item) => {
        if (item.leida || (category && item.categoria !== category)) return item
        decrement += 1
        return { ...item, leida: true }
      })
      return { data, decrement }
    },
  )
}

export function useArchiveNotificationMutation(userId, token) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id) => notificationApi.archive(id, token),
    onSuccess: () => {
      if (!isActiveQueryUser(userId)) return undefined
      return queryClient.invalidateQueries({
        queryKey: [
          ...queryKeys.notifications.all(userId),
          'inbox',
        ],
      })
    },
    scope: { id: `notification-write-${userId}` },
    meta: { privacy: 'private' },
  })
}

export function useNotificationPreferenceMutation(userId, token) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (details) => notificationApi.updatePreference(details, token),
    onSuccess: () => {
      if (!isActiveQueryUser(userId)) return undefined
      return queryClient.invalidateQueries({
        queryKey: queryKeys.notifications.preferences(userId),
      })
    },
    scope: { id: `notification-write-${userId}` },
    meta: { privacy: 'private' },
  })
}

export function useSendMessageMutation(userId, conversationId, token) {
  const queryClient = useQueryClient()
  const conversationKey = queryKeys.messages.conversation(
    userId,
    conversationId,
    { per_page: 30 },
  )

  return useMutation({
    mutationFn: (details) =>
      messageApi.send(conversationId, details, token),
    onSuccess: (response) => {
      if (!isActiveQueryUser(userId)) return
      queryClient.setQueryData(conversationKey, (current) => {
        if (!current?.pages?.length || !response?.data) return current
        const [latestPage, ...olderPages] = current.pages
        const exists = latestPage.data.some(
          (message) => String(message.id) === String(response.data.id),
        )
        return {
          ...current,
          pages: [
            {
              ...latestPage,
              data: exists
                ? latestPage.data
                : [...latestPage.data, response.data],
            },
            ...olderPages,
          ],
        }
      })
      queryClient.invalidateQueries({
        queryKey: queryKeys.messages.inbox(userId),
      })
    },
    scope: { id: `message-send-${userId}-${conversationId}` },
    meta: { privacy: 'private' },
  })
}

