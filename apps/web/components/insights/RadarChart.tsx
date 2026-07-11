'use client';

import React from 'react';

interface RadarPoint {
  label: string;
  value: number; // 0..1 normalized
  raw: number; // actual evidence count
}

/**
 * Dependency-free SVG radar. Plots EVIDENCE DENSITY, never a score —
 * axis label says "evidence collected" and the shape is normalized to the
 * student's own maximum (self-referential, no comparisons).
 */
export function RadarChart({ points, size = 300 }: { points: RadarPoint[]; size?: number }) {
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.34;
  const n = points.length;

  const angle = (i: number) => (Math.PI * 2 * i) / n - Math.PI / 2;
  const coord = (i: number, r: number) => ({
    x: cx + Math.cos(angle(i)) * r,
    y: cy + Math.sin(angle(i)) * r,
  });

  const rings = [0.25, 0.5, 0.75, 1];
  const polygon = points
    .map((p, i) => {
      const c = coord(i, radius * Math.max(p.value, 0.02));
      return `${c.x},${c.y}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-sm mx-auto" role="img" aria-label="Evidence collected across development dimensions">
      {/* grid rings */}
      {rings.map((r) => (
        <polygon
          key={r}
          points={points.map((_, i) => `${coord(i, radius * r).x},${coord(i, radius * r).y}`).join(' ')}
          fill="none"
          stroke="#e5e7eb"
          strokeWidth={1}
        />
      ))}
      {/* axes */}
      {points.map((_, i) => {
        const c = coord(i, radius);
        return <line key={i} x1={cx} y1={cy} x2={c.x} y2={c.y} stroke="#e5e7eb" strokeWidth={1} />;
      })}
      {/* data */}
      <polygon points={polygon} fill="rgba(37, 99, 235, 0.18)" stroke="#2563eb" strokeWidth={2} strokeLinejoin="round" />
      {points.map((p, i) => {
        const c = coord(i, radius * Math.max(p.value, 0.02));
        return <circle key={i} cx={c.x} cy={c.y} r={3} fill="#2563eb" />;
      })}
      {/* labels */}
      {points.map((p, i) => {
        const c = coord(i, radius + 26);
        const anchor = Math.abs(c.x - cx) < 12 ? 'middle' : c.x > cx ? 'start' : 'end';
        return (
          <text key={i} x={c.x} y={c.y} textAnchor={anchor} dominantBaseline="middle" className="fill-gray-600" fontSize={10}>
            <tspan x={c.x} dy={-5}>
              {p.label}
            </tspan>
            <tspan x={c.x} dy={11} className="fill-gray-400" fontSize={9}>
              {p.raw} evidence
            </tspan>
          </text>
        );
      })}
    </svg>
  );
}
