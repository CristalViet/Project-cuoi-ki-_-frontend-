import React, { useEffect, useRef, useState } from 'react';
import { Activity, Clock3, Heart, Moon, Settings2, Sprout, TrendingUp } from 'lucide-react';
import { CheckIn } from '../types';
import { apiClient, errorMessage, getSession } from '../services/apiClient';
import { localDateKey } from '../utils/journalStats';
import { AIReportCard } from './AIReportCard';
import { ChartSkeleton, formatStat, Skeleton, StatNumber } from './StatsPresentation';

interface Props { checkIns: CheckIn[]; onOpenSettings: () => void; onOpenSelfCare: () => void; onOpenCheckIn?: () => void }
type Dashboard = Awaited<ReturnType<typeof apiClient.getDashboard>>;
type Trend = Awaited<ReturnType<typeof apiClient.getTrends>>;
const show = (value: number | null | undefined) => value === null || value === undefined ? '—' : formatStat(value);
const parseDay = (value: string) => new Date(`${value}T12:00:00`);
const weekday = (value: string) => ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][parseDay(value).getDay()];
const shortDate = (value: string) => parseDay(value).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' });
const averageOf = (values: (number | null)[]) => {
  const valid = values.filter((value): value is number => value !== null && Number.isFinite(value));
  return valid.length ? valid.reduce((sum, value) => sum + value, 0) / valid.length : null;
};

function buildDashboardFromCheckIns(checkIns: CheckIn[], period: number): Dashboard {
  const byDate = new Map(checkIns.map(item => [item.date, item]));
  const now = new Date();
  const start = new Date(now);
  start.setDate(start.getDate() - period + 1);
  const series: Dashboard['series'] = [];
  let observed = 0;
  for (let offset = 0; offset < period; offset += 1) {
    const day = new Date(start);
    day.setDate(start.getDate() + offset);
    const key = localDateKey(day);
    const item = byDate.get(key);
    if (item) observed += 1;
    const missing = item?.missingFields ?? [];
    series.push({
      date: key,
      observed: Boolean(item),
      mood_level: item && !missing.includes('mood') ? item.mood : null,
      stress_level: item && !missing.includes('stress') ? item.stress : null,
      sleep_hours: item && !missing.includes('sleepHours') ? item.sleepHours : null,
    });
  }
  return { coverage: { observed_days: observed, total_days: period }, series };
}

const statsCache = new Map<string, { dashboard: Dashboard; trend: Trend | null }>();

export const StatsScreen: React.FC<Props> = ({ checkIns, onOpenSettings, onOpenSelfCare, onOpenCheckIn }) => {
  const userId = getSession()?.user.id ?? 'anon';
  const [period, setPeriod] = useState(7);
  const cacheKey = `${userId}:${period}`;
  const [dashboard, setDashboard] = useState<Dashboard>(() => statsCache.get(cacheKey)?.dashboard ?? buildDashboardFromCheckIns(checkIns, period));
  const [trend, setTrend] = useState<Trend | null>(() => statsCache.get(cacheKey)?.trend ?? null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [trendLoading, setTrendLoading] = useState(() => !statsCache.has(cacheKey));
  const [reload, setReload] = useState(0);
  const chartScrollRef = useRef<HTMLDivElement>(null);
  const [plotWidth, setPlotWidth] = useState(320);

  const initialLoading = false;
  const refreshing = loading;

  useEffect(() => {
    const el = chartScrollRef.current;
    if (!el) return;
    const measure = () => setPlotWidth(Math.max(200, Math.floor(el.clientWidth)));
    measure();
    const observer = new ResizeObserver(([entry]) => setPlotWidth(Math.max(200, Math.floor(entry.contentRect.width))));
    observer.observe(el);
    return () => observer.disconnect();
  }, [period]);

  useEffect(() => {
    let active = true;
    const key = `${userId}:${period}`;
    const cached = statsCache.get(key);
    // Immediately reflect cached or local check-in data so tab switches & period changes feel instant.
    setDashboard(cached?.dashboard ?? buildDashboardFromCheckIns(checkIns, period));
    setTrend(cached?.trend ?? null);
    setSelectedDate(null);
    setError('');
    setLoading(!cached);
    setTrendLoading(!cached?.trend);

    const now = new Date();
    const start = new Date(now); start.setDate(start.getDate() - period + 1);
    const query = `?from=${localDateKey(start)}&to=${localDateKey(now)}`;

    let nextDashboard: Dashboard | null = cached?.dashboard ?? null;
    let nextTrend: Trend | null = cached?.trend ?? null;

    const tasks = [
      apiClient.getDashboard(query).then(value => {
        if (!active) return;
        nextDashboard = value;
        setDashboard(value);
        statsCache.set(key, { dashboard: value, trend: nextTrend });
      }),
      apiClient.getTrends('stress_level', period).then(value => {
        if (!active) return;
        nextTrend = value;
        setTrend(value);
        setTrendLoading(false);
        if (nextDashboard) statsCache.set(key, { dashboard: nextDashboard, trend: value });
      }),
    ];
    Promise.allSettled(tasks).then(results => {
      if (!active) return;
      setError(results.filter((result): result is PromiseRejectedResult => result.status === 'rejected')
        .map(result => errorMessage(result.reason)).join(' '));
      setLoading(false);
      setTrendLoading(false);
    });
    return () => { active = false; };
  }, [period, checkIns, reload, userId]);

  const series = dashboard.series;
  const moodDays = series.filter(row => row.mood_level !== null || row.stress_level !== null);
  const selectedDay = series.find(row => row.date === selectedDate) ?? moodDays[moodDays.length - 1];
  const recordedSleep = series.filter(row => row.sleep_hours !== null);
  const avgMood = averageOf(series.map(row => row.mood_level));
  const avgStress = averageOf(series.map(row => row.stress_level));
  const averageSleep = averageOf(series.map(row => row.sleep_hours));
  const restedNights = recordedSleep.filter(row => row.sleep_hours! >= 7).length;
  const shortNights = recordedSleep.length - restedNights;
  const sleepScale = Math.max(10, ...recordedSleep.map(row => row.sleep_hours!));
  const sleepRefBottom = Math.round((7 / sleepScale) * 125);
  const latestSleepDate = recordedSleep[recordedSleep.length - 1]?.date;
  const hasMissingDays = dashboard.coverage.observed_days < dashboard.coverage.total_days;
  // The day buttons share the exact same columns as the SVG points, with Y-axis pinned separately on the left.
  const chartWidth = period === 30 ? Math.max(plotWidth, series.length * 44) : plotWidth;
  const columnWidth = chartWidth / Math.max(1, series.length);
  const pointX = (index: number) => (index + 0.5) * columnWidth;
  const pointY = (value: number) => 180 - value * 16;
  const path = (field: 'mood_level' | 'stress_level') => {
    let drawing = false;
    return series.map((row, index) => {
      const value = row[field];
      if (value === null) { drawing = false; return ''; }
      const segment = `${drawing ? 'L' : 'M'}${pointX(index)},${pointY(value)}`;
      drawing = true;
      return segment;
    }).join(' ');
  };
  const metrics = [
    { label: 'Tâm trạng', value: avgMood, unit: '/10', Icon: Heart, color: 'text-primary' },
    { label: 'Căng thẳng', value: avgStress, unit: '/10', Icon: Activity, color: 'stats-stress-text' },
    { label: 'Giấc ngủ', value: averageSleep, unit: 'giờ', Icon: Moon, color: 'text-primary' },
  ];

  const renderEmptyState = (title: string, description: string) => (
    <div className="flex flex-col items-center py-9 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-sage-light text-primary">
        <Sprout size={22} strokeWidth={1.7} aria-hidden="true" />
      </div>
      <p className="text-sm font-semibold text-primary">{title}</p>
      <p className="mt-1 max-w-xs text-xs leading-relaxed text-text-secondary">{description}</p>
      {onOpenCheckIn && (
        <button type="button" onClick={onOpenCheckIn}
          className="mt-4 inline-flex min-h-[40px] items-center justify-center rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-text">
          Check-in hôm nay
        </button>
      )}
    </div>
  );

  return <div className="stats-screen mx-auto w-full max-w-5xl space-y-5 p-4 pb-24 text-text-primary sm:p-5 sm:pb-24 md:p-8 md:pb-24">
    <header className="flex items-center justify-between gap-3">
      <div><h1 className="text-xl font-bold sm:text-2xl">Thống kê của bạn</h1><p className="mt-1 text-xs font-medium text-text-secondary">Mỗi ngày, hiểu mình hơn</p></div>
      <button type="button" onClick={onOpenSettings} aria-label="Cài đặt thống kê" className="flex h-11 w-11 items-center justify-center rounded-full border border-border-subtle bg-surface-card text-primary hover:bg-sage-light"><Settings2 size={20} aria-hidden="true" /></button>
    </header>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div role="group" className="inline-flex gap-1 rounded-full bg-sage-light p-1" aria-label="Khoảng thời gian thống kê">
        {[7, 30].map(days => <button type="button" disabled={loading} key={days} onClick={() => setPeriod(days)} aria-pressed={period === days}
          className={`rounded-full px-5 py-2 text-sm font-semibold transition-colors disabled:cursor-wait ${period === days ? 'bg-primary text-white' : 'text-text-secondary hover:bg-surface-card/80'}`}>{days} ngày</button>)}
      </div>
      <p className="text-xs text-text-secondary">{initialLoading ? <Skeleton className="h-4 w-32" /> : <>Đã ghi nhận <span className="font-semibold text-primary"><StatNumber value={dashboard?.coverage.observed_days} decimals={0} />/{dashboard?.coverage.total_days ?? period}</span> ngày</>}</p>
    </div>
    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-peach-light/70 px-3.5 py-2.5 text-sm stats-stress-text"><p>{error}</p><button type="button" className="font-semibold underline underline-offset-2" onClick={() => setReload(value => value + 1)}>Thử lại</button></div>}

    <section className={`stats-surface p-4 sm:p-5 ${refreshing ? 'stats-refreshing' : ''}`} aria-labelledby="stats-overview-heading" aria-busy={loading}>
      <h2 id="stats-overview-heading" className="mb-5 text-sm font-semibold">Trung bình {period} ngày qua</h2>
      <div className="grid grid-cols-3 divide-x divide-border-subtle">
        {metrics.map(({ label, value, unit, Icon, color }) => <div key={label} className="min-w-0 px-3 first:pl-0 last:pr-0 sm:px-5 sm:first:pl-0 sm:last:pr-0">
          <Icon size={19} className={`mb-2 ${color}`} strokeWidth={1.8} aria-hidden="true" />
          <h3 className="text-xs text-text-secondary sm:text-sm">{label}</h3>
          {initialLoading ? <Skeleton className="mt-2 h-9 w-4/5" /> : <p className={`mt-1 text-2xl font-bold sm:text-3xl ${color}`}><StatNumber value={value} /> <span className="text-xs font-normal text-text-secondary sm:text-sm">{unit}</span></p>}
        </div>)}
      </div>
    </section>

    <section className={`stats-surface space-y-4 p-4 sm:p-5 ${refreshing ? 'stats-refreshing' : ''}`} aria-labelledby="mood-chart-heading" aria-busy={loading}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 id="mood-chart-heading" className="font-bold">Tâm trạng và căng thẳng theo ngày</h2><p className="mt-1 text-xs text-text-secondary">Chạm vào biểu đồ hoặc một ngày để xem chi tiết</p></div>
        <div className="flex gap-4 text-xs text-text-secondary"><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-primary" />Tâm trạng</span><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#C86D2D]" />Căng thẳng</span></div>
      </div>
      {initialLoading ? <><ChartSkeleton /><Skeleton className="h-12 w-full rounded-xl" /></> : moodDays.length > 0 ? <>
        <div className="stats-chart-frame">
          <svg className="stats-chart-yaxis block h-[200px]" width="28" height="200" viewBox="0 0 28 200" aria-hidden="true">
            {[0, 2, 4, 6, 8, 10].map(value => <text key={value} x="22" y={pointY(value) + 4} textAnchor="end" fontSize="11" fill="#756455">{value}</text>)}
          </svg>
          <div ref={chartScrollRef} className="stats-chart-scroll" role="region" aria-label="Biểu đồ và các ngày check-in" tabIndex={0}>
            <div style={{ width: chartWidth }}>
              <svg className="block" width={chartWidth} height="200" viewBox={`0 0 ${chartWidth} 200`} role="img" aria-label="Biểu đồ tâm trạng và căng thẳng, thang điểm từ 0 đến 10">
                {[0, 2, 4, 6, 8, 10].map(value => <line key={value} x1="0" x2={chartWidth} y1={pointY(value)} y2={pointY(value)} stroke="#E7E8DE" strokeDasharray={value === 0 ? undefined : '3 5'} />)}
                {selectedDay && <line x1={pointX(series.indexOf(selectedDay))} x2={pointX(series.indexOf(selectedDay))} y1="12" y2="180" stroke="#C7D8BA" strokeDasharray="4 5" />}
                {series.map((row, index) => <rect key={`hit-${row.date}`} x={index * columnWidth} y="0" width={columnWidth} height="200" fill="transparent" className="cursor-pointer" onClick={() => setSelectedDate(row.date)} />)}
                <path d={path('mood_level')} fill="none" stroke="#1F5C43" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" pointerEvents="none" />
                <path d={path('stress_level')} fill="none" stroke="#C86D2D" strokeWidth="2.5" strokeDasharray="6 4" strokeLinejoin="round" strokeLinecap="round" pointerEvents="none" />
                {series.map((row, index) => <g key={row.date} pointerEvents="none">{(['mood_level', 'stress_level'] as const).map(field => row[field] !== null && <circle key={field} cx={pointX(index)} cy={pointY(row[field]!)} r={row.date === selectedDay?.date ? 5 : 3.5} fill={field === 'mood_level' ? '#1F5C43' : '#C86D2D'} stroke="#FFFCF7" strokeWidth="1.5"><title>{shortDate(row.date)}: {field === 'mood_level' ? 'Tâm trạng' : 'Căng thẳng'} {row[field]}/10</title></circle>)}</g>)}
              </svg>
              <div role="group" className="grid gap-1 pt-2" style={{ gridTemplateColumns: `repeat(${series.length}, minmax(0, 1fr))` }} aria-label="Chọn ngày xem trạng thái">
                {series.map(row => {
                  const hasData = row.mood_level !== null || row.stress_level !== null;
                  const isSelected = row.date === selectedDay?.date;
                  return <button type="button" key={row.date} className="stats-day-button" aria-pressed={isSelected} onClick={() => setSelectedDate(row.date)}
                    aria-label={`${weekday(row.date)} ${shortDate(row.date)}, tâm trạng ${show(row.mood_level)}, căng thẳng ${show(row.stress_level)}`}>
                    <span className={`block text-xs ${isSelected ? 'font-semibold text-primary' : 'text-text-secondary'}`}>{period === 7 ? weekday(row.date) : shortDate(row.date)}</span>
                    <span className={`h-1.5 w-1.5 rounded-full ${hasData ? (isSelected ? 'bg-primary' : 'bg-[#9BB597]') : 'bg-border-subtle'}`} aria-hidden="true" />
                  </button>;
                })}
              </div>
            </div>
          </div>
        </div>
        {selectedDay && <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl bg-sage-light px-3.5 py-3 text-xs sm:px-4 sm:text-sm" aria-live="polite">
          <p className="flex items-center gap-2 text-text-secondary"><Sprout size={20} className="shrink-0 text-primary" aria-hidden="true" /><span>Trạng thái {weekday(selectedDay.date)} ({shortDate(selectedDay.date)}):</span></p>
          <p className="font-semibold"><span className="text-primary">Tâm trạng {show(selectedDay.mood_level)}</span> <span className="px-1 font-normal text-text-muted">/</span> <span className="stats-stress-text">Căng thẳng {show(selectedDay.stress_level)}</span></p>
        </div>}
      </> : renderEmptyState('Chưa có ghi nhận cảm xúc trong khoảng này', 'Chỉ cần vài giây check-in mỗi ngày để biểu đồ bắt đầu vẽ nên nhịp cảm xúc của bạn.')}
      <div className="flex items-start gap-2 border-t border-border-subtle pt-3 text-xs leading-relaxed text-text-secondary">
        <TrendingUp size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
        {trendLoading ? <Skeleton className="h-4 w-4/5" /> : <p>{trend?.change !== null && trend?.change !== undefined ? `Căng thẳng trung bình ${trend.change === 0 ? 'không đổi' : `${trend.change > 0 ? 'tăng' : 'giảm'} ${show(Math.abs(trend.change))} điểm`} so với khoảng trước.` : 'Chưa đủ dữ liệu để so sánh với khoảng trước.'}{hasMissingDays ? ' Những ngày chưa ghi nhận được để trống.' : ''}</p>}
      </div>
    </section>

    <section className={`stats-surface space-y-5 p-4 sm:p-5 ${refreshing ? 'stats-refreshing' : ''}`} aria-labelledby="sleep-stats-heading" aria-busy={loading}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div><h2 id="sleep-stats-heading" className="font-bold">Thời lượng &amp; Giấc ngủ</h2><p className="mt-1 text-xs text-text-secondary">Chu kỳ hồi phục ban đêm</p></div>
        <div className="sm:text-right">
          {initialLoading ? <Skeleton className="h-7 w-28" /> : <p className="text-2xl font-bold leading-none text-primary"><StatNumber value={averageSleep} /> <span className="text-xs font-normal text-text-secondary">giờ/đêm</span></p>}
          <p className="mt-2 text-xs text-text-secondary">{period === 7 ? 'Trung bình tuần' : 'Trung bình 30 ngày'}</p>
        </div>
      </div>
      {initialLoading ? <ChartSkeleton bars label="Đang tải dữ liệu giấc ngủ…" /> : recordedSleep.length > 0 ? <div className="stats-chart-scroll pb-1" role="region" aria-label="Thời lượng ngủ theo ngày" tabIndex={0}>
        <div className="stats-sleep-wrap" style={{ minWidth: period === 30 ? `${series.length * 42}px` : undefined }}>
          <div className="stats-sleep-ref" style={{ bottom: `${sleepRefBottom + 28}px` }} aria-hidden="true"><span className="stats-sleep-ref-label">7h</span></div>
          <ul className="stats-sleep-columns" aria-label="Số giờ ngủ mỗi đêm">
            {series.map(row => {
              const hours = row.sleep_hours;
              const latest = row.date === latestSleepDate;
              const label = `${shortDate(row.date)}: ${hours === null ? 'Chưa ghi nhận' : `${show(hours)} giờ ngủ`}`;
              return <li key={row.date} className="stats-sleep-column" aria-label={label} title={label}>
                <div className="stats-sleep-plot">
                  <span className={`whitespace-nowrap text-center text-xs ${hours !== null && hours < 7 ? 'stats-stress-text' : 'text-primary-text'} ${latest ? 'font-bold' : 'font-medium'}`}>{hours === null ? '—' : `${show(hours)}h`}</span>
                  {hours === null ? <div className="h-1 border-t border-dashed border-border-subtle" /> : <div className={`stats-sleep-bar ${hours < 7 ? 'bg-[#D68447]' : latest ? 'bg-primary' : 'bg-[#6F936B]'}`} style={{ height: `${hours / sleepScale * 125}px`, minHeight: 3 }} />}
                </div>
                <p className={`mt-3 text-center text-xs ${latest ? 'font-semibold text-primary' : 'text-text-secondary'}`}>{period === 7 ? weekday(row.date) : shortDate(row.date)}</p>
              </li>;
            })}
          </ul>
        </div>
      </div> : renderEmptyState('Chưa có dữ liệu giấc ngủ trong khoảng này', 'Ghi lại số giờ ngủ khi check-in để theo dõi chu kỳ nghỉ ngơi của bạn.')}
      <div className="stats-sleep-summary grid grid-cols-2 gap-4 border-t border-border-subtle pt-4">
        {[{ Icon: Moon, count: restedNights, label: 'Ngủ đủ · ≥7 giờ', color: 'text-primary' }, { Icon: Clock3, count: shortNights, label: 'Ngủ ít · <7 giờ', color: 'stats-stress-text' }].map(({ Icon, count, label, color }, index) =>
          <div key={label} className={`flex items-center gap-2.5 ${index ? 'border-l border-border-subtle pl-4' : ''}`}>
            <Icon className={`shrink-0 ${color}`} size={22} strokeWidth={1.8} aria-hidden="true" />
            <div className="min-w-0">{initialLoading ? <Skeleton className="mb-1 h-6 w-14" /> : <p className={`text-lg font-bold ${color}`}><StatNumber value={recordedSleep.length ? count : null} decimals={0} /> <span className="text-xs font-medium">đêm</span></p>}<p className="mt-0.5 text-xs text-text-secondary">{label}</p></div>
          </div>)}
      </div>
      {!initialLoading && recordedSleep.length > 0 && <p className="text-xs text-text-secondary">Đã ghi nhận {recordedSleep.length}/{series.length} đêm. Phân nhóm theo thời lượng ngủ bạn ghi lại.</p>}
    </section>

    <AIReportCard period={period} checkIns={checkIns} onOpenSettings={onOpenSettings} />
    <button type="button" className="flex w-full items-center justify-center gap-2 rounded-xl bg-sage-light px-4 py-3 text-sm font-semibold text-primary hover:bg-primary-light" onClick={onOpenSelfCare}><Sprout size={18} aria-hidden="true" />Dành một chút thời gian chăm sóc mình</button>
  </div>;
};
