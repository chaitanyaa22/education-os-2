'use client';

import React, { useState } from 'react';
import { LessonGeneratorForm } from './LessonGeneratorForm';

interface LessonModalProps {
  isOpen: boolean;
  onClose: () => void;
  generatedLesson?: { title: string; lesson: string } | null;
}

export function LessonModal({ isOpen, onClose, generatedLesson }: LessonModalProps) {
  const [lesson, setLesson] = useState<{ title: string; lesson: string } | null>(generatedLesson || null);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b p-6 flex items-center justify-between">
          <h2 className="text-2xl font-bold">Generate Lesson Plan</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 text-2xl leading-none"
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {lesson ? (
            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-blue-900">{lesson.title}</h3>
              </div>

              <div className="space-y-2 text-gray-700 max-h-96 overflow-y-auto">
                {lesson.lesson.split('\n').map((line, idx) => {
                  if (!line.trim()) return <div key={idx} className="h-2" />;
                  if (line.match(/^\d+\./)) {
                    return (
                      <div key={idx} className="font-semibold text-gray-900 mt-4 mb-2">
                        {line}
                      </div>
                    );
                  }
                  if (line.startsWith('-') || line.startsWith('•')) {
                    return (
                      <div key={idx} className="ml-4">
                        {line}
                      </div>
                    );
                  }
                  return (
                    <div key={idx} className="leading-relaxed">
                      {line}
                    </div>
                  );
                })}
              </div>

              <div className="flex gap-2 pt-4 border-t">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(lesson.lesson);
                    alert('Lesson copied to clipboard!');
                  }}
                  className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 font-medium rounded-md hover:bg-gray-200"
                >
                  📋 Copy to Clipboard
                </button>
                <button
                  onClick={() => setLesson(null)}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700"
                >
                  Generate New
                </button>
                <button
                  onClick={onClose}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 font-medium rounded-md hover:bg-gray-50"
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            <LessonGeneratorForm
              onSuccess={(generatedLesson) => {
                setLesson(generatedLesson);
              }}
              onClose={onClose}
            />
          )}
        </div>
      </div>
    </div>
  );
}
