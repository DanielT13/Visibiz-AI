# Development Best Practices

Guidelines for writing clean, maintainable, and performant code.

## Code Organization

### File Structure

```
app/
├── app/                    # Next.js App Router pages
│   ├── (auth)/            # Auth route group (grouped, not in URL)
│   ├── (dashboard)/       # Dashboard route group
│   ├── api/               # API routes
│   ├── layout.tsx         # Root layout
│   └── page.tsx           # Home page
├── components/
│   ├── ui/                # Reusable UI (Button, Input, Card)
│   ├── layout/            # Layout components (Header, Footer)
│   ├── auth/              # Auth-specific (LoginForm, RegisterForm)
│   └── dashboard/         # Dashboard-specific
├── lib/
│   ├── auth-context.tsx   # Supabase auth provider
│   ├── supabase.ts        # Supabase client
│   └── validators/        # Zod schemas
├── public/                # Static assets
│   └── images/optimized/  # Optimized images
└── tools/                 # Build scripts
```

**Rule:** Co-locate related files. Keep imports shallow.

---

## Component Patterns

### Functional Components (Preferred)

```tsx
// ✅ Good - clear, testable, reusable
interface ButtonProps {
  label: string
  onClick: () => void
  variant?: 'primary' | 'secondary'
}

export default function Button({ label, onClick, variant = 'primary' }: ButtonProps) {
  return (
    <button
      onClick={onClick}
      className={variant === 'primary' ? 'bg-blue-500' : 'bg-gray-500'}
    >
      {label}
    </button>
  )
}
```

### Server Components (Default)

```tsx
// ✅ Good - renders on server, no client JS
export default async function Dashboard() {
  const data = await fetchData()
  
  return (
    <div>
      {data.map(item => (
        <Card key={item.id} data={item} />
      ))}
    </div>
  )
}
```

### Client Components (When Needed)

```tsx
'use client'  // Must be at top

import { useState } from 'react'

// ✅ Good - only interactive parts are client
export default function Counter() {
  const [count, setCount] = useState(0)
  
  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => setCount(count + 1)}>Increment</button>
    </div>
  )
}
```

### Avoid These Patterns

```tsx
// ❌ Bad - inline styles
<div style={{ color: 'red', fontSize: '16px' }}>Text</div>

// ❌ Bad - prop drilling
<Parent prop={value} />  // Passed 3 levels deep

// ❌ Bad - loose types
function process(data: any) {}

// ❌ Bad - no error boundaries
const data = fetchData()  // Could crash silently
```

---

## TypeScript

### Type Definitions

```tsx
// ✅ Good - explicit types
interface User {
  id: string
  email: string
  createdAt: Date
  role: 'admin' | 'user'
}

function getUser(id: string): Promise<User> {
  // ...
}

// ❌ Bad - implicit any
function getUser(id) {
  // ...
}

// ❌ Bad - any type
const user: any = data
```

### Union Types & Enums

```tsx
// ✅ Good - union types for status
type Status = 'pending' | 'active' | 'inactive'

// ✅ Good - enums for constants
enum Role {
  Admin = 'admin',
  User = 'user',
  Guest = 'guest'
}

function checkRole(role: Role) {
  switch (role) {
    case Role.Admin:
      return 'Has full access'
    case Role.User:
      return 'Limited access'
  }
}
```

### Generics for Reusability

```tsx
// ✅ Good - generic component
interface ListProps<T> {
  items: T[]
  renderItem: (item: T) => React.ReactNode
}

export default function List<T extends { id: string }>({
  items,
  renderItem
}: ListProps<T>) {
  return (
    <ul>
      {items.map(item => (
        <li key={item.id}>{renderItem(item)}</li>
      ))}
    </ul>
  )
}

// Usage:
<List<User> items={users} renderItem={(u) => u.email} />
```

---

## Styling Guidelines

### Use Tailwind Classes

```tsx
// ✅ Good - Tailwind utilities
<button className="bg-blue-500 hover:bg-blue-600 px-4 py-2 rounded text-white">
  Click me
</button>

// ✅ Good - Responsive
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
  {/* content */}
</div>

// ✅ Good - Dark mode
<div className="bg-white dark:bg-gray-800 text-black dark:text-white">
  {/* content */}
</div>

// ❌ Bad - Inline styles
<button style={{ backgroundColor: 'blue', padding: '10px' }}>Click</button>

// ❌ Bad - Custom CSS when Tailwind exists
<style>.custom { color: red; }</style>
```

### Tailwind Class Organization

```tsx
// ✅ Recommended order
className="
  flex items-center justify-between        // Layout
  gap-4                                    // Spacing
  bg-white dark:bg-gray-800               // Colors
  border border-gray-200 dark:border-gray-700  // Borders
  rounded-lg                               // Shapes
  px-4 py-3                                // Internal spacing
  text-sm font-medium                      // Typography
  hover:bg-gray-50 dark:hover:bg-gray-700  // States
  transition-colors                        // Effects
"
```

---

## State Management

### Use Zustand for Global State

```tsx
// ✅ Good - lightweight global state
import { create } from 'zustand'

interface AppStore {
  user: User | null
  setUser: (user: User | null) => void
  isLoading: boolean
  setLoading: (loading: boolean) => void
}

export const useAppStore = create<AppStore>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  isLoading: false,
  setLoading: (isLoading) => set({ isLoading }),
}))

// Usage in components:
const { user, setUser } = useAppStore()
```

### Avoid Over-Engineering State

```tsx
// ❌ Bad - overuse of state
const [firstName, setFirstName] = useState('')
const [lastName, setLastName] = useState('')
const [email, setEmail] = useState('')
const [isSubmitting, setIsSubmitting] = useState(false)
const [error, setError] = useState('')

// ✅ Better - group related state
const [form, setForm] = useState({
  firstName: '',
  lastName: '',
  email: ''
})
const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')

// ✅ Best - use library
const { register, handleSubmit, formState: { errors } } = useForm()
```

---

## API & Database Patterns

### Error Handling

```tsx
// ✅ Good - explicit error handling
async function fetchUser(id: string) {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', id)
      .single()
    
    if (error) {
      console.error('Database error:', error)
      throw new Error('Failed to fetch user')
    }
    
    return data
  } catch (err) {
    console.error('Unexpected error:', err)
    throw err
  }
}

// Usage:
try {
  const user = await fetchUser(userId)
} catch (err) {
  setError(err.message)
}

// ❌ Bad - silent failures
const user = await supabase.from('users').select()
// If error, user is undefined - hard to debug
```

### Request validation

```tsx
// ✅ Good - validate request & response
import { z } from 'zod'

const SignUpSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(8, 'Too short'),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    
    // Validate input
    const validated = SignUpSchema.parse(body)
    
    // Process...
    
    return Response.json({ success: true })
  } catch (err) {
    if (err instanceof z.ZodError) {
      return Response.json({ error: err.errors }, { status: 400 })
    }
    return Response.json({ error: 'Server error' }, { status: 500 })
  }
}
```

---

## Performance Optimization

### Image Optimization

```tsx
// ✅ Good - Next.js Image with sizing
import Image from 'next/image'

export default function Hero() {
  return (
    <Image
      src="/images/optimized/hero.webp"
      alt="Hero"
      width={1200}
      height={600}
      priority  // Load above the fold
      sizes="(max-width: 768px) 100vw, 1200px"
    />
  )
}

// ❌ Bad - plain img tag
<img src="/hero.jpg" alt="Hero" />  // No optimization
```

### Code Splitting

```tsx
// ✅ Good - lazy load heavy components
import dynamic from 'next/dynamic'

const PieChart = dynamic(() => import('./PieChart'), {
  loading: () => <p>Loading chart...</p>,
})

export default function Dashboard() {
  return <PieChart />  // Loaded only if visible
}
```

### Caching Headers

```tsx
// ✅ Good - cache API responses
export const revalidate = 3600  // Revalidate every hour

export async function GET(request: Request) {
  const data = await fetchExpensiveData()
  
  return Response.json(data, {
    headers: {
      'Cache-Control': 'public, max-age=3600',
    }
  })
}
```

---

## Security Best Practices

### Never Store Secrets in Client

```tsx
// ❌ Bad - exposed in browser
const API_KEY = 'sk-123456'

// ✅ Good - in .env.local (server-side only)
const API_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY  // server-side
const PUBLIC_KEY = process.env.NEXT_PUBLIC_STRIPE_KEY  // client-safe
```

### Input Validation

```tsx
// ✅ Good - validate all inputs
import { z } from 'zod'

const EmailSchema = z.string().email()

function handleEmail(input: string) {
  const email = EmailSchema.parse(input)  // Throws on invalid
  // Process email
}

// ✅ Good - escape HTML
import DOMPurify from 'dompurify'

const clean = DOMPurify.sanitize(userInput)
```

### SQL Injection Prevention

```tsx
// ❌ Bad - SQL injection vulnerability
const result = await supabase.from('users')
  .select('*')
  .filter('email', '=', userInput)  // String concatenation

// ✅ Good - parameterized (Supabase handles this)
const { data } = await supabase
  .from('users')
  .select('*')
  .eq('email', userInput)  // Safe parameterized
```

---

## Testing Principles

### Test Structure

```tsx
// ✅ Good - clear test cases
describe('Button', () => {
  it('renders with label', () => {
    render(<Button label="Click me" onClick={() => {}} />)
    expect(screen.getByText('Click me')).toBeInTheDocument()
  })
  
  it('calls onClick when clicked', () => {
    const handleClick = jest.fn()
    render(<Button label="Click" onClick={handleClick} />)
    screen.getByText('Click').click()
    expect(handleClick).toHaveBeenCalled()
  })
})
```

### What to Test

| What | How | Example |
|------|-----|---------|
| **Components** | Unit tests | Renders correctly, handles props |
| **Forms** | Integration | Submit works, validation shows errors |
| **APIs** | Integration | POST returns correct data, error handling |
| **Auth** | E2E | Signup → login → access dashboard |
| **Critical flows** | E2E | Complete user journey |

### What NOT to Test

- ❌ Imported library behavior (assume it works)
- ❌ Styling (hard to test, less critical)
- ❌ Third-party APIs (mock them)
- ❌ Copy/typos (not code quality)

---

## Git & Version Control

### Branch Naming

```
feature/add-user-dashboard
fix/auth-login-bug
refactor/improve-performance
docs/update-deployment-guide
```

### Commit Messages

```
✅ Good format:
  [TYPE]: Description (imperative mood)

  feat: Add user dashboard
  fix: Resolve login redirect issue
  docs: Update setup instructions
  refactor: Simplify auth flow

❌ Bad:
  "updated stuff"
  "fix"
  "WIP"
```

### Pull Request Checklists

Before pushing:
```
- [ ] Code follows project style
- [ ] TypeScript has no errors
- [ ] Tests pass (if applicable)
- [ ] No hardcoded secrets
- [ ] Commit messages are clear
- [ ] Ready for review
```

---

## Code Review Checklist

When reviewing others' code:

### Correctness
- [ ] Logic is sound
- [ ] Edge cases handled
- [ ] Error handling present
- [ ] No obvious bugs

### Type Safety
- [ ] TypeScript types are correct
- [ ] No `any` types used
- [ ] Interfaces properly defined

### Performance
- [ ] No N+1 queries
- [ ] Appropriate caching
- [ ] Images optimized
- [ ] Components not re-rendering unnecessarily

### Security
- [ ] No hardcoded secrets
- [ ] Inputs validated
- [ ] Auth checks in place
- [ ] SQL injection not possible

### Maintainability
- [ ] Code is readable
- [ ] Functions do one thing
- [ ] Comments where needed
- [ ] No dead code

---

## Documentation Standards

### Code Comments

```tsx
// ✅ Good - explains WHY, not WHAT
// We cache this for 1 hour because user list changes infrequently
const cachedUsers = getUsers()

// ❌ Bad - just restates code
// Loop through users
for (const user of users) {}

// ✅ Good - complex logic
// Dijkstra's algorithm: find shortest path
function findPath(graph, start, end) { ... }
```

### JSDoc for Public APIs

```tsx
/**
 * Fetches user by ID from database
 * @param {string} userId - The user's unique identifier
 * @returns {Promise<User>} User object or null if not found
 * @throws {Error} If database connection fails
 * @example
 * const user = await getUser('123')
 */
export async function getUser(userId: string): Promise<User | null> {
  // ...
}
```

---

## Development Workflow

### Daily Checklist

```powershell
# Morning
npm run verify        # Check setup is good
npm run dev          # Start dev server

# During day
# Make changes, test locally

# Before committing
npm run lint         # Check code quality
npm run build        # Verify it builds
git push origin feature/branch  # Push changes

# Vercel auto-deploys to preview URL 🎉
```

### Debugging Tips

```tsx
// ✅ Use browser DevTools effectively
// F12 → Sources → Set breakpoints
// F12 → Console → Log values
console.log('user:', user)
debugger  // Pause execution here

// ✅ Use React DevTools extension
// Chrome/Firefox extension helps debug component state

// ✅ Network tab to see API calls
// F12 → Network → Make request → Inspect request/response
```

---

## Standards Summary

| Area | Standard |
|------|----------|
| **Language** | TypeScript (no `any`) |
| **Styling** | Tailwind CSS (no inline styles) |
| **Components** | Functional (hooks, not classes) |
| **State** | Zustand for global, useState for local |
| **Validation** | Zod for schemas |
| **API** | REST endpoints in /api |
| **Database** | Supabase with SQL migrations |
| **Testing** | Jest + React Testing Library |
| **Commits** | Conventional messages |
| **Documentation** | JSDoc + README (for public APIs) |

---

## References

- [Next.js Best Practices](https://nextjs.org/docs/app)
- [React Patterns](https://patterns.dev/posts/react-patterns)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Tailwind CSS Tips](https://tailwindcss.com/docs)

---

**Remember:** Code is read 10x more than it's written. Optimize for readability and sustainability! 📚
