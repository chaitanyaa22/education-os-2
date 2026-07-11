'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { StorageService } from '@/lib/auth';
import { GrowthProfile } from '@/components/insights/GrowthProfile';

interface Student {
  id: string;
  firstName: string;
  lastName: string;
  studentProfile?: { admissionNo: string } | null;
}

interface TimelineEvent {
  id: string;
  type: string;
  summary: string;
  dimensions: string[];
  occurredAt: string;
}

export function StudentsPanel({ refreshKey = 0 }: { refreshKey?: number }) {
  const [students, setStudents] = useState<Student[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [admissionNo, setAdmissionNo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [timelinePersonId, setTimelinePersonId] = useState<string | null>(null);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [invitePersonId, setInvitePersonId] = useState<string | null>(null);
  const [parentEmail, setParentEmail] = useState('');
  const [inviteResult, setInviteResult] = useState<{ inviteUrl: string | null; parentEmail: string } | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [isInviting, setIsInviting] = useState(false);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [growthPerson, setGrowthPerson] = useState<Student | null>(null);
  const [analyzeResult, setAnalyzeResult] = useState<{ personId: string; message: string } | null>(null);

  const loadStudents = useCallback(() => {
    fetch('/api/students', {
      headers: { Authorization: `Bearer ${StorageService.getToken()}` },
    })
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setStudents(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadStudents();
  }, [loadStudents, refreshKey]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const response = await fetch('/api/students', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${StorageService.getToken()}`,
        },
        body: JSON.stringify({ firstName, lastName, admissionNo }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to add student');
      }
      setFirstName('');
      setLastName('');
      setAdmissionNo('');
      setShowAddForm(false);
      loadStudents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add student');
    } finally {
      setIsLoading(false);
    }
  };

  const inviteParent = async (personId: string, kind: 'parent' | 'account' = 'parent') => {
    setInviteError(null);
    setIsInviting(true);
    try {
      const response = await fetch(`/api/students/${personId}/${kind}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${StorageService.getToken()}`,
        },
        body: JSON.stringify({ email: parentEmail }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to create invite');
      }
      const data = await response.json();
      setInviteResult({
        inviteUrl: data.inviteUrl,
        parentEmail: data.parentEmail || data.studentEmail,
      });
      setParentEmail('');
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Failed to create invite');
    } finally {
      setIsInviting(false);
    }
  };

  const analyze = async (personId: string) => {
    setAnalyzeResult(null);
    setAnalyzingId(personId);
    try {
      const response = await fetch(`/api/intelligence/analyze/${personId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${StorageService.getToken()}` },
      });
      const data = await response.json();
      setAnalyzeResult({
        personId,
        message: data.message || data.message === '' ? data.message : 'Analysis failed',
      });
    } catch {
      setAnalyzeResult({ personId, message: 'Analysis failed — try again' });
    } finally {
      setAnalyzingId(null);
    }
  };

  const viewTimeline = async (personId: string) => {
    if (timelinePersonId === personId) {
      setTimelinePersonId(null);
      return;
    }
    setTimelinePersonId(personId);
    setTimeline([]);
    try {
      const response = await fetch(`/api/students/${personId}/timeline`, {
        headers: { Authorization: `Bearer ${StorageService.getToken()}` },
      });
      const data = await response.json();
      setTimeline(data.events || []);
    } catch {
      setTimeline([]);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">Students</h3>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700"
        >
          {showAddForm ? 'Cancel' : '+ Add Student'}
        </button>
      </div>

      {showAddForm && (
        <form onSubmit={handleAdd} className="mb-6 p-4 bg-gray-50 rounded-lg space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="First name"
              disabled={isLoading}
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            />
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Last name"
              disabled={isLoading}
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            />
            <input
              type="text"
              value={admissionNo}
              onChange={(e) => setAdmissionNo(e.target.value)}
              placeholder="Admission no."
              disabled={isLoading}
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={isLoading || !firstName || !lastName || !admissionNo}
            className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:bg-gray-400"
          >
            {isLoading ? 'Adding...' : 'Add Student'}
          </button>
        </form>
      )}

      {students.length === 0 ? (
        <p className="text-gray-600 text-sm">No students yet. Add your first student to start building their development timeline.</p>
      ) : (
        <ul className="divide-y">
          {students.map((s) => (
            <li key={s.id} className="py-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">
                    {s.firstName} {s.lastName}
                  </p>
                  <p className="text-xs text-gray-500">
                    Admission no: {s.studentProfile?.admissionNo || '—'}
                  </p>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => setGrowthPerson(s)}
                    className="text-sm text-green-700 hover:underline"
                  >
                    🌱 Growth
                  </button>
                  <button
                    onClick={() => analyze(s.id)}
                    disabled={analyzingId === s.id}
                    className="text-sm text-purple-600 hover:underline disabled:opacity-50"
                  >
                    {analyzingId === s.id ? 'Analyzing…' : '🧠 Analyze'}
                  </button>
                  <button
                    onClick={() => {
                      setInvitePersonId(invitePersonId === s.id ? null : s.id);
                      setInviteResult(null);
                      setInviteError(null);
                    }}
                    className="text-sm text-blue-600 hover:underline"
                  >
                    Invite parent
                  </button>
                  <button
                    onClick={() => viewTimeline(s.id)}
                    className="text-sm text-blue-600 hover:underline"
                  >
                    {timelinePersonId === s.id ? 'Hide timeline' : 'View timeline'}
                  </button>
                </div>
              </div>

              {analyzeResult?.personId === s.id && (
                <p className="mt-2 text-xs text-purple-700 bg-purple-50 border border-purple-200 rounded-md px-2 py-1.5">
                  🧠 {analyzeResult.message} Check the Development Signals panel to review.
                </p>
              )}

              {invitePersonId === s.id && (
                <div className="mt-3 p-3 bg-gray-50 rounded-lg space-y-2">
                  {inviteResult ? (
                    <div className="text-sm space-y-2">
                      <p className="text-green-700 font-medium">
                        ✓ Parent account ready for {inviteResult.parentEmail}
                      </p>
                      {inviteResult.inviteUrl ? (
                        <div className="flex gap-2 items-center">
                          <code className="flex-1 text-xs bg-white border rounded px-2 py-1.5 overflow-x-auto whitespace-nowrap">
                            {typeof window !== 'undefined' ? window.location.origin : ''}
                            {inviteResult.inviteUrl}
                          </code>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(
                                `${window.location.origin}${inviteResult.inviteUrl}`,
                              );
                            }}
                            className="px-2 py-1.5 text-xs bg-blue-600 text-white rounded hover:bg-blue-700"
                          >
                            Copy link
                          </button>
                        </div>
                      ) : (
                        <p className="text-gray-600">
                          This parent already has an active account — the child is now linked.
                        </p>
                      )}
                      <p className="text-xs text-gray-500">
                        Share this link with the parent to set their password (email sending
                        coming soon).
                      </p>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        type="email"
                        value={parentEmail}
                        onChange={(e) => setParentEmail(e.target.value)}
                        placeholder="Email address"
                        disabled={isInviting}
                        className="flex-1 px-3 py-1.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        onClick={() => inviteParent(s.id, 'parent')}
                        disabled={isInviting || !parentEmail}
                        className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 disabled:bg-gray-400"
                      >
                        {isInviting ? '...' : 'Invite Parent'}
                      </button>
                      <button
                        onClick={() => inviteParent(s.id, 'account')}
                        disabled={isInviting || !parentEmail}
                        className="px-3 py-1.5 bg-purple-600 text-white text-sm rounded-md hover:bg-purple-700 disabled:bg-gray-400"
                      >
                        {isInviting ? '...' : 'Student Login'}
                      </button>
                    </div>
                  )}
                  {inviteError && <p className="text-sm text-red-600">{inviteError}</p>}
                </div>
              )}

              {timelinePersonId === s.id && (
                <div className="mt-3 ml-4 border-l-2 border-blue-200 pl-4 space-y-3">
                  {timeline.length === 0 ? (
                    <p className="text-sm text-gray-500">No development events yet.</p>
                  ) : (
                    timeline.map((ev) => (
                      <div key={ev.id} className="text-sm">
                        <p className="text-gray-800">{ev.summary}</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {new Date(ev.occurredAt).toLocaleString()} · {ev.type.toLowerCase()}
                          {ev.dimensions.length > 0 && (
                            <span> · {ev.dimensions.join(', ')}</span>
                          )}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {growthPerson && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b p-5 flex items-center justify-between">
              <h3 className="font-semibold">
                🌱 Growth Profile — {growthPerson.firstName} {growthPerson.lastName}
              </h3>
              <button onClick={() => setGrowthPerson(null)} className="text-gray-500 text-2xl leading-none">
                ×
              </button>
            </div>
            <div className="p-5">
              <GrowthProfile endpoint={`/api/insights/growth/${growthPerson.id}`} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
