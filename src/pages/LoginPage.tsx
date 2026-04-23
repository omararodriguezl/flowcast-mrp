import { useState } from 'react'
import { TrendingUp } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { toast } from '../components/ui/Toast'

type Mode = 'login' | 'register' | 'forgot' | 'reset'

interface LoginPageProps {
  initialMode?: Mode
  onResetDone?: () => void
}

export function LoginPage({ initialMode = 'login', onResetDone }: LoginPageProps) {
  const [mode, setMode] = useState<Mode>(initialMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [forgotSent, setForgotSent] = useState(false)

  const reset = (next: Mode) => {
    setMode(next)
    setPassword('')
    setConfirmPassword('')
    setForgotSent(false)
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
    } catch {
      toast.error('Invalid email or password')
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirmPassword) { toast.error('Passwords do not match'); return }
    if (password.length < 6) { toast.error('Password must be at least 6 characters'); return }
    setLoading(true)
    try {
      const { error } = await supabase.auth.signUp({ email, password })
      if (error) throw error
      toast.success('Account created — check your email to confirm')
      reset('login')
    } catch (err: any) {
      toast.error(err.message || 'Could not create account')
    } finally {
      setLoading(false)
    }
  }

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin,
      })
      if (error) throw error
      setForgotSent(true)
    } catch (err: any) {
      toast.error(err.message || 'Could not send reset email')
    } finally {
      setLoading(false)
    }
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirmPassword) { toast.error('Passwords do not match'); return }
    if (password.length < 6) { toast.error('Password must be at least 6 characters'); return }
    setLoading(true)
    try {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
      toast.success('Password updated successfully')
      await supabase.auth.signOut()
      onResetDone?.()
      reset('login')
    } catch (err: any) {
      toast.error(err.message || 'Could not update password')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0A0F1E] flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
            <TrendingUp size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">FlowCast</h1>
            <p className="text-xs text-gray-500 dark:text-gray-400 -mt-0.5">MRP System</p>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-sm p-6">

          {/* ── LOGIN ── */}
          {mode === 'login' && (
            <>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">Welcome back</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">Sign in to your account</p>
              <form onSubmit={handleLogin} className="flex flex-col gap-4">
                <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com" required autoComplete="email" />
                <div>
                  <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••" required autoComplete="current-password" />
                  <button type="button" onClick={() => reset('forgot')}
                    className="text-xs text-blue-600 dark:text-blue-400 mt-1 hover:underline float-right">
                    Forgot password?
                  </button>
                </div>
                <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full mt-1">
                  Sign In
                </Button>
              </form>
              <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-4">
                No account?{' '}
                <button onClick={() => reset('register')} className="text-blue-600 dark:text-blue-400 font-medium hover:underline">
                  Create one
                </button>
              </p>
            </>
          )}

          {/* ── REGISTER ── */}
          {mode === 'register' && (
            <>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">Create account</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">Enter your details to get started</p>
              <form onSubmit={handleRegister} className="flex flex-col gap-4">
                <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com" required autoComplete="email" />
                <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••" required autoComplete="new-password" hint="Minimum 6 characters" />
                <Input label="Confirm Password" type="password" value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••" required autoComplete="new-password" />
                <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
                  Create Account
                </Button>
              </form>
              <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-4">
                Already have an account?{' '}
                <button onClick={() => reset('login')} className="text-blue-600 dark:text-blue-400 font-medium hover:underline">
                  Sign in
                </button>
              </p>
            </>
          )}

          {/* ── FORGOT PASSWORD ── */}
          {mode === 'forgot' && (
            <>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">Reset password</h2>
              {forgotSent ? (
                <div className="text-center py-4">
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Reset link sent to</p>
                  <p className="font-medium text-gray-900 dark:text-gray-100 mb-4">{email}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-5">
                    Check your inbox and click the link to set a new password.
                  </p>
                  <Button variant="secondary" size="sm" onClick={() => reset('login')}>
                    Back to Sign In
                  </Button>
                </div>
              ) : (
                <>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
                    Enter your email and we'll send you a reset link.
                  </p>
                  <form onSubmit={handleForgot} className="flex flex-col gap-4">
                    <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com" required autoComplete="email" />
                    <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
                      Send Reset Link
                    </Button>
                  </form>
                  <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-4">
                    <button onClick={() => reset('login')} className="text-blue-600 dark:text-blue-400 font-medium hover:underline">
                      Back to Sign In
                    </button>
                  </p>
                </>
              )}
            </>
          )}

          {/* ── SET NEW PASSWORD (recovery link) ── */}
          {mode === 'reset' && (
            <>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">Set new password</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
                Choose a new password for your account.
              </p>
              <form onSubmit={handleResetPassword} className="flex flex-col gap-4">
                <Input label="New Password" type="password" value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••" required autoComplete="new-password" hint="Minimum 6 characters" />
                <Input label="Confirm Password" type="password" value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••" required autoComplete="new-password" />
                <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
                  Update Password
                </Button>
              </form>
            </>
          )}
        </div>

        <p className="text-center text-xs text-gray-400 dark:text-gray-600 mt-4">
          FlowCast MRP · Private Label Manufacturing
        </p>
      </div>
    </div>
  )
}
