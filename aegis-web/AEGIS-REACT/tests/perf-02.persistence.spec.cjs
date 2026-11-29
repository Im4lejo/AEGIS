const { expect, test } = require('playwright/test')

const PRODUCT_TITLE = 'Producto de persistencia'
const CACHE_DATABASE = 'aegis-web-browser-state'

async function installApiFixtures(page) {
  const state = {
    categoryRequests: 0,
    productRequests: 0,
    blockNextProductRequest: false,
    releaseBlockedProductRequest: null,
    blockedProductRequest: null,
    signalBlockedProductRequest: null,
  }

  state.blockedProductRequest = new Promise((resolve) => {
    state.signalBlockedProductRequest = resolve
  })

  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/api/categorias') {
      state.categoryRequests += 1
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [] }),
      })
      return
    }

    if (url.pathname === '/api/productos') {
      state.productRequests += 1
      if (state.blockNextProductRequest) {
        state.blockNextProductRequest = false
        state.signalBlockedProductRequest()
        await new Promise((resolve) => {
          state.releaseBlockedProductRequest = resolve
        })
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [
            {
              id: 501,
              titulo: PRODUCT_TITLE,
              precio: 120000,
              descuento: 10,
              estado_producto: 'nuevo',
              categoria: { nombre: 'Audio' },
              imagenes: [],
              vendedor: { nombre: 'Tienda de prueba' },
            },
          ],
          meta: {},
        }),
      })
      return
    }

    await route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Fixture no configurado.' }),
    })
  })

  return state
}

async function readPersistedProductList(page) {
  return page.evaluate(
    (databaseName) =>
      new Promise((resolve) => {
        let request
        try {
          request = indexedDB.open(databaseName)
        } catch {
          resolve(false)
          return
        }
        request.onerror = () => resolve(false)
        request.onsuccess = () => {
          const database = request.result
          if (!database.objectStoreNames.contains('entries')) {
            database.close()
            resolve(false)
            return
          }
          const transaction = database.transaction('entries', 'readonly')
          const read = transaction
            .objectStore('entries')
            .get('public-query-cache')
          read.onsuccess = () => {
            const queries = read.result?.client?.clientState?.queries || []
            database.close()
            resolve(
              queries.some(
                (query) =>
                  query.queryKey?.[0] === 'products' &&
                  query.queryKey?.[1] === 'public' &&
                  query.queryKey?.[2] === 'list',
              ),
            )
          }
          read.onerror = () => {
            database.close()
            resolve(false)
          }
        }
      }),
    CACHE_DATABASE,
  )
}

async function updatePersistedCacheEntry(page, field, value) {
  await page.evaluate(
    ({ databaseName, field, value }) =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open(databaseName)
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const database = request.result
          const transaction = database.transaction('entries', 'readwrite')
          const store = transaction.objectStore('entries')
          const read = store.get('public-query-cache')
          read.onerror = () => reject(read.error)
          read.onsuccess = () => {
            const entry = read.result
            entry[field] = value === 'expired' ? Date.now() - 1 : value
            store.put(entry)
          }
          transaction.oncomplete = () => {
            database.close()
            resolve()
          }
          transaction.onerror = () => reject(transaction.error)
        }
      }),
    { databaseName: CACHE_DATABASE, field, value },
  )
}

test('restores Marketplace after a reload and revalidates in the background', async ({
  page,
}) => {
  const api = await installApiFixtures(page)
  await page.goto('/#/productos')
  await expect(page.getByRole('heading', { name: PRODUCT_TITLE })).toBeVisible()
  await expect.poll(() => readPersistedProductList(page)).toBe(true)
  expect(api.productRequests).toBe(1)
  const categoryRequestsBeforeReload = api.categoryRequests
  expect(categoryRequestsBeforeReload).toBeGreaterThan(0)

  api.blockNextProductRequest = true
  await page.reload({ waitUntil: 'domcontentloaded' })
  await api.blockedProductRequest

  await expect(page.getByRole('heading', { name: PRODUCT_TITLE })).toBeVisible()
  expect(api.productRequests).toBe(2)
  expect(api.categoryRequests).toBe(categoryRequestsBeforeReload)
  api.releaseBlockedProductRequest()
})

test('does not render a persisted product list after its cache envelope expires', async ({
  page,
}) => {
  const api = await installApiFixtures(page)
  await page.goto('/#/productos')
  await expect(page.getByRole('heading', { name: PRODUCT_TITLE })).toBeVisible()
  await expect.poll(() => readPersistedProductList(page)).toBe(true)
  await updatePersistedCacheEntry(page, 'expiresAt', 'expired')

  api.blockNextProductRequest = true
  await page.reload({ waitUntil: 'domcontentloaded' })
  await api.blockedProductRequest

  await expect(page.getByRole('heading', { name: PRODUCT_TITLE })).toHaveCount(
    0,
  )
  api.releaseBlockedProductRequest()
  await expect(page.getByRole('heading', { name: PRODUCT_TITLE })).toBeVisible()
})

test('discards a persisted cache entry from an incompatible schema', async ({
  page,
}) => {
  const api = await installApiFixtures(page)
  await page.goto('/#/productos')
  await expect(page.getByRole('heading', { name: PRODUCT_TITLE })).toBeVisible()
  await expect.poll(() => readPersistedProductList(page)).toBe(true)
  await updatePersistedCacheEntry(page, 'schemaVersion', 0)

  api.blockNextProductRequest = true
  await page.reload({ waitUntil: 'domcontentloaded' })
  await api.blockedProductRequest

  await expect(page.getByRole('heading', { name: PRODUCT_TITLE })).toHaveCount(
    0,
  )
  api.releaseBlockedProductRequest()
  await expect(page.getByRole('heading', { name: PRODUCT_TITLE })).toBeVisible()
})

test('loads without IndexedDB, clears old profile data, and bootstraps the theme before React', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem('aegis.theme.preference.v1', 'dark')
    localStorage.setItem('perfilAegis', 'legacy-private-data')
    localStorage.setItem('camposPerfilAegis', 'legacy-private-data')
    localStorage.setItem('ajustesPerfilAegis', 'legacy-private-data')
    Object.defineProperty(window, 'indexedDB', {
      configurable: true,
      value: undefined,
    })
  })
  const api = await installApiFixtures(page)
  await page.goto('/#/productos', { waitUntil: 'commit' })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.theme))
    .toBe('dark')

  await expect(page.getByRole('heading', { name: PRODUCT_TITLE })).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() =>
        ['perfilAegis', 'camposPerfilAegis', 'ajustesPerfilAegis'].every(
          (key) => localStorage.getItem(key) === null,
        ),
      ),
    )
    .toBe(true)
  expect(api.productRequests).toBe(1)
})
