'use client';

import React, { useEffect, useState } from 'react';
import { StorageService } from '@/lib/auth';
import { RadarChart } from './RadarChart';

const authHeaders = () => ({ Authorization: `Bearer ${StorageService.getToken()}` });

interface DimensionRow {
  code: string;
  name: string;
  evidenceCount: number;
  approvedSignals: {
    statement: string;
    theoryBasis?: string | null;
    reviewedAt: string | null;
    evidence: { refTable: string; excerpt: string; occurredAt: string }[];
  }[];
  recentEvents: { type: string; summary: string; sourceModule: string; occurredAt: string }[];
}

interface Growth {
  studentName: string;
  dimensions: DimensionRow[];
  bloomProfile: Record<string, { correct: number; total: number }>;
  reasoningProfile: Record<string, { correct: number; total: number }>;
  processMetrics: { avgTimeMs: number | null; avgAnswerChanges: number | null; attempts: number } | null;
  dominantPatterns: string[];
  growthEdges: string[];
  currentFocus: string | null;
  curated: boolean;
}

const BLOOM_ORDER = ['REMEMBER', 'UNDERSTAND', 'APPLY', 'ANALYZE', 'EVALUATE', 'CREATE'];
const BLOOM_LABELS: Record<string, string> = {
  REMEMBER: 'Recall',
  UNDERSTAND: 'Understanding',
  APPLY: 'Application',
  ANALYZE: 'Analysis',
  EVALUATE: 'Evaluation',
  CREATE: 'Creating',
};

function AccuracyBars({
  title,
  data,
  order,
  labels,
}: {
  title: string;
  data: Record<string, { correct: number; total: number }>;
  order?: string[];
  labels?: Record<string, string>;
}) {
  const keys = (order ?? Object.keys(data)).filter((k) => data[k]?.total > 0);
  if (keys.length === 0) return null;
  return (
    <div>
      <h4 className="text-sm font-semibold mb-2">{title}</h4>
      <div className="space-y-1.5">
        {keys.map((k) => {
          const { correct, total } = data[k];
          const pct = Math.round((correct / total) * 100);
          return (
            <div key={k}>
              <div className="flex justify-between text-xs mb-0.5">
                <span className="capitalize">{labels?.[k] ?? k.toLowerCase()}</span>
                <span className="text-gray-500">
                  {correct}/{total}
                </span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2">
                <div
                  className={`h-2 rounded-full ${pct >= 70 ? 'bg-green-500' : pct >= 40 ? 'bg-blue-500' : 'bg-amber-500'}`}
                  style={{ width: `${Math.max(pct, 4)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * The growth profile — "seen, not labeled". Radar plots evidence density
 * (self-referential); Tier-A panels are computed from the student's real
 * answers; every insight opens into its evidence (why/what/who/when).
 */
export function GrowthProfile({ endpoint, selfView = false }: { endpoint: string; selfView?: boolean }) {
  const [growth, setGrowth] = useState<Growth | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [openDim, setOpenDim] = useState<string | null>(null);

  useEffect(() => {
    fetch(endpoint, { headers: authHeaders() })
      .then((r) => r.json())
      .then((d) => d.dimensions && setGrowth(d))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [endpoint]);

  if (!loaded) return <p className="text-sm text-gray-500 p-4">Loading growth profile...</p>;
  if (!growth) return <p className="text-sm text-gray-500 p-4">Could not load growth profile.</p>;

  const maxEvidence = Math.max(...growth.dimensions.map((d) => d.evidenceCount), 1);
  const radarPoints = growth.dimensions.map((d) => ({
    label: d.name.replace(' & ', ' + ').split(' + ')[0],
    value: d.evidenceCount / maxEvidence,
    raw: d.evidenceCount,
  }));

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs text-gray-500 text-center mb-1">
          Evidence collected across the 8 development dimensions — about {selfView ? 'your' : 'this student’s'} own
          journey, never a score or comparison.
        </p>
        <RadarChart points={radarPoints} />
      </div>

      {(growth.dominantPatterns.length > 0 || growth.currentFocus) && (
        <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
          <h4 className="text-sm font-semibold text-purple-900 mb-1.5">
            {selfView ? 'Patterns in how you learn' : 'Learning patterns'}
          </h4>
          <ul className="text-sm text-purple-900 space-y-1">
            {growth.dominantPatterns.map((p, i) => (
              <li key={i}>• {p}</li>
            ))}
          </ul>
          {growth.currentFocus && (
            <p className="text-sm text-purple-800 mt-2 font-medium">🌱 {growth.currentFocus}</p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <AccuracyBars
          title="Thinking levels (from real practice)"
          data={growth.bloomProfile}
          order={BLOOM_ORDER}
          labels={BLOOM_LABELS}
        />
        <AccuracyBars title="Reasoning types" data={growth.reasoningProfile} />
      </div>

      {growth.processMetrics && growth.processMetrics.attempts > 0 && (
        <p className="text-xs text-gray-500">
          Working style: ~{Math.round((growth.processMetrics.avgTimeMs ?? 0) / 1000)}s per question ·{' '}
          {growth.processMetrics.avgAnswerChanges ?? 0} answer revisions on average ·{' '}
          {growth.processMetrics.attempts} practice session{growth.processMetrics.attempts === 1 ? '' : 's'}
        </p>
      )}

      <div>
        <h4 className="text-sm font-semibold mb-2">Dimensions in detail</h4>
        <div className="divide-y border rounded-lg">
          {growth.dimensions.map((d) => (
            <div key={d.code} className="p-3">
              <button
                onClick={() => setOpenDim(openDim === d.code ? null : d.code)}
                className="w-full flex justify-between items-center text-left"
              >
                <span className="text-sm font-medium">{d.name}</span>
                <span className="text-xs text-gray-500">
                  {d.evidenceCount === 0 ? 'no evidence yet' : `${d.evidenceCount} evidence`}{' '}
                  {openDim === d.code ? '▴' : '▾'}
                </span>
              </button>
              {openDim === d.code && (
                <div className="mt-2 space-y-2">
                  {d.evidenceCount === 0 ? (
                    <p className="text-xs text-gray-500">
                      Not enough evidence yet — that&apos;s completely normal. This grows as{' '}
                      {selfView ? 'you' : 'the student'} works and learns.
                    </p>
                  ) : (
                    <>
                      {d.approvedSignals.map((s, i) => (
                        <div key={i} className="text-xs bg-green-50 border border-green-200 rounded p-2">
                          <p className="text-green-900 font-medium">✓ {s.statement}</p>
                          <p className="text-green-700 mt-0.5">
                            Teacher-reviewed{s.reviewedAt ? ` on ${new Date(s.reviewedAt).toLocaleDateString()}` : ''}
                            {s.theoryBasis ? ` · ${s.theoryBasis}` : ''}
                          </p>
                          {s.evidence?.[0] && (
                            <p className="text-gray-600 mt-1">Based on: &quot;{s.evidence[0].excerpt.slice(0, 110)}&quot;</p>
                          )}
                        </div>
                      ))}
                      {d.recentEvents.map((e, i) => (
                        <div key={i} className="text-xs bg-gray-50 rounded p-2">
                          <p className="text-gray-700">{e.summary}</p>
                          <p className="text-gray-400 mt-0.5">
                            {e.type.toLowerCase().replace(/_/g, ' ')} · {new Date(e.occurredAt).toLocaleDateString()}
                          </p>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
