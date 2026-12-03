import React, { useEffect, useRef, useState } from 'react';
import type { ChatController } from '../hooks/useChat';
import type { ChatCheckinProposal, ChatMessage } from '../types';

const primaryPill =
  'min-h-[38px] rounded-full bg-[var(--color-primary)] hover:bg-[#174834] px-4 py-1.5 text-[12.5px] font-bold text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
const secondaryPill =
  'min-h-[38px] rounded-full border border-[var(--color-border)] bg-white hover:bg-[var(--color-surface-mint)] px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--color-primary)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
const field =
  'rounded-xl border border-[var(--color-border)] bg-white px-3 py-2 text-[13px] text-[var(--color-text-primary)] min-w-0 focus:outline-none focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)]';
const run = (action: Promise<unknown>) => {
  void action.catch(() => undefined);
};

export function ChatSessionList({
  chat,
  onSelectSession,
}: {
  chat: ChatController;
  onSelectSession?: () => void;
}) {
  const locked = chat.busy || !!chat.pending || !chat.ready;

  return (
    <div className="flex flex-col gap-2.5 min-h-0 flex-1">
      <button
        type="button"
        disabled={locked}
        onClick={() => {
          run(
            chat.create().then(() => {
              onSelectSession?.();
            })
          );
        }}
        className="w-full min-h-[42px] rounded-full bg-[var(--color-primary)] hover:bg-[#174834] text-white px-4 py-2 text-[13px] font-bold flex items-center justify-center gap-2 shadow-xs active:scale-[0.99] transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        <span className="material-symbols-outlined text-[18px]">add_comment</span>
        <span>Cuộc trò chuyện mới</span>
      </button>

      <div className="flex items-center justify-between px-1 pt-1">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
          Lịch sử trò chuyện
        </span>
        <span className="text-[11px] text-[var(--color-text-secondary)] tabular-nums">
          {chat.sessions.length}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
        {chat.sessions.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[var(--color-border)] bg-white/60 px-3 py-4 text-center text-[12px] text-[var(--color-text-secondary)]">
            Chưa có cuộc trò chuyện nào. Bắt đầu tâm sự cùng Mochi nhé.
          </p>
        ) : (
          chat.sessions.map((session) => {
            const isActive = session.id === chat.activeId;
            const dateLabel = new Date(session.updated_at || session.created_at).toLocaleDateString(
              'vi-VN',
              { day: '2-digit', month: '2-digit' }
            );
            return (
              <button
                key={session.id}
                type="button"
                disabled={locked}
                aria-current={isActive ? 'true' : undefined}
                onClick={() => {
                  run(
                    chat.select(session.id).then(() => {
                      onSelectSession?.();
                    })
                  );
                }}
                className={`w-full min-h-[42px] rounded-2xl px-3 py-2 text-left transition-all flex items-center justify-between gap-2 cursor-pointer disabled:opacity-60 ${
                  isActive
                    ? 'bg-[var(--color-highlight)] text-[var(--color-primary)] font-bold'
                    : 'bg-transparent text-[var(--color-text-primary)] hover:bg-[var(--color-surface-mint)]/60 font-medium'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className={`material-symbols-outlined text-[17px] shrink-0 ${
                      isActive ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-secondary)]'
                    }`}
                  >
                    chat_bubble_outline
                  </span>
                  <span className="truncate text-[13px]">
                    {session.title || `Trò chuyện ${dateLabel}`}
                  </span>
                </span>
                <span className="text-[10.5px] text-[var(--color-text-secondary)] tabular-nums shrink-0">
                  {dateLabel}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

export function ChatPendingBanner({ chat }: { chat: ChatController }) {
  if (!chat.pending) return null;
  return (
    <div
      role="status"
      className="mb-2 md:max-w-3xl md:mx-auto rounded-2xl border border-[#EBD4B9] bg-[#FFF8EF] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#7A542E]"
    >
      <span className="flex items-center gap-2">
        <span className="material-symbols-outlined text-[16px] text-[#E78A45]">
          {chat.failed ? 'error_outline' : 'sync'}
        </span>
        <span>
          {chat.failed
            ? 'Tin nhắn chưa gửi tới máy chủ. Bạn có thể gửi lại ngay.'
            : 'Đang đồng bộ cuộc trò chuyện với máy chủ…'}
        </span>
      </span>
      {chat.failed && (
        <button
          type="button"
          className="min-h-[34px] rounded-full bg-[#1F5C43] hover:bg-[#174834] px-3.5 text-[12px] font-bold text-white cursor-pointer disabled:opacity-50"
          disabled={chat.busy}
          onClick={() => run(chat.retry())}
        >
          Gửi lại
        </button>
      )}
    </div>
  );
}

export function ChatSessionMenu({
  chat,
  onOpenPrivacy,
  onOpenTools,
}: {
  chat: ChatController;
  onOpenPrivacy: () => void;
  onOpenTools?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [title, setTitle] = useState(chat.active?.title || '');
  const menuRef = useRef<HTMLDivElement>(null);
  const locked = chat.busy || !!chat.pending || !chat.ready;

  useEffect(() => {
    setTitle(chat.active?.title || '');
    setEditing(false);
    setDeleting(false);
  }, [chat.activeId, chat.active?.title]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setOpen((prev) => !prev)}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Tùy chọn cuộc trò chuyện"
        title="Tùy chọn cuộc trò chuyện"
        className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-mint)] hover:text-[var(--color-primary)] active:scale-95 transition-all cursor-pointer"
      >
        <span className="material-symbols-outlined text-[20px]">more_vert</span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Tùy chọn cuộc trò chuyện"
          className="absolute right-0 mt-2 w-72 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-xl z-50 space-y-1 text-[var(--color-text-primary)] animate-fade-in"
        >
          {editing ? (
            <form
              className="p-2 space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                run(
                  chat.update({ title }).then(() => {
                    setEditing(false);
                    setOpen(false);
                  })
                );
              }}
            >
              <label className="block text-[11.5px] font-bold text-[var(--color-primary)]">
                Đổi tên cuộc trò chuyện
              </label>
              <input
                autoFocus
                aria-label="Tên cuộc trò chuyện"
                maxLength={120}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className={`${field} w-full`}
              />
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className={secondaryPill}
                >
                  Hủy
                </button>
                <button type="submit" disabled={locked} className={primaryPill}>
                  Lưu
                </button>
              </div>
            </form>
          ) : deleting ? (
            <div className="rounded-xl bg-[#FFEFE6] border border-[#EAB59E] p-3 space-y-2.5 text-[12.5px] text-[#8C2F16]" role="alert">
              <p className="font-semibold leading-snug">
                Xóa cuộc trò chuyện này và toàn bộ tin nhắn? Thao tác không thể hoàn tác.
              </p>
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setDeleting(false)}
                  className={secondaryPill}
                >
                  Giữ lại
                </button>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() =>
                    run(
                      chat.remove().then(() => {
                        setDeleting(false);
                        setOpen(false);
                      })
                    )
                  }
                  className="min-h-[38px] rounded-full bg-[#B93815] hover:bg-[#992C10] px-3.5 text-[12.5px] font-bold text-white cursor-pointer disabled:opacity-50"
                >
                  Xóa luôn
                </button>
              </div>
            </div>
          ) : (
            <>
              {chat.active && (
                <button
                  type="button"
                  role="menuitem"
                  disabled={locked}
                  onClick={() => setEditing(true)}
                  className="w-full min-h-[40px] rounded-xl px-3 py-2 text-left text-[13px] font-medium hover:bg-[var(--color-surface-mint)]/70 flex items-center gap-2.5 disabled:opacity-50 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px] text-[var(--color-primary)]">
                    edit
                  </span>
                  <span>Đổi tên cuộc trò chuyện</span>
                </button>
              )}

              <button
                type="button"
                role="menuitem"
                disabled={chat.busy}
                onClick={() => {
                  run(chat.refresh());
                  setOpen(false);
                }}
                className="w-full min-h-[40px] rounded-xl px-3 py-2 text-left text-[13px] font-medium hover:bg-[var(--color-surface-mint)]/70 flex items-center gap-2.5 disabled:opacity-50 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-[var(--color-primary)]">
                  sync
                </span>
                <span>Đồng bộ lịch sử</span>
              </button>

              {onOpenTools && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onOpenTools();
                  }}
                  className="w-full min-h-[40px] rounded-xl px-3 py-2 text-left text-[13px] font-medium hover:bg-[var(--color-surface-mint)]/70 flex items-center gap-2.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px] text-[#E78A45]">
                    self_improvement
                  </span>
                  <span>Công cụ thư giãn &amp; gợi ý</span>
                </button>
              )}

              {chat.active && (
                <label className="w-full min-h-[40px] rounded-xl px-3 py-2 text-left text-[12.5px] font-medium hover:bg-[var(--color-surface-mint)]/50 flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2.5">
                    <span className="material-symbols-outlined text-[18px] text-[var(--color-primary)]">
                      forum
                    </span>
                    <span>Cho phép Mochi hỏi thêm</span>
                  </span>
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#1F5C43] rounded"
                    checked={chat.active.followup_enabled}
                    disabled={chat.busy || !!chat.pending}
                    onChange={(event) =>
                      run(chat.update({ followup_enabled: event.target.checked }))
                    }
                  />
                </label>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onOpenPrivacy();
                }}
                className="w-full min-h-[40px] rounded-xl px-3 py-2 text-left text-[13px] font-medium hover:bg-[var(--color-surface-mint)]/70 flex items-center gap-2.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-[var(--color-primary)]">
                  verified_user
                </span>
                <span>Bảo mật &amp; Quyền riêng tư</span>
              </button>

              {chat.active && (
                <>
                  <div className="my-1 h-px bg-[var(--color-border)]/70" />
                  <button
                    type="button"
                    role="menuitem"
                    disabled={locked}
                    onClick={() => setDeleting(true)}
                    className="w-full min-h-[40px] rounded-xl px-3 py-2 text-left text-[13px] font-semibold text-[#B93815] hover:bg-[#FFEFE6] flex items-center gap-2.5 disabled:opacity-50 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">delete_outline</span>
                    <span>Xóa cuộc trò chuyện</span>
                  </button>
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** Kept for backwards compatibility if referenced elsewhere. */
export function ChatControls({ chat }: { chat: ChatController }) {
  return <ChatPendingBanner chat={chat} />;
}

const metrics = [
  ['mood_level', 'Tâm trạng', 10],
  ['stress_level', 'Căng thẳng', 10],
  ['anxiety_level', 'Lo âu', 10],
  ['energy_level', 'Năng lượng', 10],
  ['sleep_hours', 'Số giờ ngủ', 24],
] as const;

export function ChatProposal({ message, chat }: { message: ChatMessage; chat: ChatController }) {
  const [proposal, setProposal] = useState<ChatCheckinProposal>(message.proposal!);
  if (!message.proposal) return null;
  if (message.proposalStatus !== 'pending') {
    return (
      <p className="text-xs text-[var(--color-text-secondary)]">
        {message.proposalStatus === 'confirmed'
          ? 'Đã lưu thông tin vào check-in.'
          : 'Đã bỏ qua đề xuất check-in.'}
      </p>
    );
  }
  return (
    <form
      className="w-full max-w-md rounded-2xl border border-[var(--color-border)] bg-white p-4 text-[var(--color-primary)] space-y-3 shadow-xs"
      onSubmit={(event) => {
        event.preventDefault();
        run(chat.confirm(message.id, true, proposal));
      }}
    >
      <p className="text-sm font-bold">Lưu thông tin bạn vừa chia sẻ vào check-in?</p>
      <p className="text-xs text-[var(--color-text-secondary)]">
        Kiểm tra ngày và số liệu trước khi xác nhận. Dữ liệu đã lưu khác với đề xuất sẽ không bị ghi đè.
      </p>
      <label className="grid gap-1 text-xs font-semibold">
        Ngày check-in
        <input
          type="date"
          required
          className={field}
          value={proposal.checkin_date}
          onChange={(event) => setProposal({ ...proposal, checkin_date: event.target.value })}
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        {metrics
          .filter(([key]) => message.proposal?.[key] !== undefined)
          .map(([key, label, max]) => (
            <label key={key} className="grid gap-1 text-xs font-semibold">
              {label} {max === 10 ? '(0–10)' : '(0–24)'}
              <input
                aria-label={label}
                type="number"
                required
                min={0}
                max={max}
                step={key === 'sleep_hours' ? '0.1' : '1'}
                className={field}
                value={proposal[key] ?? ''}
                onChange={(event) =>
                  setProposal({
                    ...proposal,
                    [key]: event.target.value === '' ? undefined : Number(event.target.value),
                  })
                }
              />
            </label>
          ))}
      </div>
      <div className="flex flex-wrap gap-2 pt-1">
        <button type="submit" className={primaryPill} disabled={chat.busy}>
          Xác nhận lưu check-in
        </button>
        <button
          type="button"
          className={secondaryPill}
          disabled={chat.busy}
          onClick={() => run(chat.confirm(message.id, false))}
        >
          Bỏ qua
        </button>
      </div>
    </form>
  );
}

export function ChatFeedbackControls({
  message,
  chat,
}: {
  message: ChatMessage;
  chat: ChatController;
}) {
  const helpful = message.feedback?.helpful;
  const recStatus = message.feedback?.recommendation_status || 'none';
  const showBookmark = Boolean(message.insightData) || recStatus !== 'none';

  return (
    <div className="inline-flex items-center gap-0.5" aria-label="Đánh giá câu trả lời">
      <button
        type="button"
        aria-label="Câu trả lời hữu ích"
        aria-pressed={helpful === true}
        title="Hữu ích"
        disabled={chat.busy}
        onClick={() =>
          run(chat.feedback(message.id, { helpful: helpful === true ? null : true }))
        }
        className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 ${
          helpful === true
            ? 'bg-[var(--color-surface-mint)] text-[var(--color-primary)]'
            : 'text-[#8A9B8E] hover:bg-[var(--color-surface-mint)]/60 hover:text-[var(--color-primary)]'
        }`}
      >
        <span
          className="material-symbols-outlined text-[15px]"
          style={helpful === true ? { fontVariationSettings: "'FILL' 1" } : undefined}
        >
          thumb_up
        </span>
      </button>

      <button
        type="button"
        aria-label="Câu trả lời chưa hữu ích"
        aria-pressed={helpful === false}
        title="Chưa hữu ích"
        disabled={chat.busy}
        onClick={() =>
          run(chat.feedback(message.id, { helpful: helpful === false ? null : false }))
        }
        className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 ${
          helpful === false
            ? 'bg-[#FFF0E1] text-[#A7683F]'
            : 'text-[#8A9B8E] hover:bg-[#FFF0E1]/70 hover:text-[#A7683F]'
        }`}
      >
        <span
          className="material-symbols-outlined text-[15px]"
          style={helpful === false ? { fontVariationSettings: "'FILL' 1" } : undefined}
        >
          thumb_down
        </span>
      </button>

      {showBookmark && (
        <button
          type="button"
          aria-label={recStatus === 'saved' ? 'Bỏ lưu gợi ý' : 'Lưu gợi ý này'}
          aria-pressed={recStatus === 'saved'}
          title={recStatus === 'saved' ? 'Đã lưu gợi ý' : 'Lưu gợi ý'}
          disabled={chat.busy}
          onClick={() =>
            run(
              chat.feedback(message.id, {
                recommendation_status: recStatus === 'saved' ? 'none' : 'saved',
              })
            )
          }
          className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 ${
            recStatus === 'saved'
              ? 'bg-[var(--color-surface-mint)] text-[var(--color-primary)]'
              : 'text-[#8A9B8E] hover:bg-[var(--color-surface-mint)]/60 hover:text-[var(--color-primary)]'
          }`}
        >
          <span
            className="material-symbols-outlined text-[15px]"
            style={recStatus === 'saved' ? { fontVariationSettings: "'FILL' 1" } : undefined}
          >
            bookmark
          </span>
        </button>
      )}
    </div>
  );
}
