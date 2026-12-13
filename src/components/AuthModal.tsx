import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { login, register } from '../lib/api';
import type { User } from '../types';

interface AuthModalProps {
  initialMode: 'login' | 'register';
  onClose: () => void;
  onSuccess: (user: User) => void;
}

export function AuthModal({ initialMode, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === 'register') {
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const result =
        mode === 'login'
          ? await login(identifier, password)
          : await register(email, password);
      onSuccess(result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2C2528]/35 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#EAE3DC] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="auth-modal-title"
              className="font-display text-xl font-bold text-[#2C2528]"
            >
              {mode === 'login' ? 'Sign in to Petsgo' : 'Create your account'}
            </h2>
            <p className="mt-1 text-sm text-[#6E6367]">
              {mode === 'login'
                ? 'Access your orders, notifications, or owner studio.'
                : 'Register with your email to order Adopt Me pets.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#8A7F83] hover:bg-[#F7F3EF] hover:text-[#2C2528] transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 flex rounded-xl bg-[#F4EFEA] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-white text-[#2C2528] shadow-xs'
                : 'text-[#6E6367] hover:text-[#2C2528]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors cursor-pointer ${
              mode === 'register'
                ? 'bg-white text-[#2C2528] shadow-xs'
                : 'text-[#6E6367] hover:text-[#2C2528]'
            }`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'login' ? (
            <div>
              <label
                htmlFor="login-identifier"
                className="block text-sm font-medium text-[#2C2528]"
              >
                Email or Username
              </label>
              <input
                id="login-identifier"
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.com or owner name"
                className="mt-1.5 w-full rounded-xl border border-[#DDD5CE] bg-white px-3.5 py-2.5 text-sm text-[#2C2528] placeholder:text-[#A3989C] focus:border-[#D95D7E] focus:outline-none focus:ring-2 focus:ring-[#D95D7E]/20"
              />
            </div>
          ) : (
            <div>
              <label
                htmlFor="register-email"
                className="block text-sm font-medium text-[#2C2528]"
              >
                Email address
              </label>
              <input
                id="register-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded-xl border border-[#DDD5CE] bg-white px-3.5 py-2.5 text-sm text-[#2C2528] placeholder:text-[#A3989C] focus:border-[#D95D7E] focus:outline-none focus:ring-2 focus:ring-[#D95D7E]/20"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-password"
              className="block text-sm font-medium text-[#2C2528]"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter your password'}
              className="mt-1.5 w-full rounded-xl border border-[#DDD5CE] bg-white px-3.5 py-2.5 text-sm text-[#2C2528] placeholder:text-[#A3989C] focus:border-[#D95D7E] focus:outline-none focus:ring-2 focus:ring-[#D95D7E]/20"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-confirm-password"
                className="block text-sm font-medium text-[#2C2528]"
              >
                Confirm password
              </label>
              <input
                id="auth-confirm-password"
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className="mt-1.5 w-full rounded-xl border border-[#DDD5CE] bg-white px-3.5 py-2.5 text-sm text-[#2C2528] placeholder:text-[#A3989C] focus:border-[#D95D7E] focus:outline-none focus:ring-2 focus:ring-[#D95D7E]/20"
              />
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-[#F3C6CF] bg-[#FDF2F4] px-3.5 py-2.5 text-sm text-[#A62844]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#D95D7E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#C24668] disabled:opacity-60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D95D7E] focus-visible:ring-offset-2"
          >
            {submitting
              ? mode === 'login'
                ? 'Signing in...'
                : 'Creating account...'
              : mode === 'login'
              ? 'Sign In'
              : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
