'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { StorageService } from '@/lib/auth';

const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${StorageService.getToken()}`,
});

interface QuizListItem {
  id: string;
  title: string;
  topic: string;
  grade: number;
  status: 'DRAFT' | 'PUBLISHED' | 'CLOSED';
  totalMarks: number;
  className: string;
  questionCount: number;
  attemptCount: number;
}

interface QuizQuestion {
  id: string;
  orderIndex: number;
  type: 'MCQ' | 'SHORT_ANSWER';
  prompt: string;
  options?: { key: string; label: string }[] | null;
  correctOptionKey?: string | null;
  modelAnswer?: string | null;
  marks: string | number;
  bloomLevel: string;
  reasoningType: string;
}

interface QuizDetail extends QuizListItem {
  questions: QuizQuestion[];
}

interface ClassGroup {
  id: string;
  name: string;
  grade: number | null;
}

interface ResultRow {
  attemptId: string;
  studentName: string;
  marksObtained: number;
  lowConfidence: {
    responseId: string;
    answerText: string | null;
    marksAwarded: number;
    aiConfidence: number;
    feedback: string | null;
  }[];
}

export function TeacherQuizzesPanel() {
  const [quizzes, setQuizzes] = useState<QuizListItem[]>([]);
  const [classes, setClasses] = useState<ClassGroup[]>([]);
  const [showGenerate, setShowGenerate] = useState(false);
  const [detail, setDetail] = useState<QuizDetail | null>(null);
  const [results, setResults] = useState<{ title: string; totalMarks: number; rows: ResultRow[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // generate form state
  const [classGroupId, setClassGroupId] = useState('');
  const [subjectName, setSubjectName] = useState('Mathematics');
  const [topic, setTopic] = useState('');
  const [questionCount, setQuestionCount] = useState(8);

  const load = useCallback(() => {
    fetch('/api/quizzes', { headers: authHeaders() })
      .then((r) => r.json())
      .then((d) => Array.isArray(d) && setQuizzes(d))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
    fetch('/api/timetable/classes', { headers: authHeaders() })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d)) {
          setClasses(d);
          if (d.length) setClassGroupId((prev) => prev || d[0].id);
        }
      })
      .catch(() => {});
  }, [load]);

  const selectedClass = classes.find((c) => c.id === classGroupId);

  const generate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/quizzes/generate', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          classGroupId,
          subjectName,
          grade: selectedClass?.grade ?? 7,
          topic,
          questionCount,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).message || 'Generation failed');
      const quiz = await res.json();
      setShowGenerate(false);
      setTopic('');
      load();
      openDetail(quiz.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed');
    } finally {
      setBusy(false);
    }
  };

  const openDetail = async (id: string) => {
    setResults(null);
    const res = await fetch(`/api/quizzes/${id}`, { headers: authHeaders() });
    if (res.ok) setDetail(await res.json());
  };

  const publish = async (id: string) => {
    setBusy(true);
    try {
      await fetch(`/api/quizzes/${id}/publish`, { method: 'POST', headers: authHeaders() });
      setDetail(null);
      load();
    } finally {
      setBusy(false);
    }
  };

  const setCorrectKey = async (questionId: string, key: string) => {
    await fetch(`/api/quizzes/questions/${questionId}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ correctOptionKey: key }),
    });
    if (detail) openDetail(detail.id);
  };

  const removeQuestion = async (questionId: string) => {
    const res = await fetch(`/api/quizzes/questions/${questionId}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (!res.ok) setError((await res.json()).message || 'Could not remove');
    if (detail) openDetail(detail.id);
  };

  const openResults = async (q: QuizListItem) => {
    setDetail(null);
    const res = await fetch(`/api/quizzes/${q.id}/results`, { headers: authHeaders() });
    if (res.ok) {
      const data = await res.json();
      setResults({ title: data.quiz.title, totalMarks: data.quiz.totalMarks, rows: data.attempts });
    }
  };

  const override = async (responseId: string, marks: number) => {
    await fetch(`/api/quizzes/responses/${responseId}/override`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ marksAwarded: marks }),
    });
    // refresh open results
    const current = quizzes.find((q) => results && q.title === results.title);
    if (current) openResults(current);
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold">🎯 Practice Quizzes</h3>
          <p className="text-xs text-gray-500">
            Digital quizzes — auto-graded, Bloom-tagged, results feed each student&apos;s timeline
          </p>
        </div>
        <button
          onClick={() => setShowGenerate(!showGenerate)}
          className="px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700"
        >
          {showGenerate ? 'Cancel' : '✨ New Quiz'}
        </button>
      </div>

      {showGenerate && (
        <form onSubmit={generate} className="mb-6 p-4 bg-gray-50 rounded-lg space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <select
              value={classGroupId}
              onChange={(e) => setClassGroupId(e.target.value)}
              disabled={busy}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  Class {c.name}
                </option>
              ))}
            </select>
            <select
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              disabled={busy}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm"
            >
              {['Mathematics', 'Science', 'English', 'Social Studies', 'Hindi'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Topic, e.g. Fractions and Decimals"
            disabled={busy}
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
          />
          <label className="text-sm text-gray-700 block">
            Questions:{' '}
            <input
              type="number"
              value={questionCount}
              min={4}
              max={20}
              onChange={(e) => setQuestionCount(parseInt(e.target.value))}
              disabled={busy}
              className="w-16 px-2 py-1 border border-gray-300 rounded-md"
            />
          </label>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={busy || topic.length < 3}
            className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:bg-gray-400"
          >
            {busy ? 'Generating... (30-60s)' : 'Generate Draft Quiz'}
          </button>
        </form>
      )}

      {quizzes.length === 0 ? (
        <p className="text-sm text-gray-500">No quizzes yet — generate your first one.</p>
      ) : (
        <ul className="divide-y">
          {quizzes.map((q) => (
            <li key={q.id} className="py-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">{q.title}</p>
                <p className="text-xs text-gray-500">
                  Class {q.className} · {q.questionCount} questions · {q.totalMarks} marks ·{' '}
                  {q.attemptCount} attempt{q.attemptCount === 1 ? '' : 's'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    q.status === 'PUBLISHED'
                      ? 'bg-green-100 text-green-800'
                      : 'bg-yellow-100 text-yellow-800'
                  }`}
                >
                  {q.status.toLowerCase()}
                </span>
                {q.status === 'DRAFT' ? (
                  <button onClick={() => openDetail(q.id)} className="text-sm text-blue-600 hover:underline">
                    Review
                  </button>
                ) : (
                  <button onClick={() => openResults(q)} className="text-sm text-blue-600 hover:underline">
                    Results
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Draft review modal */}
      {detail && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b p-5 flex items-center justify-between">
              <div>
                <h3 className="font-semibold">{detail.title}</h3>
                <p className="text-xs text-gray-500">
                  Review questions & correct answers, then publish to the class
                </p>
              </div>
              <button onClick={() => setDetail(null)} className="text-gray-500 text-2xl leading-none">
                ×
              </button>
            </div>
            <div className="p-5 space-y-4">
              {detail.questions.map((q, i) => (
                <div key={q.id} className="border rounded-lg p-3">
                  <div className="flex justify-between gap-2">
                    <p className="text-sm font-medium">
                      Q{i + 1}. {q.prompt}
                    </p>
                    {detail.status === 'DRAFT' && (
                      <button
                        onClick={() => removeQuestion(q.id)}
                        className="text-xs text-gray-400 hover:text-red-600 shrink-0"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {q.bloomLevel.toLowerCase()} · {q.reasoningType} · {Number(q.marks)} mark
                    {Number(q.marks) === 1 ? '' : 's'}
                  </p>
                  {q.type === 'MCQ' && q.options ? (
                    <div className="mt-2 space-y-1">
                      {q.options.map((o) => (
                        <label key={o.key} className="flex items-center gap-2 text-sm">
                          <input
                            type="radio"
                            name={`correct-${q.id}`}
                            checked={q.correctOptionKey === o.key}
                            disabled={detail.status !== 'DRAFT'}
                            onChange={() => setCorrectKey(q.id, o.key)}
                          />
                          <span className={q.correctOptionKey === o.key ? 'font-medium text-green-700' : ''}>
                            {o.key}) {o.label}
                          </span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-gray-600 bg-gray-50 rounded p-2">
                      <span className="text-xs font-medium text-gray-500">Marking rubric: </span>
                      {q.modelAnswer}
                    </p>
                  )}
                </div>
              ))}
              {error && <p className="text-sm text-red-600">{error}</p>}
              {detail.status === 'DRAFT' && (
                <button
                  onClick={() => publish(detail.id)}
                  disabled={busy}
                  className="w-full px-4 py-2 bg-green-600 text-white font-medium rounded-md hover:bg-green-700 disabled:bg-gray-400"
                >
                  ✓ Publish to Class
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Results modal */}
      {results && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b p-5 flex items-center justify-between">
              <div>
                <h3 className="font-semibold">Results — {results.title}</h3>
                <p className="text-xs text-gray-500">Low-confidence AI grades are flagged for your review</p>
              </div>
              <button onClick={() => setResults(null)} className="text-gray-500 text-2xl leading-none">
                ×
              </button>
            </div>
            <div className="p-5">
              {results.rows.length === 0 ? (
                <p className="text-sm text-gray-500">No submissions yet.</p>
              ) : (
                <ul className="divide-y">
                  {results.rows.map((r) => (
                    <li key={r.attemptId} className="py-3">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium">{r.studentName}</span>
                        <span>
                          {r.marksObtained}/{results.totalMarks}
                        </span>
                      </div>
                      {r.lowConfidence.map((lc) => (
                        <div key={lc.responseId} className="mt-2 p-2 bg-amber-50 border border-amber-200 rounded text-xs space-y-1">
                          <p className="font-medium text-amber-800">
                            ⚠ AI unsure (confidence {Math.round(lc.aiConfidence * 100)}%) — awarded {lc.marksAwarded}
                          </p>
                          <p className="text-gray-700">&quot;{lc.answerText}&quot;</p>
                          <div className="flex gap-2 items-center">
                            <span>Override marks:</span>
                            {[0, 1, 2, 3].map((m) => (
                              <button
                                key={m}
                                onClick={() => override(lc.responseId, m)}
                                className="px-2 py-0.5 border rounded hover:bg-white"
                              >
                                {m}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
