import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Flag,
  MessageCircle,
  FileText,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAsyncAction } from '../hooks/useAsyncAction';
import { apiClient, type CommunityReport, errorMessage } from '../services/apiClient';
import { LoadingButton, LoadingIndicator } from './LoadingButton';

const cardCls =
  'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[0_2px_12px_rgba(31,92,67,0.04)]';
const fieldCls =
  'block w-full rounded-xl border border-[var(--color-border)] bg-white px-3.5 py-2.5 text-sm text-[var(--color-text-primary)] shadow-2xs focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/15 disabled:bg-[#F5F3EC] disabled:opacity-60';
const primaryBtnCls =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_12px_rgba(31,92,67,0.18)] hover:brightness-105 disabled:opacity-50 disabled:shadow-none';
const secondaryBtnCls =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-[#CBDAC8] bg-white px-3.5 py-2 text-sm font-semibold text-[var(--color-text-primary)] hover:bg-[var(--color-surface-mint)]/65 disabled:opacity-50';
const warningBtnCls =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-[#EAB59E] bg-[#FFF5F0] px-4 py-2 text-sm font-semibold text-[#9E3B1E] hover:bg-[#FFE7DC] disabled:opacity-50';

const formatTime = (value?: string) => (value ? new Date(value).toLocaleString('vi-VN') : '');

export function CommunityModerationPanel({ embedded = false }: { embedded?: boolean }) {
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [status, setStatus] = useState<'open' | 'resolved'>('open');
  const [selected, setSelected] = useState<CommunityReport | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setBusy(true);
    setError('');
    apiClient
      .getCommunityReports(status)
      .then((data) => {
        if (active) setReports(data);
      })
      .catch((error) => {
        if (active) setError(errorMessage(error));
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [status, reload]);

  const mutation = useAsyncAction();
  const pending = mutation.pending;
  const locked = busy || mutation.busy;

  const run = (key: string, action: () => Promise<unknown>, successMsg: string) =>
    mutation.run(key, async () => {
      if (busy) return;
      setError('');
      setNotice('');
      try {
        await action();
        setReports(await apiClient.getCommunityReports(status));
        setSelected(null);
        setReason('');
        setNotice(successMsg);
      } catch (error) {
        setError(errorMessage(error));
      }
    });

  return (
    <section aria-label="Báo cáo cộng đồng" className="space-y-4">
      {/* Toolbar Card */}
      <div className={`${cardCls} flex flex-wrap items-center justify-between gap-3 px-5 py-4`}>
        <div className="flex flex-wrap items-center gap-3">
          {!embedded && (
            <h2 className="mr-2 text-base font-extrabold text-[var(--color-text-primary)]">
              Báo cáo cộng đồng
            </h2>
          )}

          <div
            className="inline-flex rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-1"
            role="group"
            aria-label="Trạng thái báo cáo cộng đồng"
          >
            {(
              [
                ['open', 'Chờ xem xét'],
                ['resolved', 'Đã xem xét'],
              ] as const
            ).map(([value, label]) => {
              const active = status === value;
              return (
                <button
                  key={value}
                  type="button"
                  disabled={locked}
                  aria-pressed={active}
                  onClick={() => {
                    setStatus(value);
                    setSelected(null);
                    setNotice('');
                  }}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'bg-[var(--color-primary)] text-white shadow-xs'
                      : 'text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-warm)] px-3 py-1 text-xs font-bold text-[var(--color-text-secondary)]">
            {reports.length} báo cáo
          </span>
          <button
            type="button"
            disabled={locked}
            onClick={() => setReload((value) => value + 1)}
            className={secondaryBtnCls}
          >
            <RefreshCw size={15} className={busy ? 'animate-spin' : ''} aria-hidden="true" />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-2xl border border-[#EAB59E] bg-[#FFE7DC]/80 px-4 py-3 text-sm font-medium text-[#9E3B1E]"
        >
          {error}
        </p>
      )}
      {notice && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-[#C8DEC1] bg-[#E7F1DF] px-4 py-3 text-sm font-semibold text-[#1F5C43]"
        >
          <CheckCircle2 size={17} className="shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {busy && (
        <div className={`${cardCls} flex items-center justify-center py-14`}>
          <LoadingIndicator label="Đang tải báo cáo cộng đồng…" className="text-[var(--color-primary)] font-medium" />
        </div>
      )}

      {!busy && !reports.length && (
        <div className={`${cardCls} px-6 py-14 text-center space-y-1.5`}>
          <p className="text-base font-bold text-[var(--color-text-primary)]">
            Chưa có báo cáo trong danh sách này.
          </p>
          <p className="text-xs text-[var(--color-text-secondary)]">
            {status === 'open'
              ? 'Hiện không có bài viết hoặc phản hồi nào đang chờ kiểm duyệt.'
              : 'Chưa có báo cáo nào được đánh dấu đã xem xét.'}
          </p>
        </div>
      )}

      {!busy &&
        reports.map((report) => {
          const isPost = report.target_type === 'post';
          const isHidden = report.target_status === 'hidden';
          const isOpenPanel = selected?.id === report.id;

          return (
            <article
              key={report.id}
              className={`${cardCls} space-y-4 p-5 transition ${
                isOpenPanel ? 'ring-2 ring-[var(--color-primary)]/25' : ''
              }`}
            >
              {/* Report Header Badges */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-warm)] px-2.5 py-1 text-xs font-bold text-[var(--color-text-primary)]">
                    {isPost ? (
                      <FileText size={13} className="text-[var(--color-primary)]" aria-hidden="true" />
                    ) : (
                      <MessageCircle size={13} className="text-[var(--color-secondary)]" aria-hidden="true" />
                    )}
                    {isPost ? 'Bài viết' : 'Phản hồi'}
                  </span>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${
                      isHidden
                        ? 'border-[#E2DDD2] bg-[#F4F1EA] text-[#756455]'
                        : 'border-[#C8DEC1] bg-[#E7F1DF] text-[#1F5C43]'
                    }`}
                  >
                    {isHidden ? <EyeOff size={13} aria-hidden="true" /> : <Eye size={13} aria-hidden="true" />}
                    {isHidden ? 'Đã ẩn' : 'Đang hiển thị'}
                  </span>
                </div>

                {report.created_at && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-secondary)]">
                    <Clock size={13} aria-hidden="true" />
                    {formatTime(report.created_at)}
                  </span>
                )}
              </div>

              {/* Quoted Reported Content */}
              <blockquote className="rounded-xl border border-[var(--color-border)] border-l-4 border-l-[#C8DEC1] bg-[var(--color-surface-warm)] p-3.5 text-sm text-[var(--color-text-primary)]">
                <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                  Nội dung bị báo cáo
                </p>
                <p className="whitespace-pre-wrap break-words">{report.content}</p>
              </blockquote>

              {/* Report Reason */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="inline-flex items-start gap-2 rounded-xl border border-[#EBD4B9] bg-[#FFF8EF] px-3.5 py-2 text-xs font-medium text-[#A7683F]">
                  <Flag size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>
                    <strong>Lý do báo cáo:</strong> {report.reason}
                  </span>
                </p>

                {!isOpenPanel && (
                  <button
                    type="button"
                    disabled={locked}
                    className={secondaryBtnCls}
                    onClick={() => {
                      setSelected(report);
                      setReason('');
                    }}
                  >
                    <span>Xem xét nội dung</span>
                  </button>
                )}
              </div>

              {/* Expanded Moderation Decision Panel */}
              {isOpenPanel && (
                <div className="space-y-3.5 rounded-xl border border-[#C8DEC1] bg-[#F6F9F2] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--color-text-primary)]">
                      Quyết định kiểm duyệt
                    </p>
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => {
                        setSelected(null);
                        setReason('');
                      }}
                      aria-label="Đóng khung xem xét"
                      className="rounded-lg p-1 text-[var(--color-text-secondary)] hover:bg-white hover:text-[var(--color-primary)]"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">
                    <span>Lý do quyết định (bắt buộc khi ẩn / hiển thị lại)</span>
                    <textarea
                      rows={3}
                      maxLength={1000}
                      placeholder="Nhập ghi chú kiểm duyệt nội bộ…"
                      className={`${fieldCls} font-normal normal-case`}
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                    />
                  </label>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <LoadingButton
                      loading={pending === 'moderate' && selected?.id === report.id}
                      disabled={locked || !reason.trim()}
                      className={isHidden ? primaryBtnCls : warningBtnCls}
                      onClick={() =>
                        void run(
                          'moderate',
                          () =>
                            apiClient.moderateCommunityContent(
                              report.target_type,
                              report.target_id,
                              isHidden ? 'published' : 'hidden',
                              reason,
                            ),
                          isHidden ? 'Đã hiển thị lại nội dung.' : 'Đã ẩn nội dung bị báo cáo.',
                        )
                      }
                    >
                      {isHidden ? <Eye size={15} aria-hidden="true" /> : <EyeOff size={15} aria-hidden="true" />}
                      <span>{isHidden ? 'Hiển thị lại nội dung' : 'Ẩn nội dung'}</span>
                    </LoadingButton>

                    <LoadingButton
                      loading={pending === 'resolve' && selected?.id === report.id}
                      disabled={locked}
                      className={secondaryBtnCls}
                      onClick={() =>
                        void run(
                          'resolve',
                          () =>
                            apiClient.resolveCommunityReport(
                              report.id,
                              report.status === 'open' ? 'resolved' : 'open',
                            ),
                          report.status === 'open'
                            ? 'Đã đánh dấu báo cáo hoàn tất xem xét.'
                            : 'Đã mở lại báo cáo.',
                        )
                      }
                    >
                      {report.status === 'open' ? (
                        <ShieldCheck size={15} aria-hidden="true" />
                      ) : (
                        <RotateCcw size={15} aria-hidden="true" />
                      )}
                      <span>
                        {report.status === 'open' ? 'Đánh dấu đã xem xét' : 'Mở lại báo cáo'}
                      </span>
                    </LoadingButton>
                  </div>
                </div>
              )}
            </article>
          );
        })}
    </section>
  );
}
