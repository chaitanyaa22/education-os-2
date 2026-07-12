'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { DashboardLayout } from '@/components/auth/DashboardLayout';
import { LessonModal } from '@/components/lessons/LessonModal';
import { AssessmentModal } from '@/components/assessments/AssessmentModal';
import { ObservationModal } from '@/components/observations/ObservationModal';
import { StudentsPanel } from '@/components/students/StudentsPanel';
import { PtmModal } from '@/components/ptm/PtmModal';
import { ReportsModal } from '@/components/reports/ReportsModal';
import { AnnouncementsPanel } from '@/components/announcements/AnnouncementsPanel';
import { MyTimetable } from '@/components/timetable/MyTimetable';
import { TeacherQuizzesPanel } from '@/components/quizzes/TeacherQuizzesPanel';
import { SignalsReviewPanel } from '@/components/signals/SignalsReviewPanel';
import { ClassInsightsPanel } from '@/components/insights/ClassInsightsPanel';

export default function TeacherDashboard() {
  const { user } = useAuth();
  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [assessmentModalOpen, setAssessmentModalOpen] = useState(false);
  const [observationModalOpen, setObservationModalOpen] = useState(false);
  const [ptmModalOpen, setPtmModalOpen] = useState(false);
  const [reportsModalOpen, setReportsModalOpen] = useState(false);
  const [studentsRefreshKey, setStudentsRefreshKey] = useState(0);
  const [generatedLesson, setGeneratedLesson] = useState<{ title: string; lesson: string } | null>(null);

  if (!user || user.role !== 'TEACHER') {
    return null;
  }

  return (
    <DashboardLayout title="Teacher Dashboard" subtitle="Create, observe, and understand every learner in your classes.">
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            { emoji: '📝', label: 'Lesson Plan', hint: 'AI-generated', onClick: () => { setGeneratedLesson(null); setLessonModalOpen(true); }, accent: 'var(--dim-academic)' },
            { emoji: '✏️', label: 'Assessment', hint: 'Test papers', onClick: () => setAssessmentModalOpen(true), accent: 'var(--dim-communication)' },
            { emoji: '👁️', label: 'Observation', hint: 'To timeline', onClick: () => setObservationModalOpen(true), accent: 'var(--dim-self)' },
            { emoji: '🤝', label: 'PTM Prep', hint: 'From HDG', onClick: () => setPtmModalOpen(true), accent: 'var(--dim-leadership)' },
            { emoji: '📨', label: 'Parent Report', hint: 'Draft→share', onClick: () => setReportsModalOpen(true), accent: 'var(--dim-purpose)' },
          ].map((a) => (
            <button
              key={a.label}
              onClick={a.onClick}
              className="card card-hover p-4 text-left group"
            >
              <span
                className="grid place-items-center h-11 w-11 rounded-xl text-xl mb-3 transition-transform group-hover:scale-110"
                style={{ background: `color-mix(in srgb, ${a.accent} 14%, white)` }}
              >
                {a.emoji}
              </span>
              <p className="font-semibold text-sm">{a.label}</p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>{a.hint}</p>
            </button>
          ))}
        </div>

        {generatedLesson && (
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold mb-4">Last Generated Lesson</h3>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
              <h4 className="font-semibold text-blue-900">{generatedLesson.title}</h4>
            </div>
            <div className="prose prose-sm max-w-none text-gray-700 line-clamp-6">
              {generatedLesson.lesson.split('\n').slice(0, 10).join('\n')}
            </div>
            <button
              onClick={() => setLessonModalOpen(true)}
              className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              View Full Lesson
            </button>
          </div>
        )}

        <SignalsReviewPanel />

        <ClassInsightsPanel />

        <TeacherQuizzesPanel />

        <MyTimetable />

        <AnnouncementsPanel />

        <StudentsPanel refreshKey={studentsRefreshKey} />

        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4">Your Classes</h3>
          <p className="text-gray-600">Classes assigned to you will appear here (Phase 2 feature)</p>
        </div>
      </div>

      <LessonModal
        isOpen={lessonModalOpen}
        onClose={() => setLessonModalOpen(false)}
        generatedLesson={generatedLesson}
      />
      <AssessmentModal
        isOpen={assessmentModalOpen}
        onClose={() => setAssessmentModalOpen(false)}
      />
      <ObservationModal
        isOpen={observationModalOpen}
        onClose={() => setObservationModalOpen(false)}
        onSaved={() => setStudentsRefreshKey((k) => k + 1)}
      />
      <PtmModal isOpen={ptmModalOpen} onClose={() => setPtmModalOpen(false)} />
      <ReportsModal isOpen={reportsModalOpen} onClose={() => setReportsModalOpen(false)} />
    </DashboardLayout>
  );
}
