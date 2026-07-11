'use client';

import React, { useEffect, useState } from 'react';
import { StorageService } from '@/lib/auth';

const authHeaders = () => ({ Authorization: `Bearer ${StorageService.getToken()}` });

interface ClassInsights {
  className: string;
  studentCount: number;
  bloomMatrix: Record<string, { correct: number; total: number }>;
  dimensions: { code: string; name: string }[];
  coverage: {
    personId: string;
    studentName: string;
    counts: Record<string, number>;
    unobservedDimensions: number;
  }[];
  pendingSignals: number;
  lowConfidenceGrades: number;
  quizzesTaken: number;
}

const BLOOM_ORDER = ['REMEMBER', 'UNDERSTAND', 'APPLY', 'ANALYZE', 'EVALUATE', 'CREATE'];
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

export function ClassInsightsPanel() {
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);
  const [classId, setClassId] = useState('');
  const [insights, setInsights] = useState<ClassInsights | null>(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    fetch('/api/timetable/classes', { headers: authHeaders() })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d) && d.length) {
          setClasses(d);
          setClassId((prev) => prev || d[0].id);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!classId) return;
    setInsights(null);
    fetch(`/api/insights/class/${classId}`, { headers: authHeaders() })
      .then((r) => r.json())
      .then((d) => d.className && setInsights(d))
      .catch(() => {});
  }, [classId]);

  const heatColor = (n: number) =>
    n === 0 ? 'bg-red-50 text-red-400' : n < 3 ? 'bg-amber-50 text-amber-700' : 'bg-green-50 text-green-700';

  const rows = insights ? (showAll ? insights.coverage : insights.coverage.slice(0, 6)) : [];

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-lg font-semibold">📊 Class Insights</h3>
        <select
          value={classId}
          onChange={(e) => setClassId(e.target.value)}
          className="px-3 py-1.5 border border-gray-300 rounded-md text-sm"
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              Class {c.name}
            </option>
          ))}
        </select>
      </div>
      <p className="text-xs text-gray-500 mb-4">
        How the class thinks (from real practice) and who you haven&apos;t seen yet
      </p>

      {!insights ? (
        <p className="text-sm text-gray-500">Loading...</p>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xl font-bold">{insights.quizzesTaken}</p>
              <p className="text-xs text-gray-500">quizzes taken</p>
            </div>
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xl font-bold">{insights.pendingSignals}</p>
              <p className="text-xs text-gray-500">signals to review</p>
            </div>
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xl font-bold">{insights.lowConfidenceGrades}</p>
              <p className="text-xs text-gray-500">grades to check</p>
            </div>
          </div>

          {Object.keys(insights.bloomMatrix).length > 0 && (
            <div>
              <h4 className="text-sm font-semibold mb-2">Thinking levels — class accuracy</h4>
              <div className="space-y-1.5">
                {BLOOM_ORDER.filter((b) => insights.bloomMatrix[b]?.total > 0).map((b) => {
                  const { correct, total } = insights.bloomMatrix[b];
                  const pct = Math.round((correct / total) * 100);
                  return (
                    <div key={b}>
                      <div className="flex justify-between text-xs mb-0.5">
                        <span className="capitalize">{b.toLowerCase()}</span>
                        <span className="text-gray-500">{pct}% ({correct}/{total})</span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-2">
                        <div
                          className={`h-2 rounded-full ${pct >= 70 ? 'bg-green-500' : pct >= 40 ? 'bg-blue-500' : 'bg-amber-500'}`}
                          style={{ width: `${Math.max(pct, 4)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <h4 className="text-sm font-semibold mb-1">Evidence coverage — who needs your eyes</h4>
            <p className="text-xs text-gray-500 mb-2">
              Students with the least evidence first — they&apos;re invisible to the development graph.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-gray-500">
                    <th className="py-1.5 pr-2">Student</th>
                    {insights.dimensions.map((d) => (
                      <th key={d.code} className="py-1.5 px-1 text-center" title={d.name}>
                        {SHORT_DIM[d.code] || d.code}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((r) => (
                    <tr key={r.personId}>
                      <td className="py-1.5 pr-2 font-medium whitespace-nowrap">{r.studentName}</td>
                      {insights.dimensions.map((d) => (
                        <td key={d.code} className="py-1 px-1 text-center">
                          <span className={`inline-block w-7 rounded ${heatColor(r.counts[d.code] ?? 0)}`}>
                            {r.counts[d.code] ?? 0}
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {insights.coverage.length > 6 && (
              <button onClick={() => setShowAll(!showAll)} className="mt-2 text-xs text-blue-600 hover:underline">
                {showAll ? 'Show fewer' : `Show all ${insights.coverage.length} students`}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
