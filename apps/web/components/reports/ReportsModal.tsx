'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { StorageService } from '@/lib/auth';

interface Student {
  id: string;
  firstName: string;
  lastName: string;
  studentProfile?: { admissionNo: string } | null;
}

interface Report {
  id: string;
  title: string;
  content: string;
  status: 'DRAFT' | 'APPROVED';
  approvedAt: string | null;
  createdAt: string;
}

interface ReportsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ReportsModal({ isOpen, onClose }: ReportsModalProps) {
  const [students, setStudents] = useState<Student[]>([]);
  const [personId, setPersonId] = useState('');
  const [reports, setReports] = useState<Report[]>([]);
  const [activeReport, setActiveReport] = useState<Report | null>(null);
  const [editedContent, setEditedContent] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const authHeaders = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${StorageService.getToken()}`,
  });

  const loadReports = useCallback((pid: string) => {
    if (!pid) return;
    fetch(`/api/reports?personId=${pid}`, { headers: authHeaders() })
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setReports(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/students', { headers: authHeaders() })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setStudents(data);
          if (data.length > 0) {
            setPersonId((prev) => {
              const pid = prev || data[0].id;
              loadReports(pid);
              return pid;
            });
          }
        }
      })
      .catch(() => setError('Failed to load students'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const handleStudentChange = (pid: string) => {
    setPersonId(pid);
    setActiveReport(null);
    setReports([]);
    loadReports(pid);
  };

  const handleGenerate = async () => {
    setError(null);
    setIsGenerating(true);
    try {
      const response = await fetch('/api/reports/generate', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ personId }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to generate report');
      }
      const report = await response.json();
      setActiveReport(report);
      setEditedContent(report.content);
      loadReports(personId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate report');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!activeReport) return;
    setError(null);
    setIsSaving(true);
    try {
      const response = await fetch(`/api/reports/${activeReport.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ content: editedContent }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to save report');
      }
      const updated = await response.json();
      setActiveReport(updated);
      loadReports(personId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save report');
    } finally {
      setIsSaving(false);
    }
  };

  const handleApprove = async () => {
    if (!activeReport) return;
    setError(null);
    setIsSaving(true);
    try {
      // Save latest edits first, then approve
      if (editedContent !== activeReport.content) {
        await fetch(`/api/reports/${activeReport.id}`, {
          method: 'PATCH',
          headers: authHeaders(),
          body: JSON.stringify({ content: editedContent }),
        });
      }
      const response = await fetch(`/api/reports/${activeReport.id}/approve`, {
        method: 'POST',
        headers: authHeaders(),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to approve report');
      }
      const approved = await response.json();
      setActiveReport(approved);
      loadReports(personId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve report');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-lg w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b p-6 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">Parent Reports</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              AI drafts → you review & approve → parents see only approved reports
            </p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-2xl leading-none">
            ×
          </button>
        </div>

        <div className="p-6 space-y-4">
          {students.length === 0 ? (
            <p className="text-center text-gray-600 py-6">No students yet. Add students first.</p>
          ) : (
            <>
              <div className="flex gap-3 items-end">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700">Student</label>
                  <select
                    value={personId}
                    onChange={(e) => handleStudentChange(e.target.value)}
                    disabled={isGenerating}
                    className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.firstName} {s.lastName}
                        {s.studentProfile ? ` (${s.studentProfile.admissionNo})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={handleGenerate}
                  disabled={isGenerating || !personId}
                  className="px-4 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 disabled:bg-gray-400"
                >
                  {isGenerating ? 'Drafting... (20-40s)' : '✨ Generate Draft'}
                </button>
              </div>

              {reports.length > 0 && !activeReport && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-2">Existing reports</h3>
                  <ul className="divide-y border rounded-md">
                    {reports.map((r) => (
                      <li
                        key={r.id}
                        className="p-3 flex items-center justify-between hover:bg-gray-50 cursor-pointer"
                        onClick={() => {
                          setActiveReport(r);
                          setEditedContent(r.content);
                        }}
                      >
                        <div>
                          <p className="text-sm font-medium">{r.title}</p>
                          <p className="text-xs text-gray-500">
                            {new Date(r.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            r.status === 'APPROVED'
                              ? 'bg-green-100 text-green-800'
                              : 'bg-yellow-100 text-yellow-800'
                          }`}
                        >
                          {r.status === 'APPROVED' ? '✓ Approved' : 'Draft'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {activeReport && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">{activeReport.title}</h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        activeReport.status === 'APPROVED'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-yellow-100 text-yellow-800'
                      }`}
                    >
                      {activeReport.status === 'APPROVED' ? '✓ Approved — visible to parents' : 'Draft — not visible to parents'}
                    </span>
                  </div>

                  {activeReport.status === 'APPROVED' ? (
                    <div className="whitespace-pre-wrap text-sm text-gray-700 bg-gray-50 rounded-lg p-4 max-h-80 overflow-y-auto">
                      {activeReport.content}
                    </div>
                  ) : (
                    <textarea
                      value={editedContent}
                      onChange={(e) => setEditedContent(e.target.value)}
                      rows={14}
                      disabled={isSaving}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-mono"
                    />
                  )}

                  <div className="flex gap-2">
                    {activeReport.status === 'DRAFT' && (
                      <>
                        <button
                          onClick={handleSave}
                          disabled={isSaving}
                          className="px-4 py-2 bg-gray-100 text-gray-700 font-medium rounded-md hover:bg-gray-200 disabled:opacity-50"
                        >
                          💾 Save Draft
                        </button>
                        <button
                          onClick={handleApprove}
                          disabled={isSaving}
                          className="px-4 py-2 bg-green-600 text-white font-medium rounded-md hover:bg-green-700 disabled:bg-gray-400"
                        >
                          ✓ Approve & Share with Parents
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => setActiveReport(null)}
                      disabled={isSaving}
                      className="px-4 py-2 border border-gray-300 text-gray-700 font-medium rounded-md hover:bg-gray-50 ml-auto"
                    >
                      Back to list
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-md text-sm">{error}</div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
