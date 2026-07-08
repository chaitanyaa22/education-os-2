'use client';

import React, { useEffect, useState } from 'react';
import { StorageService } from '@/lib/auth';

interface Student {
  id: string;
  firstName: string;
  lastName: string;
  studentProfile?: { admissionNo: string } | null;
}

interface ObservationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

const DIMENSIONS = [
  'curiosity',
  'leadership',
  'resilience',
  'teamwork',
  'creativity',
  'discipline',
  'communication',
  'empathy',
];

export function ObservationModal({ isOpen, onClose, onSaved }: ObservationModalProps) {
  const [students, setStudents] = useState<Student[]>([]);
  const [personId, setPersonId] = useState('');
  const [text, setText] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/students', {
      headers: { Authorization: `Bearer ${StorageService.getToken()}` },
    })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setStudents(data);
          if (data.length > 0 && !personId) setPersonId(data[0].id);
        }
      })
      .catch(() => setError('Failed to load students'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleTag = (tag: string) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const response = await fetch('/api/observations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${StorageService.getToken()}`,
        },
        body: JSON.stringify({ personId, text, tags }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to save observation');
      }

      setSaved(true);
      setText('');
      setTags([]);
      onSaved?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save observation');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-lg w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b p-6 flex items-center justify-between">
          <h2 className="text-2xl font-bold">Add Observation</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-2xl leading-none">
            ×
          </button>
        </div>

        <div className="p-6">
          {saved ? (
            <div className="space-y-4 text-center">
              <div className="text-4xl">✅</div>
              <p className="font-semibold text-green-700">
                Observation saved to the student&apos;s development timeline
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setSaved(false)}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700"
                >
                  Add Another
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
              <p className="text-sm text-gray-500">
                Add students from the &quot;Students&quot; panel on your dashboard first.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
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

              <div>
                <label className="block text-sm font-medium text-gray-700">What did you observe?</label>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  disabled={isLoading}
                  rows={4}
                  maxLength={500}
                  placeholder="e.g., Rohan helped two classmates debug their science project and explained the concept patiently."
                  className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="mt-1 text-xs text-gray-500">{text.length}/500</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Development dimensions (tap to tag)
                </label>
                <div className="flex flex-wrap gap-2">
                  {DIMENSIONS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleTag(d)}
                      disabled={isLoading}
                      className={`px-3 py-1 rounded-full border text-sm capitalize transition ${
                        tags.includes(d)
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-gray-700 border-gray-300 hover:border-blue-400'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-md text-sm">{error}</div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={isLoading || !personId || text.length < 5}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                >
                  {isLoading ? 'Saving...' : 'Save Observation'}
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
