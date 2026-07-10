'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { StorageService } from '@/lib/auth';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PERIODS = [1, 2, 3, 4, 5, 6, 7, 8];
const SUBJECTS = ['Mathematics', 'Science', 'English', 'Social Studies', 'Hindi', 'Computer', 'Art', 'PE', 'Library'];

interface ClassGroup {
  id: string;
  name: string;
  grade: number | null;
}

interface Teacher {
  id: string;
  fullName: string;
}

interface Slot {
  id: string;
  dayOfWeek: number;
  periodNo: number;
  subject: string;
  teacherId: string | null;
  teacherName: string | null;
}

const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${StorageService.getToken()}`,
});

export function TimetableManager() {
  const [classes, setClasses] = useState<ClassGroup[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classGroupId, setClassGroupId] = useState('');
  const [slots, setSlots] = useState<Slot[]>([]);
  const [editing, setEditing] = useState<{ day: number; period: number } | null>(null);
  const [editSubject, setEditSubject] = useState('');
  const [editTeacherId, setEditTeacherId] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetch('/api/timetable/classes', { headers: authHeaders() })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setClasses(data);
          if (data.length > 0) setClassGroupId((prev) => prev || data[0].id);
        }
      })
      .catch(() => {});
    fetch('/api/timetable/teachers', { headers: authHeaders() })
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setTeachers(data))
      .catch(() => {});
  }, []);

  const loadSlots = useCallback((cgId: string) => {
    if (!cgId) return;
    fetch(`/api/timetable/class/${cgId}`, { headers: authHeaders() })
      .then((r) => r.json())
      .then((data) => setSlots(data.slots || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadSlots(classGroupId);
  }, [classGroupId, loadSlots]);

  const slotAt = (day: number, period: number) =>
    slots.find((s) => s.dayOfWeek === day && s.periodNo === period);

  const openEditor = (day: number, period: number) => {
    const existing = slotAt(day, period);
    setEditing({ day, period });
    setEditSubject(existing?.subject || '');
    setEditTeacherId(existing?.teacherId || '');
  };

  const save = async (clear = false) => {
    if (!editing) return;
    setIsSaving(true);
    try {
      await fetch('/api/timetable/slots', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          classGroupId,
          dayOfWeek: editing.day,
          periodNo: editing.period,
          subject: clear ? '' : editSubject,
          teacherId: clear ? null : editTeacherId || null,
        }),
      });
      setEditing(null);
      loadSlots(classGroupId);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold">📅 Timetable</h3>
          <p className="text-xs text-gray-500">Click a cell to set the subject and teacher</p>
        </div>
        <select
          value={classGroupId}
          onChange={(e) => setClassGroupId(e.target.value)}
          className="px-3 py-1.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              Class {c.name}
            </option>
          ))}
        </select>
      </div>

      {classes.length === 0 ? (
        <p className="text-sm text-gray-500">No classes yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr>
                <th className="border p-1.5 bg-gray-50 w-12">Period</th>
                {DAYS.map((d) => (
                  <th key={d} className="border p-1.5 bg-gray-50">
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERIODS.map((p) => (
                <tr key={p}>
                  <td className="border p-1.5 text-center font-medium bg-gray-50">{p}</td>
                  {DAYS.map((_, di) => {
                    const day = di + 1;
                    const slot = slotAt(day, p);
                    return (
                      <td
                        key={day}
                        onClick={() => openEditor(day, p)}
                        className={`border p-1.5 text-center cursor-pointer hover:bg-blue-50 transition ${
                          slot ? 'bg-blue-50/50' : ''
                        }`}
                      >
                        {slot ? (
                          <>
                            <p className="font-medium text-gray-800">{slot.subject}</p>
                            {slot.teacherName && (
                              <p className="text-gray-500 text-[10px]">{slot.teacherName}</p>
                            )}
                          </>
                        ) : (
                          <span className="text-gray-300">+</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 max-w-sm w-full">
            <h4 className="font-semibold mb-4">
              {DAYS[editing.day - 1]} · Period {editing.period}
            </h4>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700">Subject</label>
                <select
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                >
                  <option value="">— none —</option>
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Teacher (optional)</label>
                <select
                  value={editTeacherId}
                  onChange={(e) => setEditTeacherId(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                >
                  <option value="">— none —</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => save(false)}
                  disabled={isSaving || !editSubject}
                  className="flex-1 px-3 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:bg-gray-400"
                >
                  {isSaving ? 'Saving...' : 'Save'}
                </button>
                <button
                  onClick={() => save(true)}
                  disabled={isSaving}
                  className="px-3 py-2 border border-red-300 text-red-600 text-sm rounded-md hover:bg-red-50"
                >
                  Clear
                </button>
                <button
                  onClick={() => setEditing(null)}
                  disabled={isSaving}
                  className="px-3 py-2 border border-gray-300 text-gray-700 text-sm rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
