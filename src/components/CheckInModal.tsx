import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Activity, ArrowLeft, ArrowRight, Check, ChevronDown, CloudMoon, Heart, Leaf, Minus, Moon, MoonStar, PenLine, Plus, Sparkles, Sunrise, X } from 'lucide-react';
import { CheckIn } from '../types';
import { LoadingButton } from './LoadingButton';
import { useAsyncAction } from '../hooks/useAsyncAction';
import { CheckInMascot } from './CheckInMascot';
import './CheckInModal.css';

interface CheckInModalProps {
  initialCheckIn: CheckIn;
  checkinDate: string;
  defaultAllowAi?: boolean;
  onSave: (checkIn: CheckIn) => Promise<void> | void;
  onComplete: (targetTab: 'home' | 'journal') => void;
  onClose: () => void;
}

type Step = 0 | 1 | 2;
const STEPS = ['Cảm xúc', 'Cơ thể', 'Nhìn lại'];
const HEADINGS = ['Bạn đang cảm thấy thế nào?', 'Lắng nghe cơ thể một chút.', 'Check-in của bạn.'];
const DESCRIPTIONS = ['Chọn cảm xúc gần với bạn nhất lúc này.', 'Ghi lại mức căng thẳng và giấc ngủ đêm qua.', 'Một khoảng dừng nhỏ để hiểu mình hơn.'];
const MOODS = [
  { n: 'Rất tệ', c: '#DDD6FE', sub: 'Bạn không cần phải ổn ngay lúc này.', score: 2 },
  { n: 'Không ổn', c: '#DCEBFA', sub: 'Cảm ơn bạn đã lắng nghe cảm xúc của mình.', score: 4 },
  { n: 'Bình thường', c: '#E7F1DF', sub: 'Một ngày bình thường cũng đáng ghi nhận.', score: 6 },
  { n: 'Khá ổn', c: '#DDEBCF', sub: 'Thật vui khi bạn có một nhịp dễ chịu.', score: 8 },
  { n: 'Tuyệt vời', c: '#FFF0E1', sub: 'Giữ lại một chút năng lượng đẹp này nhé.', score: 10 },
];
const SLEEP_OPTIONS = [
  { dur: '< 6h', label: 'Dưới 6 giờ', hours: 5, quality: 'restless' as const, icon: CloudMoon },
  { dur: '6–7h', label: '6 đến 7 giờ', hours: 6.5, quality: 'good' as const, icon: Moon },
  { dur: '7–8h', label: '7 đến 8 giờ', hours: 7.5, quality: 'good' as const, icon: MoonStar },
  { dur: '8h+', label: 'Trên 8 giờ', hours: 8.5, quality: 'refreshed' as const, icon: Sunrise },
];
const sleepIndex = (hours: number) => hours < 6 ? 0 : hours <= 7 ? 1 : hours <= 8 ? 2 : 3;
const numberLabel = (value: number) => value.toLocaleString('vi-VN', { maximumFractionDigits: 2 });

const MoodFace: React.FC<{ index: number }> = ({ index }) => {
  const c = MOODS[index].c;
  const d = 'var(--color-text-primary)';

  return (
    <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
      <circle cx="20" cy="20" r="20" fill={c} />
      {index === 0 && (
        <>
          <path d="M11 15l5 1.5M29 15l-5 1.5" stroke={d} strokeWidth="2" strokeLinecap="round" />
          <circle cx="14" cy="19" r="1.6" fill={d} />
          <circle cx="26" cy="19" r="1.6" fill={d} />
          <path d="M14 29q6-6 12 0" stroke={d} strokeWidth="2" fill="none" strokeLinecap="round" />
        </>
      )}
      {index === 1 && (
        <>
          <circle cx="14" cy="18" r="1.7" fill={d} />
          <circle cx="26" cy="18" r="1.7" fill={d} />
          <path
            d="M15 28.5q5-3.5 10 0"
            stroke={d}
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
        </>
      )}
      {index === 2 && (
        <>
          <circle cx="14" cy="18" r="1.7" fill={d} />
          <circle cx="26" cy="18" r="1.7" fill={d} />
          <path d="M15 27h10" stroke={d} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {index === 3 && (
        <>
          <circle cx="14" cy="18" r="1.8" fill="var(--color-primary)" />
          <circle cx="26" cy="18" r="1.8" fill="var(--color-primary)" />
          <path
            d="M14 25q6 6 12 0"
            stroke="var(--color-primary)"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
          <circle cx="9.5" cy="24" r="2.5" fill="#f6a5a5" opacity={0.7} />
          <circle cx="30.5" cy="24" r="2.5" fill="#f6a5a5" opacity={0.7} />
        </>
      )}
      {index === 4 && (
        <>
          <path
            d="M10.5 18q3.5-4 7 0M22.5 18q3.5-4 7 0"
            stroke={d}
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M13 24h14q-1 8-7 8t-7-8z"
            fill="#fff"
            stroke={d}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="9.5" cy="24" r="2.5" fill="#f6a5a5" opacity={0.7} />
          <circle cx="30.5" cy="24" r="2.5" fill="#f6a5a5" opacity={0.7} />
        </>
      )}
    </svg>
  );
};



export const CheckInModal: React.FC<CheckInModalProps> = ({ initialCheckIn, checkinDate, defaultAllowAi, onSave, onComplete, onClose }) => {
  const uid = useId();
  const reduceMotion = useReducedMotion();
  const isEditing = initialCheckIn.date === checkinDate;
  const [step, setStep] = useState<Step>(0);
  const [direction, setDirection] = useState(1);
  const [mood, setMood] = useState(() => Math.max(0, Math.min(4, Math.ceil((initialCheckIn.mood ?? 6) / 2) - 1)));
  const [stress, setStress] = useState(initialCheckIn.stress ?? 4);
  const [sleep, setSleep] = useState(() => sleepIndex(initialCheckIn.sleepHours ?? 7.5));
  const [exactSleep, setExactSleep] = useState(isEditing && initialCheckIn.sleepHours != null ? String(initialCheckIn.sleepHours) : '');
  const [showExactSleep, setShowExactSleep] = useState(false);
  const [note, setNote] = useState(isEditing ? initialCheckIn.note : '');
  const [showNote, setShowNote] = useState(isEditing && Boolean(initialCheckIn.note));
  const [ai, setAi] = useState((isEditing ? initialCheckIn.allowAiPersonalize : undefined) ?? defaultAllowAi ?? false);
  const [saveError, setSaveError] = useState('');
  const [sleepError, setSleepError] = useState('');
  const { pending: savingTarget, busy: saving, run: withSaving } = useAsyncAction();
  const overlay = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusHeading = useRef(false);
  const savingRef = useRef(false);
  savingRef.current = saving;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const currentMood = MOODS[mood];
  const stressLabel = stress <= 3 ? 'Thư giãn' : stress <= 6 ? 'Căng vừa' : 'Khá căng';
  const hours = exactSleep !== '' ? Number(exactSleep) : SLEEP_OPTIONS[sleep].hours;
  const sleepLabel = exactSleep !== '' ? `${numberLabel(Number(exactSleep))} giờ` : SLEEP_OPTIONS[sleep].label;
  const shortDate = new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'long' }).format(new Date(`${checkinDate}T12:00:00`));
  const spring = { type: 'spring' as const, stiffness: 360, damping: 30 };
  const press = reduceMotion ? undefined : { scale: 0.97 };
  const panelVariants = {
    enter: (travel: number) => ({ opacity: 0, x: reduceMotion ? 0 : travel * 18 }),
    center: { opacity: 1, x: 0 },
    exit: (travel: number) => ({ opacity: 0, x: reduceMotion ? 0 : travel * -12 }),
  };

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const viewport = window.visualViewport;
    const syncViewport = () => {
      overlay.current?.style.setProperty('--checkin-viewport-height', `${viewport?.height ?? window.innerHeight}px`);
      overlay.current?.style.setProperty('--checkin-viewport-top', `${viewport?.offsetTop ?? 0}px`);
    };
    syncViewport();
    viewport?.addEventListener('resize', syncViewport);
    viewport?.addEventListener('scroll', syncViewport);
    window.addEventListener('resize', syncViewport);
    panel.current?.focus();
    const escape = (event: KeyboardEvent) => {
      // A Light Analysis or safety dialog can open above this one during save.
      const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      if (event.key === 'Escape' && !savingRef.current && dialogs.length === 1) closeRef.current();
    };
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('keydown', escape);
      viewport?.removeEventListener('resize', syncViewport);
      viewport?.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
      document.body.style.overflow = overflow;
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (!sleepError || step !== 1) return;
    const timer = window.setTimeout(() => document.getElementById(`${uid}-sleep-input`)?.focus(), reduceMotion ? 0 : 220);
    return () => window.clearTimeout(timer);
  }, [sleepError, step, uid, reduceMotion]);

  const validSleep = () => {
    if (exactSleep !== '' && (!Number.isFinite(hours) || hours < 0 || hours > 24)) {
      setSleepError('Nhập số giờ ngủ từ 0 đến 24.');
      setShowExactSleep(true);
      return false;
    }
    setSleepError('');
    return true;
  };
  const changeStep = (next: Step, moveFocus = false) => {
    if (saving || next === step) return;
    if (next === 2 && !validSleep()) {
      if (step !== 1) { setDirection(-1); setStep(1); }
      return;
    }
    focusHeading.current = moveFocus;
    setDirection(next > step ? 1 : -1);
    setSaveError('');
    setStep(next);
  };
  const switchTab = (event: React.KeyboardEvent, index: number) => {
    const next = event.key === 'ArrowRight' ? (index + 1) % 3 : event.key === 'ArrowLeft' ? (index + 2) % 3 : event.key === 'Home' ? 0 : event.key === 'End' ? 2 : null;
    if (next === null) return;
    event.preventDefault();
    changeStep(next as Step);
    if (next !== 2 || validSleep()) document.getElementById(`${uid}-tab-${next}`)?.focus();
  };
  const trapFocus = (event: React.KeyboardEvent) => {
    if (event.key !== 'Tab') return;
    const controls = panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled):not([tabindex="-1"]), input:not(:disabled), textarea:not(:disabled), [tabindex="0"]');
    const visible = Array.from(controls || []).filter(element => element.getClientRects().length > 0);
    if (!visible.length) { event.preventDefault(); return; }
    const first = visible[0], last = visible[visible.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  };
  const handleFinish = async (target: 'home' | 'journal') => {
    if (saving) return;
    if (!validSleep()) { changeStep(1, true); return; }
    await withSaving(target, async () => {
      setSaveError('');
      const now = new Date();
      const record: CheckIn = {
        id: isEditing && initialCheckIn.id ? initialCheckIn.id : `ci-${now.getTime()}`, date: checkinDate,
        dayLabel: ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(`${checkinDate}T12:00:00`).getDay()],
        time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
        mood: currentMood.score, moodLabel: currentMood.n, stress, stressLabel,
        sleepHours: hours, sleepQuality: SLEEP_OPTIONS[sleep].quality,
        emotions: [currentMood.n, stressLabel], note, allowAiPersonalize: ai, createdAt: now.getTime(),
      };
      try { await onSave(record); onComplete(target); }
      catch (error) { setSaveError(error instanceof Error ? error.message : 'Chưa lưu được check-in. Bạn thử lại nhé.'); }
    });
  };

  return createPortal(
    <motion.div ref={overlay} className="checkin-overlay" initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
      <section ref={panel} role="dialog" aria-modal="true" aria-labelledby={`${uid}-title`} tabIndex={-1} onKeyDown={trapFocus} className="checkin-dialog">
        <header className="checkin-header">
          <div className="checkin-topline">
            <div className="checkin-brand"><span className="checkin-brand-icon"><Leaf size={18} aria-hidden="true" /></span><span id={`${uid}-title`}>Check-in</span><span className="checkin-date">{shortDate}</span></div>
            <motion.button type="button" className="checkin-icon-button" whileTap={press} disabled={saving} onClick={onClose} aria-label="Đóng check-in"><X size={20} /></motion.button>
          </div>
          <div className="checkin-tabs" role="tablist" aria-label="Các bước check-in">
            {STEPS.map((label, index) => <button type="button" role="tab" key={label} id={`${uid}-tab-${index}`} aria-selected={step === index} aria-controls={`${uid}-panel-${index}`} tabIndex={step === index ? 0 : -1} disabled={saving} onClick={() => changeStep(index as Step)} onKeyDown={event => switchTab(event, index)} className="checkin-tab">
              {step === index && <motion.span layoutId={`${uid}-active-tab`} className="checkin-active-tab" transition={reduceMotion ? { duration: 0 } : spring} />}
              <span className="checkin-tab-icon" aria-hidden="true">{index === 0 ? <Heart size={15} /> : index === 1 ? <Moon size={15} /> : <Leaf size={15} />}</span><span>{label}</span>
            </button>)}
          </div>
        </header>

        <div ref={content} className="checkin-content">
          <AnimatePresence initial={false} mode="wait" custom={direction}>
            <motion.div key={step} id={`${uid}-panel-${step}`} role="tabpanel" aria-labelledby={`${uid}-tab-${step}`} custom={direction}
              variants={panelVariants} initial={reduceMotion ? false : 'enter'} animate="center" exit="exit"
              transition={{ duration: reduceMotion ? 0 : 0.18, ease: 'easeOut' }}
              onAnimationStart={() => { if (content.current) content.current.scrollTop = 0; }}
              onAnimationComplete={animation => { if (animation === 'center' && focusHeading.current) { heading.current?.focus({ preventScroll: true }); focusHeading.current = false; } }} className="checkin-panel">
              <div className="checkin-heading"><span className="checkin-eyebrow">{step === 0 ? 'Một phút dành cho mình' : step === 1 ? 'Theo nhịp của bạn' : 'Trước khi lưu'}<span aria-hidden="true"> · </span>{step + 1}/3</span><h1 ref={heading} tabIndex={-1}>{HEADINGS[step]}</h1><p>{DESCRIPTIONS[step]}</p></div>

              {step === 0 && <div className="checkin-mood-step">
                <div className="checkin-mood-hero checkin-mochi-hero" aria-hidden="true">
                  <motion.div className="checkin-mood-halo" animate={{ backgroundColor: currentMood.c }} transition={{ duration: reduceMotion ? 0 : 0.35 }} />
                  <motion.div key={mood} className="checkin-mood-orb" initial={reduceMotion ? false : { scale: 0.86, rotate: -6 }} animate={{ scale: 1, rotate: 0 }} transition={reduceMotion ? { duration: 0 } : spring}>
                    <div className="checkin-mascot-figure"><CheckInMascot w={170} mouth={mood < 2 ? 'calm' : mood === 4 ? 'happy' : 'smile'} leafSway={mood === 4 ? 8 : 0} /></div>
                  </motion.div>
                  <motion.span className="checkin-mood-spark checkin-mood-spark-one" animate={reduceMotion ? {} : { y: [0, -5, 0], rotate: [0, 12, 0] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }} aria-hidden="true"><Sparkles size={23} /></motion.span>
                  <span className="checkin-mood-spark checkin-mood-spark-two" aria-hidden="true">✦</span>
                </div>
                <div className="checkin-mood-feedback" aria-live="polite" aria-atomic="true"><h2>{currentMood.n}</h2><p>{currentMood.sub}</p></div>
                <div className="checkin-mood-options" role="radiogroup" aria-label="Chọn tâm trạng">
                  {MOODS.map((item, index) => <motion.label key={item.n} className="checkin-mood-option" data-selected={mood === index} whileTap={press} style={{ '--checkin-mood-color': item.c } as React.CSSProperties}>
                    <input type="radio" name={`${uid}-mood`} value={index} checked={mood === index} onChange={() => setMood(index)} disabled={saving} className="checkin-sr-only" />
                    <span className="checkin-small-face"><MoodFace index={index} /></span><span>{item.n}</span>
                    {mood === index && <motion.span className="checkin-selection-dot" initial={reduceMotion ? false : { scale: 0 }} animate={{ scale: 1 }} transition={spring}><Check size={10} strokeWidth={3} /></motion.span>}
                  </motion.label>)}
                </div>
              </div>}

              {step === 1 && <div className="checkin-body-step">
                <section className="checkin-stress-card" aria-labelledby={`${uid}-stress-heading`}>
                  <div className="checkin-section-header"><h2 id={`${uid}-stress-heading`}>Mức căng thẳng</h2><span className="checkin-stress-badge" data-high={stress >= 7}>{stressLabel}</span></div>
                  <div className="checkin-stress-value" aria-hidden="true"><motion.span key={stress} initial={reduceMotion ? false : { y: 5, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.14 }}>{stress}</motion.span><span>/ 10</span></div>
                  <div className="checkin-stress-mascot" aria-hidden="true"><CheckInMascot w={74} mouth={stress >= 7 ? 'calm' : 'smile'} leafSway={-6} /></div>
                  <div className="checkin-stress-controls">
                    <motion.button type="button" className="checkin-icon-button checkin-adjust" disabled={saving || stress === 0} onClick={() => setStress(value => Math.max(0, value - 1))} whileTap={press} aria-label="Giảm mức căng thẳng"><Minus size={18} /></motion.button>
                    <input type="range" min={0} max={10} step={1} value={stress} disabled={saving} onChange={event => setStress(Number(event.target.value))} aria-label="Mức căng thẳng" aria-valuetext={`${stress} trên 10, ${stressLabel}`} className="checkin-stress-slider" style={{ '--checkin-progress': `${stress * 10}%` } as React.CSSProperties} />
                    <motion.button type="button" className="checkin-icon-button checkin-adjust" disabled={saving || stress === 10} onClick={() => setStress(value => Math.min(10, value + 1))} whileTap={press} aria-label="Tăng mức căng thẳng"><Plus size={18} /></motion.button>
                  </div>
                  <div className="checkin-range-labels" aria-hidden="true"><span>0 · Thư thả</span><span>10 · Rất căng</span></div>
                </section>
                <section className="checkin-sleep-section" aria-labelledby={`${uid}-sleep-heading`}>
                  <div className="checkin-sleep-scene" aria-hidden="true"><span className="checkin-sleep-hill" /><CheckInMascot w={74} mouth="sleep" /><span className="checkin-sleep-zzz">z<span>z</span></span></div>
                  <div className="checkin-section-header"><h2 id={`${uid}-sleep-heading`}><Moon size={18} aria-hidden="true" /> Giấc ngủ đêm qua</h2></div>
                  <div className="checkin-sleep-options" role="radiogroup" aria-label="Thời lượng giấc ngủ">
                    {SLEEP_OPTIONS.map((option, index) => <motion.label key={option.dur} className="checkin-sleep-option" data-selected={sleep === index} whileTap={press}>
                      <input type="radio" name={`${uid}-sleep`} value={index} checked={sleep === index} onChange={() => { setSleep(index); setExactSleep(''); setShowExactSleep(false); setSleepError(''); }} disabled={saving} className="checkin-sr-only" aria-label={option.label} />
                      <span className="checkin-sleep-duration"><span className="checkin-sleep-icon" aria-hidden="true"><option.icon size={17} /></span>{option.dur}</span><span className="checkin-sleep-check" aria-hidden="true">{sleep === index ? <Check size={16} strokeWidth={2.5} /> : <span />}</span>
                    </motion.label>)}
                  </div>
                  <button type="button" className="checkin-disclosure" aria-expanded={showExactSleep} aria-controls={`${uid}-exact-sleep`} disabled={saving} onClick={() => setShowExactSleep(value => !value)}>
                    <span>{exactSleep !== '' && !sleepError ? `Đã nhập ${sleepLabel}` : 'Nhập số giờ cụ thể'}{exactSleep !== '' && !sleepError && <span className="checkin-disclosure-edit"> · Sửa</span>}</span><ChevronDown size={16} className={showExactSleep ? 'checkin-chevron-open' : ''} />
                  </button>
                  <AnimatePresence initial={false}>{showExactSleep && <motion.div id={`${uid}-exact-sleep`} initial={reduceMotion ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.18 }} className="checkin-expandable">
                    <label className="checkin-sleep-input-label">Số giờ ngủ<div className="checkin-sleep-input-wrap"><input id={`${uid}-sleep-input`} type="number" inputMode="decimal" min={0} max={24} step="any" value={exactSleep} placeholder="Ví dụ: 3" aria-invalid={Boolean(sleepError)} aria-describedby={sleepError ? `${uid}-sleep-error` : undefined} disabled={saving} onChange={event => { const value = event.target.value; setExactSleep(value); setSleepError(''); if (value !== '' && Number(value) >= 0 && Number(value) <= 24) setSleep(sleepIndex(Number(value))); }} /><span>giờ</span></div></label>
                  </motion.div>}</AnimatePresence>
                  {sleepError && <p id={`${uid}-sleep-error`} role="alert" className="checkin-field-error">{sleepError}</p>}
                </section>
              </div>}

              {step === 2 && <div className="checkin-review-step">
                <div className="checkin-summary" aria-label="Thông tin check-in">
                  <button type="button" disabled={saving} onClick={() => changeStep(0, true)} className="checkin-summary-row" aria-label="Chỉnh sửa cảm xúc"><span className="checkin-summary-face"><MoodFace index={mood} /></span><span className="checkin-summary-label">Cảm xúc<strong>{currentMood.n}</strong></span><span className="checkin-summary-edit">Sửa<PenLine size={13} aria-hidden="true" /></span></button>
                  <button type="button" disabled={saving} onClick={() => changeStep(1, true)} className="checkin-summary-row" aria-label="Chỉnh sửa mức căng thẳng"><span className="checkin-summary-icon"><Activity size={20} /></span><span className="checkin-summary-label">Căng thẳng<strong>{stress}<small> / 10</small><span className="checkin-summary-detail">{stressLabel}</span></strong></span><span className="checkin-summary-edit">Sửa<PenLine size={13} aria-hidden="true" /></span></button>
                  <button type="button" disabled={saving} onClick={() => changeStep(1, true)} className="checkin-summary-row" aria-label="Chỉnh sửa giấc ngủ"><span className="checkin-summary-icon checkin-summary-moon"><Moon size={20} /></span><span className="checkin-summary-label">Giấc ngủ<strong>{sleepLabel}</strong></span><span className="checkin-summary-edit">Sửa<PenLine size={13} aria-hidden="true" /></span></button>
                </div>
                <div className="checkin-note-section">
                  <button type="button" className="checkin-disclosure checkin-note-toggle" aria-expanded={showNote} aria-controls={`${uid}-note`} disabled={saving} onClick={() => setShowNote(value => !value)}><span><PenLine size={16} aria-hidden="true" />{note ? 'Ghi chú của bạn' : 'Thêm ghi chú'}<small>Tùy chọn</small></span><ChevronDown size={16} className={showNote ? 'checkin-chevron-open' : ''} /></button>
                  <AnimatePresence initial={false}>{showNote && <motion.div id={`${uid}-note`} initial={reduceMotion ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.18 }} className="checkin-expandable"><label className="checkin-sr-only" htmlFor={`${uid}-note-input`}>Ghi chú check-in</label><textarea id={`${uid}-note-input`} rows={3} maxLength={2000} value={note} disabled={saving} onChange={event => setNote(event.target.value)} placeholder="Điều gì đang ảnh hưởng đến bạn hôm nay?" className="checkin-note-input" />{note.length > 1800 && <span className="checkin-character-count">{note.length}/2000</span>}</motion.div>}</AnimatePresence>
                </div>
                <div className="checkin-ai-setting"><span className="checkin-ai-icon"><Sparkles size={18} aria-hidden="true" /></span><label id={`${uid}-ai-label`} htmlFor={`${uid}-ai`}><strong>Cho phép AI dùng check-in này</strong><span>Kết hợp với quyền AI trong Cài đặt.</span></label><button type="button" role="switch" id={`${uid}-ai`} aria-checked={ai} aria-labelledby={`${uid}-ai-label`} disabled={saving} onClick={() => setAi(value => !value)} className="checkin-switch"><motion.span animate={{ x: ai ? 18 : 0 }} transition={reduceMotion ? { duration: 0 } : spring} /></button></div>
              </div>}
            </motion.div>
          </AnimatePresence>
        </div>

        <footer className="checkin-footer">
          {saveError && <p role="alert" className="checkin-save-error">{saveError}</p>}
          <div className="checkin-footer-main">
            {step > 0 && <motion.button type="button" className="checkin-back" whileTap={press} onClick={() => changeStep((step - 1) as Step, true)} disabled={saving} aria-label="Quay lại bước trước"><ArrowLeft size={19} /><span>Quay lại</span></motion.button>}
            {step < 2 ? <motion.button type="button" className="checkin-primary" whileTap={press} disabled={saving} onClick={() => changeStep((step + 1) as Step, true)}><span>Tiếp tục</span><ArrowRight size={19} /></motion.button> : <LoadingButton type="button" className="checkin-primary" loading={savingTarget === 'home'} loadingLabel="Đang lưu…" disabled={saving} onClick={() => void handleFinish('home')}><Check size={19} /><span>Lưu check-in</span></LoadingButton>}
          </div>
          {step === 2 && <LoadingButton type="button" className="checkin-journal-button" loading={savingTarget === 'journal'} loadingLabel="Đang lưu…" disabled={saving} onClick={() => void handleFinish('journal')}><PenLine size={16} /><span>Lưu và viết nhật ký</span><ArrowRight size={15} /></LoadingButton>}
        </footer>
      </section>
    </motion.div>, document.body,
  );
};
