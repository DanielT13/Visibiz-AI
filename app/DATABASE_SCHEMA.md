# Database Schema & API Reference

Complete reference for your database structure and API endpoints.

## Database Overview

**Provider:** Supabase (PostgreSQL)  
**Auth:** Supabase Auth (built-in)  
**Status:** Free tier (500MB storage)

---

## Tables

### `auth.users` (Managed by Supabase)

User authentication records (managed automatically by Supabase Auth).

| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID | User unique ID |
| `email` | VARCHAR | Email address |
| `encrypted_password` | VARCHAR | Hashed password |
| `email_confirmed_at` | TIMESTAMPTZ | When user confirmed email |
| `created_at` | TIMESTAMPTZ | Account creation date |
| `updated_at` | TIMESTAMPTZ | Last update |

**Access:** Via Supabase Auth API  
**Example Query:**
```sql
SELECT id, email, created_at FROM auth.users;
```

---

### `waitlist`

Captures interested users before they create accounts.

```sql
CREATE TABLE waitlist (
  id BIGSERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | BIGSERIAL | PRIMARY KEY | Auto-incrementing ID |
| `email` | VARCHAR | UNIQUE, NOT NULL | Email address |
| `created_at` | TIMESTAMPTZ | DEFAULT NOW() | Signup timestamp |
| `updated_at` | TIMESTAMPTZ | DEFAULT NOW() | Last modified |

**Insert Example:**
```sql
INSERT INTO waitlist (email) VALUES ('user@example.com');
```

**Query Example:**
```sql
SELECT COUNT(*) FROM waitlist;  -- Count total signups
```

---

### `businesses` (Ready to Implement)

Store business profiles and info.

```sql
CREATE TABLE businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  logo_url VARCHAR(500),
  website VARCHAR(500),
  phone VARCHAR(20),
  country VARCHAR(100),
  status VARCHAR(50) DEFAULT 'active', -- active, paused, deleted
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, name)
);

CREATE INDEX idx_businesses_user_id ON businesses(user_id);
CREATE INDEX idx_businesses_status ON businesses(status);
```

| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID | Unique business ID |
| `user_id` | UUID | Owner (links to auth.users) |
| `name` | VARCHAR | Business name |
| `description` | TEXT | About the business |
| `logo_url` | VARCHAR | Logo image URL |
| `website` | VARCHAR | Website URL |
| `phone` | VARCHAR | Contact number |
| `country` | VARCHAR | Location (Togo, etc.) |
| `status` | VARCHAR | active / paused / deleted |
| `created_at` | TIMESTAMPTZ | When created |
| `updated_at` | TIMESTAMPTZ | Last modified |

**Insert Example:**
```sql
INSERT INTO businesses (user_id, name, country)
VALUES ('user-id-here', 'My Shop', 'Togo')
RETURNING *;
```

---

### `profiles` (Optional)

Extended user information.

```sql
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name VARCHAR(255),
  avatar_url VARCHAR(500),
  bio TEXT,
  phone VARCHAR(20),
  country VARCHAR(100),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## Row Level Security (RLS)

RLS policies protect data by ensuring users only see their own data.

**Current Policy:** RLS is disabled in development mode for testing.

**To Enable in Production:**
```sql
-- Enable RLS on tables
ALTER TABLE waitlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;

-- Users can only read their own data
CREATE POLICY "Users can read own data"
  ON businesses FOR SELECT
  USING (auth.uid() = user_id);

-- Users can only insert their own data
CREATE POLICY "Users can insert own data"
  ON businesses FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can only update their own data
CREATE POLICY "Users can update own data"
  ON businesses FOR UPDATE
  USING (auth.uid() = user_id);

-- Users can only delete their own data
CREATE POLICY "Users can delete own data"
  ON businesses FOR DELETE
  USING (auth.uid() = user_id);
```

---

## API Endpoints

### Waitlist

#### `POST /api/waitlist`

Add email to waitlist.

**Request:**
```json
{
  "email": "user@example.com"
}
```

**Response (201):**
```json
{
  "id": 1,
  "email": "user@example.com",
  "created_at": "2026-02-13T12:00:00Z",
  "updated_at": "2026-02-13T12:00:00Z"
}
```

**Error (400):**
```json
{
  "error": "Email already exists"
}
```

**Error (500):**
```json
{
  "error": "Failed to add email to waitlist"
}
```

**Implementation:** `app/api/waitlist/route.ts`

---

#### `GET /api/waitlist` (Protected)

Get all waitlist entries (admin only - currently exposed, requires auth protection).

**Response:**
```json
[
  {
    "id": 1,
    "email": "user1@example.com",
    "created_at": "2026-02-13T12:00:00Z"
  },
  {
    "id": 2,
    "email": "user2@example.com",
    "created_at": "2026-02-13T12:05:00Z"
  }
]
```

**Note:** Should be restricted to admins only in production.

---

## Authentication

### Sign Up

**Function:** `lib/auth-context.tsx` → `signUp()`

```tsx
const { signUp } = useAuth()

await signUp('user@example.com', 'password123', {
  data: {
    full_name: 'User Name'
  }
})
```

**Creates:**
- New row in `auth.users`
- Sends confirmation email (if enabled)

---

### Sign In

**Function:** `lib/auth-context.tsx` → `signIn()`

```tsx
const { signIn } = useAuth()

await signIn('user@example.com', 'password123')
```

**Returns:**
- User object
- Session token (stored in browser)

---

### Sign Out

**Function:** `lib/auth-context.tsx` → `signOut()`

```tsx
const { signOut } = useAuth()

await signOut()
```

**Clears:**
- Session token
- User state
- Redirects to home

---

### Forgot Password

**Function:** `lib/auth-context.tsx` → `resetPasswordForEmail()`

```tsx
const { resetPasswordForEmail } = useAuth()

await resetPasswordForEmail('user@example.com')
```

**Sends:**
- Reset link to email
- Link valid for 24 hours

---

## Examples: Common Queries

### Get Current User

```tsx
const { user } = useAuth()

console.log(user?.id)      // UUID
console.log(user?.email)   // Email
console.log(user?.created_at) // Join date
```

### Get User's Businesses

```tsx
const { data: businesses } = await supabase
  .from('businesses')
  .select('*')
  .eq('user_id', user.id)

console.log(businesses) // [{ id: ..., name: ..., user_id: ... }]
```

### Create Business

```tsx
const { data, error } = await supabase
  .from('businesses')
  .insert([
    {
      user_id: user.id,
      name: 'My Shop',
      country: 'Togo'
    }
  ])
  .select()

if (error) console.error(error)
console.log(data) // [{ id: ..., user_id: ..., name: ..., ... }]
```

### Delete Business

```tsx
const { error } = await supabase
  .from('businesses')
  .delete()
  .eq('id', businessId)
  .eq('user_id', user.id) // Ensure ownership

if (error) console.error(error)
```

### Count Waitlist

```tsx
const { count } = await supabase
  .from('waitlist')
  .select('*', { count: 'exact' })

console.log(count) // 150
```

---

## Data Relationships

```
auth.users (1) ──────── (Many) businesses
    │
    └──────── (Many) profiles
    └──────── (Many) orders* (future)
    └──────── (Many) transactions* (future)

waitlist (independent - no user_id)
```

---

## Migrations

Current migrations:

```
supabase/migrations/
└── 001_initial_schema.sql  (Creates waitlist table)
```

**To add new table:**

1. Create SQL file: `002_add_businesses_table.sql`
2. Run in Supabase SQL Editor
3. Verify in Tables UI

---

## Backups

Supabase automatically backs up daily (free tier, 7-day retention).

**To manually backup:**
1. Supabase Dashboard → Database → Backups
2. Click "Create backup"
3. Download when ready

---

## Performance Tips

### Use Indexes

For frequently queried columns:
```sql
CREATE INDEX idx_businesses_status ON businesses(status);
CREATE INDEX idx_businesses_created_at ON businesses(created_at DESC);
```

### Limit Query Results

Avoid fetching all data:
```tsx
// ❌ Slow - fetches all rows
const { data } = await supabase
  .from('businesses')
  .select('*')

// ✅ Fast - limit and paginate
const { data } = await supabase
  .from('businesses')
  .select('*')
  .range(0, 9)  // Fetch 10 rows
  .order('created_at', { ascending: false })
```

### Select Only Needed Columns

```tsx
// ❌ Fetches all columns
const { data } = await supabase
  .from('businesses')
  .select('*')

// ✅ Fast - only what you need
const { data } = await supabase
  .from('businesses')
  .select('id, name, country')
```

---

## Common Issues

### "RLS policy violation"

**Cause:** User trying to access another user's data  
**Fix:** Check RLS policies allow the operation

```sql
-- Allow users to see their own data
CREATE POLICY "Users see own data" 
  ON businesses FOR SELECT 
  USING (auth.uid() = user_id);
```

---

### "Foreign key constraint violation"

**Cause:** Referenced user doesn't exist  
**Fix:** Verify user_id exists in auth.users

```sql
-- This fails if user_id doesn't exist
INSERT INTO businesses (user_id, name)
VALUES ('invalid-uuid', 'My Shop');
```

---

### "Unique constraint violation"

**Cause:** Duplicate email in waitlist  
**Fix:** Check if email already exists before inserting

```tsx
const { data: existing } = await supabase
  .from('waitlist')
  .select('email')
  .eq('email', email)
  .single()

if (existing) {
  console.log('Email already signed up')
  return
}

// Then insert
```

---

## Useful SQL Commands

```sql
-- Check table structure
\d tablename

-- Count rows
SELECT COUNT(*) FROM tablename;

-- See all indexes
\di

-- Check RLS policies
SELECT * FROM pg_policies WHERE tablename = 'tablename';

-- View users
SELECT id, email, created_at FROM auth.users;

-- Delete all test data
DELETE FROM waitlist WHERE email LIKE '%test%';
```

---

## Supabase Dashboard Links

- **Database:** [app.supabase.com → Database](https://app.supabase.com)
- **Tables:** [Tables UI](https://app.supabase.com/project/_/editor)
- **SQL Editor:** [SQL Editor](https://app.supabase.com/project/_/sql)
- **Auth:** [Auth Management](https://app.supabase.com/project/_/auth/users)

---

## Next: Schema Additions

When ready, add these tables:

```sql
-- Transactions
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID REFERENCES businesses(id),
  amount DECIMAL(10, 2),
  currency VARCHAR(3) DEFAULT 'XOF',
  status VARCHAR(50),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Orders
CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID REFERENCES businesses(id),
  customer_name VARCHAR(255),
  status VARCHAR(50),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Products
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID REFERENCES businesses(id),
  name VARCHAR(255),
  price DECIMAL(10, 2),
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## Support

- **Supabase Docs:** https://supabase.com/docs
- **PostgreSQL Docs:** https://www.postgresql.org/docs/
- **RLS Guide:** https://supabase.com/docs/guides/auth/row-level-security

