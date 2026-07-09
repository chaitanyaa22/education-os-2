'use client';

import { useAuth } from '@/lib/auth-context';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { DashboardLayout } from '@/components/auth/DashboardLayout';

export default function DashboardPage() {
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // Redirect to role-specific dashboard
    if (user) {
      switch (user.role) {
        case 'ADMIN':
          router.push('/dashboard/admin');
          break;
        case 'PRINCIPAL':
          router.push('/dashboard/principal');
          break;
        case 'TEACHER':
          router.push('/dashboard/teacher');
          break;
        case 'PARENT':
          router.push('/dashboard/parent');
          break;
        case 'STUDENT':
          router.push('/dashboard/student');
          break;
        default:
          break;
      }
    }
  }, [user, router]);

  return (
    <DashboardLayout title="Dashboard">
      <div>Redirecting...</div>
    </DashboardLayout>
  );
}
