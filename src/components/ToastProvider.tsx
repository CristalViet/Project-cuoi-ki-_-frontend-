import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

type ToastKind = 'info' | 'success' | 'error';
interface ToastAction {
  label: string;
  onClick: () => void;
}
interface ToastMessage {
  id: number;
  message: string;
  kind: ToastKind;
  action?: ToastAction;
}
type Notify = (message: string, kind?: ToastKind, action?: ToastAction) => void;
const ToastContext = createContext<Notify | null>(null);

function ToastItem({
  toast,
  dismiss,
}: {
  toast: ToastMessage;
  dismiss: (id: number) => void;
}) {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(
      () => dismiss(toast.id),
      toast.kind === 'error' ? 8000 : 4500,
    );
    return () => window.clearTimeout(timer);
  }, [dismiss, paused, toast.id, toast.kind]);
  return (
    <div
      role={toast.kind === 'error' ? 'alert' : 'status'}
      aria-atomic="true"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setPaused(false);
      }}
      className={`ui-toast pointer-events-auto flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm shadow-lg ${toast.kind === 'error' ? 'border-[#E8CFC7] bg-[#FFF7F3] text-[#873E30]' : 'border-[#D6E4D8] bg-[#F5FAF3] text-[#245C42]'}`}
    >
      <span
        aria-hidden="true"
        className="material-symbols-outlined mt-0.5 text-[20px]"
      >
        {toast.kind === 'error'
          ? 'error'
          : toast.kind === 'success'
            ? 'check_circle'
            : 'info'}
      </span>
      <div className="min-w-0 flex-1">
        <p className="break-words leading-relaxed">{toast.message}</p>
        {toast.action && (
          <button
            type="button"
            className="mt-2 font-semibold underline underline-offset-2"
            onClick={() => {
              dismiss(toast.id);
              toast.action!.onClick();
            }}
          >
            {toast.action.label}
          </button>
        )}
      </div>
      <button
        type="button"
        aria-label="Đóng thông báo"
        className="-mr-1 -mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full hover:bg-black/5"
        onClick={() => dismiss(toast.id)}
      >
        <span
          aria-hidden="true"
          className="material-symbols-outlined text-[18px]"
        >
          close
        </span>
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [messages, setMessages] = useState<ToastMessage[]>([]);
  const sequence = useRef(0);
  const dismiss = useCallback(
    (id: number) =>
      setMessages((current) => current.filter((item) => item.id !== id)),
    [],
  );
  const notify = useCallback<Notify>((message, kind = 'info', action) => {
    if (!message.trim()) return;
    const item = { id: ++sequence.current, message, kind, action };
    setMessages((current) =>
      [
        ...current.filter((existing) => existing.message !== message),
        item,
      ].slice(-3),
    );
  }, []);
  return (
    <ToastContext.Provider value={notify}>
      {children}
      {messages.length > 0 &&
        createPortal(
          <div
            aria-label="Thông báo"
            className="pointer-events-none fixed right-4 top-[max(1rem,env(safe-area-inset-top))] z-[200] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-3"
          >
            {messages.map((toast) => (
              <ToastItem key={toast.id} toast={toast} dismiss={dismiss} />
            ))}
          </div>,
          document.body,
        )}
    </ToastContext.Provider>
  );
}

export function useToast(): Notify {
  const notify = useContext(ToastContext);
  if (!notify) throw new Error('useToast requires ToastProvider');
  return notify;
}
