import { LoadingButton } from './LoadingButton';
import './WeeklyRecapOverlay.css';
import { useAsyncAction } from '../hooks/useAsyncAction';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { CheckIn, JournalEntry } from '../types';
import { WELLNESS_EXERCISES, WellnessExerciseId } from '../data/wellnessExercises';

interface WeeklyRecapOverlayProps {
  isOpen: boolean;
  isShort?: boolean;
  checkIns?: CheckIn[];
  journals?: JournalEntry[];
  completedExerciseIds?: WellnessExerciseId[];
  favoriteJournalIds?: string[];
  onClose: () => void;
  onNavigateStats: () => void;
  onOpenCheckIn: () => void;
  onOpenJournal: () => void;
}

const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;
const WEEKDAY_FULL_NAMES = [
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
  'Chủ Nhật',
] as const;

const X_COORDS = [22, 68, 114, 160, 206, 252, 298];

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function extractEntryDateKey(dateStr?: string, createdAt?: number): string {
  if (dateStr) {
    const iso = dateStr.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (iso) {
      return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
    }
    const dmy = dateStr.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (dmy) {
      return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    }
  }
  if (createdAt && !Number.isNaN(createdAt)) {
    return toDateKey(new Date(createdAt));
  }
  return '';
}

function countVietnameseWords(text: string): number {
  const cleaned = (text || '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

function formatComma(num: number): string {
  return num.toFixed(1).replace('.', ',');
}

function buildSegmentedSmoothPaths(
  points: { x: number; y: number | null }[]
): { segments: string[]; dots: { x: number; y: number; isolated: boolean; idx: number }[] } {
  const segments: string[] = [];
  const dots: { x: number; y: number; isolated: boolean; idx: number }[] = [];
  let run: { x: number; y: number; idx: number }[] = [];

  const flushRun = () => {
    if (run.length >= 2) {
      let d = `M ${run[0].x} ${run[0].y}`;
      for (let i = 0; i < run.length - 1; i++) {
        const p0 = run[Math.max(0, i - 1)];
        const p1 = run[i];
        const p2 = run[i + 1];
        const p3 = run[Math.min(run.length - 1, i + 2)];
        const t = 0.2;
        const cp1x = Number((p1.x + (p2.x - p0.x) * t).toFixed(1));
        const cp1y = Number(Math.max(16, Math.min(92, p1.y + (p2.y - p0.y) * t)).toFixed(1));
        const cp2x = Number((p2.x - (p3.x - p1.x) * t).toFixed(1));
        const cp2y = Number(Math.max(16, Math.min(92, p2.y - (p3.y - p1.y) * t)).toFixed(1));
        d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
      }
      segments.push(d);
      run.forEach((pt) => dots.push({ x: pt.x, y: pt.y, isolated: false, idx: pt.idx }));
    } else if (run.length === 1) {
      dots.push({ x: run[0].x, y: run[0].y, isolated: true, idx: run[0].idx });
    }
    run = [];
  };

  points.forEach((pt, idx) => {
    if (pt.y === null) {
      flushRun();
    } else {
      run.push({ x: pt.x, y: pt.y, idx });
    }
  });
  flushRun();

  return { segments, dots };
}

type RecapTheme = 'intro' | 'visits' | 'journal' | 'mood' | 'stress' | 'practice' | 'moments';

function RecapSlide({ theme, children }: { theme: RecapTheme; children: React.ReactNode }) {
  return (
    <div className={`recap-slide recap-theme-${theme}`}>
      <div className="recap-ornaments" aria-hidden="true">
        <div className="recap-glow" />
        <div className="recap-ring" />
      </div>
      <div className="recap-content">{children}</div>
    </div>
  );
}

function RecapLineChart({ chart, columns, metric }: {
  chart: ReturnType<typeof buildSegmentedSmoothPaths>;
  columns: { label: string; shortDate: string; mood: number | null; stress: number | null }[];
  metric: 'mood' | 'stress';
}) {
  return (
    <svg className={`recap-line-chart recap-fade-up recap-delay-${metric === 'mood' ? 2 : 3}`}
      viewBox="0 0 320 110" fill="none" role="img"
      aria-label={`${metric === 'mood' ? 'Tâm trạng' : 'Stress'} trong 7 ngày. ${columns.map(col => `${col.label} ${col.shortDate}: ${col[metric] === null ? 'chưa ghi nhận' : `${col[metric]}/10`}`).join('; ')}`}>
      {[20, 54, 88].map(y => <line key={y} x1="8" y1={y} x2="312" y2={y} stroke="currentColor" strokeOpacity="0.14" strokeDasharray="3 3" />)}
      {chart.segments.map((d, index) => <path key={index} d={d} stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />)}
      {chart.dots.map(dot => <circle key={dot.idx} cx={dot.x} cy={dot.y} r={dot.isolated ? 5.5 : 4.5}
        fill="currentColor" stroke={dot.isolated ? 'var(--recap-dot-outline)' : 'none'} strokeWidth="2" />)}
      {columns.map((col, index) => <text key={col.label} x={X_COORDS[index]} y="106" fill="currentColor"
        opacity={col[metric] === null ? 0.4 : 0.85} fontSize="10.5" fontWeight="600" textAnchor="middle">{col.label}</text>)}
    </svg>
  );
}

export const WeeklyRecapOverlay: React.FC<WeeklyRecapOverlayProps> = ({
  isOpen,
  isShort = false,
  checkIns = [],
  journals = [],
  completedExerciseIds = [],
  favoriteJournalIds = [],
  onClose,
  onNavigateStats,
  onOpenCheckIn,
  onOpenJournal,
}) => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const shareAction = useAsyncAction();
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [isReducedMotion, setIsReducedMotion] = useState(false);
  const [forceFullSlides, setForceFullSlides] = useState(false);

  const [shareIncludeRange, setShareIncludeRange] = useState(true);
  const [shareIncludeCheckin, setShareIncludeCheckin] = useState(true);
  const [shareIncludePractice, setShareIncludePractice] = useState(true);
  const [shareIncludeMoodSleep, setShareIncludeMoodSleep] = useState(true);

  const effectiveShort = isShort && !forceFullSlides;
  const totalSlides = effectiveShort ? 2 : 8;
  const progressTimerRef = useRef<number | null>(null);

  // 100% Dynamic Weekly Recap Computation
  const recap = useMemo(() => {
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startMidnight = new Date(todayMidnight);
    startMidnight.setDate(todayMidnight.getDate() - 6);

    const prevEndMidnight = new Date(startMidnight);
    prevEndMidnight.setDate(startMidnight.getDate() - 1);
    const prevStartMidnight = new Date(prevEndMidnight);
    prevStartMidnight.setDate(prevEndMidnight.getDate() - 6);

    const sameMonth =
      startMidnight.getMonth() === todayMidnight.getMonth() &&
      startMidnight.getFullYear() === todayMidnight.getFullYear();

    const dateRangeLabel = sameMonth
      ? `${startMidnight.getDate()} – ${todayMidnight.getDate()} tháng ${
          todayMidnight.getMonth() + 1
        }`
      : `${String(startMidnight.getDate()).padStart(2, '0')}/${String(
          startMidnight.getMonth() + 1
        ).padStart(2, '0')} – ${String(todayMidnight.getDate()).padStart(2, '0')}/${String(
          todayMidnight.getMonth() + 1
        ).padStart(2, '0')}/${todayMidnight.getFullYear()}`;

    // Map checkIns & journals by dateKey
    const checkInByDate = new Map<string, CheckIn>();
    const prevWeekCheckIns: CheckIn[] = [];
    const startKey = toDateKey(startMidnight);
    const endKey = toDateKey(todayMidnight);
    const prevStartKey = toDateKey(prevStartMidnight);
    const prevEndKey = toDateKey(prevEndMidnight);

    for (const c of checkIns) {
      const k = extractEntryDateKey(c.date, c.createdAt);
      if (!k) continue;
      if (k >= startKey && k <= endKey && !checkInByDate.has(k)) {
        checkInByDate.set(k, c);
      } else if (k >= prevStartKey && k <= prevEndKey) {
        prevWeekCheckIns.push(c);
      }
    }

    const journalsInWeek: JournalEntry[] = [];
    const wordsByDate = new Map<string, number>();

    for (const j of journals) {
      const k = extractEntryDateKey(j.date, j.createdAt);
      if (!k) continue;
      if (k >= startKey && k <= endKey) {
        journalsInWeek.push(j);
        const w = countVietnameseWords(`${j.title || ''} ${j.content || ''}`);
        wordsByDate.set(k, (wordsByDate.get(k) || 0) + w);
      }
    }

    // Keep the rolling seven days in time order, including across a week boundary.
    const rollingDays: Date[] = [];
    const chronologicalCheckIns: CheckIn[] = [];
    for (let offset = 0; offset < 7; offset++) {
      const d = new Date(startMidnight);
      d.setDate(startMidnight.getDate() + offset);
      rollingDays.push(d);
      const ci = checkInByDate.get(toDateKey(d));
      if (ci) chronologicalCheckIns.push(ci);
    }

    const columns = rollingDays.map((dateObj) => {
      const wIdx = (dateObj.getDay() + 6) % 7;
      const dateKey = toDateKey(dateObj);
      const shortDate = `${String(dateObj.getDate()).padStart(2, '0')}/${String(
        dateObj.getMonth() + 1
      ).padStart(2, '0')}`;
      const ci = checkInByDate.get(dateKey) || null;
      const words = wordsByDate.get(dateKey) || 0;
      const isToday = dateKey === endKey;

      return {
        label: WEEKDAY_LABELS[wIdx],
        fullWeekday: WEEKDAY_FULL_NAMES[wIdx],
        dateKey,
        shortDate,
        isToday,
        hasCheckIn: Boolean(ci),
        hasActivity: Boolean(ci) || wordsByDate.has(dateKey),
        mood: ci && !ci.missingFields?.includes('mood') && Number.isFinite(ci.mood) ? ci.mood : null,
        stress: ci && !ci.missingFields?.includes('stress') && Number.isFinite(ci.stress) ? ci.stress : null,
        sleepHours: ci && !ci.missingFields?.includes('sleepHours') && Number.isFinite(ci.sleepHours) ? ci.sleepHours : null,
        words,
      };
    });

    const checkedInDaysCount = columns.filter((c) => c.hasCheckIn).length;
    const activeDaysCount = columns.filter((c) => c.hasActivity).length;
    const journalCount = journalsInWeek.length;
    const totalWords = Array.from(wordsByDate.values()).reduce((s, v) => s + v, 0);

    const maxWordCol = columns.reduce(
      (best, col) => (col.words > best.words ? col : best),
      columns[0]
    );
    const maxWordsVal = Math.max(1, ...columns.map((c) => c.words));

    // Mood stats
    const validMoodCols = columns.filter((c) => c.mood !== null);
    const avgMood =
      validMoodCols.length > 0
        ? Number(
            (
              validMoodCols.reduce((sum, c) => sum + (c.mood || 0), 0) / validMoodCols.length
            ).toFixed(1)
          )
        : 0;

    const bestMoodCol =
      validMoodCols.length > 0
        ? validMoodCols.reduce((best, col) => ((col.mood || 0) >= (best.mood || 0) ? col : best))
        : null;

    const moodDescriptor =
      validMoodCols.length === 0
        ? { emoji: '🌱', text: 'Đang chờ ghi nhận' }
        : avgMood >= 7.5
          ? { emoji: '😊', text: 'Khá vui' }
          : avgMood >= 5.5
            ? { emoji: '🙂', text: 'Khá ổn' }
            : avgMood >= 4
              ? { emoji: '🌿', text: 'Đang cân bằng' }
              : { emoji: '🫂', text: 'Cần chút dịu dàng' };

    // Stress stats & actual delta
    const validStressCols = columns.filter((c) => c.stress !== null);
    const avgStress =
      validStressCols.length > 0
        ? Number(
            (
              validStressCols.reduce((sum, c) => sum + (c.stress || 0), 0) /
              validStressCols.length
            ).toFixed(1)
          )
        : 0;

    let stressDelta: number | null = null;
    let stressComparisonBasis = '';
    const previousStress = prevWeekCheckIns.filter(c => !c.missingFields?.includes('stress') && Number.isFinite(c.stress));
    const currentStress = chronologicalCheckIns.filter(c => !c.missingFields?.includes('stress') && Number.isFinite(c.stress));
    if (validStressCols.length > 0 && previousStress.length > 0) {
      const prevAvg =
        previousStress.reduce((s, c) => s + c.stress, 0) / previousStress.length;
      stressDelta = Number((avgStress - prevAvg).toFixed(1));
      stressComparisonBasis = 'tuần trước';
    } else if (currentStress.length >= 2) {
      const mid = Math.floor(currentStress.length / 2);
      const firstHalf = currentStress.slice(0, mid);
      const secondHalf = currentStress.slice(mid);
      const earlyAvg = firstHalf.reduce((s, c) => s + c.stress, 0) / firstHalf.length;
      const lateAvg = secondHalf.reduce((s, c) => s + c.stress, 0) / secondHalf.length;
      stressDelta = Number((lateAvg - earlyAvg).toFixed(1));
      stressComparisonBasis = 'đầu kỳ';
    }

    // Sleep stats across 7 days
    const validSleepCols = columns.filter((c) => c.sleepHours !== null);
    const avgSleep =
      validSleepCols.length > 0
        ? Number(
            (
              validSleepCols.reduce((sum, c) => sum + (c.sleepHours || 0), 0) /
              validSleepCols.length
            ).toFixed(1)
          )
        : 0;

    // The app records daily completed exercise IDs, not weekly sessions or elapsed minutes.
    const completedExercises = WELLNESS_EXERCISES.filter(exercise => completedExerciseIds.includes(exercise.id));
    const favoriteEntries = journalsInWeek.filter(entry => favoriteJournalIds.includes(entry.id));
    const moments = [...(favoriteEntries.length > 0 ? favoriteEntries : journalsInWeek)]
      .sort((a, b) => extractEntryDateKey(b.date, b.createdAt).localeCompare(extractEntryDateKey(a.date, a.createdAt)) || b.createdAt - a.createdAt)
      .slice(0, 3);

    return {
      dateRangeLabel,
      columns,
      checkedInDaysCount,
      moodDaysCount: validMoodCols.length,
      stressDaysCount: validStressCols.length,
      sleepDaysCount: validSleepCols.length,
      activeDaysCount,
      journalCount,
      totalWords,
      maxWordCol,
      maxWordsVal,
      avgMood,
      bestMoodCol,
      moodDescriptor,
      avgStress,
      stressDelta,
      stressComparisonBasis,
      avgSleep,
      practiceCount: completedExercises.length,
      practiceTitle: completedExercises.length === 1 ? completedExercises[0].title : 'Tự chăm sóc mỗi ngày',
      moments,
      hasFavoriteMoments: favoriteEntries.length > 0,
    };
  }, [checkIns, journals, completedExerciseIds, favoriteJournalIds]);

  const moodSvg = useMemo(() => {
    const pts = recap.columns.map((col, idx) => ({
      x: X_COORDS[idx],
      y:
        col.mood !== null
          ? Number((88 - (Math.max(1, Math.min(10, col.mood)) / 10) * 68).toFixed(1))
          : null,
    }));
    return buildSegmentedSmoothPaths(pts);
  }, [recap.columns]);

  const stressSvg = useMemo(() => {
    const pts = recap.columns.map((col, idx) => ({
      x: X_COORDS[idx],
      y:
        col.stress !== null
          ? Number((88 - (Math.max(0, Math.min(10, col.stress)) / 10) * 68).toFixed(1))
          : null,
    }));
    return buildSegmentedSmoothPaths(pts);
  }, [recap.columns]);

  // Check prefers-reduced-motion
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    setIsReducedMotion(media.matches);
    const handler = (e: MediaQueryListEvent) => setIsReducedMotion(e.matches);
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, []);

  // Reset when opened
  useEffect(() => {
    if (isOpen) {
      setCurrentSlide(0);
      setProgress(0);
      setIsPaused(false);
      setShowShareModal(false);
      setShareNotice(null);
      setForceFullSlides(false);
    }
  }, [isOpen, isShort]);

  // Progress Bar timer (8 seconds linear per slide)
  useEffect(() => {
    if (!isOpen || isReducedMotion) return;

    if (currentSlide >= totalSlides - 1) {
      setProgress(100);
      return;
    }

    if (isPaused || showShareModal) {
      if (progressTimerRef.current) clearInterval(progressTimerRef.current);
      return;
    }

    const DURATION_MS = 8000;
    const STEP_MS = 40;
    const increment = (STEP_MS / DURATION_MS) * 100;

    progressTimerRef.current = window.setInterval(() => {
      setProgress((prev) => {
        if (prev + increment >= 100) {
          if (currentSlide < totalSlides - 1) {
            setCurrentSlide((curr) => curr + 1);
            return 0;
          }
          return 100;
        }
        return prev + increment;
      });
    }, STEP_MS);

    return () => {
      if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    };
  }, [isOpen, isPaused, currentSlide, totalSlides, isReducedMotion, showShareModal]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (showShareModal && e.key !== 'Escape') return;
      if (e.key === 'ArrowRight') {
        if (currentSlide < totalSlides - 1) {
          setCurrentSlide((prev) => prev + 1);
          setProgress(0);
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowLeft') {
        if (currentSlide > 0) {
          setCurrentSlide((prev) => prev - 1);
          setProgress(0);
        }
      } else if (e.key === 'Escape') {
        if (showShareModal) {
          setShowShareModal(false);
        } else {
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, currentSlide, totalSlides, onClose, showShareModal]);

  if (!isOpen) return null;

  const buildSummaryText = (useSelectiveFlags = false) => {
    const lines: string[] = ['🌿 MindCare · Tóm tắt hành trình tuần ấm áp'];
    if (!useSelectiveFlags || shareIncludeRange) {
      lines.push(`• Kỳ nhìn lại: ${recap.dateRangeLabel}`);
    }
    if (!useSelectiveFlags || shareIncludeCheckin) {
      lines.push(
        `• Ghé thăm & Check-in: ${recap.checkedInDaysCount}/7 ngày | Nhật ký: ${recap.journalCount} bài (${recap.totalWords} từ)`
      );
    }
    if (!useSelectiveFlags || shareIncludeMoodSleep) {
      const recordedStats = [
        recap.moodDaysCount > 0 ? `Mood TB ${formatComma(recap.avgMood)}/10` : null,
        recap.stressDaysCount > 0 ? `Stress TB ${formatComma(recap.avgStress)}/10` : null,
        recap.sleepDaysCount > 0 ? `Giấc ngủ TB ${formatComma(recap.avgSleep)}h/đêm` : null,
      ].filter(Boolean);
      lines.push(`• Nhịp trong tuần: ${recordedStats.length ? recordedStats.join(' · ') : 'Chưa có ghi nhận'}`);
    }
    if (!useSelectiveFlags || shareIncludePractice) {
      lines.push(
        `• Tự chăm sóc hôm nay: ${recap.practiceCount} bài tập đã hoàn thành`
      );
    }
    lines.push('✨ Từng bước nhỏ dịu dàng đều đáng trân trọng.');
    return lines.join('\n');
  };

  const triggerShareOrCopy = (useSelectiveFlags = false) => shareAction.run('share', async () => {
    const summaryText = buildSummaryText(useSelectiveFlags);

    // Always attempt clipboard copy so user reliably has it in clipboard
    let copied = false;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(summaryText);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied && typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea');
        ta.value = summaryText;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        // ignore fallback copy error
      }
    }

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `MindCare · Hành trình tuần (${recap.dateRangeLabel})`,
          text: summaryText,
        });
      } catch {
        // User cancelled share sheet or desktop share unavailable; clipboard already has text
      }
    }

    setShareNotice('Đã sao chép bản tóm tắt hành trình tuần ấm áp vào bộ nhớ tạm!');
    setShowShareModal(false);
  });

  const handleNext = () => {
    if (currentSlide < totalSlides - 1) {
      setCurrentSlide((prev) => prev + 1);
      setProgress(0);
    } else {
      onClose();
    }
  };

  const handlePrev = () => {
    if (currentSlide > 0) {
      setCurrentSlide((prev) => prev - 1);
      setProgress(0);
    }
  };

  return (
    <div
      className="ui-overlay fixed inset-0 z-[100] flex items-center justify-center bg-[#06150F]/95 md:p-6 select-none"
      onMouseDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        setIsPaused(true);
      }}
      onMouseUp={() => setIsPaused(false)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        setIsPaused(true);
      }}
      onTouchEnd={() => setIsPaused(false)}
      onTouchCancel={() => setIsPaused(false)}
    >
      {/* Desktop Prev Arrow */}
      <button
        onClick={handlePrev}
        disabled={currentSlide === 0}
        aria-label="Trang trước"
        className={`hidden md:flex mr-5 w-11 h-11 rounded-full items-center justify-center border border-white/20 bg-white/10 text-white transition hover:bg-white/20 ${
          currentSlide === 0 ? 'opacity-30 cursor-not-allowed' : ''
        }`}
        type="button"
      >
        <span className="material-symbols-outlined">chevron_left</span>
      </button>

      <div className="ui-dialog relative flex h-full w-full max-w-[440px] md:max-w-[460px] md:max-h-[820px] md:rounded-[32px] md:border md:border-white/15 bg-[#06150F] flex-col overflow-hidden text-white shadow-2xl">
        {/* Top Progress Bar */}
        <div className="relative z-30 flex gap-1 px-4 pt-12 md:pt-6">
          {Array.from({ length: totalSlides }).map((_, idx) => {
            let width = '0%';
            if (idx < currentSlide) width = '100%';
            else if (idx === currentSlide) width = `${progress}%`;

            return (
              <div
                key={idx}
                className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25"
              >
                <div
                  className="h-full rounded-full bg-white transition-[width] duration-75"
                  style={{ width }}
                />
              </div>
            );
          })}
        </div>

        {/* Header bar below progress */}
        <div className="relative z-30 flex items-center justify-between px-4 pt-2.5">
          <span className="text-[13px] font-semibold text-white/85">
            Nhìn lại tuần qua
          </span>
          <button
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-[34px] w-[34px] items-center justify-center rounded-full border border-white/10 bg-black/20 text-white transition hover:scale-105 active:scale-95"
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Slides Content */}
        <div
          key={`${effectiveShort ? 'short' : 'full'}-${currentSlide}`}
          className="recap-stage relative flex flex-1 overflow-hidden"
          data-paused={isPaused || showShareModal}
          role="group"
          aria-label={`Trang ${currentSlide + 1} / ${totalSlides}`}
          onClick={(event) => {
            if ((event.target as HTMLElement).closest('button')) return;
            const bounds = event.currentTarget.getBoundingClientRect();
            if (event.clientX - bounds.left < bounds.width * 0.32) handlePrev();
            else handleNext();
          }}
        >
          {!effectiveShort && (
            <>
              {currentSlide === 0 && (
                <RecapSlide theme="intro">
                  <p className="recap-kicker recap-fade-up recap-delay-0">✦ MindCare · Nhìn lại</p>
                  <h1 className="recap-hero recap-fade-up recap-delay-1">Tuần của bạn</h1>
                  <p className="recap-body recap-date recap-fade-up recap-delay-2">{recap.dateRangeLabel}</p>
                  <p className="recap-body recap-fade-up recap-delay-3">Một vài điều nhỏ đáng nhớ, chỉ dành cho bạn.</p>
                </RecapSlide>
              )}

              {currentSlide === 1 && (
                <RecapSlide theme="visits">
                  <p className="recap-kicker recap-fade-up recap-delay-0">Bạn đã ghé lại</p>
                  <div className="recap-number-row recap-pop recap-delay-1">
                    <span className="recap-number">{recap.activeDaysCount}</span>
                    <span className="recap-unit">/ 7 ngày</span>
                  </div>
                  <div className="recap-days recap-fade-up recap-delay-2" aria-label="Những ngày có check-in hoặc nhật ký">
                    {recap.columns.map(col => (
                      <div key={col.dateKey} className={`recap-day ${col.hasActivity ? 'recap-day-solid' : 'recap-day-dashed'}`}
                        title={`${col.fullWeekday}, ${col.shortDate}: ${col.hasActivity ? 'đã ghé lại' : 'chưa ghi nhận'}`}>
                        {col.label}
                      </div>
                    ))}
                  </div>
                  <p className="recap-body recap-fade-up recap-delay-3">
                    {recap.activeDaysCount > 0 ? 'Mỗi lần quay lại đều giúp hành trình của bạn rõ hơn.' : 'Một lần check-in hay vài dòng nhật ký sẽ bắt đầu hành trình của bạn.'}
                  </p>
                </RecapSlide>
              )}

              {currentSlide === 2 && (
                <RecapSlide theme="journal">
                  <p className="recap-kicker recap-fade-up recap-delay-0">Nhật ký</p>
                  <div className="recap-number-row recap-pop recap-delay-1">
                    <span className="recap-number">{recap.journalCount}</span>
                    <span className="recap-unit">lần viết</span>
                  </div>
                  <p className="recap-body recap-fade-up recap-delay-2">
                    {recap.totalWords > 0
                      ? `Khoảng ${recap.totalWords.toLocaleString('vi-VN')} từ bạn đã gửi gắm. ${recap.maxWordCol.fullWeekday} là ngày bạn viết nhiều nhất.`
                      : 'Tuần này chưa có trang viết mới. Một vài dòng nhỏ cũng là cách dành thời gian cho mình.'}
                  </p>
                  <div className="recap-bars recap-fade-up recap-delay-3" role="img"
                    aria-label={`Số từ đã viết theo ngày. ${recap.columns.map(col => `${col.label} ${col.shortDate}: ${col.words} từ`).join('; ')}`}>
                    {recap.columns.map((col, index) => (
                      <div key={col.dateKey} className="recap-bar-column">
                        <div className={`recap-bar recap-grow ${col.words > 0 && col.words === recap.maxWordsVal ? 'recap-bar-highlight' : ''}`}
                          style={{ height: `${col.words / recap.maxWordsVal * 100}%`, animationDelay: `${index * 70}ms` }} />
                        <span className="recap-bar-label">{col.label}</span>
                      </div>
                    ))}
                  </div>
                </RecapSlide>
              )}

              {currentSlide === 3 && (
                <RecapSlide theme="mood">
                  <p className="recap-kicker recap-fade-up recap-delay-0">Mood trung bình</p>
                  <h2 className="recap-mood recap-pop recap-delay-1">
                    <span aria-hidden="true">{recap.moodDescriptor.emoji}</span> {recap.moodDescriptor.text}
                  </h2>
                  <RecapLineChart chart={moodSvg} columns={recap.columns} metric="mood" />
                  <p className="recap-body recap-fade-up recap-delay-3">
                    {recap.bestMoodCol
                      ? `Ngày nhẹ lòng nhất của bạn là ${recap.bestMoodCol.fullWeekday} 😊`
                      : 'Ghi lại tâm trạng để nhìn thấy nhịp cảm xúc của bạn qua từng ngày nhé.'}
                  </p>
                </RecapSlide>
              )}

              {currentSlide === 4 && (
                <RecapSlide theme="stress">
                  <p className="recap-kicker recap-fade-up recap-delay-0">Stress tuần này</p>
                  <h2 className="recap-title recap-fade-up recap-delay-1">
                    {recap.stressDelta === null
                      ? recap.stressDaysCount > 0 ? 'Nhịp căng thẳng của bạn' : 'Chưa có ghi nhận tuần này'
                      : Math.abs(recap.stressDelta) < 0.1
                        ? `Gần như không đổi so với ${recap.stressComparisonBasis}`
                        : `${recap.stressDelta < 0 ? 'Thấp' : 'Cao'} hơn ${recap.stressComparisonBasis}${Math.abs(recap.stressDelta) < 1 ? ' một chút' : ''}`}
                  </h2>
                  <div className="recap-stress-value recap-pop recap-delay-2">
                    {recap.stressDelta === null
                      ? recap.stressDaysCount > 0 ? `${formatComma(recap.avgStress)}/10` : '—'
                      : `${recap.stressDelta < 0 ? '↓' : recap.stressDelta > 0 ? '↑' : '≈'} ${formatComma(Math.abs(recap.stressDelta))}`}
                  </div>
                  <RecapLineChart chart={stressSvg} columns={recap.columns} metric="stress" />
                  <p className="recap-note recap-fade-up recap-delay-4">
                    Dựa trên {recap.stressDaysCount}/7 ngày có dữ liệu. Đây là số bạn tự báo cáo, không phải chẩn đoán.
                  </p>
                </RecapSlide>
              )}

              {currentSlide === 5 && (
                <RecapSlide theme="practice">
                  <p className="recap-kicker recap-fade-up recap-delay-0">Điều giúp bạn dịu lại</p>
                  <h2 className="recap-title recap-fade-up recap-delay-1">{recap.practiceTitle}</h2>
                  <div className="recap-number-row recap-pop recap-delay-2">
                    <span className="recap-number">{recap.practiceCount}</span>
                    <span className="recap-unit">bài tập hôm nay</span>
                  </div>
                  <p className="recap-body recap-fade-up recap-delay-3">
                    {recap.practiceCount > 0
                      ? 'Bạn đã dành một khoảng nghỉ cho mình hôm nay. Một chút chăm sóc cũng là điều đáng trân trọng.'
                      : 'Một phút thở chậm, một điều biết ơn. Bắt đầu từ điều nhỏ vừa sức bạn nhé.'}
                  </p>
                </RecapSlide>
              )}

              {currentSlide === 6 && (
                <RecapSlide theme="moments">
                  <p className="recap-kicker recap-fade-up recap-delay-0">Khoảnh khắc bạn giữ lại</p>
                  {recap.moments.length > 0 ? (
                    <>
                      <div className="recap-moments recap-fade-up recap-delay-1">
                        {recap.moments.map((entry, index) => (
                          <article key={entry.id} className="recap-moment">
                            {entry.imageUrl ? <img src={entry.imageUrl} alt="" className="recap-moment-image" />
                              : <span className="recap-moment-icon" aria-hidden="true">{['🌿', '☀️', '📖'][index]}</span>}
                            <span className="recap-moment-title">{entry.title.trim() || 'Một trang viết nhỏ'}</span>
                          </article>
                        ))}
                      </div>
                      <p className="recap-body recap-moments-caption recap-fade-up recap-delay-2">
                        {recap.hasFavoriteMoments
                          ? `${recap.moments.length === 3 ? 'Ba' : recap.moments.length === 2 ? 'Hai' : 'Một'} khoảnh khắc bạn yêu thích ♥ trong tuần.`
                          : `${recap.moments.length === 3 ? 'Ba' : recap.moments.length === 2 ? 'Hai' : 'Một'} khoảnh khắc từ nhật ký của bạn trong tuần.`}
                      </p>
                    </>
                  ) : (
                    <>
                      <h2 className="recap-title recap-fade-up recap-delay-1">Chỗ cho những điều nhỏ</h2>
                      <p className="recap-body recap-fade-up recap-delay-2">Một trang nhật ký, một bức ảnh. Khi bạn lưu lại, những khoảnh khắc ấy sẽ xuất hiện ở đây.</p>
                    </>
                  )}
                </RecapSlide>
              )}

              {currentSlide === 7 && (
                <RecapSlide theme="intro">
                  <p className="recap-kicker recap-fade-up recap-delay-0">✦</p>
                  <h2 className="recap-hero recap-fade-up recap-delay-1">Cảm ơn bạn đã dành thời gian cho mình</h2>
                  <p className="recap-body recap-fade-up recap-delay-2">Tuần sau, chỉ cần quay lại một chút là đủ.</p>
                  {shareNotice && <p role="status" className="recap-share-notice">{shareNotice}</p>}
                  <div className="recap-actions recap-fade-up recap-delay-3">
                    <LoadingButton loading={shareAction.busy} onClick={() => triggerShareOrCopy(false)} className="recap-button recap-button-filled" type="button">
                      <span className="material-symbols-outlined text-[19px]" aria-hidden="true">ios_share</span>
                      Sao chép / Chia sẻ tóm tắt
                    </LoadingButton>
                    <button onClick={() => setShowShareModal(true)} className="recap-button recap-button-outline" type="button">Tùy chọn nội dung chia sẻ</button>
                    <button onClick={() => { onClose(); onNavigateStats(); }} className="recap-button recap-button-outline" type="button">Xem biểu đồ tiến triển</button>
                    <button onClick={onClose} className="recap-button recap-button-text" type="button">Đóng</button>
                  </div>
                </RecapSlide>
              )}
            </>
          )}

          {effectiveShort && (
            currentSlide === 0 ? (
              <RecapSlide theme="intro">
                <p className="recap-kicker recap-fade-up recap-delay-0">✦ MindCare · Nhìn lại</p>
                <h1 className="recap-hero recap-fade-up recap-delay-1">Tuần này mới bắt đầu</h1>
                <p className="recap-body recap-fade-up recap-delay-2">Hiện có {recap.activeDaysCount} ngày có dữ liệu.</p>
                <div className="recap-days recap-fade-up recap-delay-3">
                  {recap.columns.map(col => <div key={col.dateKey} className={`recap-day ${col.hasActivity ? 'recap-day-solid' : 'recap-day-dashed'}`} title={col.shortDate}>{col.label}</div>)}
                </div>
              </RecapSlide>
            ) : (
              <RecapSlide theme="visits">
                <p className="recap-kicker recap-fade-up recap-delay-0">Từng nhịp nhỏ</p>
                <h2 className="recap-hero recap-fade-up recap-delay-1">Bắt đầu từ một phút lắng nghe</h2>
                <p className="recap-body recap-fade-up recap-delay-2">Một lần check-in hoặc vài dòng nhật ký sẽ giúp bạn nhìn lại tuần của riêng mình.</p>
                <div className="recap-actions recap-fade-up recap-delay-3">
                  <button onClick={() => { onClose(); onOpenCheckIn(); }} className="recap-button recap-button-filled" type="button">Check-in hôm nay</button>
                  <button onClick={() => { onClose(); onOpenJournal(); }} className="recap-button recap-button-outline" type="button">Viết nhật ký</button>
                  <button onClick={() => { setForceFullSlides(true); setCurrentSlide(0); setProgress(0); }} className="recap-button recap-button-text" type="button">Xem đầy đủ 8 thẻ tổng kết tuần →</button>
                </div>
              </RecapSlide>
            )
          )}
        </div>
      </div>

      {/* Desktop Next Arrow */}
      <button
        onClick={handleNext}
        aria-label={currentSlide < totalSlides - 1 ? 'Trang tiếp theo' : 'Đóng'}
        className="hidden md:flex ml-5 w-11 h-11 rounded-full items-center justify-center border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
        type="button"
      >
        <span className="material-symbols-outlined">
          {currentSlide < totalSlides - 1 ? 'chevron_right' : 'check'}
        </span>
      </button>

      {/* Selective Sharing Modal */}
      {showShareModal && (
        <div className="ui-overlay fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="ui-dialog w-full max-w-[372px] rounded-[24px] bg-[#FFFCF7] p-5 text-[#285C3D] shadow-2xl border border-[#E7E8DE]">
            <h3 className="text-[18px] font-bold text-[#1F5C43]">Chia sẻ có chọn lọc</h3>
            <p className="mt-1 text-[12.5px] text-[#756455]">
              Chọn những mục bạn muốn đưa vào bản tóm tắt hành trình tuần:
            </p>

            <div className="my-3 space-y-2.5 border-y border-[#E7E8DE] py-3 text-[13px]">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shareIncludeRange}
                  onChange={(e) => setShareIncludeRange(e.target.checked)}
                  className="accent-[#1F5C43] h-4 w-4"
                />
                <span>Kỳ thống kê: {recap.dateRangeLabel}</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shareIncludeCheckin}
                  onChange={(e) => setShareIncludeCheckin(e.target.checked)}
                  className="accent-[#1F5C43] h-4 w-4"
                />
                <span>
                  Ghé thăm ({recap.checkedInDaysCount}/7 ngày) &amp; Nhật ký ({recap.totalWords} từ)
                </span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shareIncludeMoodSleep}
                  onChange={(e) => setShareIncludeMoodSleep(e.target.checked)}
                  className="accent-[#1F5C43] h-4 w-4"
                />
                <span>
                  Tâm trạng, stress &amp; giấc ngủ đã ghi nhận
                </span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shareIncludePractice}
                  onChange={(e) => setShareIncludePractice(e.target.checked)}
                  className="accent-[#1F5C43] h-4 w-4"
                />
                <span>Tự chăm sóc hôm nay ({recap.practiceCount} bài tập)</span>
              </label>
            </div>

            <p className="text-[11px] text-[#AC9583]">
              * Nội dung chi tiết nhật ký riêng tư không bao giờ bị đính kèm.
            </p>

            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setShowShareModal(false)}
                className="flex-1 rounded-full border border-[#E7E8DE] py-2.5 text-[13px] font-medium text-[#756455]"
                type="button"
              >
                Đóng
              </button>
              <LoadingButton loading={shareAction.busy}
                onClick={() => triggerShareOrCopy(true)}
                className="flex-1 rounded-full bg-[#1F5C43] py-2.5 text-[13px] font-bold text-white shadow-xs hover:brightness-105"
                type="button"
              >
                Sao chép / Chia sẻ
              </LoadingButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
