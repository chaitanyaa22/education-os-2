'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/lib/auth-context';

interface DashboardLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}

const ROLE_META: Record<string, { label: string; emoji: string; tint: string }> = {
  ADMIN: { label: 'Administrator', emoji: '🛠️', tint: '#4a44e0' },
  PRINCIPAL: { label: 'Principal', emoji: '🏛️', tint: '#7c3aed' },
  TEACHER: { label: 'Teacher', emoji: '📚', tint: '#0891b2' },
  PARENT: { label: 'Parent', emoji: '👨‍👩‍👧', tint: '#059669' },
  STUDENT: { label: 'Student', emoji: '🎒', tint: '#d97706' },
};

/**
 * Modern app shell — sticky glass top bar, gradient page banner, role-aware.
 */
export function DashboardLayout({ children, title, subtitle }: DashboardLayoutProps) {
  const router = useRouter();
  const { user, logout, isAuthenticated } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  if (!isAuthenticated || !user) {
    router.push('/auth/login');
    return null;
  }

  const role = ROLE_META[user.role] ?? { label: user.role, emoji: '•', tint: '#4a44e0' };

  const handleLogout = async () => {
    await logout();
    router.push('/auth/login');
  };

  return (
    <div className="min-h-screen" style={{ background: 'var(--background)' }}>
      {/* sticky glass top bar */}
      <header
        className="sticky top-0 z-40 border-b"
        style={{
          background: 'rgba(255,255,255,0.72)',
          backdropFilter: 'saturate(180%) blur(12px)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/dashboard" className="flex items-center gap-2.5 group">
            <span
              className="grid place-items-center h-9 w-9 rounded-xl text-white font-bold text-lg shadow-sm transition-transform group-hover:scale-105"
              style={{ background: 'linear-gradient(135deg, var(--brand-500), var(--brand-700))' }}
            >
              स
            </span>
            <span className="text-lg font-bold tracking-tight" style={{ color: 'var(--foreground)' }}>
              Sahayak
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 pr-3 mr-1 border-r" style={{ borderColor: 'var(--border)' }}>
              <span
                className="grid place-items-center h-8 w-8 rounded-full text-sm font-semibold text-white"
                style={{ background: role.tint }}
              >
                {role.emoji}
              </span>
              <div className="leading-tight">
                <p className="text-sm font-semibold" style={{ color: 'var(--foreground)' }}>
                  {role.label}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                  ID {user.userId.slice(0, 6)}
                </p>
              </div>
            </div>
            <button
              onClick={() => setMenuOpen((o) => !o)}
              onBlur={() => setTimeout(() => setMenuOpen(false), 150)}
              className="btn btn-ghost !px-2.5"
              aria-label="Account menu"
            >
              <span className="sm:hidden text-lg">{role.emoji}</span>
              <span className="hidden sm:inline text-sm">Account</span>
              <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor">
                <path d="M5 7l5 5 5-5" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" />
              </svg>
            </button>
            {menuOpen && (
              <div
                className="absolute right-4 top-14 w-44 rounded-xl border bg-surface shadow-lg py-1.5 animate-scale-in"
                style={{ borderColor: 'var(--border)', boxShadow: 'var(--shadow-lg)' }}
              >
                <p className="px-3 py-1.5 text-xs text-muted">Signed in as {role.label}</p>
                <button
                  onClick={handleLogout}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-brand-50"
                  style={{ color: 'var(--danger-fg)' }}
                >
                  Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* gradient page banner */}
      <div className="mesh">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">{title}</h1>
          {subtitle && <p className="text-white/80 mt-1.5 text-sm sm:text-base max-w-2xl">{subtitle}</p>}
        </div>
      </div>

      {/* content — pulled up to overlap the banner */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 pb-16">
        <div className="space-y-6 sm:space-y-8 animate-in">{children}</div>
      </main>
    </div>
  );
}
