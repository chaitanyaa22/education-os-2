'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { DashboardLayout } from '@/components/auth/DashboardLayout';
import { EmptyState } from '@/components/auth/EmptyState';
import { AnnouncementsPanel } from '@/components/announcements/AnnouncementsPanel';
import { StorageService } from '@/lib/auth';
import { GrowthProfile } from '@/components/insights/GrowthProfile';
import { ParentDigestPanel } from '@/components/insights/ParentDigestPanel';

interface GuardedChild {
  relation: string;
  person: {
    id: string;
    firstName: string;
    lastName: string;
    studentProfile?: { admissionNo: string } | null;
  };
}

interface ApprovedReport {
  id: string;
  personId: string;
  title: string;
  content: string;
  approvedAt: string | null;
  person?: { firstName: string; lastName: string };
}

export default function ParentDashboard() {
  const { user } = useAuth();
  const [children, setChildren] = useState<GuardedChild[]>([]);
  const [reports, setReports] = useState<ApprovedReport[]>([]);
  const [openReportId, setOpenReportId] = useState<string | null>(null);
  const [growthChildId, setGrowthChildId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!user || user.role !== 'PARENT') return;
    const headers = { Authorization: `Bearer ${StorageService.getToken()}` };
    Promise.all([
      fetch('/api/students/mine', { headers }).then((r) => r.json()),
      fetch('/api/reports/mine', { headers }).then((r) => r.json()),
    ])
      .then(([childrenData, reportsData]) => {
        if (Array.isArray(childrenData)) setChildren(childrenData);
        if (Array.isArray(reportsData)) setReports(reportsData);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [user]);

  if (!user || user.role !== 'PARENT') {
    return null;
  }

  return (
    <DashboardLayout title="Parent Portal" subtitle="Follow your child's growth, in their teachers' words.">
      <div className="space-y-8">
        <AnnouncementsPanel />

        <ParentDigestPanel />

        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Your Children</h2>
          {!loaded ? (
            <p className="text-gray-500 text-sm">Loading...</p>
          ) : children.length === 0 ? (
            <EmptyState
              title="No children linked yet"
              description="When the school links your child to your account, they will appear here."
              icon="👨‍👩‍👧"
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {children.map((c) => (
                <div key={c.person.id} className="p-4 border border-gray-200 rounded-lg">
                  <p className="font-medium text-gray-900">
                    {c.person.firstName} {c.person.lastName}
                  </p>
                  <p className="text-sm text-gray-600 mt-1">
                    Admission no: {c.person.studentProfile?.admissionNo || '—'} · You:{' '}
                    <span className="capitalize">{c.relation.toLowerCase()}</span>
                  </p>
                  <button
                    onClick={() =>
                      setGrowthChildId(growthChildId === c.person.id ? null : c.person.id)
                    }
                    className="mt-2 text-sm text-green-700 hover:underline"
                  >
                    {growthChildId === c.person.id ? 'Hide growth' : '🌱 View growth'}
                  </button>
                  {growthChildId === c.person.id && (
                    <div className="mt-3 border-t pt-3">
                      <GrowthProfile endpoint={`/api/insights/growth/child/${c.person.id}`} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-1">Progress Reports</h2>
          <p className="text-sm text-gray-500 mb-4">
            Reports written by your child&apos;s teacher and shared with you.
          </p>
          {!loaded ? (
            <p className="text-gray-500 text-sm">Loading...</p>
          ) : reports.length === 0 ? (
            <EmptyState
              title="No reports yet"
              description="When your child's teacher shares a progress report, it will appear here."
              icon="📨"
            />
          ) : (
            <ul className="divide-y">
              {reports.map((r) => (
                <li key={r.id} className="py-3">
                  <button
                    onClick={() => setOpenReportId(openReportId === r.id ? null : r.id)}
                    className="w-full text-left"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-900">{r.title}</p>
                        <p className="text-xs text-gray-500">
                          Shared {r.approvedAt ? new Date(r.approvedAt).toLocaleDateString() : ''}
                        </p>
                      </div>
                      <span className="text-blue-600 text-sm">
                        {openReportId === r.id ? 'Hide' : 'Read'}
                      </span>
                    </div>
                  </button>
                  {openReportId === r.id && (
                    <div className="mt-3 whitespace-pre-wrap text-sm text-gray-700 bg-gray-50 rounded-lg p-4">
                      {r.content}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
