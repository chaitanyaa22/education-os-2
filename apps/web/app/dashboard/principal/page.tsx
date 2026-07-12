'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { DashboardLayout } from '@/components/auth/DashboardLayout';
import { AnnouncementsPanel } from '@/components/announcements/AnnouncementsPanel';
import { CohortsPanel } from '@/components/insights/CohortsPanel';
import { StorageService } from '@/lib/auth';

interface Overview {
  counts: {
    students: number;
    teachers: number;
    parents: number;
    observations: number;
    observationsLast7Days: number;
    draftReports: number;
    approvedReports: number;
  };
  dimensions: { name: string; count: number }[];
  teacherActivity: { teacherName: string; teacherEmail: string; observationCount: number }[];
  atRisk: {
    needsAttention: { personId: string; name: string; reason: string }[];
    notObserved: { personId: string; name: string; reason: string }[];
  };
  recentEvents: {
    id: string;
    type: string;
    summary: string;
    dimensions: string[];
    occurredAt: string;
    studentName: string;
  }[];
}

function StatCard({
  label,
  value,
  sub,
  icon,
  accent = 'var(--brand-600)',
}: {
  label: string;
  value: number;
  sub?: string;
  icon?: string;
  accent?: string;
}) {
  return (
    <div className="card card-hover p-5 relative overflow-hidden">
      <div
        className="absolute -right-6 -top-6 h-20 w-20 rounded-full opacity-10"
        style={{ background: accent }}
      />
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
          {label}
        </p>
        {icon && <span className="text-lg">{icon}</span>}
      </div>
      <p className="text-3xl font-bold mt-2 tabular-nums">{value}</p>
      {sub && <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>{sub}</p>}
    </div>
  );
}

export default function PrincipalDashboard() {
  const { user } = useAuth();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || user.role !== 'PRINCIPAL') return;
    fetch('/api/principal/overview', {
      headers: { Authorization: `Bearer ${StorageService.getToken()}` },
    })
      .then((r) => {
        if (!r.ok) throw new Error('Failed to load overview');
        return r.json();
      })
      .then(setOverview)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load overview'));
  }, [user]);

  if (!user || user.role !== 'PRINCIPAL') {
    return null;
  }

  const maxDimension = overview?.dimensions[0]?.count || 1;

  return (
    <DashboardLayout title="Principal Dashboard" subtitle="A living picture of how your school is developing — beyond marks.">
      <div className="space-y-8">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-md text-sm">{error}</div>
        )}

        {!overview ? (
          <p className="text-gray-500">Loading school overview...</p>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard label="Students" value={overview.counts.students} icon="🎒" accent="var(--dim-academic)" />
              <StatCard label="Teachers" value={overview.counts.teachers} icon="📚" accent="var(--dim-communication)" />
              <StatCard
                label="Observations"
                value={overview.counts.observations}
                sub={`${overview.counts.observationsLast7Days} in the last 7 days`}
                icon="👁️"
                accent="var(--dim-self)"
              />
              <StatCard
                label="Reports shared"
                value={overview.counts.approvedReports}
                sub={`${overview.counts.draftReports} drafts pending`}
                icon="📨"
                accent="var(--dim-leadership)"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-white rounded-lg shadow p-6">
                <h3 className="text-lg font-semibold mb-1">Development Dimensions</h3>
                <p className="text-xs text-gray-500 mb-4">
                  What teachers are observing across the school
                </p>
                {overview.dimensions.length === 0 ? (
                  <p className="text-sm text-gray-500">No dimension-tagged observations yet.</p>
                ) : (
                  <div className="space-y-3">
                    {overview.dimensions.map((d) => (
                      <div key={d.name}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="capitalize font-medium">{d.name}</span>
                          <span className="text-gray-500">{d.count}</span>
                        </div>
                        <div className="w-full bg-gray-100 rounded-full h-2">
                          <div
                            className="bg-blue-600 h-2 rounded-full"
                            style={{ width: `${Math.round((d.count / maxDimension) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-lg shadow p-6">
                <h3 className="text-lg font-semibold mb-1">Teacher Activity</h3>
                <p className="text-xs text-gray-500 mb-4">Observations recorded per teacher</p>
                {overview.teacherActivity.length === 0 ? (
                  <p className="text-sm text-gray-500">No observations recorded yet.</p>
                ) : (
                  <ul className="divide-y">
                    {overview.teacherActivity.map((t) => (
                      <li key={t.teacherEmail} className="py-2.5 flex justify-between items-center">
                        <div>
                          <p className="text-sm font-medium">{t.teacherName}</p>
                          <p className="text-xs text-gray-500">{t.teacherEmail}</p>
                        </div>
                        <span className="text-sm font-semibold text-gray-700">
                          {t.observationCount} observation{t.observationCount === 1 ? '' : 's'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-white rounded-lg shadow p-6">
                <h3 className="text-lg font-semibold mb-1">⚠️ Needs Attention</h3>
                <p className="text-xs text-gray-500 mb-4">
                  2+ discipline-related observations in 30 days (rule-based, not AI)
                </p>
                {overview.atRisk.needsAttention.length === 0 ? (
                  <p className="text-sm text-gray-500">No students flagged.</p>
                ) : (
                  <ul className="divide-y">
                    {overview.atRisk.needsAttention.map((s) => (
                      <li key={s.personId} className="py-2">
                        <p className="text-sm font-medium">{s.name}</p>
                        <p className="text-xs text-gray-500">{s.reason}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="bg-white rounded-lg shadow p-6">
                <h3 className="text-lg font-semibold mb-1">👁️ Not Being Observed</h3>
                <p className="text-xs text-gray-500 mb-4">
                  No teacher observations in 45 days — these students are invisible to the graph
                </p>
                {overview.atRisk.notObserved.length === 0 ? (
                  <p className="text-sm text-gray-500">Every student has recent observations. 🎉</p>
                ) : (
                  <ul className="divide-y max-h-64 overflow-y-auto">
                    {overview.atRisk.notObserved.map((s) => (
                      <li key={s.personId} className="py-2">
                        <p className="text-sm font-medium">{s.name}</p>
                        <p className="text-xs text-gray-500">{s.reason}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <CohortsPanel />

            <AnnouncementsPanel canPost />

            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold mb-1">Recent Development Events</h3>
              <p className="text-xs text-gray-500 mb-4">
                Live feed from the school&apos;s development graph
              </p>
              {overview.recentEvents.length === 0 ? (
                <p className="text-sm text-gray-500">No events yet.</p>
              ) : (
                <ul className="divide-y">
                  {overview.recentEvents.map((e) => (
                    <li key={e.id} className="py-3">
                      <p className="text-sm text-gray-800">
                        <span className="font-medium">{e.studentName}:</span> {e.summary}
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {new Date(e.occurredAt).toLocaleString()} · {e.type.toLowerCase().replace(/_/g, ' ')}
                        {e.dimensions.length > 0 && <span> · {e.dimensions.join(', ')}</span>}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
