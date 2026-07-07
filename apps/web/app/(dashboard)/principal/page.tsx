'use client';

import { useAuth } from '@/lib/auth-context';
import { DashboardLayout } from '@/components/auth/DashboardLayout';

export default function PrincipalDashboard() {
  const { user } = useAuth();

  if (!user || user.role !== 'PRINCIPAL') {
    return null;
  }

  return (
    <DashboardLayout title="Principal Dashboard">
      <div className="space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-lg shadow p-6">
            <p className="text-gray-600 text-sm font-medium">Total Students</p>
            <p className="text-4xl font-bold text-gray-900 mt-2">—</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <p className="text-gray-600 text-sm font-medium">Total Teachers</p>
            <p className="text-4xl font-bold text-gray-900 mt-2">—</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <p className="text-gray-600 text-sm font-medium">Total Classes</p>
            <p className="text-4xl font-bold text-gray-900 mt-2">—</p>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Staff Management</h2>
          <p className="text-gray-600">Staff list and management features will appear here (Phase 2)</p>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Observations & Reports</h2>
          <p className="text-gray-600">You can review observations and reports here (Phase 2)</p>
        </div>
      </div>
    </DashboardLayout>
  );
}
