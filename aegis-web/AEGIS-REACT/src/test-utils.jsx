import { render } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
      mutations: {
        retry: false,
      },
    },
  })
}

export function renderWithQueryClient(ui, options = {}) {
  const { queryClient = createTestQueryClient(), wrapper: InnerWrapper, ...renderOptions } = options
  const Wrapper = ({ children }) => {
    const content = InnerWrapper ? <InnerWrapper>{children}</InnerWrapper> : children
    return (
      <QueryClientProvider client={queryClient}>
        {content}
      </QueryClientProvider>
    )
  }
  return render(ui, { wrapper: Wrapper, ...renderOptions })
}
