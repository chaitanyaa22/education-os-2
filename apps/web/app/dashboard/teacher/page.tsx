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
    <DashboardLayout title="Teacher Dashboard">
      <div className="space-y-8">
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Welcome, Teacher</h2>
          <p className="text-gray-600 mb-6">
            Here you can manage your lessons, assessments, and student observations.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <button
              onClick={() => {
                setGeneratedLesson(null);
                setLessonModalOpen(true);
              }}
              className="p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 text-center transition"
            >
              <div className="text-2xl mb-2">📝</div>
              <p className="font-semibold">New Lesson Plan</p>
              <p className="text-xs text-gray-500 mt-1">AI-powered generation</p>
            </button>
            <button
              onClick={() => setAssessmentModalOpen(true)}
              className="p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 text-center transition"
            >
              <div className="text-2xl mb-2">✏️</div>
              <p className="font-semibold">New Assessment</p>
              <p className="text-xs text-gray-500 mt-1">AI-powered test papers</p>
            </button>
            <button
              onClick={() => setObservationModalOpen(true)}
              className="p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 text-center transition"
            >
              <div className="text-2xl mb-2">👁️</div>
              <p className="font-semibold">Add Observation</p>
              <p className="text-xs text-gray-500 mt-1">Writes to development timeline</p>
            </button>
            <button
              onClick={() => setPtmModalOpen(true)}
              className="p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 text-center transition"
            >
              <div className="text-2xl mb-2">🤝</div>
              <p className="font-semibold">PTM Prep</p>
              <p className="text-xs text-gray-500 mt-1">Talking points from timeline</p>
            </button>
            <button
              onClick={() => setReportsModalOpen(true)}
              className="p-4 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 text-center transition"
            >
              <div className="text-2xl mb-2">📨</div>
              <p className="font-semibold">Parent Reports</p>
              <p className="text-xs text-gray-500 mt-1">Draft → approve → share</p>
            </button>
          </div>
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
