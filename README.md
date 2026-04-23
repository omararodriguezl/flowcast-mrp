# FlowCast MRP — Private Label Rolling Forecast System

A full-stack MRP system for private label manufacturing. React + TypeScript + Supabase.

## Features

- **MRP Engine** — Demand explosion, net requirements, alert statuses (overdue/urgent/warning/ok/covered)
- **Rolling Forecast** — 4w / 8w / 12w / 6mo / 12mo supply/demand matrix with hover popovers
- **Sales Orders** — Confirmed + Forecast orders with MOQ and cartera days validation
- **Automatic inventory consumption** when orders move to "In Production"
- **Purchase Orders** — Kanban + Table views, receive POs to update stock automatically
- **Import Excel** — 5 templates (raw materials, supplies, products, orders, inventory)
- **Export** — PDF purchase requirements, Excel MRP matrix, inventory snapshots
- **Dark Mode / Light Mode** — persisted in localStorage, toggle in navbar
- **i18n** — English + Spanish with instant toggle
- **Auth** — 3 roles: admin / planner / viewer with full RLS

## Tech Stack

- React 18 + TypeScript + Vite
- Tailwind CSS (dark mode `class` strategy)
- Supabase (PostgreSQL + Auth + RLS)
- TanStack Query v5
- React Router v6
- date-fns, SheetJS, jsPDF + autotable, Zustand, react-i18next, lucide-react

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Create Supabase Project

1. Go to supabase.com → New Project → name: `flowcast-mrp`
2. Copy **Project URL** and **anon public key** from Settings → API

### 3. Create `.env.local`

```
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

### 4. Run migrations in Supabase SQL Editor

Run in order:
1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_rls.sql`

### 5. Load seed data (optional but recommended)

Run `supabase/seed.sql` — creates demo data that generates MRP alerts.

### 6. Create admin user

In Supabase → Authentication → Users → Add User, then:

```sql
INSERT INTO user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users WHERE email = 'your@email.com';
```

### 7. Start dev server

```bash
npm run dev
```

## Project Structure

```
src/
├── components/layout/    Sidebar, Navbar, Layout
├── components/ui/        Button, Card, Modal, Table, Badge, Input, Toast...
├── hooks/                TanStack Query hooks (useSupabaseQuery.ts)
├── i18n/                 EN + ES translations
├── pages/                One file per route
├── services/mrpEngine.ts MRP calculation engine
├── stores/               authStore, themeStore (Zustand)
├── types/database.ts     TypeScript types for all tables
└── lib/supabase.ts       Supabase client

supabase/
├── migrations/001_initial_schema.sql
├── migrations/002_rls.sql
└── seed.sql
```

## MRP Engine

1. Fetch all active sales order lines in the forecast window
2. Explode demand: `quantity × quantity_per_unit` per component
3. Aggregate: sum by raw_material_id / supply_id
4. Net requirements: `net_to_buy = max(0, total_needed - stock - on_order)`
5. Alert status by days until order deadline:
   - `overdue` ≤ 0 · `urgent` 1–7 · `warning` 8–14 · `ok` >14 · `covered` net=0

## User Roles

| Role    | Read | Write | Delete |
|---------|------|-------|--------|
| admin   | ✓    | ✓     | ✓      |
| planner | ✓    | ✓     | ✗      |
| viewer  | ✓    | ✗     | ✗      |

## Deploy to Vercel

1. Push to GitHub
2. Import at vercel.com
3. Add env vars: `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`
4. Deploy → auto-deploys on every push
