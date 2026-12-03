import './StatsScreen.css';

export const formatStat = (value: number) => value.toLocaleString('vi-VN', { maximumFractionDigits: 1 });

/** Render tabular stat numerals calmly without per-frame React re-renders. */
export function StatNumber({ value, decimals = 1 }: { value: number | null | undefined; decimals?: number }) {
  if (value === null || value === undefined || !Number.isFinite(value)) return <span>—</span>;
  const formatted = value.toLocaleString('vi-VN', { maximumFractionDigits: decimals });
  return <span className="stats-number">{formatted}</span>;
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`stats-skeleton ${className}`} />;
}

export function ChartSkeleton({ bars = false, label = 'Đang tải biểu đồ…' }: { bars?: boolean; label?: string }) {
  return <div role="status" className="stats-chart-skeleton">
    <span className="sr-only">{label}</span>
    {bars ? <div className="stats-skeleton-bars" aria-hidden="true">
      {Array.from({ length: 7 }, (_, index) => <Skeleton key={index} className={`stats-placeholder-bar stats-placeholder-bar-${index}`} />)}
    </div> : <div className="stats-skeleton-plot" aria-hidden="true"><Skeleton className="h-full w-full" /></div>}
    <div className="mt-4 flex justify-between gap-3">{Array.from({ length: 7 }, (_, index) => <Skeleton key={index} className="h-7 flex-1" />)}</div>
  </div>;
}
