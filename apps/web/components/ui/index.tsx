'use client';

import React from 'react';

/* ------------------------------------------------------------------
   Shared UI primitives for the Sahayak design system.
   Small, composable, token-driven. Import from '@/components/ui'.
------------------------------------------------------------------ */

export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ');
}

export function Card({
  children,
  className,
  hover,
  as: As = 'div',
  ...rest
}: {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
  as?: React.ElementType;
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <As className={cn('card', hover && 'card-hover', 'p-6', className)} {...rest}>
      {children}
    </As>
  );
}

export function SectionHeader({
  icon,
  title,
  subtitle,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 mb-4">
      <div className="flex items-start gap-2.5">
        {icon && <span className="text-xl leading-none mt-0.5">{icon}</span>}
        <div>
          <h3 className="text-base font-semibold text-foreground">{title}</h3>
          {subtitle && <p className="text-xs text-muted mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

const TONE_STYLES: Record<string, { bg: string; fg: string }> = {
  brand: { bg: 'var(--brand-100)', fg: 'var(--brand-700)' },
  success: { bg: 'var(--success-bg)', fg: 'var(--success-fg)' },
  warn: { bg: 'var(--warn-bg)', fg: 'var(--warn-fg)' },
  danger: { bg: 'var(--danger-bg)', fg: 'var(--danger-fg)' },
  neutral: { bg: '#f1f3f6', fg: '#4b5563' },
};

export function Chip({
  children,
  tone = 'neutral',
  className,
}: {
  children: React.ReactNode;
  tone?: keyof typeof TONE_STYLES;
  className?: string;
}) {
  const t = TONE_STYLES[tone] ?? TONE_STYLES.neutral;
  return (
    <span className={cn('chip', className)} style={{ background: t.bg, color: t.fg }}>
      {children}
    </span>
  );
}

export function StatTile({
  label,
  value,
  sub,
  icon,
  accent = 'var(--brand-600)',
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  icon?: React.ReactNode;
  accent?: string;
}) {
  return (
    <div className="card card-hover p-5 relative overflow-hidden">
      <div
        className="absolute -right-6 -top-6 h-20 w-20 rounded-full opacity-10"
        style={{ background: accent }}
      />
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted uppercase tracking-wide">{label}</p>
        {icon && <span className="text-lg">{icon}</span>}
      </div>
      <p className="text-3xl font-bold mt-2 tabular-nums" style={{ color: 'var(--foreground)' }}>
        {value}
      </p>
      {sub && <p className="text-xs text-muted mt-1">{sub}</p>}
    </div>
  );
}

export function Button({
  children,
  variant = 'primary',
  className,
  ...rest
}: {
  children: React.ReactNode;
  variant?: 'primary' | 'ghost' | 'outline';
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const variantClass =
    variant === 'primary'
      ? 'btn-primary'
      : variant === 'ghost'
        ? 'btn-ghost'
        : 'border border-[var(--border-strong)] bg-surface text-foreground hover:bg-brand-50';
  return (
    <button className={cn('btn', variantClass, className)} {...rest}>
      {children}
    </button>
  );
}

export function Skeleton({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <div className={cn('skeleton', className)} style={{ height: 16, ...style }} />;
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn('inline-block animate-spin rounded-full border-2 border-current border-t-transparent', className)}
      style={{ width: 16, height: 16 }}
      aria-label="Loading"
    />
  );
}

export function EmptyState({
  icon = '✨',
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="text-center py-10 px-4">
      <div className="text-4xl mb-3">{icon}</div>
      <p className="font-semibold text-foreground">{title}</p>
      {description && <p className="text-sm text-muted mt-1 max-w-sm mx-auto">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Canonical color for a development dimension code (shared across radar/chips/heatmaps). */
export const DIMENSION_COLORS: Record<string, string> = {
  ACADEMIC_MASTERY: 'var(--dim-academic)',
  COMMUNICATION: 'var(--dim-communication)',
  CRITICAL_THINKING: 'var(--dim-critical)',
  CREATIVITY: 'var(--dim-creativity)',
  LEADERSHIP_COLLABORATION: 'var(--dim-leadership)',
  SELF_DIRECTED_LEARNING: 'var(--dim-self)',
  DIGITAL_AI_LITERACY: 'var(--dim-digital)',
  PURPOSE_CHARACTER: 'var(--dim-purpose)',
};
