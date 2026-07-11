'use client';

import React, { useEffect, useState } from 'react';
import { StorageService } from '@/lib/auth';

interface DigestChild {
  personId: string;
  childName: string;
  periodDays: number;
  highlights: { statement: string; reviewedAt: string | null; basedOn: string }[];
  practice: { summary: string; occurredAt: string }[];
  newReports: number;
}

/** Monthly digest — rule-composed from teacher-approved artifacts only (no AI text). */
export function ParentDigestPanel() {
  const [children, setChildren] = useState<DigestChild[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch('/api/insights/parent-digest', {
      headers: { Authorization: `Bearer ${StorageService.getToken()}` },
    })
      .then((r) => r.json())
      .then((d) => Array.isArray(d.children) && setChildren(d.children))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  if (!loaded) return null;
  const hasContent = children.some(
    (c) => c.highlights.length > 0 || c.practice.length > 0 || c.newReports > 0,
  );
  if (!hasContent) return null;

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-xl font-semibold mb-1">📬 This Month</h2>
      <p className="text-sm text-gray-500 mb-4">
        Teacher-reviewed highlights from the last 30 days — every item is based on real work.
      </p>
      <div className="space-y-5">
        {children.map((c) => (
          <div key={c.personId}>
            {children.length > 1 && <p className="text-sm font-semibold mb-2">{c.childName}</p>}
            <div className="space-y-2">
              {c.highlights.map((h, i) => (
                <div key={i} className="p-3 bg-green-50 border border-green-200 rounded-lg">
                  <p className="text-sm text-green-900 font-medium">✓ {h.statement}</p>
                  <p className="text-xs text-green-700 mt-1">Based on {h.basedOn}</p>
                </div>
              ))}
              {c.practice.length > 0 && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-xs font-semibold text-blue-900 mb-1">
                    Practice completed ({c.practice.length})
                  </p>
                  {c.practice.slice(0, 3).map((p, i) => (
                    <p key={i} className="text-xs text-blue-800">
                      • {p.summary}
                    </p>
                  ))}
                </div>
              )}
              {c.newReports > 0 && (
                <p className="text-xs text-gray-600">
                  📨 {c.newReports} new progress report{c.newReports === 1 ? '' : 's'} shared — see
                  Progress Reports below.
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
