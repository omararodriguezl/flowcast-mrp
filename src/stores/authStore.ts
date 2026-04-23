import { create } from 'zustand'
import type { User } from '@supabase/supabase-js'
import type { UserRole } from '../types/database'

interface AuthStore {
  user: User | null
  role: UserRole['role'] | null
  loading: boolean
  setUser: (user: User | null) => void
  setRole: (role: UserRole['role'] | null) => void
  setLoading: (loading: boolean) => void
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  role: null,
  loading: true,
  setUser: (user) => set({ user }),
  setRole: (role) => set({ role }),
  setLoading: (loading) => set({ loading }),
}))

export const canEdit = (role: UserRole['role'] | null) =>
  role === 'admin' || role === 'planner'

export const canDelete = (role: UserRole['role'] | null) =>
  role === 'admin'
