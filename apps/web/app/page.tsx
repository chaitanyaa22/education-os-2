'use client';

import { MODULE_REGISTRY } from '@sahayak/shared';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

const STAKEHOLDERS = [
  { emoji: '📚', label: 'Teachers', line: 'Lessons, quizzes, observations, reports' },
  { emoji: '🎒', label: 'Students', line: 'Practice, an AI companion, their own growth' },
  { emoji: '👨‍👩‍👧', label: 'Parents', line: 'Approved reports & monthly digests' },
  { emoji: '🏛️', label: 'Principals', line: 'School-wide development analytics' },
];

export default function Home() {
  const { isAuthenticated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isAuthenticated) router.push('/dashboard');
  }, [isAuthenticated, router]);

  return (
    <main className="min-h-screen">
      {/* hero */}
      <section className="mesh relative overflow-hidden">
        <div className="max-w-6xl mx-auto px-6 pt-10 pb-24 sm:pt-16 sm:pb-32">
          <nav className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span
                className="grid place-items-center h-9 w-9 rounded-xl text-white font-bold text-lg"
                style={{ background: 'rgba(255,255,255,0.18)', backdropFilter: 'blur(4px)' }}
              >
                स
              </span>
              <span className="text-lg font-bold text-white tracking-tight">Sahayak</span>
            </div>
            <Link
              href="/auth/login"
              className="text-sm font-medium text-white/90 hover:text-white transition-colors"
            >
              Log in →
            </Link>
          </nav>

          <div className="mt-16 sm:mt-24 max-w-3xl animate-in">
            <span className="chip" style={{ background: 'rgba(255,255,255,0.16)', color: '#fff' }}>
              The Human Development OS
            </span>
            <h1 className="mt-4 text-4xl sm:text-6xl font-bold text-white tracking-tight leading-[1.05]">
              One platform.<br />One development graph.<br />
              <span style={{ color: 'var(--accent-400)' }}>Every stakeholder.</span>
            </h1>
            <p className="mt-5 text-lg text-white/85 max-w-xl leading-relaxed">
              Students learn and practice on Sahayak. Our AI reads those interactions — grounded in
              real developmental science — to reveal how each child thinks, comprehends, and grows.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/auth/signup"
                className="btn !bg-white !text-[color:var(--brand-700)] !px-6 !py-3 !text-base shadow-lg hover:!-translate-y-0.5"
              >
                Get started — it&apos;s free to try
              </Link>
              <Link
                href="/auth/login"
                className="btn !px-6 !py-3 !text-base text-white border border-white/30 hover:!bg-white/10"
              >
                I have an account
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* stakeholder cards — pulled over the hero */}
      <section className="max-w-6xl mx-auto px-6 -mt-16 relative z-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STAKEHOLDERS.map((s, i) => (
            <div key={s.label} className="card card-hover p-5 animate-in" style={{ animationDelay: `${i * 60}ms` }}>
              <div className="text-3xl">{s.emoji}</div>
              <p className="mt-3 font-semibold">{s.label}</p>
              <p className="text-sm text-muted mt-1 leading-snug">{s.line}</p>
            </div>
          ))}
        </div>
      </section>

      {/* modules */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Built as modules on one shared spine
          </h2>
          <p className="text-muted mt-2">
            Every capability toggles per institution — schools and coaching institutes, one codebase.
          </p>
        </div>
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {MODULE_REGISTRY.map((m) => (
            <div key={m.id} className="card card-hover p-5 flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{m.name}</p>
                <p className="text-xs text-muted mt-1">Module</p>
              </div>
              <span
                className="chip shrink-0"
                style={
                  m.defaultEnabled
                    ? { background: 'var(--success-bg)', color: 'var(--success-fg)' }
                    : { background: '#f1f3f6', color: '#4b5563' }
                }
              >
                {m.defaultEnabled ? 'default on' : 'opt-in'}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* footer cta */}
      <section className="mesh">
        <div className="max-w-4xl mx-auto px-6 py-16 text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Bring human development to your school
          </h2>
          <p className="text-white/80 mt-2">CBSE grades 6–8 seeded first · schools & coaching institutes</p>
          <Link
            href="/auth/signup"
            className="btn !bg-white !text-[color:var(--brand-700)] !px-6 !py-3 !text-base mt-6 shadow-lg hover:!-translate-y-0.5"
          >
            Create your institution
          </Link>
        </div>
      </section>
    </main>
  );
}
