'use client';

import { useAuth } from '@/context/AuthContext';

export default function DashboardPage() {
  const { user } = useAuth();

  return (
    <div className="rounded-xl bg-white p-6 shadow">
      <h1 className="text-2xl font-bold">Welcome, {user.name}</h1>
      <p className="mt-2 text-slate-600">
        You are logged in. The analysis dashboard comes next.
      </p>
    </div>
  );
}