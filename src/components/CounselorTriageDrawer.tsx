import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  LifeBuoy,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useAsyncAction } from '../hooks/useAsyncAction';
import { apiClient, errorMessage, type MainAlert, type SessionUser } from '../services/apiClient';
import { CommunityModerationPanel } from './CommunityModerationPanel';
import { LoadingButton, LoadingIndicator } from './LoadingButton';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  user: SessionUser;
}

const severityLabels: Record<string, string> = {
  urgent: 'Khẩn cấp',
  critical: 'Khẩn cấp',
  high: 'Mức cao',
  medium: 'Trung bình',
  moderate: 'Trung bình',
  low: 'Lưu tâm nhẹ',
};

const alertStatusLabels: Record<string, string> = {
  pending_review: 'Chờ xem xét',
  approved: 'Đã chấp thuận',
  rejected: 'Đã từ chối',
  cancelled: 'Đã hủy',
  resolved: 'Đã xử lý',
};

const triggerLabels: Record<string, string> = {
  manual: 'Người dùng gửi yêu cầu',
  user_request: 'Người dùng gửi yêu cầu',
  warm_sos: 'Tín hiệu SOS ấm',
  light_analysis: 'Tín hiệu AI tự động',
  safety_rule: 'Quy tắc an toàn',
  chat: 'Trò chuyện AI',
  journal: 'Nhật ký',
};

function severityStyle(code: string) {
  const key = code.toLowerCase();
  if (key === 'urgent' || key === 'critical' || key === 'high') {
    return {
      cls: 'border-[#EAB59E] bg-[#FFE7DC] text-[#9E3B1E]',
      dot: 'bg-[#D94E28]',
    };
  }
  if (key === 'medium' || key === 'moderate') {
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

function alertStatusStyle(code: string) {
  switch (code) {
    case 'pending_review':
      return 'border-[#EBD4B9] bg-[#FFF0E1] text-[#A7683F]';
    case 'approved':
    case 'resolved':
      return 'border-[#C8DEC1] bg-[#E7F1DF] text-[#1F5C43]';
    case 'rejected':
    case 'cancelled':
      return 'border-[#E2DDD2] bg-[#F4F1EA] text-[#756455]';
    default:
      return 'border-[var(--color-border)] bg-[var(--color-surface-warm)] text-[var(--color-text-secondary)]';
  }
}

const cardCls =
  'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[0_2px_12px_rgba(31,92,67,0.04)]';
const fieldCls =
  'rounded-xl border border-[var(--color-border)] bg-white px-3.5 py-2.5 text-sm text-[var(--color-text-primary)] shadow-2xs focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/15 disabled:bg-[#F5F3EC] disabled:opacity-60';
const primaryBtnCls =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_12px_rgba(31,92,67,0.18)] hover:brightness-105 disabled:opacity-50 disabled:shadow-none';
const secondaryBtnCls =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-[#CBDAC8] bg-white px-3.5 py-2 text-sm font-semibold text-[var(--color-text-primary)] hover:bg-[var(--color-surface-mint)]/65 disabled:opacity-50';
const dangerOutlineBtnCls =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-[#EAB59E] bg-[#FFF5F0] px-4 py-2 text-sm font-semibold text-[#9E3B1E] hover:bg-[#FFE7DC] disabled:opacity-50';

const formatTime = (value?: string) => (value ? new Date(value).toLocaleString('vi-VN') : '');

export const CounselorTriageDrawer: React.FC<Props> = ({ isOpen, onClose, user }) => {
  if (!isOpen) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Xem xét yêu cầu hỗ trợ"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="ui-overlay fixed inset-0 z-[80] flex items-center justify-center bg-[#173E30]/45 backdrop-blur-[2px] p-4"
    >
      <section className="ui-dialog flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-text-primary)] shadow-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#C8DEC1] bg-[var(--color-surface-mint)] text-[var(--color-primary)]">
              <LifeBuoy size={20} aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-lg font-extrabold text-[var(--color-text-primary)]">
                Yêu cầu hỗ trợ &amp; Kiểm duyệt
              </h1>
              <p className="text-xs text-[var(--color-text-secondary)]">
                Không gian xử lý yêu cầu hỗ trợ trước đây và báo cáo cộng đồng
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng danh sách hỗ trợ"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--color-border)] bg-white text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-mint)] hover:text-[var(--color-primary)]"
          >
            <X size={18} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {user.role === 'user' ? (
            <div className={`${cardCls} p-6 text-center space-y-2`}>
              <p className="text-sm font-bold text-[var(--color-text-primary)]">
                Chức năng này dành cho tài khoản hỗ trợ hoặc quản trị viên.
              </p>
              <p className="text-xs text-[var(--color-text-secondary)]">
                Nếu bạn đang cần trợ giúp khẩn cấp, hãy mở mục Kế hoạch an toàn &amp; Hỗ trợ ở thanh bên.
              </p>
            </div>
          ) : (
            <>
              <SupportRequestsPanel role={user.role} />
              <div className="border-t border-[var(--color-border)] pt-6">
                <CommunityModerationPanel />
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
};

export function SupportRequestsPanel({ role }: { role: SessionUser['role'] }) {
  const [alerts, setAlerts] = useState<MainAlert[]>([]);
  const [supportUsers, setSupportUsers] = useState<SessionUser[]>([]);
  const [selected, setSelected] = useState<MainAlert | null>(null);
  const [reviewer, setReviewer] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const action = useAsyncAction();
  const pending = action.pending;
  const locked = busy || action.busy;

  const refresh = async () => {
    setAlerts(await apiClient.getReviewAlerts(role));
    if (role === 'admin') setSupportUsers(await apiClient.getSupportUsers());
  };

  const reloadManual = () => {
    setBusy(true);
    setError('');
    Promise.all([
      apiClient.getReviewAlerts(role),
      role === 'admin' ? apiClient.getSupportUsers() : Promise.resolve([]),
    ])
      .then(([items, reviewers]) => {
        setAlerts(items);
        setSupportUsers(reviewers);
      })
      .catch((error) => setError(errorMessage(error)))
      .finally(() => setBusy(false));
  };

  useEffect(() => {
    let active = true;
    setBusy(true);
    Promise.all([
      apiClient.getReviewAlerts(role),
      role === 'admin' ? apiClient.getSupportUsers() : Promise.resolve([]),
    ])
      .then(([items, reviewers]) => {
        if (active) {
          setAlerts(items);
          setSupportUsers(reviewers);
        }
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
  }, [role]);

  const run = (key: string, operation: () => Promise<unknown>) =>
    action.run(key, async () => {
      setError('');
      setNotice('');
      try {
        await operation();
        await refresh();
        setSelected(null);
        setReason('');
        setNotice('Đã cập nhật yêu cầu hỗ trợ thành công.');
      } catch (error) {
        setError(errorMessage(error));
      }
    });

  return (
    <div className="space-y-4">
      {/* Toolbar Summary */}
      <div className={`${cardCls} flex flex-wrap items-center justify-between gap-3 px-5 py-4`}>
        <div className="flex items-center gap-3">
          <div>
            <h2 className="text-base font-extrabold text-[var(--color-text-primary)]">
              Danh sách yêu cầu chờ xử lý
            </h2>
            <p className="text-xs text-[var(--color-text-secondary)]">
              {role === 'admin'
                ? 'Phân công nhân viên hỗ trợ tiếp nhận và thẩm định các cảnh báo cần xem xét'
                : 'Xem chi tiết yêu cầu được giao và đưa ra quyết định phản hồi'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-warm)] px-3 py-1 text-xs font-bold text-[var(--color-text-secondary)]">
            {alerts.length} yêu cầu
          </span>
          <button type="button" className={secondaryBtnCls} disabled={locked} onClick={reloadManual}>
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

      {/* Selected Assignment / Review Card */}
      {selected && (
        <section className="space-y-4 rounded-2xl border-2 border-[#BFD5BA] bg-[var(--color-surface-warm)] p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                  Đang xử lý yêu cầu
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${severityStyle(selected.severity).cls}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${severityStyle(selected.severity).dot}`} />
                  {severityLabels[selected.severity.toLowerCase()] ?? selected.severity}
                </span>
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${alertStatusStyle(selected.status)}`}
                >
                  {alertStatusLabels[selected.status] ?? selected.status}
                </span>
              </div>
              <h3 className="break-all font-mono text-sm font-bold text-[var(--color-text-primary)]">
                Mã yêu cầu: {selected.id}
              </h3>
            </div>
            <button
              type="button"
              disabled={locked}
              onClick={() => {
                setSelected(null);
                setReason('');
              }}
              aria-label="Đóng khung xử lý yêu cầu"
              className="rounded-xl p-1.5 text-[var(--color-text-secondary)] hover:bg-white hover:text-[var(--color-primary)]"
            >
              <X size={18} />
            </button>
          </div>

          {selected.reason && (
            <div className="rounded-xl border border-[var(--color-border)] bg-white p-3.5">
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                Nội dung / Lý do ghi nhận
              </p>
              <p className="whitespace-pre-wrap text-sm text-[var(--color-text-primary)]">
                {selected.reason}
              </p>
            </div>
          )}

          {role === 'admin' ? (
            <div className="flex flex-wrap items-end gap-3">
              <label className="grid flex-1 min-w-[220px] gap-1 text-xs font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">
                <span>Người hỗ trợ tiếp nhận</span>
                <select
                  aria-label="Người hỗ trợ"
                  className={`${fieldCls} font-medium normal-case`}
                  value={reviewer}
                  disabled={locked || !supportUsers.length}
                  onChange={(event) => setReviewer(event.target.value)}
                >
                  <option value="">
                    {supportUsers.length
                      ? 'Chọn người hỗ trợ'
                      : 'Chưa có tài khoản hỗ trợ đang hoạt động'}
                  </option>
                  {supportUsers.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.display_name}
                    </option>
                  ))}
                </select>
              </label>
              <LoadingButton
                loading={pending === 'assign'}
                disabled={locked || !reviewer}
                className={primaryBtnCls}
                onClick={() => {
                  void run('assign', () => apiClient.assignAlert(selected.id, reviewer));
                }}
              >
                <UserCheck size={16} aria-hidden="true" />
                <span>Xác nhận phân công</span>
              </LoadingButton>
            </div>
          ) : (
            selected.status === 'pending_review' && (
              <div className="space-y-3.5">
                <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">
                  <span>Lý do xem xét</span>
                  <textarea
                    rows={3}
                    required
                    maxLength={1000}
                    placeholder="Ghi rõ nhận định và lý do chấp thuận hoặc từ chối…"
                    className={`${fieldCls} font-normal normal-case`}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                  />
                </label>
                <p className="rounded-xl border border-[#EBD4B9] bg-[#FFF0E1]/70 px-3.5 py-2.5 text-xs text-[#A7683F]">
                  Chấp thuận có thể đưa cảnh báo vào hàng đợi gửi tới liên hệ tin cậy đã xác minh và được người dùng cấp quyền.
                </p>
                <div className="flex flex-wrap gap-3">
                  <LoadingButton
                    loading={pending === 'approve'}
                    disabled={locked || !reason.trim()}
                    className={primaryBtnCls}
                    onClick={() => {
                      void run('approve', () => apiClient.reviewAlert(selected.id, 'approve', reason));
                    }}
                  >
                    Chấp thuận
                  </LoadingButton>
                  <LoadingButton
                    loading={pending === 'reject'}
                    disabled={locked || !reason.trim()}
                    className={dangerOutlineBtnCls}
                    onClick={() => {
                      void run('reject', () => apiClient.reviewAlert(selected.id, 'reject', reason));
                    }}
                  >
                    Từ chối
                  </LoadingButton>
                </div>
              </div>
            )
          )}
        </section>
      )}

      {busy ? (
        <div className={`${cardCls} flex items-center justify-center py-14`}>
          <LoadingIndicator label="Đang tải yêu cầu…" className="text-[var(--color-primary)] font-medium" />
        </div>
      ) : !error && !alerts.length ? (
        <div className={`${cardCls} px-6 py-14 text-center space-y-1.5`}>
          <p className="text-base font-bold text-[var(--color-text-primary)]">
            Chưa có yêu cầu trong danh sách.
          </p>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Mọi yêu cầu kết nối hỗ trợ hiện đã được xử lý gọn gàng.
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {alerts.map((alert) => {
            const sev = severityStyle(alert.severity);
            const isSelected = selected?.id === alert.id;
            return (
              <article
                key={alert.id}
                className={`${cardCls} flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5 transition ${
                  isSelected ? 'ring-2 ring-[var(--color-primary)]/25 bg-[var(--color-surface-warm)]' : ''
                }`}
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${sev.cls}`}
                    >
                      <ShieldAlert size={13} aria-hidden="true" />
                      {severityLabels[alert.severity.toLowerCase()] ?? alert.severity}
                    </span>

                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${alertStatusStyle(alert.status)}`}
                    >
                      {alertStatusLabels[alert.status] ?? alert.status}
                    </span>

                    {alert.trigger_type && (
                      <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-warm)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-text-secondary)]">
                        {triggerLabels[alert.trigger_type] ?? alert.trigger_type}
                      </span>
                    )}
                  </div>

                  <p className="break-all font-mono text-xs font-semibold text-[var(--color-text-primary)]">
                    #{alert.id}
                  </p>

                  {alert.created_at && (
                    <p className="flex items-center gap-1.5 text-xs text-[var(--color-text-secondary)]">
                      <Clock size={13} aria-hidden="true" />
                      <span>Tạo lúc {formatTime(alert.created_at)}</span>
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {role === 'support' ? (
                    <LoadingButton
                      loading={pending === `detail:${alert.id}`}
                      disabled={locked}
                      className={secondaryBtnCls}
                      onClick={() => {
                        void action.run(`detail:${alert.id}`, async () => {
                          setError('');
                          try {
                            setSelected(await apiClient.getReviewDetail(alert.id));
                          } catch (error) {
                            setError(errorMessage(error));
                          }
                        });
                      }}
                    >
                      <Eye size={15} aria-hidden="true" />
                      <span>Xem chi tiết</span>
                    </LoadingButton>
                  ) : alert.assigned ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C8DEC1] bg-[#E7F1DF] px-3 py-1.5 text-xs font-bold text-[#1F5C43]">
                      <UserCheck size={14} aria-hidden="true" />
                      <span>Đã phân công</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={locked}
                      className={primaryBtnCls}
                      onClick={() => {
                        setSelected(alert);
                        setReviewer('');
                      }}
                    >
                      <UserPlus size={15} aria-hidden="true" />
                      <span>Phân công người hỗ trợ</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
