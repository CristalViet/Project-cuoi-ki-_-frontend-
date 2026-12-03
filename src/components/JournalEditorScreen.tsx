import { LoadingButton } from './LoadingButton';
import { useAsyncAction } from '../hooks/useAsyncAction';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from './ToastProvider';
import { JournalPromptPopover } from './JournalPromptPopover';
import { JournalEntry } from '../types';
import { errorMessage, getSession } from '../services/apiClient';

interface JournalEditorProps {
  initialEntry?: JournalEntry | null;
  defaultAllowAiRef?: boolean;
  onSave: (entry: Partial<JournalEntry>) => Promise<void> | void;
  onDelete?: (journalId: string) => Promise<void> | void;
  onClose: () => void;
}

type SaveState = 'saved' | 'saving' | 'error';

interface JournalDraft {
  title: string;
  content: string;
  allowAiRef: boolean;
  imageUrl: string;
}

interface WritingPrompt {
  id: string;
  category: string;
  question: string;
  suggestedTitle: string;
  starter: string;
}

const WRITING_PROMPTS: WritingPrompt[] = [
  {
    id: 'gratitude',
    category: 'Biết ơn & An yên',
    question: 'Hôm nay có điều nhỏ bé nào đã giúp bạn mỉm cười hoặc cảm thấy dễ chịu?',
    suggestedTitle: 'Khoảnh khắc dễ chịu hôm nay',
    starter: 'Hôm nay, một điều nhỏ bé khiến mình mỉm cười là: ',
  },
  {
    id: 'unburden',
    category: 'Giải tỏa suy nghĩ',
    question: 'Có việc gì hoặc suy nghĩ nào đang làm tâm trí bạn bận lòng nhất lúc này?',
    suggestedTitle: 'Trút bớt lo âu trong lòng',
    starter: 'Lúc này, điều đang khiến mình suy nghĩ nhiều nhất là: ',
  },
  {
    id: 'self-care',
    category: 'Vỗ về bản thân',
    question: 'Nếu được gửi một lời dịu dàng đến bản thân sau hôm nay, bạn sẽ nói gì?',
    suggestedTitle: 'Lời nhắn gửi chính mình',
    starter: 'Gửi đến bản thân của hôm nay, mình muốn nhắn nhủ: ',
  },
  {
    id: 'small-win',
    category: 'Ghi nhận nỗ lực',
    question: 'Dù ngày hôm nay ra sao, bạn đã cố gắng hoàn thành được điều gì?',
    suggestedTitle: 'Một nỗ lực đáng ghi nhận',
    starter: 'Hôm nay mình ghi nhận bản thân vì đã nỗ lực làm được: ',
  },
  {
    id: 'body-awareness',
    category: 'Lắng nghe cơ thể',
    question: 'Hít sâu một hơi... Cơ thể và tinh thần bạn lúc này đang cần điều gì nhất?',
    suggestedTitle: 'Lắng nghe nhu cầu cơ thể',
    starter: 'Dừng lại một nhịp và lắng nghe cơ thể, mình cảm nhận cơ thể đang cần: ',
  },
  {
    id: 'daily-moment',
    category: 'Khoảnh khắc hôm nay',
    question: 'Một hình ảnh, một tách trà, hay một cuộc trò chuyện bạn muốn lưu lại?',
    suggestedTitle: 'Một khoảnh khắc muốn giữ lại',
    starter: 'Một khoảnh khắc đáng nhớ đối với mình trong ngày là: ',
  },
];

const formatTime = () =>
  new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());

const formatDate = (date: Date) =>
  new Intl.DateTimeFormat('vi-VN', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);

export const JournalEditorScreen: React.FC<JournalEditorProps> = ({
  initialEntry,
  defaultAllowAiRef = false,
  onSave,
  onDelete,
  onClose,
}) => {
  const draftKey = `mindcare_main_draft_${getSession()?.user.id}_${initialEntry?.id || 'new'}`;
  const initialDraft = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem(draftKey) || 'null') as {
        title?: string;
        content?: string;
        allowAiRef?: boolean;
        imageUrl?: string;
      } | null;
    } catch {
      return null;
    }
  }, [draftKey]);

  const [title, setTitle] = useState(
    initialDraft?.title ?? initialEntry?.title ?? ''
  );
  const [content, setContent] = useState(
    initialDraft?.content ?? initialEntry?.content ?? ''
  );
  const [allowAiRef, setAllowAiRef] = useState(
    initialDraft?.allowAiRef ?? initialEntry?.allowAiRef ?? defaultAllowAiRef
  );
  const editorAction = useAsyncAction();
  const isSubmittingSave = editorAction.busy;
  const [imageUrl, setImageUrl] = useState(
    initialDraft?.imageUrl ?? initialEntry?.imageUrl ?? ''
  );
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [lastSavedTime, setLastSavedTime] = useState(formatTime());
  const notify = useToast();
  const [isRecording, setIsRecording] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showPromptHelper, setShowPromptHelper] = useState(false);
  const [activePromptIndex, setActivePromptIndex] = useState(0);

  const contentRef = useRef<HTMLTextAreaElement>(null);
  const promptButtonRef = useRef<HTMLButtonElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);

  const latestDraftRef = useRef<JournalDraft>({
    title,
    content,
    allowAiRef,
    imageUrl,
  });
  latestDraftRef.current = { title, content, allowAiRef, imageUrl };
  const skipDraftPersistenceRef = useRef(false);

  const currentPrompt = WRITING_PROMPTS[activePromptIndex % WRITING_PROMPTS.length];

  const handleCyclePrompt = () => {
    setActivePromptIndex((prev) => (prev + 1) % WRITING_PROMPTS.length);
  };

  const handleApplyPrompt = () => {
    if (!title.trim()) {
      setTitle(currentPrompt.suggestedTitle);
    }

    const textarea = contentRef.current;
    const starter = currentPrompt.starter;
    const currentVal = content;
    const nextContent = !currentVal.trim()
      ? starter
      : `${currentVal.trimEnd()}\n\n${starter}`;

    setContent(nextContent);
    setShowPromptHelper(false);
    notify('Đã thêm gợi ý vào bài viết. Hãy tiếp tục chia sẻ nhé!');

    requestAnimationFrame(() => {
      if (textarea) {
        textarea.focus();
        textarea.setSelectionRange(nextContent.length, nextContent.length);
      }
    });
  };

  const charCount = content.length + title.length;
  const wordCount = useMemo(() => {
    const combined = `${title} ${content}`.trim();
    return combined ? combined.split(/\s+/).length : 0;
  }, [title, content]);

  const canSave = Boolean(content.trim());
  const persistDraft = (draft: JournalDraft, updateUi = true): boolean => {
    if (skipDraftPersistenceRef.current) return true;

    try {
      sessionStorage.setItem(draftKey, JSON.stringify(draft));
      if (updateUi) {
        setLastSavedTime(formatTime());
        setSaveState('saved');
      }
      return true;
    } catch {
      if (updateUi) setSaveState('error');
      return false;
    }
  };

  const flushLatestDraft = () => persistDraft(latestDraftRef.current, false);

  const clearDraft = () => {
    skipDraftPersistenceRef.current = true;
    try {
      sessionStorage.removeItem(draftKey);
    } catch {
      notify('Không thể xóa bản nháp trên thiết bị.');
    }
  };

  useEffect(() => {
    setSaveState('saving');
    const timer = window.setTimeout(() => {
      persistDraft({ title, content, allowAiRef, imageUrl });
    }, 700);

    return () => window.clearTimeout(timer);
  }, [allowAiRef, content, draftKey, imageUrl, title]);

  useEffect(() => {
    const saveBeforePageExit = () => {
      flushLatestDraft();
    };

    window.addEventListener('pagehide', saveBeforePageExit);
    window.addEventListener('beforeunload', saveBeforePageExit);
    return () => {
      flushLatestDraft();
      window.removeEventListener('pagehide', saveBeforePageExit);
      window.removeEventListener('beforeunload', saveBeforePageExit);
    };
  }, [draftKey]);

  useEffect(
    () => () => {
      recognitionRef.current?.stop?.();
    },
    []
  );

  const insertAtCursor = (text: string) => {
    const textarea = contentRef.current;
    if (!textarea) {
      setContent((current) => `${current}${text}`);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    setContent((current) => `${current.slice(0, start)}${text}${current.slice(end)}`);
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(start + text.length, start + text.length);
    });
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      notify('Vui lòng chọn ảnh PNG, JPEG hoặc WebP.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      notify('Ảnh cần nhỏ hơn 4 MB để lưu an toàn trên thiết bị.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setImageUrl(String(reader.result));
      notify('Đã thêm ảnh kỷ niệm vào bài viết.');
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const toggleRecording = () => {
    if (isRecording) {
      recognitionRef.current?.stop?.();
      setIsRecording(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      notify('Trình duyệt này chưa hỗ trợ nhập nội dung bằng giọng nói.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'vi-VN';
    recognition.interimResults = false;
    recognition.continuous = true;
    recognition.onresult = (event: any) => {
      const transcript = Array.from(event.results)
        .slice(event.resultIndex)
        .map((result: any) => result[0].transcript)
        .join(' ');
      insertAtCursor(`${transcript} `);
    };
    recognition.onerror = () => {
      setIsRecording(false);
      notify('Không thể ghi âm. Hãy kiểm tra quyền micro và thử lại.');
    };
    recognition.onend = () => setIsRecording(false);
    recognitionRef.current = recognition;
    recognition.start();
    setIsRecording(true);
    notify('Đang lắng nghe, chạm lại biểu tượng micro để dừng.');
  };

  const handleSave = async () => {
    if (isSubmittingSave) return;
    if (!canSave) {
      contentRef.current?.focus();
      notify('Hãy viết ít nhất một dòng trước khi lưu nhật ký.');
      return;
    }

    await editorAction.run('save', async () => {
    try {
      await onSave({
        id: initialEntry?.id,
        title: title.trim() || 'Nhật ký không tên',
        content: content.trim(),
        aiEstimateLabel: 'Chưa phân tích',
        aiEstimateScore: 0,
        aiBarWidth: 0,
        isEncrypted: true,
        allowAiRef,
        imageUrl: imageUrl || undefined,
      });
      clearDraft();
    } catch (error) {
      persistDraft(latestDraftRef.current);
      notify(errorMessage(error), 'error');
    }
    });
  };

  const handleConfirmDelete = () => {
    if (!initialEntry?.id || !onDelete) return;
    void editorAction.run('delete', async () => {
      try { await onDelete(initialEntry.id); clearDraft(); setShowDeleteConfirm(false); }
      catch { /* The API handler displays the error; the draft remains available. */ }
    });
  };

  return (
    <div className="relative flex min-h-[calc(100vh-33px)] md:min-h-screen flex-1 flex-col bg-[var(--color-background)] pb-[68px] md:pb-8 text-[var(--color-text-primary)]">
      <header className="grid grid-cols-[44px_1fr_auto] items-center gap-2 px-3 pb-1 pt-2 md:max-w-[760px] md:mx-auto md:w-full md:px-6 md:pt-5 md:pb-3">
        <button
          onClick={() => {
            flushLatestDraft();
            onClose();
          }}
          aria-label="Đóng trình soạn thảo"
          className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-primary)] transition hover:bg-[var(--color-surface-mint)] active:scale-95"
          type="button"
        >
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>
        </button>

        <div className="min-w-0 text-center">
          <h1 className="truncate text-[16px] md:text-[19px] font-bold text-[var(--color-primary)]">
            {initialEntry ? 'Chỉnh sửa nhật ký' : 'Viết nhật ký'}
          </h1>
          <p className="truncate text-[10px] md:text-[11.5px] font-medium capitalize text-[#7A887F]">
            {formatDate(initialEntry ? new Date(initialEntry.checkinDate ? `${initialEntry.checkinDate}T12:00:00` : initialEntry.date) : new Date())}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {initialEntry?.id && onDelete && (
            <button
              onClick={() => setShowDeleteConfirm(true)}
              aria-label="Xóa bài nhật ký này"
              title="Xóa bài nhật ký này"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#EED6D2] bg-[#FFF5F3] text-[#B44A3E] transition hover:bg-[#FDE8E4] active:scale-95"
              type="button"
            >
              <span className="material-symbols-outlined text-[18px]">delete</span>
            </button>
          )}

          <LoadingButton loading={editorAction.pending === 'save'}
            onClick={handleSave}
            disabled={!canSave || isSubmittingSave}
            className="min-w-[68px] md:min-w-[92px] rounded-full bg-[var(--color-primary)] px-3.5 md:px-5 py-2 text-[12px] md:text-[13px] font-bold text-white transition hover:brightness-105 active:scale-95 disabled:cursor-not-allowed disabled:bg-[var(--color-text-secondary)]"
            type="button"
          >
            Lưu bài
          </LoadingButton>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col px-4 pb-2 md:max-w-[760px] md:mx-auto md:w-full md:px-6">
        <p className="mb-3 text-xs text-[var(--color-text-secondary)]">Nhật ký và ảnh được lưu riêng tư. Tâm trạng được ghi nhận riêng trong check-in.</p>

        <section className="flex min-h-[360px] md:min-h-[460px] flex-1 flex-col overflow-hidden rounded-[20px] md:rounded-[24px] border border-[#DDDCD4] bg-white transition focus-within:border-[var(--color-secondary)] md:shadow-[0_4px_20px_rgba(31,92,67,0.04)]">
          <div className="px-3.5 md:px-6 pb-2 pt-3.5 md:pt-5">
            <label className="sr-only" htmlFor="journal-title">
              Tiêu đề nhật ký
            </label>
            <input
              id="journal-title" maxLength={255}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="w-full border-0 bg-transparent p-0 text-[17px] md:text-[22px] font-bold leading-6 md:leading-8 text-[#2C4A37] placeholder:text-[var(--color-text-secondary)] focus:outline-none focus:ring-0"
              placeholder="Đặt tên cho khoảnh khắc này"
              type="text"
            />
          </div>

          <div className="mx-3.5 md:mx-6 h-px bg-[#E9E7DF]" />

          <div className="flex flex-1 px-3.5 md:px-6 py-3 md:py-4">
            <label className="sr-only" htmlFor="journal-body">
              Nội dung nhật ký
            </label>
            <textarea
              ref={contentRef}
              id="journal-body" maxLength={10000}
              value={content}
              onChange={(event) => setContent(event.target.value)}
              className="min-h-[230px] md:min-h-[320px] w-full flex-1 resize-none border-0 bg-transparent p-0 text-[13.5px] md:text-[15.5px] font-normal leading-[1.85] md:leading-[1.9] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-secondary)] focus:outline-none focus:ring-0"
              placeholder="Hôm nay có điều gì bạn muốn giữ lại?"
            />
          </div>

          {imageUrl && (
            <div className="relative mx-3.5 mb-3 overflow-hidden rounded-xl border border-[var(--color-border)] bg-[#F3F0E8]">
              <img
                src={imageUrl}
                alt="Ảnh kỷ niệm đính kèm"
                onError={() => setImageUrl('')}
                className="max-h-40 w-full object-cover"
              />
              <button
                onClick={() => setImageUrl('')}
                aria-label="Xóa ảnh đính kèm"
                className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-text-primary)]/80 text-white backdrop-blur transition active:scale-95"
                type="button"
              >
                <span className="material-symbols-outlined text-[16px]">delete</span>
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 px-3.5 md:px-6 pb-3 text-[10px] font-medium text-[var(--color-text-secondary)]">
            <div className="flex items-center gap-1.5" aria-live="polite">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  saveState === 'saving'
                    ? 'animate-pulse bg-[#D49A55]'
                    : 'bg-[var(--color-secondary)]'
                }`}
              />
              <span>
                {saveState === 'saving'
                  ? 'Đang lưu...'
                  : saveState === 'error'
                    ? 'Không lưu được nháp trên thiết bị'
                    : `Đã lưu nháp lúc ${lastSavedTime}`}
              </span>
            </div>
            <span className="tabular-nums">
              {wordCount} từ · {charCount} ký tự
            </span>
          </div>
        </section>
        <label htmlFor="journal-ai-consent" className="mt-4 mb-3 flex cursor-pointer items-center gap-2.5 text-[var(--color-primary)]">
          <input id="journal-ai-consent" type="checkbox" disabled={isSubmittingSave} checked={allowAiRef} onChange={event => setAllowAiRef(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-primary)]" />
          <span className="text-[13px] font-semibold">Cho phép AI tham khảo nhật ký này</span>
        </label>
      </main>

      {showOptions && (
        <>
          <button
            onClick={() => setShowOptions(false)}
            aria-label="Đóng tùy chọn"
            className="ui-overlay fixed inset-0 z-[54] bg-[var(--color-text-primary)]/15 backdrop-blur-[1px]"
            type="button"
          />
          <section
            aria-label="Tùy chọn nhật ký"
            className="ui-popover fixed bottom-[66px] left-1/2 z-[55] w-[calc(100%-24px)] max-w-[396px] -translate-x-1/2 rounded-[22px] border border-[#E1E4DB] bg-[var(--color-surface)] p-4 shadow-[0_16px_48px_rgba(31,92,67,0.18)] md:bottom-auto md:top-1/2 md:-translate-y-1/2 md:max-w-[440px] md:p-5"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[14px] font-bold text-[var(--color-primary)]">Tùy chọn bài viết</h2>
              <button
                onClick={() => setShowOptions(false)}
                aria-label="Đóng"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-mint)]"
                type="button"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <p className="text-sm mb-3">Chưa có phân tích cảm xúc cho bài viết. AI chỉ được dùng bài viết khi bạn cho phép ở cả bản ghi và Cài đặt.</p>

            {initialEntry?.id && onDelete && (
              <div className="mt-3 border-t border-[#ECEBE3] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowOptions(false);
                    setShowDeleteConfirm(true);
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[#EED6D2] bg-[#FFF5F3] py-2 text-[12px] font-bold text-[#B44A3E] hover:bg-[#FDE8E4] transition"
                >
                  <span className="material-symbols-outlined text-[16px]">delete</span>
                  <span>Xóa bài nhật ký này</span>
                </button>
              </div>
            )}

            <p className="mt-3 border-t border-[#ECEBE3] pt-3 text-[10px] leading-4 text-[var(--color-text-secondary)]">
              Nội dung nhật ký không được gửi cho người thân hay bên thứ ba.
            </p>
          </section>
        </>
      )}

      {/* 2-Step Delete Confirmation Modal */}
      {showDeleteConfirm && initialEntry?.id && onDelete && (
        <div className="ui-overlay fixed inset-0 z-[75] flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="ui-dialog w-full max-w-[368px] rounded-[24px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-2xl space-y-3.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFF0E1] text-[#B44A3E]">
                <span className="material-symbols-outlined text-[21px]">delete_forever</span>
              </span>
              <div>
                <h2 className="text-[16px] font-bold text-[var(--color-primary)]">
                  Xóa bài nhật ký này?
                </h2>
                <p className="text-[11px] text-[var(--color-text-secondary)]">
                  {formatDate(new Date(initialEntry.date))}
                </p>
              </div>
            </div>
            <p className="text-[13px] leading-relaxed text-[var(--color-text-primary)]">
              Trang viết <strong>“{title || initialEntry.title}”</strong> sẽ được xóa vĩnh viễn và không thể hoàn tác.
            </p>
            <div className="flex items-center gap-2.5 pt-1">
              <button disabled={editorAction.busy}
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 rounded-full border border-[var(--color-border)] bg-white py-2.5 text-[13px] font-bold text-[var(--color-primary)] hover:bg-[var(--color-surface-mint)] transition"
              >
                Giữ lại
              </button>
              <LoadingButton loading={editorAction.pending === 'delete'}
                type="button"
                onClick={handleConfirmDelete}
                className="flex-1 rounded-full bg-[#B44A3E] py-2.5 text-[13px] font-bold text-white shadow-sm hover:brightness-105 active:scale-95 transition"
              >
                Xác nhận xóa
              </LoadingButton>
            </div>
          </div>
        </div>
      )}

      <nav
        aria-label="Công cụ soạn thảo"
        className="fixed bottom-0 left-1/2 z-50 flex w-full max-w-[420px] -translate-x-1/2 items-center justify-between bg-[var(--color-background)]/95 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl md:sticky md:bottom-4 md:left-auto md:translate-x-0 md:max-w-[712px] md:mx-auto md:rounded-2xl md:border md:border-[var(--color-border)] md:bg-[var(--color-surface)]/95 md:px-4 md:py-2.5 md:shadow-md md:mt-3"
      >
        <div className="flex items-center gap-0.5">
          <button
            onClick={() => insertAtCursor('\n• ')}
            aria-label="Thêm danh sách"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#4F755C] transition hover:bg-[var(--color-surface-mint)] active:scale-95"
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">format_list_bulleted</span>
          </button>
          <button
            onClick={() => insertAtCursor('\n“”')}
            aria-label="Thêm trích dẫn"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#4F755C] transition hover:bg-[var(--color-surface-mint)] active:scale-95"
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">format_quote</span>
          </button>
          <button
            aria-label="Thêm ảnh nhật ký" onClick={() => fileInputRef.current?.click()}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#4F755C] transition hover:bg-[var(--color-surface-mint)] active:scale-95"
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">add_photo_alternate</span>
          </button>
          <input
            ref={fileInputRef}
            onChange={handleImageUpload}
            className="hidden"
            type="file"
            accept="image/png,image/jpeg,image/webp"
          />
          <button
            onClick={toggleRecording}
            aria-label={isRecording ? 'Dừng ghi âm' : 'Nhập bằng giọng nói'}
            aria-pressed={isRecording}
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition active:scale-95 ${
              isRecording
                ? 'animate-pulse bg-[#F4DED6] text-[#9C4436]'
                : 'text-[#4F755C] hover:bg-[var(--color-surface-mint)]'
            }`}
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">
              {isRecording ? 'stop_circle' : 'mic'}
            </span>
          </button>
          <button
            ref={promptButtonRef}
            aria-expanded={showPromptHelper}
            aria-controls="journal-writing-prompts"
            aria-haspopup="dialog"
            onClick={() => setShowPromptHelper((prev) => !prev)}
            aria-label="Gợi ý viết bài"
            title="Gợi ý ý tưởng viết"
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition active:scale-95 ${
              showPromptHelper
                ? 'bg-[var(--color-surface-mint)] text-[var(--color-primary)] font-bold'
                : 'text-[#4F755C] hover:bg-[var(--color-surface-mint)]'
            }`}
            type="button"
          >
            <span className="material-symbols-outlined text-[18px]">tips_and_updates</span>
          </button>
        </div>

        <button
          onClick={() => setShowOptions(true)}
          aria-label="Mở thêm tùy chọn"
          aria-expanded={showOptions}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-[#4F755C] transition hover:bg-[var(--color-surface-mint)] active:scale-95"
          type="button"
        >
          <span className="material-symbols-outlined text-[20px]">more_horiz</span>
        </button>
      </nav>
      {showPromptHelper && <JournalPromptPopover id="journal-writing-prompts" anchor={promptButtonRef} prompt={currentPrompt} onNext={handleCyclePrompt} onApply={handleApplyPrompt} onClose={() => setShowPromptHelper(false)} />}
    </div>
  );
};
