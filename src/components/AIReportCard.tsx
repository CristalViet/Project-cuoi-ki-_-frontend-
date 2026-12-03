import React, { useEffect, useRef, useState } from 'react';
import { apiClient, analysisFailureMessage, errorMessage, getSession, type AIReport, type AnalysisRun } from '../services/apiClient';
import type { CheckIn } from '../types';
import { ArrowUpRight, CalendarDays, Check, ChevronDown, CircleHelp, Leaf, LockKeyhole, RefreshCw, Sparkles } from 'lucide-react';
import { Skeleton, StatNumber } from './StatsPresentation';

interface Props { period: number; checkIns: CheckIn[]; onOpenSettings: () => void }
const formatDate = (value: string) => new Date(value).toLocaleDateString('vi-VN');
const reportSpanDays = (start: string, end: string) => {
  const s = new Date(`${start.slice(0, 10)}T12:00:00`);
  const e = new Date(`${end.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return null;
  return Math.max(1, Math.round((e.getTime() - s.getTime()) / 86_400_000) + 1);
};
const aiReportCache = new Map<string, { report: AIReport | null; run: AnalysisRun | null }>();

export function AIReportCard({ period, checkIns, onOpenSettings }: Props) {
  const userId = getSession()?.user.id ?? 'anon';
  const cached = aiReportCache.get(userId);
  const [report, setReport] = useState<AIReport | null>(() => cached?.report ?? null);
  const [run, setRun] = useState<AnalysisRun | null>(() => cached?.run ?? null);
  const [loading, setLoading] = useState(() => !cached);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [pollPaused, setPollPaused] = useState(false);
  const generation = useRef(0);
  const pending = run?.status === 'queued' || run?.status === 'running';

  useEffect(() => {
    const version = ++generation.current;
    const entry = aiReportCache.get(userId);
    setLoading(!entry);
    setError('');
    if (entry) {
      setReport(entry.report);
      setRun(entry.run);
    } else {
      setReport(null);
      setRun(null);
    }
    setSubmitting(false);
    setPollPaused(false);
    Promise.allSettled([apiClient.getLatestReport(), apiClient.getAnalysisRuns()]).then(([latest, jobs]) => {
      if (version !== generation.current) return;
      const errors: string[] = [];
      let nextReport = entry?.report ?? null;
      let nextRun = entry?.run ?? null;
      if (latest.status === 'fulfilled') { nextReport = latest.value; setReport(latest.value); }
      else errors.push(errorMessage(latest.reason));
      if (jobs.status === 'fulfilled') { nextRun = jobs.value.items[0] || null; setRun(nextRun); }
      else errors.push(errorMessage(jobs.reason));
      if (latest.status === 'fulfilled' || jobs.status === 'fulfilled') {
        aiReportCache.set(userId, { report: nextReport, run: nextRun });
      }
      setError(errors.join(' '));
      setLoading(false);
    });
    return () => { generation.current += 1; };
  }, [checkIns, reload, userId]);

  useEffect(() => {
    if (!pending || !run) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const started = Date.now();
    const id = run.id;
    const poll = async () => {
      try {
        const current = await apiClient.getAnalysisRun(id);
        if (!active) return;
        setError('');
        if (current.status === 'completed') {
          try {
            const result = await apiClient.getAnalysisReport(id);
            const nextReport = result.is_current ? result : null;
            if (active) {
              setReport(nextReport);
              aiReportCache.set(userId, { report: nextReport, run: current });
            }
          } catch (reason) {
            if (active) { setReport(null); setError(errorMessage(reason)); }
          } finally {
            if (active) setRun(current);
          }
          return;
        }
        setRun(current);
        if (current.status === 'outdated') {
          setReport(null); aiReportCache.set(userId, { report: null, run: current }); setError(analysisFailureMessage('REPORT_DATA_CHANGED')); return;
        }
        if (current.status === 'failed') return;
      } catch (reason) {
        if (!active) return;
        setError(errorMessage(reason));
      }
      if (active && Date.now() - started < 5 * 60_000) timer = setTimeout(poll, 2500);
      else if (active) setPollPaused(true);
    };
    timer = setTimeout(poll, 500);
    return () => { active = false; clearTimeout(timer); };
  }, [run?.id, pending]);

  const create = async () => {
    const version = generation.current;
    setSubmitting(true); setError(''); setPollPaused(false);
    try {
      const result = await apiClient.createAnalysisReport(period);
      if (version !== generation.current) return;
      setRun({
        id: result.run_id, analysis_type: 'deep', status: result.status,
        period_start: '', period_end: '', failure_code: null, sufficiency_status: 'pending'
      });
      // A custom queue adapter may complete before the POST response arrives.
      if (result.status === 'completed') {
        const completed = await apiClient.getAnalysisReport(result.run_id);
        if (version === generation.current) setReport(completed);
      }
    } catch (reason) {
      if (version !== generation.current) return;
      setError(errorMessage(reason));
      // A lost response or double click can still have created a durable job.
      try {
        const jobs = await apiClient.getAnalysisRuns();
        if (version === generation.current) setRun(jobs.items[0] || null);
      } catch { /* Preserve the actionable creation error. */ }
    } finally {
      if (version === generation.current) setSubmitting(false);
    }
  };

  const truncated = report?.report.emotion_summary.context_limits && Object.values(report.report.emotion_summary.context_limits)
    .some(limit => limit.included < limit.total || limit.truncated_texts > 0);

  const factors = report?.report.contributing_factors
    .map(item => typeof item === 'string' ? item : item.text).filter((text): text is string => Boolean(text?.trim())) ?? [];
  const recommendations = report?.report.recommendations
    .map(item => typeof item === 'string' ? item : item.text).filter(text => Boolean(text?.trim())) ?? [];
  const displayedDays = report ? reportSpanDays(report.period.start, report.period.end) : null;
  const matchesPeriod = displayedDays === null || Math.abs(displayedDays - period) <= 1;

  return <section className="stats-surface stats-ai-report" aria-label="Báo cáo AI" aria-busy={loading || pending || submitting}>
    <div className="stats-ai-heading flex flex-wrap items-start justify-between gap-4 border-b border-border-subtle p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <Sparkles size={24} strokeWidth={1.6} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
        <div><h2 className="text-lg font-bold text-primary">Góc nhìn từ AI</h2><p className="mt-1 text-xs text-text-secondary">Kết nối những điều bạn đã chia sẻ.</p></div>
      </div>
      <button type="button" disabled={loading || pending || submitting} onClick={create}
        className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary-text disabled:cursor-wait disabled:opacity-60">
        {submitting ? 'Đang gửi yêu cầu…' : pending ? 'Đang tạo báo cáo…' : <><span>Tạo báo cáo {period} ngày</span><ArrowUpRight size={15} aria-hidden="true" /></>}
      </button>
    </div>

    <div className="space-y-5 p-4 sm:p-5">
      {loading && <div role="status" className="space-y-5"><span className="sr-only">Đang tải báo cáo AI…</span>
        <div className="flex gap-3"><Skeleton className="h-4 w-36" /><Skeleton className="h-4 w-20" /></div>
        <div className="space-y-2.5 rounded-xl bg-sage-light/45 p-4"><Skeleton className="h-5 w-2/5" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-11/12" /><Skeleton className="h-4 w-3/4" /></div>
        <div className="space-y-3 border-t border-border-subtle pt-4"><Skeleton className="h-4 w-32" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-11/12" /></div>
      </div>}

      {!loading && pending && <div role="status" className="space-y-4">
        <div className="flex items-start gap-2.5"><Sparkles size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" /><div><p className="text-sm font-semibold text-primary">{run.status === 'queued' ? 'Báo cáo đang chờ xử lý' : 'AI đang kết nối những ghi nhận của bạn'}</p><p className="mt-1 text-xs leading-relaxed text-text-secondary">Bạn có thể rời màn hình và quay lại để xem kết quả.</p></div></div>
        <div className="space-y-2.5" aria-hidden="true"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-11/12" /><Skeleton className="h-4 w-3/4" /></div>
        {pollPaused && <p className="text-xs text-text-secondary">Báo cáo vẫn chưa hoàn tất. Hãy kiểm tra trạng thái sau ít phút.</p>}
      </div>}

      {(error || run?.status === 'failed') && <div role="alert" className="rounded-xl bg-peach-light/70 px-3.5 py-2.5 text-sm leading-relaxed stats-stress-text"><p className="mb-1 font-semibold">Chưa thể hoàn tất báo cáo</p><p>{error || analysisFailureMessage(run?.failure_code)}</p></div>}
      {(error || pollPaused) && <button type="button" className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-primary underline underline-offset-4" onClick={() => setReload(value => value + 1)}><RefreshCw size={14} aria-hidden="true" />Kiểm tra lại</button>}

      {!loading && report && <div className="stats-report-enter stats-ai-copy space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
          <p className="flex items-center gap-1.5"><CalendarDays size={14} aria-hidden="true" />{formatDate(report.period.start)} – {formatDate(report.period.end)}</p>
          {matchesPeriod ? (
            <p className="flex items-center gap-1.5"><Check size={14} className="text-primary" aria-hidden="true" />{pending ? 'Báo cáo gần nhất' : report.is_current ? 'Đã cập nhật' : 'Báo cáo trước'}</p>
          ) : (
            <p className="rounded-full bg-peach-light px-2.5 py-0.5 font-medium stats-stress-text">Báo cáo {displayedDays} ngày trước · chưa tạo cho {period} ngày</p>
          )}
        </div>
        <div className="rounded-xl bg-sage-light/45 p-4 sm:p-5">
          <h3 className="mb-3 text-sm font-bold text-primary">Điều AI nhận thấy</h3>
          <div className="text-sm leading-7 text-text-primary">{report.report.summary.split(/\n\s*\n/).filter(Boolean).map((paragraph, index) => <p key={index} className="whitespace-pre-line">{paragraph}</p>)}</div>
        </div>
        {report.report.emotion_summary.top_label && <div className="flex flex-wrap items-center gap-2 text-xs"><span className="text-text-secondary">Cảm xúc nổi bật</span><span className="rounded-full bg-sage-light px-3 py-1.5 font-semibold text-primary">{report.report.emotion_summary.top_label}</span></div>}
        {report.sufficiency.status === 'insufficient' && <p className="flex items-start gap-2 text-xs leading-relaxed stats-stress-text"><CircleHelp size={16} className="mt-0.5 shrink-0" aria-hidden="true" />Dữ liệu còn ít. Những nhận xét này có thể chưa phản ánh toàn bộ khoảng thời gian.</p>}

        {factors.length > 0 && <div className="border-t border-border-subtle pt-4">
          <h3 className="mb-3 text-sm font-bold text-primary">Những điều có thể liên quan</h3>
          <ul className="space-y-3">{factors.map((text, index) => <li key={index} className="flex items-start gap-2.5 text-sm leading-relaxed text-text-secondary"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#A8C39A]" aria-hidden="true" /><span>{text}</span></li>)}</ul>
        </div>}

        {recommendations.length > 0 && <div className="border-t border-border-subtle pt-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-primary"><Leaf size={17} strokeWidth={1.8} aria-hidden="true" />Một vài bước nhỏ cho bạn</h3>
          <ol className="mt-2 divide-y divide-border-subtle">{recommendations.map((text, index) => <li key={index} className="flex items-start gap-3 py-3 text-sm leading-relaxed"><span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sage-light text-xs font-semibold text-primary" aria-hidden="true">{index + 1}</span><p className="text-text-primary">{text}</p></li>)}</ol>
        </div>}

        <p className="text-xs text-text-secondary">Dựa trên <StatNumber value={report.sufficiency.observed_days} decimals={0} /> ngày check-in bạn cho phép AI sử dụng.</p>
        {truncated && <p className="text-xs leading-relaxed text-text-secondary">Một phần nội dung dài đã được rút gọn; báo cáo có thể chưa bao quát toàn bộ chia sẻ.</p>}
      </div>}

      {!loading && !report && !pending && !error && run?.status !== 'failed' && <div className="py-5 text-center">
        <SproutIllustration />
        <h3 className="mt-3 text-sm font-bold text-primary">Một góc nhìn mới về những ngày qua</h3>
        <p className="mx-auto mt-2 max-w-sm text-xs leading-6 text-text-secondary">Tạo báo cáo để nhìn lại cảm xúc và nhận những gợi ý chăm sóc mình từ các ghi nhận của bạn.</p>
      </div>}

      <div className="border-t border-border-subtle pt-4">
        <details className="group text-xs text-text-secondary"><summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-1"><span className="flex items-center gap-1.5"><LockKeyhole size={13} aria-hidden="true" />Dữ liệu &amp; quyền riêng tư</span><ChevronDown size={14} className="transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
          <p className="mt-3 leading-6">Khi tạo báo cáo, chỉ những ghi nhận bạn cho phép mới được gửi đến đối tác xử lý AI được bảo mật. <button type="button" className="inline-block py-1 font-semibold text-primary underline underline-offset-2" onClick={onOpenSettings}>Quản lý quyền AI</button></p>
        </details>
        <p className="mt-3 text-xs leading-relaxed text-text-secondary">Nội dung từ dữ liệu tự báo cáo và AI chỉ để tham khảo, không phải chẩn đoán y khoa.</p>
      </div>
    </div>
  </section>;
}

function SproutIllustration() {
  return <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-sage-light"><Leaf size={25} strokeWidth={1.5} className="text-primary" aria-hidden="true" /></div>;
}
