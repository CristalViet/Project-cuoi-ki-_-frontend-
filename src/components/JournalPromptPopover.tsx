import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface Props {
  id: string;
  anchor: React.RefObject<HTMLButtonElement | null>;
  prompt: { category: string; question: string };
  onNext: () => void;
  onApply: () => void;
  onClose: () => void;
}

export function JournalPromptPopover({
  id,
  anchor,
  prompt,
  onNext,
  onApply,
  onClose,
}: Props) {
  const popup = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{
    left: number;
    bottom: number;
    width: number;
    arrow: number;
    maxHeight: number;
  } | null>(null);
  useLayoutEffect(() => {
    const update = () => {
      const rect = anchor.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(320, window.innerWidth - 24);
      const center = rect.left + rect.width / 2;
      const left = Math.max(
        12,
        Math.min(center - width / 2, window.innerWidth - width - 12),
      );
      setPosition({
        left,
        width,
        bottom: window.innerHeight - rect.top + 12,
        arrow: center - left,
        maxHeight: Math.max(120, rect.top - 24),
      });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    window.visualViewport?.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, [anchor]);
  useEffect(() => {
    const outside = (event: Event) => {
      const target = event.target as Node;
      if (!popup.current?.contains(target) && !anchor.current?.contains(target))
        onClose();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        anchor.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [anchor, onClose]);
  useLayoutEffect(() => {
    popup.current
      ?.querySelector<HTMLButtonElement>('button')
      ?.focus({ preventScroll: true });
  }, [position !== null]);
  return createPortal(
    <div
      ref={popup}
      id={id}
      role="dialog"
      aria-label="Gợi ý viết nhật ký"
      className="ui-popover fixed z-[80] rounded-2xl border border-[#D5E6DC] bg-[#EDF7F1] text-[#234B38] shadow-[0_8px_30px_rgba(31,92,67,0.16)]"
      style={
        position
          ? {
              left: position.left,
              bottom: position.bottom,
              width: position.width,
            }
          : { visibility: 'hidden' }
      }
    >
      <div
        className="relative overflow-y-auto p-4"
        style={{ maxHeight: position?.maxHeight }}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold">Gợi ý viết</h2>
          <button
            type="button"
            aria-label="Đóng gợi ý viết"
            className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-[#DEEFE5]"
            onClick={() => {
              onClose();
              anchor.current?.focus({ preventScroll: true });
            }}
          >
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[18px]"
            >
              close
            </span>
          </button>
        </div>
        <p className="text-[13px] italic leading-relaxed">
          “{prompt.question}”
        </p>
        <p className="mt-2 text-[11px] text-[#5B7B6A]">{prompt.category}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onNext}
            className="flex items-center gap-1 text-xs font-semibold"
          >
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[16px]"
            >
              refresh
            </span>
            Đổi gợi ý
          </button>
          <button
            type="button"
            onClick={onApply}
            className="rounded-full bg-[var(--color-primary)] px-3 py-2 text-xs font-semibold text-white"
          >
            Dùng gợi ý
          </button>
        </div>
      </div>
      <span
        aria-hidden="true"
        className="absolute -bottom-1.5 h-3 w-3 rotate-45 border-b border-r border-[#D5E6DC] bg-[#EDF7F1]"
        style={{ left: (position?.arrow ?? 20) - 6 }}
      />
    </div>,
    document.body,
  );
}
