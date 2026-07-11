'use client';

import React, { useEffect, useRef, useState } from 'react';
import { StorageService } from '@/lib/auth';

const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${StorageService.getToken()}`,
});

interface AssignedQuiz {
  id: string;
  title: string;
  topic: string;
  totalMarks: number;
  timeLimitMin: number | null;
  questionCount: number;
  attempt: { id: string; status: string; marksObtained: number | null } | null;
}

interface TakingQuestion {
  id: string;
  orderIndex: number;
  type: 'MCQ' | 'SHORT_ANSWER';
  prompt: string;
  options?: { key: string; label: string }[] | null;
  marks: number;
}

interface Taking {
  attemptId: string;
  quiz: { id: string; title: string; topic: string; timeLimitMin: number | null; totalMarks: number };
  questions: TakingQuestion[];
}

interface ResultQuestion {
  id: string;
  prompt: string;
  type: 'MCQ' | 'SHORT_ANSWER';
  options?: { key: string; label: string }[] | null;
  bloomLevel: string;
  marks: number;
  yourAnswer?: string | null;
  correctOptionKey?: string | null;
  modelAnswer?: string | null;
  isCorrect: boolean;
  marksAwarded: number;
  feedback?: string | null;
}

interface AttemptResult {
  attemptId: string;
  quizTitle: string;
  marksObtained: number;
  totalMarks: number;
  bloomStrip: { level: string; correct: number; total: number }[];
  questions: ResultQuestion[];
}

const BLOOM_LABELS: Record<string, string> = {
  REMEMBER: 'Recall',
  UNDERSTAND: 'Understanding',
  APPLY: 'Application',
  ANALYZE: 'Analysis',
  EVALUATE: 'Evaluation',
  CREATE: 'Creating',
};

export function PracticeTab() {
  const [assigned, setAssigned] = useState<AssignedQuiz[]>([]);
  const [taking, setTaking] = useState<Taking | null>(null);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  // telemetry: first-touch time + change counts per question
  const telemetry = useRef<Record<string, { firstTouchMs?: number; changes: number }>>({});
  const startedAt = useRef<number>(0);

  const load = () => {
    fetch('/api/quizzes/assigned', { headers: authHeaders() })
      .then((r) => r.json())
      .then((d) => Array.isArray(d) && setAssigned(d))
      .catch(() => {})
      .finally(() => setLoaded(true));
  };

  useEffect(load, []);

  const start = async (quizId: string) => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/quizzes/${quizId}/attempts`, {
        method: 'POST',
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error((await res.json()).message || 'Could not start');
      const data = await res.json();
      setTaking(data);
      setAnswers({});
      telemetry.current = {};
      startedAt.current = Date.now();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start');
    } finally {
      setBusy(false);
    }
  };

  const recordAnswer = (questionId: string, value: string) => {
    const t = (telemetry.current[questionId] ??= { changes: 0 });
    if (t.firstTouchMs === undefined) t.firstTouchMs = Date.now() - startedAt.current;
    t.changes += 1;
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const submit = async () => {
    if (!taking) return;
    setError(null);
    setBusy(true);
    try {
      const payload = {
        answers: taking.questions.map((q) => {
          const t = telemetry.current[q.id];
          return {
            questionId: q.id,
            ...(q.type === 'MCQ'
              ? { selectedOptionKey: answers[q.id] || undefined }
              : { answerText: answers[q.id] || undefined }),
            timeMs: t?.firstTouchMs,
            answerChanges: t?.changes ?? 0,
          };
        }),
      };
      const res = await fetch(`/api/quizzes/attempts/${taking.attemptId}/submit`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error((await res.json()).message || 'Submit failed');
      setResult(await res.json());
      setTaking(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submit failed');
    } finally {
      setBusy(false);
    }
  };

  const viewResult = async (attemptId: string) => {
    const res = await fetch(`/api/quizzes/attempts/${attemptId}`, { headers: authHeaders() });
    if (res.ok) setResult(await res.json());
  };

  const answeredCount = taking ? taking.questions.filter((q) => answers[q.id]?.trim()).length : 0;

  // ---------- result view ----------
  if (result) {
    return (
      <div className="space-y-4">
        <div className="bg-white rounded-lg shadow p-6 text-center">
          <p className="text-4xl mb-1">🎉</p>
          <h2 className="font-semibold text-lg">{result.quizTitle}</h2>
          <p className="text-3xl font-bold mt-2">
            {result.marksObtained}
            <span className="text-lg text-gray-500">/{result.totalMarks}</span>
          </p>
          <div className="flex flex-wrap justify-center gap-2 mt-4">
            {result.bloomStrip.map((b) => (
              <span
                key={b.level}
                className={`px-3 py-1 rounded-full text-xs font-medium ${
                  b.correct === b.total
                    ? 'bg-green-100 text-green-800'
                    : b.correct === 0
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-blue-100 text-blue-800'
                }`}
              >
                {BLOOM_LABELS[b.level] || b.level} {b.correct}/{b.total}
              </span>
            ))}
          </div>
          <p className="text-xs text-gray-500 mt-3">
            This is about your own growth — it goes on your timeline, never compared with anyone.
          </p>
        </div>

        <div className="bg-white rounded-lg shadow p-6 space-y-4">
          {result.questions.map((q, i) => (
            <div key={q.id} className={`border rounded-lg p-3 ${q.isCorrect ? 'border-green-200' : 'border-amber-200'}`}>
              <p className="text-sm font-medium">
                {q.isCorrect ? '✅' : '🔍'} Q{i + 1}. {q.prompt}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {q.marksAwarded}/{q.marks} marks
              </p>
              {q.type === 'MCQ' && q.options ? (
                <div className="mt-2 text-sm space-y-0.5">
                  {q.options.map((o) => (
                    <p
                      key={o.key}
                      className={
                        o.key === q.correctOptionKey
                          ? 'text-green-700 font-medium'
                          : o.key === q.yourAnswer && !q.isCorrect
                            ? 'text-amber-700 line-through'
                            : 'text-gray-600'
                      }
                    >
                      {o.key}) {o.label}
                      {o.key === q.yourAnswer && ' ← your answer'}
                    </p>
                  ))}
                </div>
              ) : (
                <div className="mt-2 text-sm space-y-2">
                  <p className="bg-gray-50 rounded p-2 text-gray-700">{q.yourAnswer || '(not answered)'}</p>
                  {q.feedback && <p className="text-blue-800 bg-blue-50 rounded p-2">💬 {q.feedback}</p>}
                </div>
              )}
            </div>
          ))}
          <button
            onClick={() => setResult(null)}
            className="w-full px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700"
          >
            Back to Practice
          </button>
        </div>
      </div>
    );
  }

  // ---------- taking view ----------
  if (taking) {
    return (
      <div className="space-y-4">
        <div className="bg-white rounded-lg shadow p-4 sticky top-0 z-10 flex justify-between items-center">
          <div>
            <h2 className="font-semibold text-sm">{taking.quiz.title}</h2>
            <p className="text-xs text-gray-500">
              {answeredCount}/{taking.questions.length} answered
            </p>
          </div>
          <button
            onClick={submit}
            disabled={busy || answeredCount === 0}
            className="px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-md hover:bg-green-700 disabled:bg-gray-400"
          >
            {busy ? 'Checking your answers...' : 'Submit'}
          </button>
        </div>

        {taking.questions.map((q, i) => (
          <div key={q.id} className="bg-white rounded-lg shadow p-4">
            <p className="text-sm font-medium">
              Q{i + 1}. {q.prompt}{' '}
              <span className="text-xs text-gray-400 font-normal">({q.marks} mark{q.marks === 1 ? '' : 's'})</span>
            </p>
            {q.type === 'MCQ' && q.options ? (
              <div className="mt-3 space-y-2">
                {q.options.map((o) => (
                  <label
                    key={o.key}
                    className={`flex items-center gap-2 text-sm p-2 rounded-md border cursor-pointer ${
                      answers[q.id] === o.key ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-blue-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name={q.id}
                      checked={answers[q.id] === o.key}
                      onChange={() => recordAnswer(q.id, o.key)}
                    />
                    {o.key}) {o.label}
                  </label>
                ))}
              </div>
            ) : (
              <textarea
                value={answers[q.id] || ''}
                onChange={(e) => recordAnswer(q.id, e.target.value)}
                rows={4}
                placeholder="Write your answer, show your thinking..."
                className="mt-3 w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            )}
          </div>
        ))}

        {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-md text-sm">{error}</div>}
        <p className="text-xs text-gray-400 text-center">
          Your answers and working time help your teachers understand how you learn.
        </p>
      </div>
    );
  }

  // ---------- list view ----------
  const next = assigned.find((a) => !a.attempt);
  const done = assigned.filter((a) => a.attempt);

  return (
    <div className="space-y-4">
      {!loaded ? (
        <div className="bg-white rounded-lg shadow p-6 text-sm text-gray-500">Loading...</div>
      ) : assigned.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-6 text-center text-sm text-gray-500">
          <p className="text-3xl mb-2">🎯</p>
          No practice assigned yet — your teacher will publish quizzes here.
        </div>
      ) : (
        <>
          {next && (
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg shadow p-6 text-white">
              <p className="text-xs uppercase tracking-wide opacity-80">Up next for you</p>
              <h2 className="font-semibold text-lg mt-1">{next.title}</h2>
              <p className="text-sm opacity-90 mt-0.5">
                {next.questionCount} questions · {next.totalMarks} marks
              </p>
              <button
                onClick={() => start(next.id)}
                disabled={busy}
                className="mt-4 px-5 py-2 bg-white text-blue-700 text-sm font-semibold rounded-md hover:bg-blue-50 disabled:opacity-60"
              >
                {busy ? 'Starting...' : 'Start Practice →'}
              </button>
            </div>
          )}
          {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-md text-sm">{error}</div>}
          {done.length > 0 && (
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="font-semibold text-sm mb-3">Completed</h3>
              <ul className="divide-y">
                {done.map((a) => (
                  <li key={a.id} className="py-2.5 flex justify-between items-center text-sm">
                    <span>{a.title}</span>
                    <button
                      onClick={() => a.attempt && viewResult(a.attempt.id)}
                      className="text-blue-600 hover:underline"
                    >
                      {a.attempt?.marksObtained}/{a.totalMarks} · review
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
