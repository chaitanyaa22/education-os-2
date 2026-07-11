'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { StorageService } from '@/lib/auth';

const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${StorageService.getToken()}`,
});

interface EvidenceRef {
  refTable: string;
  refId: string;
  excerpt: string;
  occurredAt: string;
}

interface Signal {
  id: string;
  studentName: string;
  personId: string;
  dimensionCode: string;
  subDimension?: string | null;
  statement: string;
  confidence: number;
  rationale: string;
  theoryBasis?: string | null;
  evidence: EvidenceRef[];
  createdAt: string;
}

const DIMENSION_META: Record<string, { label: string; color: string }> = {
  ACADEMIC_MASTERY: { label: 'Academic Mastery', color: 'bg-blue-100 text-blue-800' },
  COMMUNICATION: { label: 'Communication', color: 'bg-sky-100 text-sky-800' },
  CRITICAL_THINKING: { label: 'Critical Thinking', color: 'bg-violet-100 text-violet-800' },
  CREATIVITY: { label: 'Creativity', color: 'bg-pink-100 text-pink-800' },
  LEADERSHIP_COLLABORATION: { label: 'Leadership & Collab', color: 'bg-amber-100 text-amber-800' },
  SELF_DIRECTED_LEARNING: { label: 'Self-Directed Learning', color: 'bg-green-100 text-green-800' },
  DIGITAL_AI_LITERACY: { label: 'Digital & AI Literacy', color: 'bg-cyan-100 text-cyan-800' },
  PURPOSE_CHARACTER: { label: 'Purpose & Character', color: 'bg-rose-100 text-rose-800' },
};

const confidenceBand = (c: number) => (c >= 0.7 ? 'Strong' : c >= 0.5 ? 'Moderate' : 'Early');

const SOURCE_LABELS: Record<string, string> = {
  Reflection: 'Student reflection',
  QuizAttempt: 'Quiz attempt',
  ObservationNote: 'Teacher observation',
  AgentMessage: 'Companion question',
};

export function SignalsReviewPanel() {
  const [signals, setSignals] = useState<Signal[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [openEvidenceId, setOpenEvidenceId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch('/api/intelligence/signals?status=PROPOSED', { headers: authHeaders() })
      .then((r) => r.json())
      .then((d) => Array.isArray(d) && setSignals(d))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  useEffect(load, [load]);

  const act = async (id: string, action: 'approve' | 'dismiss', body?: object) => {
    setError(null);
    setBusyId(id);
    try {
      const res = await fetch(`/api/intelligence/signals/${id}/${action}`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(body ?? {}),
      });
      if (!res.ok) throw new Error((await res.json()).message || 'Action failed');
      setEditingId(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  // group by student
  const byStudent = signals.reduce<Record<string, Signal[]>>((acc, s) => {
    (acc[s.studentName] ??= []).push(s);
    return acc;
  }, {});

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-lg font-semibold">
          🧠 Development Signals{' '}
          {signals.length > 0 && (
            <span className="ml-1 px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs align-middle">
              {signals.length} to review
            </span>
          )}
        </h3>
      </div>
      <p className="text-xs text-gray-500 mb-4">
        AI-proposed hypotheses from student activity. Nothing enters a student&apos;s record until
        you approve it.
      </p>

      {error && <div className="mb-3 p-2 bg-red-50 border border-red-200 text-red-700 rounded-md text-sm">{error}</div>}

      {!loaded ? (
        <p className="text-sm text-gray-500">Loading...</p>
      ) : signals.length === 0 ? (
        <p className="text-sm text-gray-500">
          No pending signals. Use &quot;Analyze&quot; on a student to generate new hypotheses from
          their recent activity.
        </p>
      ) : (
        <div className="space-y-5">
          {Object.entries(byStudent).map(([student, list]) => (
            <div key={student}>
              <p className="text-sm font-semibold text-gray-700 mb-2">{student}</p>
              <div className="space-y-3">
                {list.map((s) => {
                  const meta = DIMENSION_META[s.dimensionCode] ?? {
                    label: s.dimensionCode,
                    color: 'bg-gray-100 text-gray-800',
                  };
                  return (
                    <div key={s.id} className="border rounded-lg p-3">
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${meta.color}`}>
                          {meta.label}
                        </span>
                        <span className="text-xs text-gray-500">
                          {confidenceBand(s.confidence)} · {s.confidence.toFixed(2)}
                        </span>
                        {s.theoryBasis && (
                          <span className="text-xs text-gray-400">📖 {s.theoryBasis}</span>
                        )}
                      </div>

                      {editingId === s.id ? (
                        <textarea
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          rows={2}
                          maxLength={200}
                          className="w-full px-2 py-1.5 border border-blue-300 rounded-md text-sm"
                        />
                      ) : (
                        <p className="text-sm text-gray-800">{s.statement}</p>
                      )}

                      <details className="mt-2" open={openEvidenceId === s.id}>
                        <summary
                          className="text-xs text-blue-600 cursor-pointer"
                          onClick={(e) => {
                            e.preventDefault();
                            setOpenEvidenceId(openEvidenceId === s.id ? null : s.id);
                          }}
                        >
                          Why the AI suggests this · {s.evidence.length} evidence item
                          {s.evidence.length === 1 ? '' : 's'}
                        </summary>
                        <div className="mt-2 space-y-1.5">
                          <p className="text-xs text-gray-600 italic">{s.rationale}</p>
                          {s.evidence.map((e, i) => (
                            <div key={i} className="text-xs bg-gray-50 rounded p-2">
                              <span className="font-medium text-gray-500">
                                {SOURCE_LABELS[e.refTable] || e.refTable} ·{' '}
                                {new Date(e.occurredAt).toLocaleDateString()}
                              </span>
                              <p className="text-gray-700 mt-0.5">&quot;{e.excerpt}&quot;</p>
                            </div>
                          ))}
                        </div>
                      </details>

                      <div className="flex gap-2 mt-3">
                        {editingId === s.id ? (
                          <>
                            <button
                              onClick={() => act(s.id, 'approve', { editedStatement: editText })}
                              disabled={busyId === s.id || editText.length < 15}
                              className="px-3 py-1.5 bg-green-600 text-white text-xs font-medium rounded-md hover:bg-green-700 disabled:bg-gray-400"
                            >
                              Save & Approve
                            </button>
                            <button
                              onClick={() => setEditingId(null)}
                              className="px-3 py-1.5 border border-gray-300 text-gray-700 text-xs rounded-md"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => act(s.id, 'approve')}
                              disabled={busyId === s.id}
                              className="px-3 py-1.5 bg-green-600 text-white text-xs font-medium rounded-md hover:bg-green-700 disabled:bg-gray-400"
                            >
                              ✓ Approve
                            </button>
                            <button
                              onClick={() => {
                                setEditingId(s.id);
                                setEditText(s.statement);
                              }}
                              className="px-3 py-1.5 border border-gray-300 text-gray-700 text-xs rounded-md hover:bg-gray-50"
                            >
                              ✎ Edit & approve
                            </button>
                            <button
                              onClick={() => act(s.id, 'dismiss')}
                              disabled={busyId === s.id}
                              className="px-3 py-1.5 text-gray-500 text-xs rounded-md hover:text-red-600"
                            >
                              Dismiss
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
