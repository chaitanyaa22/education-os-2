'use client';

interface EmptyStateProps {
  title: string;
  description: string;
  ctaText?: string;
  onCta?: () => void;
  icon?: React.ReactNode;
}

/**
 * Reusable empty state component
 * Used by dashboards when no data exists
 */
export function EmptyState({ title, description, ctaText, onCta, icon }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4">
      {icon && <div className="mb-4 text-4xl">{icon}</div>}

      <h2 className="text-2xl font-semibold text-gray-900 mb-2">{title}</h2>
      <p className="text-gray-600 text-center max-w-md mb-6">{description}</p>

      {ctaText && onCta && (
        <button
          onClick={onCta}
          className="px-6 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700"
        >
          {ctaText}
        </button>
      )}
    </div>
  );
}
