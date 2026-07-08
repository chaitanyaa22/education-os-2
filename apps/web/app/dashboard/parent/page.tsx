'use client';

import { useAuth } from '@/lib/auth-context';
import { DashboardLayout } from '@/components/auth/DashboardLayout';
import { EmptyState } from '@/components/auth/EmptyState';

export default function ParentDashboard() {
  const { user } = useAuth();

  if (!user || user.role !== 'PARENT') {
    return null;
  }

  const guardedChildren = user.guardedPersonIds || [];

  return (
    <DashboardLayout title="Parent Portal">
      <div className="space-y-8">
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Your Children</h2>
          {guardedChildren.length === 0 ? (
            <EmptyState
              title="No children yet"
              description="When your child is enrolled in the school, their timeline will appear here."
              icon="👨‍👩‍👧"
            />
          ) : (
            <div className="space-y-2">
              {guardedChildren.map((childId) => (
                <div key={childId} className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <p className="font-medium text-gray-900">Child (Loading...)</p>
                  <p className="text-sm text-gray-600 mt-1">Click to view timeline</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
