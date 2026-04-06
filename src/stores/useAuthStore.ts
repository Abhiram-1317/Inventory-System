import { create } from 'zustand'
import { api, clearAuthToken, getAuthToken, setAuthToken } from '../lib/api'
import type { Profile, UserRole } from '../types'

interface AuthState {
  profile: Profile | null
  loading: boolean
  initialized: boolean
  error: string | null
  init: () => Promise<void>
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  hasRole: (roles: UserRole[]) => boolean
}

export const useAuthStore = create<AuthState>((set, get) => ({
  profile: null,
  loading: false,
  initialized: false,
  error: null,
  async init() {
    const token = getAuthToken()
    if (!token) {
      set({ initialized: true, profile: null, loading: false, error: null })
      return
    }

    set({ loading: true, error: null })
    try {
      const profile = await api.get<Profile>('/auth/me')
      set({ loading: false, initialized: true, profile })
    } catch (error) {
      clearAuthToken()
      set({ loading: false, initialized: true, profile: null, error: (error as Error).message })
    }
  },
  async login(email, password) {
    set({ loading: true, error: null })
    try {
      const response = await api.post<{ token: string; profile: Profile }>('/auth/login', {
        email,
        password,
      }, { auth: false })
      setAuthToken(response.token)
      set({ profile: response.profile, loading: false, initialized: true, error: null })
    } catch (error) {
      set({ loading: false, error: (error as Error).message })
    }
  },
  async logout() {
    clearAuthToken()
    set({ profile: null })
  },
  hasRole(roles) {
    const role = get().profile?.role
    return role ? roles.includes(role) : false
  },
}))
