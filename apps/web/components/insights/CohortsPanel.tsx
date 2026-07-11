'use client';

import React, { useEffect, useState } from 'react';
import { StorageService } from '@/lib/auth';

interface CohortRow {
  suppressed?: boolean;
  minN?: number;
  label?: string;
  studentCount?: number;
  dimensionCounts?: Record<string, number>;
  bloomAccuracy?: Record<string, { correct: number; total: number }>;
  quizParticipationPct?: number;
}

interface Cohorts {
  minCohortSize: number;
  cohorts: CohortRow[];
  signalThroughput: Record<string, number>;
  dimensions: { code: string; name: string }[];
}

const SHORT_DIM: Record<string, string> = {
  ACADEMIC_MASTERY: 'Acad',
  COMMUNICATION: 'Comm',
  CRITICAL_THINKING: 'Think',
  CREATIVITY: 'Create',
  LEADERSHIP_COLLABORATION: 'Lead',
  SELF_DIRECTED_LEARNING: 'Self',
  DIGITAL_AI_LITERACY: 'Digital',
  PURPOSE_CHARACTER: 'Purpose',
};

export function CohortsPanel() {
  const [data, setData] = useState<Cohorts | null>(null);

  useEffect(() => {
    fetch('/api/insights/cohorts', {
      headers: { Authorization: `Bearer ${StorageService.getToken()}` },
    })
      .then((r) => r.json())
      .then((d) => d.cohorts && setData(d))
      .catch(() => {});
  }, []);

  if (!data) return null;

  const bloomPct = (b?: Record<string, { correct: number; total: number }>) => {
    if (!b) return null;
    const totals = Object.values(b).reduce(
      (acc, v) => ({ c: acc.c + v.correct, t: acc.t + v.total }),
      { c: 0, t: 0 },
    );
    return totals.t ? Math.round((totals.c / totals.t) * 100) : null;
  };

  const st = data.signalThroughput;

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h3 className="text-lg font-semibold mb-1">🧭 Cohort Development Analytics</h3>
      <p className="text-xs text-gray-500 mb-4">
        Aggregates only — groups smaller than {data.minCohortSize} students are hidden to protect
        privacy. AI signal pipeline: {st.PROPOSED ?? 0} proposed · {st.APPROVED ?? 0} approved ·{' '}
        {st.DISMISSED ?? 0} dismissed by teachers.
      </p>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-gray-500">
              <th className="py-2 pr-2">Cohort</th>
              <th className="py-2 px-2 text-center">Students</th>
              <th className="py-2 px-2 text-center">Quiz participation</th>
              <th className="py-2 px-2 text-center">Practice accuracy</th>
              {data.dimensions.map((d) => (
                <th key={d.code} className="py-2 px-1 text-center" title={d.name}>
                  {SHORT_DIM[d.code] || d.code}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.cohorts.map((c, i) =>
              c.suppressed ? (
                <tr key={i}>
                  <td className="py-2 pr-2 text-gray-400 italic" colSpan={4 + data.dimensions.length}>
                    {c.label || 'Cohort'} — hidden to protect privacy (fewer than {c.minN} students)
                  </td>
                </tr>
              ) : (
                <tr key={i}>
                  <td className="py-2 pr-2 font-medium whitespace-nowrap">{c.label}</td>
                  <td className="py-2 px-2 text-center">{c.studentCount}</td>
                  <td className="py-2 px-2 text-center">{c.quizParticipationPct}%</td>
                  <td className="py-2 px-2 text-center">
                    {bloomPct(c.bloomAccuracy) !== null ? `${bloomPct(c.bloomAccuracy)}%` : '—'}
                  </td>
                  {data.dimensions.map((d) => (
                    <td key={d.code} className="py-2 px-1 text-center text-gray-600">
                      {c.dimensionCounts?.[d.code] ?? 0}
                    </td>
                  ))}
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
      <p className="text-[10px] text-gray-400 mt-2">
        Dimension columns show evidence counts (observations, reflections, practice, approved
        signals) — engagement, not scores.
      </p>
    </div>
  );
}
