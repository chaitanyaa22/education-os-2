'use client';

import Link from 'next/link';
import React from 'react';

/** Two-panel auth screen: brand mesh on the left, form card on the right. */
export function AuthShell({
  heading,
  subheading,
  children,
}: {
  heading: string;
  subheading: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* brand panel */}
      <div className="mesh hidden lg:flex flex-col justify-between p-10 text-white">
        <Link href="/" className="flex items-center gap-2.5 w-fit">
          <span
            className="grid place-items-center h-9 w-9 rounded-xl font-bold text-lg"
            style={{ background: 'rgba(255,255,255,0.18)' }}
          >
            स
          </span>
          <span className="text-lg font-bold tracking-tight">Sahayak</span>
        </Link>
        <div className="max-w-md">
          <h2 className="text-3xl font-bold tracking-tight leading-tight">
            Where every child&apos;s growth is seen.
          </h2>
          <p className="mt-4 text-white/80 leading-relaxed">
            One platform, one development graph, every stakeholder — powered by AI that understands
            how students actually learn.
          </p>
          <div className="mt-8 flex gap-6 text-sm text-white/70">
            <div>
              <p className="text-2xl font-bold text-white">8</p>
              <p>development dimensions</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-white">5</p>
              <p>stakeholder surfaces</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-white">1</p>
              <p>shared graph</p>
            </div>
          </div>
        </div>
        <p className="text-xs text-white/50">CBSE grades 6–8 · schools & coaching institutes</p>
      </div>

      {/* form panel */}
      <div className="flex items-center justify-center p-6 sm:p-10" style={{ background: 'var(--background)' }}>
        <div className="w-full max-w-sm animate-in">
          <Link href="/" className="lg:hidden flex items-center gap-2 mb-8 w-fit">
            <span
              className="grid place-items-center h-8 w-8 rounded-lg text-white font-bold"
              style={{ background: 'linear-gradient(135deg, var(--brand-500), var(--brand-700))' }}
            >
              स
            </span>
            <span className="font-bold tracking-tight">Sahayak</span>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">{heading}</h1>
          <p className="text-muted mt-1 text-sm">{subheading}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
