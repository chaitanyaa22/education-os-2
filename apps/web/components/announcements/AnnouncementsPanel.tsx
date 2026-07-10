'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { StorageService } from '@/lib/auth';

interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: string[];
  createdAt: string;
}

const AUDIENCE_OPTIONS = ['TEACHER', 'STUDENT', 'PARENT', 'PRINCIPAL'];

const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${StorageService.getToken()}`,
});

export function AnnouncementsPanel({ canPost = false }: { canPost?: boolean }) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch('/api/announcements', { headers: authHeaders() })
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setAnnouncements(data))
      .catch(() => {});
  }, []);

  useEffect(load, [load]);

  const toggleAudience = (role: string) =>
    setAudience((prev) => (prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]));

  const post = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const response = await fetch('/api/announcements', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ title, body, audience }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to post');
      }
      setTitle('');
      setBody('');
      setAudience([]);
      setShowForm(false);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post');
    } finally {
      setIsLoading(false);
    }
  };

  const remove = async (id: string) => {
    await fetch(`/api/announcements/${id}`, { method: 'DELETE', headers: authHeaders() }).catch(
      () => {},
    );
    load();
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">📢 Announcements</h3>
        {canPost && (
          <button
            onClick={() => setShowForm(!showForm)}
            className="px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700"
          >
            {showForm ? 'Cancel' : '+ New'}
          </button>
        )}
      </div>

      {canPost && showForm && (
        <form onSubmit={post} className="mb-6 p-4 bg-gray-50 rounded-lg space-y-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            disabled={isLoading}
            maxLength={150}
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write the announcement..."
            rows={3}
            disabled={isLoading}
            maxLength={2000}
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs text-gray-500">Audience (none = everyone):</span>
            {AUDIENCE_OPTIONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => toggleAudience(r)}
                disabled={isLoading}
                className={`px-2.5 py-1 rounded-full border text-xs capitalize transition ${
                  audience.includes(r)
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-gray-700 border-gray-300 hover:border-blue-400'
                }`}
              >
                {r.toLowerCase()}s
              </button>
            ))}
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={isLoading || title.length < 3 || body.length < 3}
            className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:bg-gray-400"
          >
            {isLoading ? 'Posting...' : 'Post Announcement'}
          </button>
        </form>
      )}

      {announcements.length === 0 ? (
        <p className="text-sm text-gray-500">No announcements yet.</p>
      ) : (
        <ul className="divide-y">
          {announcements.map((a) => (
            <li key={a.id} className="py-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-sm">{a.title}</p>
                  <p className="text-sm text-gray-700 mt-1 whitespace-pre-wrap">{a.body}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {new Date(a.createdAt).toLocaleString()}
                    {a.audience.length > 0 && (
                      <span> · for {a.audience.map((r) => r.toLowerCase() + 's').join(', ')}</span>
                    )}
                  </p>
                </div>
                {canPost && (
                  <button
                    onClick={() => remove(a.id)}
                    className="text-xs text-gray-400 hover:text-red-600 shrink-0"
                  >
                    Remove
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
