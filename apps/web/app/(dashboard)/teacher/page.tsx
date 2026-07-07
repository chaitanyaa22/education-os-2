'use client';

import { useAuth } from '@/lib/auth-context';
import { DashboardLayout } from '@/components/auth/DashboardLayout';

export default function TeacherDashboard() {
  const { user } = useAuth();

  if (!user || user.role !== 'TEACHER') {
    return null;
  }

  return (
    <DashboardLayout title="Teacher Dashboard">
      <div className="space-y-8">
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Welcome, {user.fullName || user.email}</h2>
          <p className="text-gray-600 mb-6">
            Here you can manage your lessons, assessments, and student observations.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button className="p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 text-center">
              <div className="text-2xl mb-2">📝</div>
              <p className="font-semibold">New Lesson Plan</p>
            </button>
            <button className="p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 text-center">
              <div className="text-2xl mb-2">✏️</div>
              <p className="font-semibold">New Assessment</p>
            </button>
            <button className="p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 text-center">
              <div className="text-2xl mb-2">👁️</div>
              <p className="font-semibold">Add Observation</p>
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4">Your Classes</h3>
          <p className="text-gray-600">Classes assigned to you will appear here (Phase 2 feature)</p>
        </div>
      </div>
    </DashboardLayout>
  );
}
