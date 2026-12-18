'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Mark } from '@/components/Logo';
import ProgressButton from '@/components/ui/ProgressButton';
import { useAuth } from '@/context/AuthContext';

const INPUT =
  'mt-1.5 w-full rounded-md border border-line-strong bg-surface px-3 py-2.5 text-base outline-none placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/20';

export default function AuthForm({ mode }) {
  const isLogin = mode === 'login';
  const { user, loading, login, register } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace('/map');
  }, [loading, user, router]);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (isLogin) await login(form.email, form.password);
      else await register(form.name, form.email, form.password);
      router.replace('/map');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (loading || user) return <div className="p-8 text-sm text-muted">Loading...</div>;

  return (
    <div className="grid min-h-screen md:grid-cols-[0.9fr_1.1fr]">
      <aside className="hidden flex-col justify-between bg-brand p-10 text-paper md:flex">
        <Link href="/" className="inline-flex items-center gap-2.5" aria-label="Surakshit Assam, home">
          <Mark className="h-9 w-9" invert />
          <span className="font-serif text-xl font-semibold tracking-tight">Surakshit Assam</span>
        </Link>
        <div>
          <p className="max-w-sm font-serif text-3xl font-semibold leading-snug">
            Flood and drought indicators for Assam, built from free satellite data.
          </p>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-paper/80">
            33 districts, 2000 to 2023. An independent project, not an official warning system.
          </p>
        </div>
        <p className="text-xs text-paper/60">Sentinel-1, CHIRPS, SRTM, MODIS</p>
      </aside>

      <div className="flex items-center justify-center px-5 py-10">
        <form onSubmit={submit} className="w-full max-w-sm">
          <Link href="/" className="mb-8 inline-flex items-center gap-2.5 md:hidden" aria-label="Surakshit Assam, home">
            <Mark className="h-8 w-8" />
            <span className="font-serif text-lg font-semibold tracking-tight">Surakshit Assam</span>
          </Link>

          <h1 className="font-serif text-3xl font-semibold tracking-tight">
            {isLogin ? 'Log in' : 'Create an account'}
          </h1>
          <p className="mb-6 mt-1.5 text-sm text-ink-2">
            {isLogin ? 'Welcome back.' : 'An account lets you save analyses and generate reports.'}
          </p>

          {!isLogin && (
            <label className="mb-4 block text-sm font-medium">
              Name
              <input className={INPUT} value={form.name} onChange={set('name')} required minLength={2} autoComplete="name" />
            </label>
          )}
          <label className="mb-4 block text-sm font-medium">
            Email
            <input className={INPUT} type="email" value={form.email} onChange={set('email')} required autoComplete="email" />
          </label>
          <label className="mb-5 block text-sm font-medium">
            Password
            <input
              className={INPUT}
              type="password"
              value={form.password}
              onChange={set('password')}
              required
              minLength={isLogin ? 1 : 8}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
            />
            {!isLogin && <span className="mt-1 block text-xs font-normal text-muted">At least 8 characters</span>}
          </label>

          {error && (
            <p role="alert" className="mb-4 rounded-md bg-bad-bg px-3 py-2 text-sm text-bad">{error}</p>
          )}

          <ProgressButton type="submit" busy={busy} busyLabel={isLogin ? 'Logging in...' : 'Creating account...'} className="w-full">
            {isLogin ? 'Log in' : 'Create account'}
          </ProgressButton>

          <p className="mt-5 text-sm text-ink-2">
            {isLogin ? 'New here? ' : 'Already have an account? '}
            <Link className="font-semibold text-brand underline underline-offset-2" href={isLogin ? '/register' : '/login'}>
              {isLogin ? 'Create an account' : 'Log in'}
            </Link>
          </p>
          <p className="mt-8 text-sm">
            <Link href="/" className="text-muted hover:text-ink">Back to the home page</Link>
          </p>
        </form>
      </div>
    </div>
  );
}