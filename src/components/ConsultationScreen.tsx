import { lazy, Suspense, useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, Phone, Plus, Video } from 'lucide-react';
import { useAsyncAction } from '../hooks/useAsyncAction';
import {
  apiClient, errorMessage, type CallMode, type ConsultationAction, type ConsultationAvailability,
  type ConsultationBooking, type ConsultationExpert, type ConsultationSlot,
} from '../services/apiClient';
import { localDateKey } from '../utils/journalStats';
import { LoadingButton, LoadingIndicator } from './LoadingButton';

const CallRoomScreen = lazy(() => import('./CallRoomScreen'));
const statusLabels = {
  REQUESTED: 'Chờ xác nhận', CONFIRMED: 'Đã xác nhận', REJECTED: 'Đã từ chối',
  CANCELLED: 'Đã hủy', COMPLETED: 'Đã hoàn thành',
};
const statusColors = {
  REQUESTED: 'bg-amber-100 text-amber-900', CONFIRMED: 'bg-surface-mint text-primary',
  REJECTED: 'bg-[#F1EEE8] text-text-secondary', CANCELLED: 'bg-[#F1EEE8] text-text-secondary',
  COMPLETED: 'bg-[#DDEFE4] text-primary',
};
const actionLabels = { accept: 'Xác nhận', reject: 'Từ chối', cancel: 'Hủy lịch', complete: 'Hoàn thành' };
const filters = [
  { id: 'all', label: 'Tất cả' }, { id: 'upcoming', label: 'Sắp tới' },
  { id: 'requested', label: 'Chờ xác nhận' }, { id: 'history', label: 'Lịch sử' },
] as const;
const dayNames = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const dateLabel = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' });
const fullDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full' });
const timeLabel = new Intl.DateTimeFormat('vi-VN', { timeStyle: 'short' });
const monthLabel = new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric' });
const panel = 'min-w-0 space-y-4 rounded-3xl border border-border-subtle bg-surface-card p-4 sm:p-6';
const button = 'inline-flex items-center justify-center gap-2 rounded-xl border border-border-subtle px-3 py-2 text-sm font-medium hover:bg-surface-mint disabled:opacity-50';
const primary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
const field = 'min-h-10 min-w-0 rounded-xl border border-border-subtle bg-surface-card px-3 py-2 text-sm text-text-primary';

type AvailableSlot = ConsultationSlot & { expert: ConsultationExpert };
type Filter = (typeof filters)[number]['id'];

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function timeRange({ start_at, end_at }: ConsultationSlot) {
  return `${timeLabel.format(new Date(start_at))} – ${timeLabel.format(new Date(end_at))}`;
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(-2).map(part => part.charAt(0)).join('').toLocaleUpperCase('vi-VN');
}

function Avatar({ name }: { name: string }) {
  return (
    <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface-mint font-semibold text-primary sm:size-13">
      {initials(name)}
    </span>
  );
}

function MonthCalendar({ day, today, markedDays, onDay }: {
  day: Date;
  today: string;
  markedDays: Set<string>;
  onDay: (date: Date) => void;
}) {
  const month = startOfMonth(day);
  const year = month.getFullYear();
  const index = month.getMonth();
  const offset = (month.getDay() + 6) % 7;
  const count = new Date(year, index + 1, 0).getDate();
  const selected = localDateKey(day);

  return (
    <div className="border-b border-border-subtle pb-3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold capitalize">{monthLabel.format(month)}</h3>
        <div className="flex items-center gap-1">
          <button type="button" className={button} aria-label="Tháng trước" onClick={() => onDay(new Date(year, index - 1, 1))}><ChevronLeft size={16} aria-hidden /></button>
          <button type="button" className={button} aria-label="Tháng sau" onClick={() => onDay(new Date(year, index + 1, 1))}><ChevronRight size={16} aria-hidden /></button>
          <button type="button" className={button} onClick={() => onDay(new Date())}>Hôm nay</button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center text-sm">
        {dayNames.map(name => <span key={name} className="py-2 text-xs font-medium text-text-secondary">{name}</span>)}
        {Array.from({ length: offset }, (_, i) => <span key={`empty-${i}`} aria-hidden="true" />)}
        {Array.from({ length: count }, (_, i) => {
          const date = new Date(year, index, i + 1);
          const key = localDateKey(date);
          const marked = markedDays.has(key);
          return (
            <button key={key} type="button" onClick={() => onDay(date)}
              aria-label={`${fullDate.format(date)}${marked ? ', có khung giờ' : ''}`}
              aria-current={key === today ? 'date' : undefined} aria-pressed={key === selected}
              className={`flex min-h-10 flex-col items-center justify-center rounded-xl hover:bg-surface-mint ${
                key === selected ? 'bg-primary font-semibold text-white hover:bg-primary' : key < today ? 'text-text-secondary/60' : 'font-medium'
              }`}>
              {i + 1}
              <span aria-hidden="true" className={`mt-0.5 size-1 rounded-full ${marked ? key === selected ? 'bg-white' : 'bg-primary/65' : 'bg-transparent'}`} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function bookingFilter(booking: ConsultationBooking, now: number): Exclude<Filter, 'all'> {
  if (Date.parse(booking.end_at) > now) {
    if (booking.status === 'CONFIRMED') return 'upcoming';
    if (booking.status === 'REQUESTED') return 'requested';
  }
  return 'history';
}

function BookingCard({ booking, next, now, busy, pending, onAction, onRebook }: {
  booking: ConsultationBooking;
  next: boolean;
  now: number;
  busy: boolean;
  pending: string | null;
  onAction: (action: ConsultationAction) => void;
  onRebook: () => void;
}) {
  const Icon = booking.mode === 'VIDEO' ? Video : Phone;
  const confirmed = booking.status === 'CONFIRMED';
  const expired = Date.parse(booking.end_at) <= now && (confirmed || booking.status === 'REQUESTED');
  const joinable = booking.allowed_actions.includes('join');
  const remaining = Math.ceil((Date.parse(booking.start_at) - now) / 60000);
  const mode = booking.mode === 'VIDEO' ? 'Gọi video' : 'Gọi thoại';
  const start = new Date(booking.start_at);
  const date = dateLabel.format(start);
  const isToday = localDateKey(start) === localDateKey(new Date(now));
  const actions = booking.allowed_actions.filter(action => action !== 'join');

  return (
    <li className="overflow-hidden rounded-2xl border border-border-subtle">
      {next && (
        <p className="flex items-center gap-2 border-b border-border-subtle bg-surface-mint/45 px-4 py-3 text-sm font-semibold text-primary">
          <span aria-hidden="true" className="size-2 rounded-full bg-primary/70" />
          {joinable ? 'Cuộc hẹn đang diễn ra' : `Cuộc hẹn tiếp theo · ${isToday ? 'Hôm nay' : date} ${timeLabel.format(start)}`}
        </p>
      )}
      <div className="space-y-3 p-3 sm:p-4">
        <div className="flex items-start gap-3">
          <Avatar name={booking.counterpart_name} />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <h3 className="font-semibold">{booking.counterpart_name}</h3>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${expired ? statusColors.CANCELLED : statusColors[booking.status]}`}>
                {expired ? 'Đã qua giờ hẹn' : statusLabels[booking.status]}
              </span>
            </div>
            <p className="text-sm">{timeRange(booking)} · {date}</p>
            <p className="flex items-center gap-1.5 text-sm text-text-secondary"><Icon size={15} aria-hidden />{mode}</p>
          </div>
        </div>
        {(joinable || next) && (
          <button type="button" disabled={!joinable || busy} onClick={() => onAction('join')} className={`${primary} w-full flex-col gap-0`}>
            <span className="inline-flex items-center gap-2"><Icon size={16} aria-hidden /> Tham gia cuộc gọi</span>
            {!joinable && remaining > 0 && <span className="text-xs font-normal">Mở khi đến giờ hẹn</span>}
          </button>
        )}
        <div className="flex flex-wrap items-start justify-end gap-2">
          {actions.map(action => (
            <LoadingButton key={action} type="button" className={action === 'accept' ? primary : button}
              loading={pending === booking.id + action} disabled={busy} onClick={() => onAction(action)}>
              {actionLabels[action]}
            </LoadingButton>
          ))}
          {booking.perspective === 'user' && bookingFilter(booking, now) === 'history' && (
            <button type="button" className={button} onClick={onRebook}>Đặt lịch lại</button>
          )}
          <details className="w-full text-sm text-text-secondary">
            <summary className="ml-auto w-fit cursor-pointer rounded-lg px-2 py-1 hover:bg-surface-mint">Chi tiết</summary>
            <p className="mt-1 rounded-xl bg-surface-warm p-3">
              {booking.perspective === 'expert' ? 'Lịch bạn phụ trách' : booking.expert.specialty} · {mode} · {date}
            </p>
          </details>
        </div>
      </div>
    </li>
  );
}

export default function ConsultationScreen({ onBack }: { onBack: () => void }) {
  const [day, setDay] = useState(() => new Date());
  const month = startOfMonth(day);
  const monthStart = month.toISOString();
  const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 1).toISOString();
  const [availability, setAvailability] = useState<{ month: string; data: ConsultationAvailability }>();
  const [bookings, setBookings] = useState<ConsultationBooking[] | null>(null);
  const [manageOverride, setManageOverride] = useState<boolean>();
  const [slotTime, setSlotTime] = useState('');
  const [selection, setSelection] = useState<AvailableSlot>();
  const [mode, setMode] = useState<CallMode>('VIDEO');
  const [filter, setFilter] = useState<Filter>('all');
  const [roomBooking, setRoomBooking] = useState<ConsultationBooking | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [revision, setRevision] = useState(0);
  const action = useAsyncAction();

  useEffect(() => {
    if (roomBooking) return;
    let active = true;
    void apiClient.getConsultationAvailability(monthStart, monthEnd).then(data => {
      if (active) setAvailability({ month: monthStart, data });
    }).catch(error => { if (active) setError(errorMessage(error)); });
    return () => { active = false; };
  }, [monthStart, monthEnd, revision, roomBooking]);

  useEffect(() => {
    if (roomBooking) return;
    let active = true;
    let loading = false;
    async function load(background = false) {
      if (loading) return;
      loading = true;
      try {
        const rows = await apiClient.getConsultationBookings();
        if (active) setBookings(rows);
      } catch (error) {
        if (active && !background) setError(errorMessage(error));
      } finally {
        loading = false;
      }
    }
    void load();
    const timer = setInterval(() => { if (!document.hidden) void load(true); }, 15000);
    return () => { active = false; clearInterval(timer); };
  }, [revision, roomBooking]);

  const now = Date.now();
  const today = localDateKey(new Date(now));
  const selectedDay = localDateKey(day);
  const showing = availability?.month === monthStart ? availability.data : undefined;
  const canManage = availability?.data.can_manage === true;
  const manage = canManage && (manageOverride ?? true);
  const markedDays = new Set((manage ? showing?.own : showing?.available)?.map(slot => localDateKey(new Date(slot.start_at))));
  const grouped = new Map<string, AvailableSlot[]>();
  for (const slot of showing?.available ?? []) {
    if (localDateKey(new Date(slot.start_at)) !== selectedDay) continue;
    const slots = grouped.get(slot.expert.id) ?? [];
    slots.push(slot);
    grouped.set(slot.expert.id, slots);
  }
  const ownSlots = showing?.own.filter(slot => localDateKey(new Date(slot.start_at)) === selectedDay) ?? [];
  const rows = bookings ?? [];
  const groups = {
    upcoming: rows.filter(booking => bookingFilter(booking, now) === 'upcoming').sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at)),
    requested: rows.filter(booking => bookingFilter(booking, now) === 'requested').sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at)),
    history: rows.filter(booking => bookingFilter(booking, now) === 'history'),
  };
  const listed = filter === 'all' ? [...groups.upcoming, ...groups.requested, ...groups.history] : groups[filter];

  function chooseDay(date: Date) {
    setDay(date);
    setSelection(undefined);
    setError('');
  }

  function mutate(key: string, operation: () => Promise<unknown>, success: string) {
    void action.run(key, async () => {
      setError('');
      setMessage('');
      try {
        await operation();
        setMessage(success);
      } catch (error) {
        setError(errorMessage(error));
      } finally {
        setRevision(value => value + 1);
      }
    });
  }

  if (roomBooking) return (
    <Suspense fallback={<LoadingIndicator label="Đang tải phòng tư vấn…" className="p-6" />}>
      <CallRoomScreen booking={roomBooking} onExit={() => setRoomBooking(null)} />
    </Suspense>
  );

  return (
    <section className="mx-auto w-full max-w-[88rem] space-y-5 px-4 py-6 text-text-primary md:px-7">
      <header className="flex flex-wrap items-center gap-3">
        <button className={button} type="button" onClick={onBack}><ArrowLeft size={17} aria-hidden /> Quay lại</button>
        <h1 className="order-first w-full text-2xl font-bold sm:order-none sm:w-auto sm:flex-1">Kết nối chuyên gia</h1>
        <button className={button} type="button" disabled={action.busy} onClick={() => {
          setError('');
          setRevision(value => value + 1);
        }}>Tải lại</button>
      </header>
      {error && <p className="rounded-xl bg-surface-warm p-3 text-sm" role="alert">{error}</p>}
      {message && <p className="rounded-xl bg-surface-mint p-3 text-sm" role="status">{message}</p>}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]">
        <section className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-semibold"><CalendarDays size={19} aria-hidden /> {manage ? 'Khung giờ của tôi' : 'Đặt lịch theo ngày'}</h2>
            {canManage && (
              <button type="button" className={button} onClick={() => { setManageOverride(!manage); setSelection(undefined); }}>
                {manage ? 'Đặt với chuyên gia khác' : 'Quản lý giờ rảnh'}
              </button>
            )}
          </div>
          <MonthCalendar day={day} today={today} markedDays={markedDays} onDay={chooseDay} />
          {!showing ? (!error && <LoadingIndicator label="Đang tải khung giờ…" />) : manage ? (
            <>
              <h3 className="font-semibold">Khung giờ ngày {dateLabel.format(day)}</h3>
              {selectedDay >= today && (
                <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
                  event.preventDefault();
                  const start = new Date(`${selectedDay}T${slotTime}`);
                  if (!Number.isFinite(start.getTime()) || start.getTime() <= Date.now()) {
                    setError('Hãy chọn thời gian trong tương lai.');
                    return;
                  }
                  mutate('publish', async () => {
                    await apiClient.publishConsultationSlot(start.toISOString());
                    setSlotTime('');
                  }, 'Đã mở khung giờ 30 phút.');
                }}>
                  <label className="grid gap-1 text-sm font-medium">
                    Giờ bắt đầu
                    <input type="time" value={slotTime} className={field} required onChange={event => setSlotTime(event.target.value)} />
                  </label>
                  <LoadingButton className={`${primary} min-h-10`} type="submit" loading={action.pending === 'publish'} disabled={action.busy}>
                    <Plus size={16} aria-hidden /> Mở khung giờ
                  </LoadingButton>
                </form>
              )}
              {ownSlots.length === 0 ? <p className="text-sm text-text-secondary">Bạn chưa mở giờ cho ngày này.</p> : (
                <ul className="space-y-2">
                  {ownSlots.map(slot => (
                    <li key={slot.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle px-3 py-2 text-sm">
                      <span className="font-medium">{timeRange(slot)}</span>
                      {slot.reserved ? <span className="text-text-secondary">Đã có lịch</span> : (
                        <LoadingButton className={button} type="button" disabled={action.busy} loading={action.pending === slot.id}
                          onClick={() => mutate(slot.id, () => apiClient.removeConsultationSlot(slot.id), 'Đã đóng khung giờ.')}>Đóng giờ</LoadingButton>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">Chuyên gia rảnh ngày {dateLabel.format(day)}{selectedDay === today ? ' (hôm nay)' : ''}</h3>
                {grouped.size > 0 && <span className="rounded-full bg-surface-mint px-2.5 py-0.5 text-xs">{grouped.size} chuyên gia</span>}
              </div>
              {grouped.size === 0 ? <p className="text-sm text-text-secondary">Chưa có khung giờ rảnh cho ngày này. Hãy chọn ngày khác.</p> : (
                <ul className="space-y-3">
                  {[...grouped.entries()].map(([id, slots]) => {
                    const expert = slots[0].expert;
                    const selected = selection?.expert.id === id ? selection : undefined;
                    return (
                      <li key={id} className="space-y-3 rounded-2xl border border-border-subtle p-3 sm:p-4">
                        <div className="flex items-start gap-3">
                          <Avatar name={expert.display_name} />
                          <div className="min-w-0">
                            <h4 className="font-semibold">{expert.display_name}</h4>
                            <p className="text-sm text-text-secondary">{expert.specialty}</p>
                            {expert.bio && <p className="mt-1 text-sm">{expert.bio}</p>}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {slots.map(slot => (
                            <button key={slot.id} className={`${button} ${selected?.id === slot.id ? 'bg-surface-mint text-primary' : ''}`}
                              type="button" aria-pressed={selected?.id === slot.id} disabled={action.busy}
                              onClick={() => setSelection(slot)}>{timeLabel.format(new Date(slot.start_at))}</button>
                          ))}
                        </div>
                        {selected && slots.some(slot => slot.id === selected.id) && (
                          <div className="flex flex-wrap items-center gap-2">
                            <select aria-label="Hình thức tư vấn" className={field} value={mode} onChange={event => setMode(event.target.value as CallMode)}>
                              <option value="VIDEO">Gọi video</option><option value="VOICE">Gọi thoại</option>
                            </select>
                            <LoadingButton className={primary} type="button" disabled={action.busy} loading={action.pending === selected.id}
                              onClick={() => mutate(selected.id, async () => {
                                await apiClient.createConsultationBooking({ expert_id: id, start_at: selected.start_at, mode });
                                setSelection(undefined);
                                setFilter('requested');
                              }, 'Đã gửi yêu cầu đặt lịch.')}>Đặt lịch tư vấn</LoadingButton>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </section>
        <section className={panel}>
          <h2 className="text-lg font-semibold">Lịch tư vấn của bạn</h2>
          <div className="flex flex-wrap gap-x-4 gap-y-1 border-b border-border-subtle" aria-label="Lọc lịch tư vấn">
            {filters.map(item => (
              <button key={item.id} type="button" aria-pressed={item.id === filter} onClick={() => setFilter(item.id)}
                className={`border-b-2 py-2 text-sm ${item.id === filter ? 'border-primary font-semibold text-primary' : 'border-transparent text-text-secondary hover:text-primary'}`}>
                {item.label} ({item.id === 'all' ? rows.length : groups[item.id].length})
              </button>
            ))}
          </div>
          {bookings === null ? (!error && <LoadingIndicator />) : listed.length === 0 ? (
            <p className="text-sm text-text-secondary">Chưa có lịch trong mục này.</p>
          ) : (
            <ul className="space-y-3">
              {listed.map(booking => (
                <BookingCard key={booking.id} booking={booking} next={groups.upcoming[0]?.id === booking.id}
                  now={now} busy={action.busy} pending={action.pending}
                  onAction={next => {
                    if (next === 'join') { setRoomBooking(booking); return; }
                    mutate(booking.id + next, () => apiClient.updateConsultationBooking(booking.id, next), 'Đã cập nhật lịch tư vấn.');
                  }}
                  onRebook={() => { setManageOverride(false); chooseDay(new Date()); }} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </section>
  );
}
