'use client';

import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { SignupForm } from '@/components/auth/SignupForm';
import { AuthShell } from '@/components/auth/AuthShell';
import { useEffect } from 'react';

export default function SignupPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    if (isAuthenticated) router.push('/dashboard');
  }, [isAuthenticated, router]);

  return (
    <AuthShell heading="Create your institution" subheading="Set up Sahayak for your school or coaching institute">
      <SignupForm onSuccess={() => router.push('/dashboard')} />
    </AuthShell>
  );
}
