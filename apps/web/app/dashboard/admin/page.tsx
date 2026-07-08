'use client';

import { useAuth } from '@/lib/auth-context';
import { DashboardLayout } from '@/components/auth/DashboardLayout';
import { EmptyState } from '@/components/auth/EmptyState';
import { useState } from 'react';

export default function AdminDashboard() {
  const { user } = useAuth();
  const [showInviteModal, setShowInviteModal] = useState(false);

  if (!user || user.role !== 'ADMIN') {
    return null;
  }

  return (
    <DashboardLayout title="Institution Admin">
      <div className="space-y-8">
        {/* Institution info card */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Institution Info</h2>
          <p className="text-gray-600">Institution ID: {user.institutionId}</p>
        </div>

        {/* Staff management */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold">Staff Management</h2>
            <button
              onClick={() => setShowInviteModal(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              + Invite Staff
            </button>
          </div>

          <EmptyState
            title="No staff yet"
            description="Invite your first teacher to get started"
            ctaText="Invite Staff"
            onCta={() => setShowInviteModal(true)}
            icon="👥"
          />
        </div>

        {/* Invite modal (simple placeholder) */}
        {showInviteModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
            <div className="bg-white rounded-lg p-8 max-w-md w-full mx-4">
              <h3 className="text-lg font-semibold mb-4">Invite Staff Member</h3>
              <form onSubmit={(e) => {
                e.preventDefault();
                setShowInviteModal(false);
              }} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Email
                  </label>
                  <input type="email" className="w-full px-3 py-2 border border-gray-300 rounded-md" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Role
                  </label>
                  <select className="w-full px-3 py-2 border border-gray-300 rounded-md">
                    <option>TEACHER</option>
                    <option>PRINCIPAL</option>
                    <option>ADMIN</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                  >
                    Send Invite
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowInviteModal(false)}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
