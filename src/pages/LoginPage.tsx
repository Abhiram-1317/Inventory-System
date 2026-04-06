import { Fingerprint, KeyRound } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { LeatherButton } from '../components/skeuo/LeatherButton'
import { useAuthStore } from '../stores/useAuthStore'

export function LoginPage() {
  const profile = useAuthStore((state) => state.profile)
  const login = useAuthStore((state) => state.login)
  const loading = useAuthStore((state) => state.loading)
  const error = useAuthStore((state) => state.error)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  if (profile) return <Navigate to="/dashboard" replace />

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    await login(email, password)
  }

  return (
    <div className="min-h-screen bg-vault px-4 py-8 md:py-14">
      <div className="mx-auto max-w-md rounded-2xl border border-white/55 bg-paper-parchment p-6 shadow-vault">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="font-title text-3xl text-slate-900">Welcome Back</h1>
          <Fingerprint className="text-sky-700" />
        </div>
        <p className="mb-4 text-sm text-slate-700">Sign in to manage inventory, sales, and reports.</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-2">
            <span className="text-sm uppercase tracking-[0.2em] text-slate-500">Operator Email</span>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              autoComplete="email"
              required
              className="w-full rounded-xl border border-white/60 bg-white/60 px-3 py-2 font-lcd text-base text-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] outline-none transition duration-200 focus:border-sky-300 focus-visible:ring-2 focus-visible:ring-sky-300"
            />
          </label>

          <label className="block space-y-2">
            <span className="text-sm uppercase tracking-[0.2em] text-slate-500">Passcode</span>
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              autoComplete="current-password"
              required
              className="w-full rounded-xl border border-white/60 bg-white/60 px-3 py-2 font-lcd text-base text-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] outline-none transition duration-200 focus:border-sky-300 focus-visible:ring-2 focus-visible:ring-sky-300"
            />
          </label>

          {error ? <p className="text-sm text-red-600" aria-live="polite">{error}</p> : null}

          <LeatherButton type="submit" className="w-full" size="lg" variant="chrome" disabled={loading}>
            <span className="inline-flex items-center gap-2">
              <KeyRound size={16} /> {loading ? 'Signing in...' : 'Sign In'}
            </span>
          </LeatherButton>
        </form>
      </div>
    </div>
  )
}
