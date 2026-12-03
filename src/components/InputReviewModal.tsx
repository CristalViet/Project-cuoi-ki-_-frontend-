import React, { useEffect, useRef, useState } from 'react';
import { ApiError, apiClient, errorMessage, type InputReview } from '../services/apiClient';
import { LoadingButton } from './LoadingButton';

export function InputReviewModal({ review, onResolved }: { review: InputReview; onResolved: (result: InputReview | null) => void }) {
  const [answer, setAnswer] = useState('');
  const [pending, setPending] = useState<'answer' | 'skip' | null>(null);
  const [error, setError] = useState('');
  const [closed, setClosed] = useState(false);
  const busy = useRef(false);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    return () => { document.body.style.overflow = overflow; previous?.focus(); };
  }, []);
  const submit = async (action: 'answer' | 'skip') => {
    if (busy.current) return;
    busy.current = true; setPending(action); setError('');
    try { onResolved(await apiClient.answerInputReview(review.run_id, action, answer.trim())); }
    catch (cause) {
      setError(errorMessage(cause));
      if (cause instanceof ApiError && ['INPUT_REVIEW_OUTDATED', 'INPUT_REVIEW_CLOSED', 'NOT_FOUND'].includes(cause.code)) setClosed(true);
    } finally { busy.current = false; setPending(null); }
  };
  const trapFocus = (event: React.KeyboardEvent) => {
    if (event.key !== 'Tab') return;
    const controls = panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), textarea:not(:disabled)');
    if (!controls?.length) { event.preventDefault(); return; }
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  };
  return <div className="ui-overlay fixed inset-0 z-[75] flex items-center justify-center bg-[#173E30]/45 p-4">
    <section ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="input-review-title" aria-describedby="input-review-question" onKeyDown={trapFocus}
      className="ui-dialog w-full max-w-lg max-h-[90dvh] overflow-auto rounded-3xl bg-[var(--color-background)] p-6 text-[var(--color-text-primary)] shadow-xl outline-none space-y-4">
      <p className="text-sm text-[var(--color-text-secondary)]">{review.source_type === 'check_in' ? 'Check-in' : 'Nhật ký'} · {review.source_date} · Đã lưu</p>
      <h2 id="input-review-title" className="text-xl font-bold text-[var(--color-primary)]">Bạn có muốn chia sẻ thêm?</h2>
      <p id="input-review-question" className="leading-relaxed">{review.question}</p>
      <p className="text-sm text-[var(--color-text-secondary)]">Câu hỏi này là tùy chọn. Bạn có thể giữ nguyên thông tin đã nhập và bỏ qua.</p>
      {!closed && <form className="space-y-4" onSubmit={event => { event.preventDefault(); if (answer.trim()) void submit('answer'); }}>
        <label className="block text-sm font-semibold">Chia sẻ của bạn
          <textarea autoComplete="off" maxLength={2000} rows={4} value={answer} disabled={Boolean(pending)} onChange={event => setAnswer(event.target.value)}
            className="mt-2 block w-full resize-y rounded-2xl border border-[var(--color-border)] bg-white p-3 font-normal" placeholder="Chỉ chia sẻ điều bạn thấy thoải mái…" />
        </label>
        <div className="flex flex-wrap gap-3">
          <LoadingButton type="submit" loading={pending === 'answer'} disabled={Boolean(pending) || !answer.trim()} className="rounded-full bg-[var(--color-primary)] px-5 py-3 font-bold text-white disabled:opacity-50">Lưu chia sẻ</LoadingButton>
          <LoadingButton type="button" loading={pending === 'skip'} disabled={Boolean(pending)} onClick={() => void submit('skip')} className="rounded-full border border-[var(--color-border)] bg-white px-5 py-3 font-semibold disabled:opacity-50">Bỏ qua — giữ thông tin</LoadingButton>
        </div>
      </form>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {closed && <button onClick={() => onResolved(null)} className="rounded-full border px-5 py-3">Đóng câu hỏi</button>}
    </section>
  </div>;
}
