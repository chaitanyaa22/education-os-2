'use client';

import React, { useState } from 'react';
import { AssessmentGeneratorForm } from './AssessmentGeneratorForm';

interface AssessmentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AssessmentModal({ isOpen, onClose }: AssessmentModalProps) {
  const [assessment, setAssessment] = useState<{ title: string; assessment: string } | null>(null);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-lg w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b p-6 flex items-center justify-between">
          <h2 className="text-2xl font-bold">Generate Test Paper</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 text-2xl leading-none"
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {assessment ? (
            <div className="space-y-4">
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-green-900">{assessment.title}</h3>
              </div>

              <div className="space-y-2 text-gray-700 max-h-96 overflow-y-auto whitespace-pre-wrap font-mono text-sm bg-gray-50 rounded-lg p-4">
                {assessment.assessment}
              </div>

              <div className="flex gap-2 pt-4 border-t">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(assessment.assessment);
                    alert('Test paper copied to clipboard!');
                  }}
                  className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 font-medium rounded-md hover:bg-gray-200"
                >
                  📋 Copy to Clipboard
                </button>
                <button
                  onClick={() => setAssessment(null)}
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
            <AssessmentGeneratorForm
              onSuccess={(generated) => setAssessment(generated)}
              onClose={onClose}
            />
          )}
        </div>
      </div>
    </div>
  );
}
