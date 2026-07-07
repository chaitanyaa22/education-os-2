'use client';

import { MODULE_REGISTRY } from '@sahayak/shared';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function Home() {
  const { isAuthenticated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isAuthenticated) {
      router.push('/dashboard');
    }
  }, [isAuthenticated, router]);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Sahayak</h1>
        <p className="mt-1 text-sm opacity-70">
          The Human Development OS — one platform, one graph, every stakeholder.
        </p>
      </div>

      <div className="rounded-xl border p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide opacity-60">
          Platform modules
        </h2>
        <ul className="mt-2 space-y-1">
          {MODULE_REGISTRY.map((m) => (
            <li key={m.id} className="flex items-center justify-between text-sm">
              <span>{m.name}</span>
              <span className="rounded-full border px-2 py-0.5 text-xs opacity-60">
                {m.defaultEnabled ? 'default on' : 'opt-in'}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-3">
        <Link
          href="/auth/signup"
          className="block w-full text-center px-4 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700"
        >
          Get Started
        </Link>
        <p className="text-center text-sm text-gray-600">
          Have an account?{' '}
          <Link href="/auth/login" className="text-blue-600 hover:underline">
            Log in
          </Link>
        </p>
      </div>

      <p className="text-xs opacity-50">
        Phase 0 scaffold · CBSE grades 6–8 seeded first · schools & coaching institutes
      </p>
    </main>
  );
}
