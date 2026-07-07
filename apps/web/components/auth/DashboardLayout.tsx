'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';

interface DashboardLayoutProps {
  children: React.ReactNode;
  title: string;
}

/**
 * Dashboard layout with role-based navigation
 */
export function DashboardLayout({ children, title }: DashboardLayoutProps) {
  const router = useRouter();
  const { user, logout, isAuthenticated } = useAuth();

  if (!isAuthenticated || !user) {
    router.push('/auth/login');
    return null;
  }

  const handleLogout = async () => {
    await logout();
    router.push('/auth/login');
  };

  // Role-based nav items
  const navItems: { label: string; href: string; roles: string[] }[] = [
    { label: 'Dashboard', href: '/dashboard', roles: ['ADMIN', 'PRINCIPAL', 'TEACHER', 'PARENT'] },
    { label: 'Staff', href: '/dashboard/admin/staff', roles: ['ADMIN', 'PRINCIPAL'] },
    { label: 'Classes', href: '/dashboard/admin/classes', roles: ['ADMIN'] },
  ];

  const visibleNavItems = navItems.filter((item) => item.roles.includes(user.role));

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top bar */}
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <Link href="/dashboard" className="text-2xl font-bold text-blue-600">
              Sahayak
            </Link>
            <nav className="hidden sm:flex gap-6">
              {visibleNavItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="text-gray-600 hover:text-gray-900 font-medium"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-sm text-gray-600">
              <p className="font-medium">User ID: {user.userId.slice(0, 8)}</p>
              <p className="text-xs text-gray-500 capitalize">{user.role}</p>
            </div>
            <button
              onClick={handleLogout}
              className="px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-md"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">{title}</h1>
        {children}
      </main>
    </div>
  );
}
