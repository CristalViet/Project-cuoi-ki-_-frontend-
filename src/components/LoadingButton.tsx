import React from 'react';

export function LoadingIndicator({ label = 'Đang tải…', className = '' }: { label?: string; className?: string }) {
  return (
    <span role="status" className={`inline-flex items-center gap-2 text-sm ${className}`}>
      <svg className="ui-spinner h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.5" opacity="0.22" />
        <path d="M12 3a9 9 0 0 1 9 9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <span>{label}</span>
    </span>
  );
}

type Props = React.ComponentProps<'button'> & { loading?: boolean; loadingLabel?: string };

/** Keep the original content in the layout so pending actions don't resize the button. */
export function LoadingButton({ loading = false, loadingLabel, disabled, children, className = '', ...props }: Props) {
  return (
    <button {...props} disabled={disabled || loading} aria-busy={loading || undefined} className={`ui-loading-button ${className}`}>
      <span className="contents" style={loading ? { visibility: 'hidden' } : undefined} aria-hidden={loading || undefined}>{children}</span>
      {loading && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 overflow-hidden px-2">
          <svg className="ui-spinner h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.5" opacity="0.22" />
            <path d="M12 3a9 9 0 0 1 9 9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          <span className={loadingLabel ? 'truncate' : 'sr-only'}>{loadingLabel || 'Đang xử lý…'}</span>
        </span>
      )}
    </button>
  );
}
