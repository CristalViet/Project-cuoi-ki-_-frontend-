import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  FlaskConical,
  History,
  LifeBuoy,
  LogOut,
  Mail,
  MessageSquareWarning,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  apiClient,
  errorMessage,
  type RiskCaseDetail,
  type RiskCasePage,
  type SessionUser,
} from '../services/apiClient';
import { useAsyncAction } from '../hooks/useAsyncAction';
import { LoadingButton, LoadingIndicator } from './LoadingButton';
import { MindCareBrandLogo } from './MochiIllustrations';

const statuses: Record<string, string> = {
  ACTIVE: 'Đang mở',
  OPEN: 'Chờ tiếp nhận',
  ACKNOWLEDGED: 'Đã tiếp nhận',
  IN_PROGRESS: 'Đang xem xét',
  FOLLOW_UP: 'Cần theo dõi',
  RESOLVED: 'Đã đóng',
};

const priorities: Record<string, string> = {
  URGENT: 'Khẩn cấp',
  UNCERTAIN: 'Cần xác minh',
  SUPPORT: 'Cần hỗ trợ',
};

const staffRoleLabels: Record<SessionUser['role'], string> = {
  user: 'Người dùng',
  support: 'Nhân viên hỗ trợ',
  safety_moderator: 'Điều phối viên an toàn',
  admin: 'Quản trị viên',
};

const metricConfigs: {
  key: string;
  label: string;
  tone: 'danger' | 'warning' | 'forest' | 'neutral';
  icon: typeof ShieldAlert;
}[] = [
  { key: 'open_urgent_cases', label: 'Hồ sơ khẩn cấp', tone: 'danger', icon: ShieldAlert },
  { key: 'unacknowledged_overdue_cases', label: 'Quá hạn tiếp nhận', tone: 'danger', icon: AlertTriangle },
  { key: 'awaiting_acknowledgement', label: 'Chờ tiếp nhận', tone: 'warning', icon: Clock },
  { key: 'cases_in_progress', label: 'Đang xử lý', tone: 'forest', icon: UserCheck },
  { key: 'failed_notifications', label: 'Lỗi gửi thông báo', tone: 'warning', icon: MessageSquareWarning },
  { key: 'resolved_cases', label: 'Đã đóng', tone: 'neutral', icon: ShieldCheck },
];

const deliveryStatuses: Record<string, string> = {
  NONE: 'Chưa có',
  PENDING: 'Chờ gửi',
  RETRY_PENDING: 'Chờ gửi lại',
  PROCESSING: 'Đang xử lý',
  SENT_SANDBOX: 'Đã mô phỏng',
  PROVIDER_ACCEPTED: 'Nhà cung cấp đã nhận',
  DELIVERED: 'Đã chuyển',
  SENT: 'Nhà mạng đã nhận',
  UNDELIVERED: 'Không chuyển được tới người nhận',
  DISPATCHING: 'Đang gửi',
  FAILED: 'Gửi thất bại',
  DEAD_LETTER: 'Đã dừng thử lại',
  DELIVERY_UNKNOWN: 'Chưa xác định',
  SUPPRESSED: 'Đã chặn gửi',
  UNREAD: 'Chưa đọc',
  READ: 'Đã đọc',
};

const resolutions: Record<string, string> = {
  REVIEW_COMPLETED: 'Đã hoàn tất xem xét',
  SUPPORT_CONNECTED: 'Đã kết nối hỗ trợ',
  FALSE_POSITIVE: 'Đánh dấu nhầm',
  OTHER: 'Lý do khác',
};

const caseActions: Record<string, string> = {
  CASE_CREATED: 'Tạo hồ sơ',
  CASE_REASSESSED: 'Đánh giá lại',
  CASE_ACKNOWLEDGED: 'Tiếp nhận hồ sơ',
  CASE_ASSIGNED: 'Phân công',
  CASE_STATUS_UPDATED: 'Cập nhật tiến độ',
  CASE_RESOLVED: 'Đóng hồ sơ',
  CASE_REOPENED: 'Mở lại hồ sơ',
};

const sourceTypeLabels: Record<string, string> = {
  CHAT: 'Trò chuyện AI',
  chat: 'Trò chuyện AI',
  JOURNAL: 'Nhật ký',
  journal: 'Nhật ký',
  CHECKIN: 'Check-in',
  check_in: 'Check-in',
};

const cardCls =
  'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[0_2px_12px_rgba(31,92,67,0.04)]';
const inputCls =
  'rounded-xl border border-[var(--color-border)] bg-white px-3.5 py-2 text-sm text-[var(--color-text-primary)] shadow-2xs focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/15 disabled:bg-[#F5F3EC] disabled:opacity-60';
const primaryBtnCls =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_12px_rgba(31,92,67,0.18)] hover:brightness-105 disabled:opacity-50 disabled:shadow-none';
const secondaryBtnCls =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-[#CBDAC8] bg-white px-3.5 py-2 text-sm font-semibold text-[var(--color-text-primary)] hover:bg-[var(--color-surface-mint)]/65 disabled:opacity-50';

const dateTime = (value: string) => new Date(value).toLocaleString('vi-VN');
const delivery = (value: string) => deliveryStatuses[value] ?? value;

function priorityBadge(code: string) {
  if (code === 'URGENT') {
    return {
      cls: 'border-[#EAB59E] bg-[#FFE7DC] text-[#9E3B1E]',
      dot: 'bg-[#D94E28]',
    };
  }
  if (code === 'UNCERTAIN') {
    return {
      cls: 'border-[#EBD4B9] bg-[#FFF0E1] text-[#A7683F]',
      dot: 'bg-[#E78A45]',
    };
  }
  return {
    cls: 'border-[#C8DEC1] bg-[#E7F1DF] text-[#1F5C43]',
    dot: 'bg-[#10B981]',
  };
}

function statusBadge(code: string) {
  switch (code) {
    case 'OPEN':
      return 'border-[#EBD4B9] bg-[#FFF0E1] text-[#A7683F]';
    case 'ACKNOWLEDGED':
    case 'IN_PROGRESS':
      return 'border-[#C8DEC1] bg-[#E7F1DF] text-[#1F5C43]';
    case 'FOLLOW_UP':
      return 'border-[#ECC5A8] bg-[#FFF8EF] text-[#9E472A]';
    case 'RESOLVED':
      return 'border-[#E2DDD2] bg-[#F4F1EA] text-[#756455]';
    default:
      return 'border-[#C8DEC1] bg-[var(--color-surface-mint)] text-[#1F5C43]';
  }
}

function deliveryBadge(code: string) {
  if (['DELIVERED', 'SENT', 'PROVIDER_ACCEPTED', 'SENT_SANDBOX', 'READ'].includes(code)) {
    return 'border-[#C8DEC1] bg-[#E7F1DF] text-[#1F5C43]';
  }
  if (['FAILED', 'UNDELIVERED', 'DEAD_LETTER'].includes(code)) {
    return 'border-[#EAB59E] bg-[#FFE7DC] text-[#9E3B1E]';
  }
  if (['PENDING', 'RETRY_PENDING', 'PROCESSING', 'DISPATCHING', 'UNREAD'].includes(code)) {
    return 'border-[#EBD4B9] bg-[#FFF0E1] text-[#A7683F]';
  }
  return 'border-[#E7E8DE] bg-[#FAF7EE] text-[#756455]';
}

export function RiskManagementDashboard({
  embedded = false,
  user,
  onOpenLegacy,
  onSignOut,
  signingOut,
}: {
  embedded?: boolean;
  user?: SessionUser;
  onOpenLegacy?: () => void;
  onSignOut?: () => void;
  signingOut?: boolean;
}) {
  const [queue, setQueue] = useState<RiskCasePage | null>(null);
  const [status, setStatus] = useState('ACTIVE');
  const [priority, setPriority] = useState('');
  const [assigned, setAssigned] = useState('');
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [detail, setDetail] = useState<RiskCaseDetail | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [assignee, setAssignee] = useState('');
  const [note, setNote] = useState('');
  const [supportAction, setSupportAction] = useState('');
  const [resolution, setResolution] = useState('');
  const [resolutionNote, setResolutionNote] = useState('');
  const { pending, busy, run } = useAsyncAction();

  useEffect(() => {
    let active = true;
    const filters = new URLSearchParams({ page: String(page) });
    if (status) filters.set('status', status);
    if (priority) filters.set('priority', priority);
    if (assigned) filters.set('assigned', assigned);
    setLoading(true);
    setListError('');
    apiClient
      .getRiskCases(filters)
      .then((result) => {
        if (!active) return;
        if (page > 1 && !result.items.length) setPage(page - 1);
        setQueue(result);
      })
      .catch((error) => {
        if (active) setListError(errorMessage(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status, priority, assigned, page, reload]);

  useEffect(() => {
    if (!detail) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) setDetail(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detail, busy]);

  function perform(key: string, operation: () => Promise<RiskCaseDetail>, success = '') {
    void run(key, async () => {
      setError('');
      setNotice('');
      try {
        const updated = await operation();
        setDetail(updated);
        setAssignee(updated.assigned_moderator?.id ?? '');
        setNote(updated.moderator_notes);
        setSupportAction('');
        setResolution('');
        setResolutionNote('');
        setNotice(success);
        if (!key.startsWith('detail:')) setReload((value) => value + 1);
      } catch (error) {
        setError(errorMessage(error));
      }
    });
  }

  const permissions = detail?.viewer_permissions;
  const Container = onSignOut ? 'main' : 'section';
  const totalPages = queue ? Math.max(1, Math.ceil(queue.total / queue.limit)) : 1;

  return (
    <Container
      className={
        onSignOut
          ? 'min-h-[100dvh] bg-[var(--color-background)] text-[var(--color-text-primary)] selection:bg-[var(--color-surface-mint)] selection:text-[var(--color-primary)]'
          : ''
      }
    >
      {/* Standalone Top Header for Safety Moderator / Support Staff */}
      {onSignOut && (
        <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <MindCareBrandLogo size={24} />
              <span className="rounded-full border border-[#C8DEC1] bg-[var(--color-surface-mint)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--color-primary)]">
                {user ? staffRoleLabels[user.role] : 'Điều phối an toàn'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {onOpenLegacy && (
                <button type="button" onClick={onOpenLegacy} className={secondaryBtnCls}>
                  <LifeBuoy size={15} aria-hidden="true" />
                  <span>Yêu cầu hỗ trợ trước đây</span>
                </button>
              )}
              {user && (
                <div className="hidden sm:flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-warm)] px-3 py-1.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-highlight)] text-[11px] font-extrabold text-[var(--color-primary)]">
                    {(user.display_name?.trim()?.[0] || 'S').toUpperCase()}
                  </span>
                  <span className="max-w-[150px] truncate text-xs font-bold text-[var(--color-text-primary)]">
                    {user.display_name}
                  </span>
                </div>
              )}
              <LoadingButton loading={signingOut} onClick={onSignOut} className={secondaryBtnCls}>
                <LogOut size={15} aria-hidden="true" />
                <span>Đăng xuất</span>
              </LoadingButton>
            </div>
          </div>
        </header>
      )}

      <div
        className={
          onSignOut
            ? 'mx-auto max-w-[1360px] space-y-6 p-4 sm:p-6 lg:p-8'
            : 'space-y-5'
        }
      >
        {!embedded && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[var(--color-text-primary)]">
                Quản lý hồ sơ an toàn
              </h1>
              <p className="mt-0.5 text-sm text-[var(--color-text-secondary)]">
                Theo dõi ưu tiên rủi ro, tiếp nhận xử lý và giám sát thông báo gửi đến người liên hệ tin cậy.
              </p>
            </div>
            {queue?.metrics.delivery_mode === 'SANDBOX' && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EBD4B9] bg-[#FFF0E1] px-3 py-1 text-xs font-bold text-[#A7683F]">
                <FlaskConical size={14} aria-hidden="true" />
                Chế độ thử nghiệm SMS
              </span>
            )}
          </div>
        )}

        {embedded && queue?.metrics.delivery_mode === 'SANDBOX' && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#EBD4B9] bg-[#FFF8EF] px-4 py-2.5 text-xs font-semibold text-[#A7683F]">
            <span className="inline-flex items-center gap-2">
              <FlaskConical size={15} aria-hidden="true" />
              <span>Hệ thống đang chạy ở <strong>Chế độ thử nghiệm SMS</strong> (tin nhắn được ghi nhận mô phỏng an toàn).</span>
            </span>
          </div>
        )}

        {/* 6 KPI Summary Cards */}
        {queue && (
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {metricConfigs.map(({ key, label, tone, icon: Icon }) => {
              const rawValue = queue.metrics[key] ?? 0;
              const numValue = Number(rawValue);
              const activeAlert = numValue > 0 && (tone === 'danger' || tone === 'warning');

              const containerTone =
                activeAlert && tone === 'danger'
                  ? 'border-[#EAB59E] bg-[#FFF5F0]'
                  : activeAlert && tone === 'warning'
                    ? 'border-[#EBD4B9] bg-[#FFF8EF]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)]';

              const iconTone =
                activeAlert && tone === 'danger'
                  ? 'bg-[#FFE7DC] text-[#9E3B1E]'
                  : activeAlert && tone === 'warning'
                    ? 'bg-[#FFF0E1] text-[#A7683F]'
                    : tone === 'forest'
                      ? 'bg-[var(--color-surface-mint)] text-[var(--color-primary)]'
                      : 'bg-[#F4F1EA] text-[#756455]';

              const valueTone =
                activeAlert && tone === 'danger'
                  ? 'text-[#9E3B1E]'
                  : activeAlert && tone === 'warning'
                    ? 'text-[#A7683F]'
                    : 'text-[var(--color-text-primary)]';

              return (
                <div
                  key={key}
                  className={`rounded-2xl border p-4 shadow-[0_2px_10px_rgba(31,92,67,0.03)] transition ${containerTone}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-xs font-semibold text-[var(--color-text-secondary)] leading-snug">
                      {label}
                    </dt>
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${iconTone}`}>
                      <Icon size={15} aria-hidden="true" />
                    </span>
                  </div>
                  <dd className={`mt-2.5 text-2xl font-extrabold tabular-nums ${valueTone}`}>
                    {rawValue}
                  </dd>
                </div>
              );
            })}
          </dl>
        )}

        {/* Filter & Quick Tabs Toolbar */}
        <div className={`${cardCls} space-y-4 p-4 sm:p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="inline-flex flex-wrap gap-1 rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-1"
              role="group"
              aria-label="Nhóm hồ sơ"
            >
              {[
                ['ACTIVE', 'Đang mở'],
                ['RESOLVED', 'Đã đóng'],
                ['', 'Tất cả'],
              ].map(([value, label]) => {
                const active = status === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setStatus(value);
                      setPage(1);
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

            <div className="flex items-center gap-2.5">
              {queue && (
                <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-warm)] px-3 py-1 text-xs font-bold text-[var(--color-text-secondary)]">
                  {queue.total} hồ sơ
                </span>
              )}
              <button
                type="button"
                className={secondaryBtnCls}
                disabled={loading}
                onClick={() => setReload((value) => value + 1)}
              >
                <RefreshCw size={15} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
                <span>Làm mới</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3 border-t border-[var(--color-border)]/70 pt-3.5">
            <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">
              <span>Trạng thái chi tiết</span>
              <select
                className={`${inputCls} min-w-[165px] font-medium normal-case`}
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Tất cả</option>
                {Object.entries(statuses).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">
              <span>Mức ưu tiên</span>
              <select
                className={`${inputCls} min-w-[155px] font-medium normal-case`}
                value={priority}
                onChange={(event) => {
                  setPriority(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Tất cả</option>
                {Object.entries(priorities).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">
              <span>Phân công</span>
              <select
                className={`${inputCls} min-w-[165px] font-medium normal-case`}
                value={assigned}
                onChange={(event) => {
                  setAssigned(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Tất cả</option>
                <option value="me">Của tôi</option>
                <option value="unassigned">Chưa phân công</option>
              </select>
            </label>

            {(priority || assigned || (status && status !== 'ACTIVE')) && (
              <button
                type="button"
                onClick={() => {
                  setStatus('ACTIVE');
                  setPriority('');
                  setAssigned('');
                  setPage(1);
                }}
                className="rounded-xl px-3 py-2 text-xs font-semibold text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-warm)] hover:text-[var(--color-primary)]"
              >
                Đặt lại mặc định
              </button>
            )}
          </div>
        </div>

        {/* Error & Loading & Queue Table */}
        {listError && (
          <p
            role="alert"
            className="rounded-2xl border border-[#EAB59E] bg-[#FFE7DC]/75 px-4 py-3 text-sm font-medium text-[#9E3B1E]"
          >
            {listError}
          </p>
        )}

        {loading ? (
          <div className={`${cardCls} flex items-center justify-center py-14`}>
            <LoadingIndicator label="Đang tải hồ sơ…" className="text-[var(--color-primary)] font-medium" />
          </div>
        ) : (
          !listError &&
          queue && (
            <>
              {queue.items.length === 0 ? (
                <div className={`${cardCls} px-6 py-14 text-center space-y-1.5`}>
                  <p className="text-base font-bold text-[var(--color-text-primary)]">
                    Không có hồ sơ phù hợp.
                  </p>
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    Thử chuyển nhóm bộ lọc hoặc nhấn Làm mới để kiểm tra cập nhật mới nhất.
                  </p>
                </div>
              ) : (
                <div className={`${cardCls} overflow-hidden`}>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[var(--color-border)] bg-[#F3F6EE] text-[11.5px] font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
                        <tr>
                          {[
                            'Hồ sơ',
                            'Mức ưu tiên',
                            'Trạng thái',
                            'Điều phối viên',
                            'SMS',
                            'Email người tin cậy',
                            'Thông báo nội bộ',
                            'Thao tác',
                          ].map((label) => (
                            <th scope="col" key={label} className="px-4 py-3.5 whitespace-nowrap">
                              {label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-border)]">
                        {queue.items.map((item) => {
                          const prio = priorityBadge(item.current_priority);
                          const isSelected = detail?.id === item.id;
                          return (
                            <tr
                              key={item.id}
                              className={`transition hover:bg-[var(--color-surface-warm)]/75 ${
                                isSelected ? 'bg-[var(--color-surface-mint)]/45' : ''
                              }`}
                            >
                              <td className="px-4 py-3.5">
                                <span className="font-bold text-[var(--color-text-primary)]">
                                  {item.user_reference}
                                </span>
                                <span className="mt-0.5 block whitespace-nowrap text-xs text-[var(--color-text-secondary)]">
                                  {dateTime(item.created_at)}
                                </span>
                              </td>

                              <td className="px-4 py-3.5">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold whitespace-nowrap ${prio.cls}`}
                                >
                                  <span className={`h-1.5 w-1.5 rounded-full ${prio.dot}`} />
                                  {priorities[item.current_priority] ?? item.current_priority}
                                </span>
                              </td>

                              <td className="px-4 py-3.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-bold whitespace-nowrap ${statusBadge(item.status)}`}
                                  >
                                    {statuses[item.status] ?? item.status}
                                  </span>
                                  {item.is_overdue && (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-[#EAB59E] bg-[#FFE7DC] px-2 py-0.5 text-[11px] font-extrabold text-[#9E3B1E]">
                                      Quá hạn
                                    </span>
                                  )}
                                </div>
                              </td>

                              <td className="px-4 py-3.5 whitespace-nowrap">
                                {item.assigned_moderator ? (
                                  <span className="inline-flex items-center gap-2 font-semibold text-[var(--color-text-primary)]">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#C8DAC4] bg-[var(--color-highlight)] text-[10.5px] font-extrabold text-[var(--color-primary)]">
                                      {(item.assigned_moderator.display_name[0] || 'M').toUpperCase()}
                                    </span>
                                    {item.assigned_moderator.display_name}
                                  </span>
                                ) : (
                                  <span className="text-xs font-medium italic text-[var(--color-text-muted)]">
                                    Chưa phân công
                                  </span>
                                )}
                              </td>

                              <td className="px-4 py-3.5">
                                <span
                                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${deliveryBadge(item.sms_status)}`}
                                >
                                  {delivery(item.sms_status)}
                                </span>
                              </td>

                              <td className="px-4 py-3.5">
                                <span
                                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${deliveryBadge(item.email_alert_status ?? 'NONE')}`}
                                >
                                  {delivery(item.email_alert_status ?? 'NONE')}
                                </span>
                              </td>

                              <td className="px-4 py-3.5">
                                <span
                                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${deliveryBadge(item.moderator_notification_status)}`}
                                >
                                  {delivery(item.moderator_notification_status)}
                                </span>
                              </td>

                              <td className="px-4 py-3.5">
                                <LoadingButton
                                  aria-label={`Xem hồ sơ ${item.user_reference}`}
                                  loading={pending === `detail:${item.id}`}
                                  disabled={busy}
                                  className={`${secondaryBtnCls} whitespace-nowrap`}
                                  onClick={() =>
                                    perform(`detail:${item.id}`, () => apiClient.getRiskCase(item.id))
                                  }
                                >
                                  <Eye size={14} aria-hidden="true" />
                                  <span>Xem hồ sơ</span>
                                </LoadingButton>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {queue.total > queue.limit && (
                <nav
                  aria-label="Trang hồ sơ"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-sm"
                >
                  <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                    Trang <strong className="text-[var(--color-text-primary)]">{queue.page}</strong> / {totalPages} · Tổng{' '}
                    <strong className="text-[var(--color-text-primary)]">{queue.total}</strong> hồ sơ
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className={secondaryBtnCls}
                      disabled={page <= 1}
                      onClick={() => setPage(page - 1)}
                    >
                      Trang trước
                    </button>
                    <button
                      type="button"
                      className={secondaryBtnCls}
                      disabled={page * queue.limit >= queue.total}
                      onClick={() => setPage(page + 1)}
                    >
                      Trang sau
                    </button>
                  </div>
                </nav>
              )}
            </>
          )
        )}

        {!detail && error && (
          <p
            role="alert"
            className="rounded-2xl border border-[#EAB59E] bg-[#FFE7DC]/75 px-4 py-3 text-sm font-medium text-[#9E3B1E]"
          >
            {error}
          </p>
        )}
      </div>

      {/* Slide-over Risk Case Detail Drawer with Backdrop */}
      {detail && permissions && (
        <div
          className="ui-overlay fixed inset-0 z-50 flex justify-end bg-[#173E30]/35 backdrop-blur-[2px]"
          onClick={(event) => {
            if (event.target === event.currentTarget && !busy) setDetail(null);
          }}
        >
          <aside
            aria-label="Chi tiết hồ sơ"
            className="ui-drawer relative flex h-full w-full max-w-2xl flex-col overflow-hidden border-l border-[var(--color-border)] bg-[var(--color-background)] shadow-2xl"
          >
            {/* Sticky Drawer Header */}
            <header className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4 sm:px-6">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-extrabold text-[var(--color-text-primary)]">
                    {detail.user_reference}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${priorityBadge(detail.current_priority).cls}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${priorityBadge(detail.current_priority).dot}`} />
                    {priorities[detail.current_priority] ?? detail.current_priority}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusBadge(detail.status)}`}
                  >
                    {statuses[detail.status] ?? detail.status}
                  </span>
                </div>
                <p className="text-xs text-[var(--color-text-secondary)]">
                  Mở lúc {dateTime(detail.created_at)}
                </p>
              </div>

              <button
                type="button"
                className={secondaryBtnCls}
                disabled={busy}
                onClick={() => setDetail(null)}
              >
                <X size={15} aria-hidden="true" />
                <span>Đóng chi tiết</span>
              </button>
            </header>

            {/* Drawer Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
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

              {/* 1. Case Ownership, Acknowledge & Resolve */}
              <section className={`${cardCls} p-4 sm:p-5 space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-extrabold uppercase tracking-wide text-[var(--color-text-primary)]">
                      Xử lý &amp; Điều phối hồ sơ
                    </h3>
                    <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                      Điều phối viên phụ trách:{' '}
                      <strong className="text-[var(--color-text-primary)]">
                        {detail.assigned_moderator?.display_name ?? 'Chưa phân công'}
                      </strong>
                    </p>
                  </div>

                  {permissions.can_acknowledge && (
                    <LoadingButton
                      loading={pending === 'ack'}
                      disabled={busy}
                      className={primaryBtnCls}
                      onClick={() =>
                        perform('ack', () => apiClient.acknowledgeRiskCase(detail.id), 'Đã tiếp nhận hồ sơ.')
                      }
                    >
                      <CheckCircle2 size={16} aria-hidden="true" />
                      <span>Tiếp nhận hồ sơ</span>
                    </LoadingButton>
                  )}
                </div>

                {detail.status !== 'RESOLVED' && permissions.can_assign && (
                  <form
                    className="flex flex-wrap items-end gap-2.5 border-t border-[var(--color-border)]/70 pt-3.5"
                    onSubmit={(event) => {
                      event.preventDefault();
                      perform('assign', () => apiClient.assignRiskCase(detail.id, assignee), 'Đã cập nhật phân công điều phối viên.');
                    }}
                  >
                    <label className="grid flex-1 min-w-[200px] gap-1 text-xs font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">
                      <span>Phân công điều phối viên</span>
                      <select
                        className={`${inputCls} font-medium normal-case`}
                        disabled={!queue?.available_moderators.length}
                        value={assignee}
                        onChange={(event) => setAssignee(event.target.value)}
                      >
                        <option value="">
                          {queue?.available_moderators.length
                            ? 'Chọn người phụ trách'
                            : 'Chưa có điều phối viên hoạt động'}
                        </option>
                        {queue?.available_moderators.map((person) => (
                          <option key={person.id} value={person.id}>
                            {person.display_name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <LoadingButton
                      loading={pending === 'assign'}
                      disabled={busy || !assignee || detail.assigned_moderator?.id === assignee}
                      className={secondaryBtnCls}
                    >
                      Phân công
                    </LoadingButton>
                  </form>
                )}

                {permissions.can_resolve && (
                  <details
                    key={detail.id}
                    className="group rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-warm)] p-3.5"
                  >
                    <summary className="cursor-pointer list-none flex items-center justify-between text-sm font-bold text-[var(--color-text-primary)]">
                      <span>Đóng hồ sơ này</span>
                      <span className="text-xs font-semibold text-[var(--color-text-secondary)] group-open:hidden">
                        Mở biểu mẫu
                      </span>
                    </summary>
                    <form
                      className="mt-3.5 space-y-3 border-t border-[var(--color-border)]/70 pt-3.5"
                      onSubmit={(event) => {
                        event.preventDefault();
                        perform(
                          'resolve',
                          () => apiClient.resolveRiskCase(detail.id, resolution, resolutionNote),
                          'Đã đóng hồ sơ. Bạn có thể tìm hồ sơ trong mục Đã đóng.',
                        );
                      }}
                    >
                      <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">
                        <span>Lý do đóng hồ sơ</span>
                        <select
                          className={`${inputCls} font-medium normal-case`}
                          required
                          value={resolution}
                          onChange={(event) => setResolution(event.target.value)}
                        >
                          <option value="">Chọn lý do</option>
                          {Object.entries(resolutions).map(([code, label]) => (
                            <option key={code} value={code}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>

                      {permissions.can_update_notes && (
                        <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">
                          <span>Ghi chú khi đóng</span>
                          <textarea
                            rows={3}
                            className={`${inputCls} font-normal normal-case`}
                            maxLength={2000}
                            placeholder="Tóm tắt kết quả hỗ trợ hoặc căn cứ đóng hồ sơ…"
                            value={resolutionNote}
                            onChange={(event) => setResolutionNote(event.target.value)}
                          />
                        </label>
                      )}

                      <p className="rounded-xl border border-[#EBD4B9] bg-[#FFF0E1]/70 px-3 py-2 text-xs text-[#A7683F]">
                        Khi đóng hồ sơ, email và SMS cảnh báo còn chờ gửi cho người liên hệ sẽ tự động bị hủy.
                      </p>

                      <LoadingButton
                        loading={pending === 'resolve'}
                        disabled={busy || !resolution}
                        className={primaryBtnCls}
                      >
                        Xác nhận đóng hồ sơ
                      </LoadingButton>
                    </form>
                  </details>
                )}

                {detail.status === 'RESOLVED' && (
                  <div className="space-y-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-warm)] p-3.5">
                    {detail.resolved_at && (
                      <p className="text-xs font-semibold text-[var(--color-text-secondary)]">
                        Đã đóng lúc <strong className="text-[var(--color-text-primary)]">{dateTime(detail.resolved_at)}</strong>
                      </p>
                    )}
                    {detail.resolution_code && (
                      <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                        Lý do: {resolutions[detail.resolution_code] ?? detail.resolution_code}
                      </p>
                    )}
                    {detail.resolution_note && (
                      <p className="whitespace-pre-wrap rounded-lg bg-white p-3 text-sm text-[var(--color-text-primary)] border border-[var(--color-border)]">
                        {detail.resolution_note}
                      </p>
                    )}
                    {permissions.can_reopen && (
                      <LoadingButton
                        loading={pending === 'reopen'}
                        disabled={busy}
                        className={secondaryBtnCls}
                        onClick={() =>
                          perform(
                            'reopen',
                            () => apiClient.reopenRiskCase(detail.id),
                            'Đã mở lại hồ sơ và chuyển sang Cần theo dõi.',
                          )
                        }
                      >
                        Mở lại hồ sơ
                      </LoadingButton>
                    )}
                  </div>
                )}
              </section>

              {/* 2. Evidence / Redaction Section */}
              {(detail.evidence_redacted_reason || permissions.can_view_sensitive_evidence) && (
                <section className={`${cardCls} p-4 sm:p-5 space-y-3`}>
                  <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-[var(--color-text-primary)]">
                    <FileText size={16} className="text-[var(--color-primary)]" aria-hidden="true" />
                    <span>Trích đoạn được phép xem</span>
                  </h3>

                  {detail.evidence_redacted_reason && (
                    <p className="rounded-xl border border-[#EBD4B9] bg-[#FFF8EF] px-3.5 py-2.5 text-xs font-medium text-[#A7683F]">
                      {detail.evidence_redacted_reason}
                    </p>
                  )}

                  {permissions.can_view_sensitive_evidence &&
                    (detail.minimal_evidence.length ? (
                      <div className="space-y-2.5">
                        {detail.minimal_evidence.map((item) => (
                          <blockquote
                            key={item.evidence_id}
                            className="rounded-xl border border-[var(--color-border)] border-l-4 border-l-[var(--color-primary)] bg-[var(--color-surface-warm)] p-3.5 text-sm text-[var(--color-text-primary)]"
                          >
                            {item.source_type && (
                              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                                Nguồn: {sourceTypeLabels[item.source_type] ?? item.source_type}
                              </span>
                            )}
                            <p className="whitespace-pre-wrap">{item.minimal_excerpt}</p>
                          </blockquote>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-[var(--color-text-secondary)]">Chưa có trích đoạn.</p>
                    ))}
                </section>
              )}

              {/* 3. Review Progress & Moderator Notes */}
              {permissions.can_update_notes && (
                <form
                  className={`${cardCls} p-4 sm:p-5 space-y-3.5`}
                  onSubmit={(event) => {
                    event.preventDefault();
                    perform(
                      'notes',
                      () =>
                        apiClient.updateRiskCase(detail.id, {
                          moderator_note: note,
                          ...(supportAction.trim() && { support_action: supportAction.trim() }),
                        }),
                      'Đã lưu ghi chú và tiến độ xem xét.',
                    );
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold uppercase tracking-wide text-[var(--color-text-primary)]">
                      Tiến độ xem xét
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {detail.status === 'ACKNOWLEDGED' && (
                        <LoadingButton
                          type="button"
                          loading={pending === 'begin'}
                          disabled={busy}
                          className={secondaryBtnCls}
                          onClick={() =>
                            perform(
                              'begin',
                              () =>
                                apiClient.updateRiskCase(detail.id, {
                                  status: 'IN_PROGRESS',
                                  moderator_note: note,
                                  ...(supportAction.trim() && { support_action: supportAction.trim() }),
                                }),
                              'Hồ sơ đã chuyển sang trạng thái Đang xem xét.',
                            )
                          }
                        >
                          Bắt đầu xem xét
                        </LoadingButton>
                      )}
                      {detail.status === 'IN_PROGRESS' && (
                        <LoadingButton
                          type="button"
                          loading={pending === 'follow'}
                          disabled={busy}
                          className={secondaryBtnCls}
                          onClick={() =>
                            perform(
                              'follow',
                              () =>
                                apiClient.updateRiskCase(detail.id, {
                                  status: 'FOLLOW_UP',
                                  moderator_note: note,
                                  ...(supportAction.trim() && { support_action: supportAction.trim() }),
                                }),
                              'Hồ sơ đã chuyển sang Cần theo dõi.',
                            )
                          }
                        >
                          Chuyển sang theo dõi
                        </LoadingButton>
                      )}
                    </div>
                  </div>

                  <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">
                    <span>Ghi chú điều phối viên</span>
                    <textarea
                      rows={3}
                      className={`${inputCls} font-normal normal-case`}
                      value={note}
                      maxLength={4000}
                      placeholder="Ghi nhận đánh giá tình huống, phương án phối hợp…"
                      onChange={(event) => setNote(event.target.value)}
                    />
                  </label>

                  <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">
                    <span>Hành động hỗ trợ mới</span>
                    <input
                      className={`${inputCls} font-normal normal-case`}
                      value={supportAction}
                      maxLength={500}
                      placeholder="Ví dụ: Đã liên hệ hướng dẫn đường dây nóng…"
                      onChange={(event) => setSupportAction(event.target.value)}
                    />
                  </label>

                  <LoadingButton
                    loading={pending === 'notes'}
                    disabled={busy || (note === detail.moderator_notes && !supportAction.trim())}
                    className={primaryBtnCls}
                  >
                    Lưu cập nhật
                  </LoadingButton>
                </form>
              )}

              {detail.status === 'RESOLVED' && detail.moderator_notes && (
                <section className={`${cardCls} p-4 sm:p-5 space-y-2`}>
                  <h3 className="text-sm font-extrabold uppercase tracking-wide text-[var(--color-text-primary)]">
                    Ghi chú điều phối viên
                  </h3>
                  <p className="whitespace-pre-wrap text-sm text-[var(--color-text-primary)]">
                    {detail.moderator_notes}
                  </p>
                </section>
              )}

              {detail.support_actions.length > 0 && (
                <section className={`${cardCls} p-4 sm:p-5 space-y-2.5`}>
                  <h3 className="text-sm font-extrabold uppercase tracking-wide text-[var(--color-text-primary)]">
                    Hành động hỗ trợ đã ghi nhận
                  </h3>
                  <ul className="space-y-2 text-sm">
                    {detail.support_actions.map((item, index) => (
                      <li
                        key={`${item.recorded_at}-${index}`}
                        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-warm)] px-3.5 py-2.5"
                      >
                        <span className="block text-xs font-semibold text-[var(--color-text-secondary)]">
                          {dateTime(item.recorded_at)}
                        </span>
                        <span className="font-medium text-[var(--color-text-primary)]">{item.action}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* 4. Notification Delivery History */}
              <details open className={`${cardCls} p-4 sm:p-5`}>
                <summary className="cursor-pointer flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-[var(--color-text-primary)]">
                  <BellRing size={16} className="text-[var(--color-primary)]" aria-hidden="true" />
                  <span>Lịch sử gửi thông báo ({detail.notification_history.length})</span>
                </summary>
                {detail.notification_history.length === 0 ? (
                  <p className="mt-3 text-sm text-[var(--color-text-secondary)]">
                    Chưa phát sinh thông báo ngoại vi cho hồ sơ này.
                  </p>
                ) : (
                  <ul className="mt-3.5 space-y-3">
                    {detail.notification_history.map((item) => (
                      <li
                        key={item.id}
                        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-warm)] p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[var(--color-text-primary)]">
                            <Mail size={14} className="text-[var(--color-primary)]" aria-hidden="true" />
                            {item.channel}
                          </span>
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${deliveryBadge(item.status)}`}
                          >
                            {delivery(item.status)}
                          </span>
                        </div>
                        <dl className="mt-2.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-xs">
                          <dt className="text-[var(--color-text-secondary)]">Chế độ</dt>
                          <dd className="font-semibold">{item.delivery_mode}</dd>
                          <dt className="text-[var(--color-text-secondary)]">Số lần thử</dt>
                          <dd className="font-semibold">{item.attempt_count}</dd>
                          {item.provider_name && (
                            <>
                              <dt className="text-[var(--color-text-secondary)]">Nhà cung cấp</dt>
                              <dd className="font-semibold">{item.provider_name}</dd>
                            </>
                          )}
                          {item.masked_recipient && (
                            <>
                              <dt className="text-[var(--color-text-secondary)]">Người nhận</dt>
                              <dd className="font-mono font-semibold">{item.masked_recipient}</dd>
                            </>
                          )}
                          {item.provider_message_id && (
                            <>
                              <dt className="text-[var(--color-text-secondary)]">Message SID</dt>
                              <dd className="break-all font-mono">{item.provider_message_id}</dd>
                            </>
                          )}
                          {item.provider_status && (
                            <>
                              <dt className="text-[var(--color-text-secondary)]">Trạng thái gốc</dt>
                              <dd>{item.provider_status}</dd>
                            </>
                          )}
                          <dt className="text-[var(--color-text-secondary)]">Tạo lúc</dt>
                          <dd>{dateTime(item.created_at)}</dd>
                          {item.last_attempted_at && (
                            <>
                              <dt className="text-[var(--color-text-secondary)]">Lần thử gần nhất</dt>
                              <dd>{dateTime(item.last_attempted_at)}</dd>
                            </>
                          )}
                          {item.delivered_at && (
                            <>
                              <dt className="text-[var(--color-text-secondary)]">
                                {item.delivery_mode === 'SANDBOX' && item.channel === 'SMS'
                                  ? 'Mô phỏng lúc'
                                  : 'Đã chuyển lúc'}
                              </dt>
                              <dd>{dateTime(item.delivered_at)}</dd>
                            </>
                          )}
                          {item.last_error_code && (
                            <>
                              <dt className="text-[#9E3B1E] font-semibold">Mã lỗi</dt>
                              <dd className="break-all font-mono text-[#9E3B1E] font-semibold">
                                {item.last_error_code}
                              </dd>
                            </>
                          )}
                        </dl>
                      </li>
                    ))}
                  </ul>
                )}
              </details>

              {/* 5. Assessment History */}
              <details className={`${cardCls} p-4 sm:p-5`}>
                <summary className="cursor-pointer flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-[var(--color-text-primary)]">
                  <ShieldAlert size={16} className="text-[var(--color-secondary)]" aria-hidden="true" />
                  <span>Lịch sử đánh giá rủi ro ({detail.assessment_history.length})</span>
                </summary>
                <ul className="mt-3 space-y-2 text-xs">
                  {detail.assessment_history.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-warm)] px-3.5 py-2.5"
                    >
                      <div>
                        <span className="font-bold text-[var(--color-text-primary)]">
                          {sourceTypeLabels[item.source_type] ?? item.source_type}
                        </span>
                        <span className="ml-2 text-[var(--color-text-secondary)]">
                          {dateTime(item.created_at)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 font-bold ${priorityBadge(item.final_route).cls}`}
                        >
                          {priorities[item.final_route] ?? item.final_route}
                        </span>
                        <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-[var(--color-text-secondary)] border border-[var(--color-border)]">
                          {item.assessment_status}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </details>

              {/* 6. Action Audit Timeline */}
              <details className={`${cardCls} p-4 sm:p-5`}>
                <summary className="cursor-pointer flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-[var(--color-text-primary)]">
                  <History size={16} className="text-[var(--color-primary)]" aria-hidden="true" />
                  <span>Nhật ký thao tác ({detail.action_timeline.length})</span>
                </summary>
                <ul className="mt-3.5 space-y-2.5 border-l-2 border-[#C8DEC1] pl-4 text-xs">
                  {detail.action_timeline.map((item) => {
                    const code = item.details?.resolution_code;
                    return (
                      <li key={item.id} className="relative space-y-1">
                        <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[var(--color-primary)]" />
                        <p className="text-[var(--color-text-secondary)]">
                          {dateTime(item.created_at)} ·{' '}
                          <strong className="text-[var(--color-text-primary)]">{item.actor_name}</strong>
                        </p>
                        <p className="font-semibold text-[var(--color-text-primary)]">
                          {caseActions[item.action_type] ?? item.action_type}
                          {code && <span> · {resolutions[code] ?? code}</span>}
                        </p>
                        {item.previous_resolution_note && (
                          <p className="whitespace-pre-wrap rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-warm)] p-2.5 text-[var(--color-text-secondary)]">
                            {item.previous_resolution_note}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </details>
            </div>
          </aside>
        </div>
      )}
    </Container>
  );
}
