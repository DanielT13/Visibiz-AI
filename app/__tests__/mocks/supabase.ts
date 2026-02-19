/**
 * Supabase Mock for Testing
 * 
 * This mock provides a complete mock implementation of the Supabase client
 * for use in unit and integration tests.
 */

// Type definitions for mock
type MockFunction = {
  (): unknown
  mockReturnThis: () => MockFunction
  mockResolvedValue: (value: unknown) => void
  mockClear: () => void
  mockImplementation: (fn: () => unknown) => void
}

// Create a chainable query builder
const createQueryBuilder = () => {
  const builder: Record<string, MockFunction> = {}
  
  const methods = [
    'select', 'insert', 'update', 'delete', 'eq', 'neq', 'in', 'not',
    'single', 'maybeSingle', 'order', 'limit', 'range', 'match',
    'contains', 'overlaps', 'or', 'and', 'filter', 'rpc'
  ]
  
  methods.forEach(method => {
    builder[method] = Object.assign(
      jest.fn().mockReturnThis(),
      {
        mockReturnThis: () => builder[method],
        mockResolvedValue: (value: unknown) => {
          builder[method] = jest.fn().mockResolvedValue(value)
          return builder[method]
        },
        mockClear: () => {
          if (jest.isMockFunction(builder[method])) {
            builder[method].mockClear()
          }
        },
        mockImplementation: (fn: () => unknown) => {
          builder[method] = jest.fn().mockImplementation(fn)
          return builder[method]
        }
      }
    )
  })
  
  // Set default resolved values for terminal methods
  builder.single.mockResolvedValue({ data: null, error: null })
  builder.maybeSingle.mockResolvedValue({ data: null, error: null })
  
  return builder
}

// Mock Supabase client
export const mockSupabaseClient: Record<string, unknown> = {
  auth: {
    getUser: jest.fn().mockResolvedValue({ 
      data: { user: { id: 'test-user-id', email: 'test@example.com' } }, 
      error: null 
    }),
    getSession: jest.fn().mockResolvedValue({ 
      data: { session: null }, 
      error: null 
    }),
    signInWithPassword: jest.fn().mockResolvedValue({ 
      data: { user: { id: 'test-user-id' }, session: {} }, 
      error: null 
    }),
    signUp: jest.fn().mockResolvedValue({ 
      data: { user: { id: 'new-user-id' }, session: null }, 
      error: null 
    }),
    signOut: jest.fn().mockResolvedValue({ error: null }),
    resetPasswordForEmail: jest.fn().mockResolvedValue({ error: null }),
    updateUser: jest.fn().mockResolvedValue({ data: { user: {} }, error: null }),
    onAuthStateChange: jest.fn().mockReturnValue({ 
      data: { subscription: { unsubscribe: jest.fn() } } 
    }),
  },
  from: jest.fn().mockImplementation(() => createQueryBuilder()),
  channel: jest.fn().mockImplementation(() => ({
    on: jest.fn().mockReturnThis(),
    subscribe: jest.fn().mockReturnThis(),
    unsubscribe: jest.fn(),
    send: jest.fn().mockResolvedValue({}),
  })),
  rpc: jest.fn().mockResolvedValue({ data: null, error: null }),
  storage: {
    from: jest.fn().mockImplementation(() => ({
      upload: jest.fn().mockResolvedValue({ data: { path: 'test-path' }, error: null }),
      download: jest.fn().mockResolvedValue({ data: new Blob(), error: null }),
      remove: jest.fn().mockResolvedValue({ data: [], error: null }),
      getPublicUrl: jest.fn().mockReturnValue({ data: { publicUrl: 'https://test.url/file' } }),
    })),
  },
}

// Mock createClient function
export const createClient = jest.fn().mockReturnValue(mockSupabaseClient)

// Helper to reset all mocks
export const resetSupabaseMocks = () => {
  const auth = mockSupabaseClient.auth as Record<string, jest.Mock>
  Object.values(auth).forEach(mock => {
    if (jest.isMockFunction(mock)) {
      mock.mockClear()
    }
  })
  ;(mockSupabaseClient.from as jest.Mock).mockClear()
  ;(mockSupabaseClient.rpc as jest.Mock).mockClear()
}

// Helper to set mock data for a table query
export const setMockTableData = (_tableName: string, data: unknown, error: unknown = null) => {
  ;(mockSupabaseClient.from as jest.Mock).mockImplementation(() => {
    const builder = createQueryBuilder()
    builder.single.mockResolvedValue({ data, error })
    builder.maybeSingle.mockResolvedValue({ data, error })
    return builder
  })
}

// Helper to set mock auth user
export const setMockAuthUser = (user: unknown, error: unknown = null) => {
  const getUser = (mockSupabaseClient.auth as Record<string, jest.Mock>).getUser
  getUser.mockResolvedValue({ data: { user }, error })
}

// Helper to set mock auth error
export const setMockAuthError = (error: unknown) => {
  const getUser = (mockSupabaseClient.auth as Record<string, jest.Mock>).getUser
  getUser.mockResolvedValue({ data: { user: null }, error })
}

export default {
  createClient,
  mockSupabaseClient,
  resetSupabaseMocks,
  setMockTableData,
  setMockAuthUser,
  setMockAuthError,
}