'use client';

import React, { useEffect, useState } from 'react';
import { StorageService } from '@/lib/auth';

interface FeatureRow {
  feature: string;
  calls: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  avgLatencyMs: number;
  failures: number;
}

interface Summary {
  windowDays: number;
  totals: { calls: number; costUsd: number; failures: number };
  features: FeatureRow[];
}

export function AiUsagePanel() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch('/api/ai-usage/summary', {
      headers: { Authorization: `Bearer ${StorageService.getToken()}` },
    })
      .then((r) => r.json())
      .then((data) => data.totals && setSummary(data))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h3 className="text-lg font-semibold mb-1">🤖 AI Usage</h3>
      <p className="text-xs text-gray-500 mb-4">
        Last {summary?.windowDays ?? 30} days · cost is approximate (grok-3-mini rates)
      </p>

      {!loaded ? (
        <p className="text-sm text-gray-500">Loading...</p>
      ) : !summary || summary.totals.calls === 0 ? (
        <p className="text-sm text-gray-500">No AI activity yet.</p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-4 mb-4">
            <div>
              <p className="text-xs text-gray-500">Total calls</p>
              <p className="text-2xl font-bold">{summary.totals.calls}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Approx. cost</p>
              <p className="text-2xl font-bold">${summary.totals.costUsd.toFixed(3)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Failures</p>
              <p className={`text-2xl font-bold ${summary.totals.failures > 0 ? 'text-red-600' : ''}`}>
                {summary.totals.failures}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-gray-500">
                <tr>
                  <th className="py-2">Feature</th>
                  <th className="py-2 text-right">Calls</th>
                  <th className="py-2 text-right">Tokens</th>
                  <th className="py-2 text-right">Cost</th>
                  <th className="py-2 text-right">Avg latency</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {summary.features.map((f) => (
                  <tr key={f.feature}>
                    <td className="py-2 font-medium">{f.feature}</td>
                    <td className="py-2 text-right">{f.calls}</td>
                    <td className="py-2 text-right text-gray-500">
                      {(f.inputTokens + f.outputTokens).toLocaleString()}
                    </td>
                    <td className="py-2 text-right">${f.costUsd.toFixed(4)}</td>
                    <td className="py-2 text-right text-gray-500">{(f.avgLatencyMs / 1000).toFixed(1)}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
