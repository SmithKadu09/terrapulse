'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function AuthForm({ mode }) {
  const isLogin = mode === 'login';
  const { user, loading, login, register } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace('/');
  }, [loading, user, router]);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (isLogin) await login(form.email, form.password);
      else await register(form.name, form.email, form.password);
      router.replace('/');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (loading || user) return <div className="p-8 text-slate-500">Loading...</div>;

  const input =
    'mt-1 w-full rounded-md border border-slate-300 px-3 py-2 focus:border-emerald-600 focus:outline-none';

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-xl bg-white p-6 shadow">
        <h1 className="text-2xl font-bold text-emerald-700">TerraPulse</h1>
        <p className="mb-5 text-sm text-slate-500">
          {isLogin ? 'Log in to your account' : 'Create an account'}
        </p>

        {!isLogin && (
          <label className="mb-3 block text-sm font-medium">
            Name
            <input className={input} value={form.name} onChange={set('name')} required minLength={2} />
          </label>
        )}
        <label className="mb-3 block text-sm font-medium">
          Email
          <input className={input} type="email" value={form.email} onChange={set('email')} required />
        </label>
        <label className="mb-4 block text-sm font-medium">
          Password
          <input
            className={input}
            type="password"
            value={form.password}
            onChange={set('password')}
            required
            minLength={isLogin ? 1 : 8}
          />
          {!isLogin && <span className="text-xs text-slate-500">At least 8 characters</span>}
        </label>

        {error && <p className="mb-3 rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <button
          disabled={busy}
          className="w-full rounded-md bg-emerald-700 py-2 font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          {busy ? 'Please wait...' : isLogin ? 'Log in' : 'Create account'}
        </button>

        <p className="mt-4 text-center text-sm text-slate-600">
          {isLogin ? (
            <>No account? <Link className="text-emerald-700 underline" href="/register">Register</Link></>
          ) : (
            <>Already registered? <Link className="text-emerald-700 underline" href="/login">Log in</Link></>
          )}
        </p>
      </form>
    </div>
  );
}