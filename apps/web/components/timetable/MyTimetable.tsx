'use client';

import React, { useEffect, useState } from 'react';
import { StorageService } from '@/lib/auth';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PERIODS = [1, 2, 3, 4, 5, 6, 7, 8];

interface Slot {
  id: string;
  dayOfWeek: number;
  periodNo: number;
  subject: string;
  teacherName?: string | null;
  className?: string;
}

/** Read-only weekly grid for students (own class) and teachers (own slots). */
export function MyTimetable() {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [className, setClassName] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch('/api/timetable/mine', {
      headers: { Authorization: `Bearer ${StorageService.getToken()}` },
    })
      .then((r) => r.json())
      .then((data) => {
        setSlots(data.slots || []);
        setClassName(data.classGroup?.name || null);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const slotAt = (day: number, period: number) =>
    slots.find((s) => s.dayOfWeek === day && s.periodNo === period);

  const maxPeriod = slots.length ? Math.max(...slots.map((s) => s.periodNo)) : 0;
  const periods = PERIODS.filter((p) => p <= Math.max(maxPeriod, 4));

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h3 className="text-lg font-semibold mb-1">
        📅 {className ? `Class ${className} Timetable` : 'My Timetable'}
      </h3>
      {!loaded ? (
        <p className="text-sm text-gray-500">Loading...</p>
      ) : slots.length === 0 ? (
        <p className="text-sm text-gray-500">No timetable set yet.</p>
      ) : (
        <div className="overflow-x-auto mt-3">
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
              {periods.map((p) => (
                <tr key={p}>
                  <td className="border p-1.5 text-center font-medium bg-gray-50">{p}</td>
                  {DAYS.map((_, di) => {
                    const slot = slotAt(di + 1, p);
                    return (
                      <td key={di} className={`border p-1.5 text-center ${slot ? 'bg-blue-50/50' : ''}`}>
                        {slot && (
                          <>
                            <p className="font-medium text-gray-800">{slot.subject}</p>
                            {(slot.teacherName || slot.className) && (
                              <p className="text-gray-500 text-[10px]">
                                {slot.className ? `Class ${slot.className}` : slot.teacherName}
                              </p>
                            )}
                          </>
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
    </div>
  );
}
