function normalizeValue(value) {
  if (typeof value === 'string') return value.trim()
  if (Array.isArray(value)) return value.map(normalizeValue)
  if (value && typeof value === 'object') return normalizeQueryParams(value)
  return value
}

export function normalizeQueryParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params)
      .map(([key, value]) => [key, normalizeValue(value)])
      .filter(([, value]) => value !== undefined && value !== null && value !== '')
      .sort(([left], [right]) => left.localeCompare(right)),
  )
}

const userId = (id) => String(id)
const privateScope = (id) => ['private', userId(id)]

export const queryKeys = {
  auth: {
    session: (id) => ['auth', ...privateScope(id), 'session'],
  },
  home: {
    public: () => ['home', 'public'],
    private: (id) => ['home', ...privateScope(id)],
  },
  users: {
    public: (id) => ['users', 'public', userId(id)],
    private: (id) => ['users', ...privateScope(id)],
    sellerStatsRoot: (id) => ['users', ...privateScope(id), 'sellerStats'],
    sellerStats: (id, filters = {}) => [
      'users',
      ...privateScope(id),
      'sellerStats',
      normalizeQueryParams(filters),
    ],
  },
  profiles: {
    public: (id) => ['profiles', 'public', userId(id)],
    tab: (id, tab, filters = {}) => [
      'profiles',
      'public',
      userId(id),
      'tab',
      tab,
      normalizeQueryParams(filters),
    ],
    private: (id) => ['profiles', ...privateScope(id)],
  },
  products: {
    list: (filters = {}) => [
      'products',
      'public',
      'list',
      normalizeQueryParams(filters),
    ],
    detail: (id) => ['products', 'public', 'detail', userId(id)],
    mineRoot: (id) => ['products', ...privateScope(id), 'mine'],
    mine: (id, filters = {}) => [
      'products',
      ...privateScope(id),
      'mine',
      normalizeQueryParams(filters),
    ],
  },
  categories: {
    public: () => ['categories', 'public'],
    administration: (id) => [
      'categories',
      ...privateScope(id),
      'administration',
    ],
  },
  favorites: {
    all: (id) => ['favorites', ...privateScope(id)],
    list: (id, filters = {}) => [
      'favorites',
      ...privateScope(id),
      'list',
      normalizeQueryParams(filters),
    ],
    productState: (id, productId) => [
      'favorites',
      ...privateScope(id),
      'product',
      userId(productId),
    ],
  },
  forums: {
    feed: (filters = {}) => [
      'forums',
      'public',
      'feed',
      normalizeQueryParams(filters),
    ],
    post: (id) => ['forums', 'public', 'post', userId(id)],
    privatePost: (user, post) => [
      'forums',
      ...privateScope(user),
      'post',
      userId(post),
    ],
  },
  communities: {
    list: (filters = {}) => [
      'communities',
      'public',
      'list',
      normalizeQueryParams(filters),
    ],
    detail: (id) => ['communities', 'public', 'detail', userId(id)],
    membership: (user, id) => [
      'communities',
      ...privateScope(user),
      'membership',
      userId(id),
    ],
  },
  messages: {
    inbox: (id, filters = {}) => [
      'messages',
      ...privateScope(id),
      'inbox',
      normalizeQueryParams(filters),
    ],
    conversation: (user, conversation, filters = {}) => [
      'messages',
      ...privateScope(user),
      'conversation',
      userId(conversation),
      normalizeQueryParams(filters),
    ],
  },
  offers: {
    all: (id) => ['offers', ...privateScope(id)],
    list: (id, filters = {}) => [
      'offers',
      ...privateScope(id),
      'list',
      normalizeQueryParams(filters),
    ],
    detail: (user, offer) => [
      'offers',
      ...privateScope(user),
      'detail',
      userId(offer),
    ],
  },
  stories: {
    public: () => ['stories', 'public'],
    private: (id) => ['stories', ...privateScope(id)],
    detail: (id) => ['stories', 'public', 'detail', userId(id)],
    privateDetail: (user, id) => [
      'stories',
      ...privateScope(user),
      'detail',
      userId(id),
    ],
  },
  notifications: {
    all: (id) => ['notifications', ...privateScope(id)],
    inbox: (id, filters = {}) => [
      'notifications',
      ...privateScope(id),
      'inbox',
      normalizeQueryParams(filters),
    ],
    preferences: (id) => [
      'notifications',
      ...privateScope(id),
      'preferences',
    ],
  },
  physicalPoints: {
    list: (filters = {}) => [
      'physicalPoints',
      'public',
      'list',
      normalizeQueryParams(filters),
    ],
    detail: (id) => ['physicalPoints', 'public', 'detail', userId(id)],
  },
  owner: {
    all: (id) => ['owner', ...privateScope(id)],
    dashboard: (id, store) => [
      'owner',
      ...privateScope(id),
      'dashboard',
      userId(store),
    ],
    inventory: (id, store, filters = {}) => [
      'owner',
      ...privateScope(id),
      'inventory',
      userId(store),
      normalizeQueryParams(filters),
    ],
  },
  moderation: {
    all: (id) => ['moderation', ...privateScope(id)],
    queue: (id, filters = {}) => [
      'moderation',
      ...privateScope(id),
      'queue',
      normalizeQueryParams(filters),
    ],
  },
  administration: {
    all: (id) => ['administration', ...privateScope(id)],
    resourceRoot: (id, resource) => [
      'administration',
      ...privateScope(id),
      resource,
    ],
    resource: (id, resource, filters = {}) => [
      'administration',
      ...privateScope(id),
      resource,
      normalizeQueryParams(filters),
    ],
  },
}
