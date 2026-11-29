import { useCallback } from 'react'
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  advancedContentApi,
  communityApi,
  forumApi,
  meetingApi,
  messageApi,
  notificationApi,
  personalDataApi,
  productApi,
  profileApi,
  reviewApi,
  savedApi,
} from '../services/api'
import { normalizeQueryParams, queryKeys } from './queryKeys'
import {
  CATEGORY_PERSISTENCE_MAX_AGE,
  PRODUCT_LIST_PERSISTENCE_MAX_AGE,
} from './persistencePolicy'

export const cacheTimes = {
  categories: 30 * 60_000,
  home: 45_000,
  forum: 45_000,
  marketplace: 60_000,
  product: 30_000,
  profile: 2 * 60_000,
  stories: 12_000,
  notifications: 20_000,
  messages: 0,
  myProducts: 30_000,
  sellerStats: 30_000,
  physicalPoints: 5 * 60_000,
  administration: 10_000,
}

export function useCategoriesQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.categories.public(),
    queryFn: ({ signal }) => productApi.categories({ signal }),
    enabled,
    staleTime: cacheTimes.categories,
    gcTime: 60 * 60_000,
    meta: {
      privacy: 'public',
      localPersistence: {
        scope: 'public',
        type: 'categories',
        dataVersion: 'public-categories-v1',
        maxAge: CATEGORY_PERSISTENCE_MAX_AGE,
        revalidateOnRestore: false,
      },
    },
  })
}

export function useHomeQuery() {
  return useQuery({
    queryKey: queryKeys.home.public(),
    queryFn: ({ signal }) => productApi.home({ signal }),
    staleTime: cacheTimes.home,
  })
}

export function useProductsQuery(filters, options = {}) {
  return useQuery({
    queryKey: queryKeys.products.list(filters),
    queryFn: async ({ signal }) => {
      const response = await productApi.list(filters, { signal })
      if (!Array.isArray(response.data)) {
        throw new Error('La API no devolvió una lista de productos.')
      }
      return response
    },
    staleTime: cacheTimes.marketplace,
    ...options,
    meta: {
      privacy: 'public',
      localPersistence: {
        scope: 'public',
        type: 'products',
        dataVersion: 'public-product-list-v1',
        maxAge: PRODUCT_LIST_PERSISTENCE_MAX_AGE,
        revalidateOnRestore: true,
      },
    },
  })
}

export function useMyProductsQuery(userId, token, filters = {}) {
  const normalizedFilters = normalizeQueryParams(filters)
  return useQuery({
    queryKey: queryKeys.products.mine(userId, normalizedFilters),
    queryFn: ({ signal }) =>
      productApi.mine(
        normalizedFilters.estado || 'todos',
        normalizedFilters.page || 1,
        normalizedFilters.per_page || 24,
        token,
        { signal },
      ),
    enabled: Boolean(userId && token),
    staleTime: cacheTimes.myProducts,
    meta: { privacy: 'private' },
  })
}

export function useSellerStatsQuery(userId, token, periodo) {
  return useQuery({
    queryKey: queryKeys.users.sellerStats(userId, { periodo }),
    queryFn: ({ signal }) =>
      personalDataApi.sellerStats(periodo, token, { signal }),
    enabled: Boolean(userId && token),
    staleTime: cacheTimes.sellerStats,
    meta: { privacy: 'private' },
  })
}

export function useProductQuery(id, options = {}) {
  return useQuery({
    queryKey: queryKeys.products.detail(id),
    queryFn: ({ signal }) => productApi.show(id, { signal }),
    enabled: Boolean(id),
    staleTime: cacheTimes.product,
    ...options,
  })
}

export function useProductPrefetch() {
  const queryClient = useQueryClient()
  return useCallback(
    (id) =>
      queryClient.prefetchQuery({
        queryKey: queryKeys.products.detail(id),
        queryFn: ({ signal }) => productApi.show(id, { signal }),
        staleTime: cacheTimes.product,
      }),
    [queryClient],
  )
}

export function useStoriesQuery(token, userId) {
  const isPrivate = Boolean(token)
  return useQuery({
    queryKey: isPrivate
      ? queryKeys.stories.private(userId)
      : queryKeys.stories.public(),
    queryFn: ({ signal }) => advancedContentApi.stories(token, { signal }),
    enabled: !isPrivate || Boolean(userId),
    staleTime: cacheTimes.stories,
    gcTime: 60_000,
    meta: isPrivate ? { privacy: 'private' } : undefined,
  })
}

export function useStoryQuery(id, token, userId) {
  const isPrivate = Boolean(token)
  return useQuery({
    queryKey: isPrivate
      ? queryKeys.stories.privateDetail(userId, id)
      : queryKeys.stories.detail(id),
    queryFn: ({ signal }) =>
      advancedContentApi.story(id, token, { signal }),
    enabled: Boolean(id && (!isPrivate || userId)),
    staleTime: cacheTimes.stories,
    gcTime: 60_000,
    meta: isPrivate ? { privacy: 'private' } : undefined,
  })
}

export function useForumFeedQuery(filters) {
  const { cursor, ...keyFilters } = filters
  return useInfiniteQuery({
    queryKey: queryKeys.forums.feed(keyFilters),
    queryFn: ({ pageParam, signal }) =>
      forumApi.list(
        keyFilters.tab,
        pageParam,
        filters.per_page,
        { signal },
        keyFilters.categoria_id,
      ),
    initialPageParam: cursor || null,
    getNextPageParam: (lastPage) => lastPage.meta?.next_cursor || undefined,
    staleTime: cacheTimes.forum,
  })
}

export function useCommunityListQuery(filters = {}) {
  return useQuery({
    queryKey: queryKeys.communities.list(filters),
    queryFn: ({ signal }) => communityApi.list(filters, { signal }),
    staleTime: cacheTimes.forum,
  })
}

export function useProfileQuery(id, token) {
  const isPrivate = Boolean(token)
  return useQuery({
    queryKey: isPrivate
      ? queryKeys.profiles.private(id)
      : queryKeys.profiles.public(id),
    queryFn: ({ signal }) => profileApi.show(id, token, { signal }),
    enabled: Boolean(id),
    staleTime: cacheTimes.profile,
    meta: isPrivate ? { privacy: 'private' } : undefined,
  })
}

export function useProfileTabQuery(userId, tab, page = 1) {
  return useQuery({
    queryKey: queryKeys.profiles.tab(userId, tab, { page, per_page: 12 }),
    queryFn: async ({ signal }) => {
      if (tab === 'resenas') {
        const [summary, reviews] = await Promise.all([
          reviewApi.summary('vendedor', userId, { signal }),
          reviewApi.list('vendedor', userId, page, 12, { signal }),
        ])
        return {
          data: reviews.data,
          meta: reviews.meta,
          resumen: summary.data,
        }
      }
      return profileApi.tab(userId, tab, page, 12, { signal })
    },
    enabled: Boolean(userId),
    staleTime: cacheTimes.profile,
  })
}

export function usePhysicalPointsQuery(filters = {}) {
  return useQuery({
    queryKey: queryKeys.physicalPoints.list(filters),
    queryFn: ({ signal }) => meetingApi.points(filters, { signal }),
    staleTime: cacheTimes.physicalPoints,
  })
}

export function useAdministrationQuery(
  userId,
  resource,
  filters = {},
  fetcher,
) {
  return useQuery({
    queryKey: queryKeys.administration.resource(userId, resource, filters),
    queryFn: ({ signal }) => fetcher(signal),
    enabled: Boolean(userId),
    staleTime: cacheTimes.administration,
    gcTime: 60_000,
    meta: { privacy: 'private', permissionSensitive: true },
  })
}

export function useModerationQuery(
  userId,
  resource,
  filters = {},
  fetcher,
) {
  return useQuery({
    queryKey: queryKeys.moderation.queue(userId, { resource, ...filters }),
    queryFn: ({ signal }) => fetcher(signal),
    enabled: Boolean(userId),
    staleTime: 5_000,
    gcTime: 30_000,
    meta: { privacy: 'private', permissionSensitive: true },
  })
}

export function useNotificationsQuery(filters, userId, token, enabled = true) {
  return useQuery({
    queryKey: queryKeys.notifications.inbox(userId, filters),
    queryFn: ({ signal }) =>
      notificationApi.inbox(filters, token, { signal }),
    enabled: Boolean(enabled && userId && token),
    staleTime: cacheTimes.notifications,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
    meta: { privacy: 'private' },
  })
}

export function useNotificationPreferencesQuery(userId, token, enabled = true) {
  return useQuery({
    queryKey: queryKeys.notifications.preferences(userId),
    queryFn: ({ signal }) =>
      notificationApi.preferences(token, { signal }),
    enabled: Boolean(enabled && userId && token),
    staleTime: cacheTimes.notifications,
    meta: { privacy: 'private' },
  })
}

function validateSavedProductsPage(response, page) {
  if (!Array.isArray(response.data) ||
      !Number.isInteger(response.meta?.current_page) ||
      !Number.isInteger(response.meta?.last_page) ||
      response.meta.current_page !== page ||
      response.meta.last_page < page) {
    throw new Error('La API no devolvió una lista válida de favoritos.')
  }
  return response
}

export function useFavoriteProductsQuery(userId, token) {
  const filters = { recurso_tipo: 'producto', per_page: 20 }
  return useInfiniteQuery({
    queryKey: queryKeys.favorites.list(userId, filters),
    queryFn: async ({ pageParam, signal }) =>
      validateSavedProductsPage(await savedApi.list({ ...filters, page: pageParam }, token, { signal }), pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.meta.current_page < lastPage.meta.last_page
        ? lastPage.meta.current_page + 1
        : undefined,
    enabled: Boolean(userId && token),
    staleTime: 30_000,
    meta: { privacy: 'private' },
  })
}

export function useSavedProductStateQuery(userId, productId, token) {
  return useQuery({
    queryKey: queryKeys.favorites.productState(userId, productId),
    queryFn: async ({ signal }) => {
      let page = 1
      let lastPage = 1
      while (page <= lastPage) {
        const response = validateSavedProductsPage(
          await savedApi.list({ recurso_tipo: 'producto', per_page: 50, page }, token, { signal }),
          page,
        )
        if (response.data.some((saved) => String(saved.recurso_id) === String(productId))) return true
        lastPage = response.meta.last_page
        page += 1
      }
      return false
    },
    enabled: Boolean(userId && productId && token),
    staleTime: 30_000,
    gcTime: 5 * 60_000,
    meta: { privacy: 'private' },
  })
}

export function useMessagesInboxQuery(userId, token, enabled = true) {
  return useQuery({
    queryKey: queryKeys.messages.inbox(userId),
    queryFn: ({ signal }) => messageApi.inbox(token, 30, { signal }),
    enabled: Boolean(enabled && userId && token),
    staleTime: cacheTimes.messages,
    refetchInterval: 5_000,
    refetchIntervalInBackground: false,
    meta: { privacy: 'private' },
  })
}

export function useConversationMessagesQuery(
  userId,
  conversationId,
  token,
  enabled = true,
) {
  return useInfiniteQuery({
    queryKey: queryKeys.messages.conversation(userId, conversationId, {
      per_page: 30,
    }),
    queryFn: ({ pageParam, signal }) =>
      messageApi.messages(
        conversationId,
        token,
        pageParam,
        30,
        { signal },
      ),
    enabled: Boolean(enabled && userId && conversationId && token),
    initialPageParam: null,
    getNextPageParam: (lastPage) =>
      lastPage.meta?.has_more
        ? lastPage.meta.next_before_id
        : undefined,
    staleTime: cacheTimes.messages,
    refetchInterval: 5_000,
    refetchIntervalInBackground: false,
    meta: { privacy: 'private' },
  })
}
