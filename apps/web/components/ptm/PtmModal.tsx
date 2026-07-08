'use client';

import React, { useEffect, useState } from 'react';
import { StorageService } from '@/lib/auth';

interface Student {
  id: string;
  firstName: string;
  lastName: string;
  studentProfile?: { admissionNo: string } | null;
}

interface PtmModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PtmModal({ isOpen, onClose }: PtmModalProps) {
  const [students, setStudents] = useState<Student[]>([]);
  const [personId, setPersonId] = useState('');
  const [brief, setBrief] = useState<{ title: string; brief: string } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/students', {
      headers: { Authorization: `Bearer ${StorageService.getToken()}` },
    })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setStudents(data);
          if (data.length > 0) setPersonId((prev) => prev || data[0].id);
        }
      })
      .catch(() => setError('Failed to load students'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const handlePrepare = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const response = await fetch('/api/ptm/prepare', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${StorageService.getToken()}`,
        },
        body: JSON.stringify({ personId }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to prepare PTM brief');
      }
      setBrief(await response.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to prepare PTM brief');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b p-6 flex items-center justify-between">
          <h2 className="text-2xl font-bold">PTM Prep</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-2xl leading-none">
            ×
          </button>
        </div>

        <div className="p-6">
          {brief ? (
            <div className="space-y-4">
              <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-purple-900">{brief.title}</h3>
                <p className="text-xs text-purple-700 mt-1">
                  Draft for your review — based only on your recorded observations
                </p>
              </div>

              <div className="space-y-2 text-gray-700 max-h-96 overflow-y-auto whitespace-pre-wrap text-sm bg-gray-50 rounded-lg p-4">
                {brief.brief}
              </div>

              <div className="flex gap-2 pt-4 border-t">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(brief.brief);
                    alert('PTM brief copied to clipboard!');
                  }}
                  className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 font-medium rounded-md hover:bg-gray-200"
                >
                  📋 Copy to Clipboard
                </button>
                <button
                  onClick={() => setBrief(null)}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700"
                >
                  Prepare Another
                </button>
                <button
                  onClick={onClose}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 font-medium rounded-md hover:bg-gray-50"
                >
                  Close
                </button>
              </div>
            </div>
          ) : students.length === 0 ? (
            <div className="text-center space-y-2 py-6">
              <p className="text-gray-600">No students yet in your institution.</p>
              <p className="text-sm text-gray-500">Add students and record observations first.</p>
            </div>
          ) : (
            <form onSubmit={handlePrepare} className="space-y-4">
              <p className="text-sm text-gray-600">
                Pick a student and Sahayak will turn your recorded observations into meeting talking
                points: strengths, growth areas, discussion topics, and how parents can help at home.
              </p>

              <div>
                <label className="block text-sm font-medium text-gray-700">Student</label>
                <select
                  value={personId}
                  onChange={(e) => setPersonId(e.target.value)}
                  disabled={isLoading}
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

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-md text-sm">{error}</div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={isLoading || !personId}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                >
                  {isLoading ? 'Preparing... (20-40s)' : 'Prepare PTM Brief'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isLoading}
                  className="px-4 py-2 border border-gray-300 text-gray-700 font-medium rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
