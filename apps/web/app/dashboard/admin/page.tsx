'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { DashboardLayout } from '@/components/auth/DashboardLayout';
import { AnnouncementsPanel } from '@/components/announcements/AnnouncementsPanel';
import { TimetableManager } from '@/components/timetable/TimetableManager';
import { AiUsagePanel } from '@/components/admin/AiUsagePanel';
import { StorageService } from '@/lib/auth';

interface StaffUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  status: string;
}

const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${StorageService.getToken()}`,
});

export default function AdminDashboard() {
  const { user } = useAuth();
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('TEACHER');
  const [inviteMessage, setInviteMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [roleFilter, setRoleFilter] = useState<string>('STAFF');

  const loadUsers = useCallback(() => {
    if (!user) return;
    fetch(`/api/institution/${user.institutionId}/users`, { headers: authHeaders() })
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setUsers(data))
      .catch(() => {});
  }, [user]);

  useEffect(loadUsers, [loadUsers]);

  if (!user || user.role !== 'ADMIN') {
    return null;
  }

  const sendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInviteMessage(null);
    setIsLoading(true);
    try {
      const response = await fetch('/api/auth/invite', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to send invite');
      }
      const data = await response.json();
      setInviteMessage(data.message || `Invite sent to ${inviteEmail}`);
      setInviteEmail('');
      loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send invite');
    } finally {
      setIsLoading(false);
    }
  };

  const staffRoles = ['ADMIN', 'PRINCIPAL', 'TEACHER'];
  const filtered =
    roleFilter === 'STAFF'
      ? users.filter((u) => staffRoles.includes(u.role))
      : users.filter((u) => u.role === roleFilter);

  const countBy = (role: string) => users.filter((u) => u.role === role).length;

  return (
    <DashboardLayout title="Institution Admin" subtitle="Manage people, timetables, announcements, and AI usage.">
      <div className="space-y-8">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            ['Teachers', countBy('TEACHER')],
            ['Students', countBy('STUDENT')],
            ['Parents', countBy('PARENT')],
            ['Principals', countBy('PRINCIPAL')],
            ['Admins', countBy('ADMIN')],
          ].map(([label, n]) => (
            <div key={label as string} className="bg-white rounded-lg shadow p-4">
              <p className="text-gray-600 text-xs font-medium">{label}</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{n}</p>
            </div>
          ))}
        </div>

        <AnnouncementsPanel canPost />

        <AiUsagePanel />

        <TimetableManager />

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold">People</h2>
            <button
              onClick={() => {
                setShowInviteModal(true);
                setInviteMessage(null);
                setError(null);
              }}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              + Invite Staff
            </button>
          </div>

          <div className="flex gap-2 mb-4">
            {['STAFF', 'STUDENT', 'PARENT'].map((f) => (
              <button
                key={f}
                onClick={() => setRoleFilter(f)}
                className={`px-3 py-1 rounded-full border text-xs transition ${
                  roleFilter === f
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-gray-700 border-gray-300 hover:border-blue-400'
                }`}
              >
                {f === 'STAFF' ? 'Staff' : f.charAt(0) + f.slice(1).toLowerCase() + 's'}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <p className="text-sm text-gray-500">No users in this group yet.</p>
          ) : (
            <div className="max-h-96 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-gray-500 sticky top-0 bg-white">
                  <tr>
                    <th className="py-2">Name</th>
                    <th className="py-2">Email</th>
                    <th className="py-2">Role</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2 font-medium">{u.fullName}</td>
                      <td className="py-2 text-gray-600">{u.email}</td>
                      <td className="py-2 capitalize">{u.role.toLowerCase()}</td>
                      <td className="py-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs ${
                            u.status === 'ACTIVE'
                              ? 'bg-green-100 text-green-800'
                              : 'bg-yellow-100 text-yellow-800'
                          }`}
                        >
                          {u.status.toLowerCase()}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {showInviteModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-8 max-w-md w-full mx-4">
              <h3 className="text-lg font-semibold mb-4">Invite Staff Member</h3>
              <form onSubmit={sendInvite} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    disabled={isLoading}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    disabled={isLoading}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="TEACHER">TEACHER</option>
                    <option value="PRINCIPAL">PRINCIPAL</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </div>
                {inviteMessage && (
                  <div className="p-2 bg-green-50 border border-green-200 text-green-700 rounded-md text-sm">
                    {inviteMessage} (they set their password via the invite link — email sending
                    coming soon)
                  </div>
                )}
                {error && (
                  <div className="p-2 bg-red-50 border border-red-200 text-red-700 rounded-md text-sm">
                    {error}
                  </div>
                )}
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={isLoading || !inviteEmail}
                    className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400"
                  >
                    {isLoading ? 'Sending...' : 'Send Invite'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowInviteModal(false)}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
                  >
                    Close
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
