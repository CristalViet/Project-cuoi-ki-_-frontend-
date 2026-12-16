import { useEffect, useState } from 'react';
import { apiClient, errorMessage, type RiskCaseDetail, type RiskCasePage } from '../services/apiClient';
import { useAsyncAction } from '../hooks/useAsyncAction';
import { LoadingButton, LoadingIndicator } from './LoadingButton';

const statuses: Record<string, string> = {
  ACTIVE: 'Đang mở', OPEN: 'Chờ tiếp nhận', ACKNOWLEDGED: 'Đã tiếp nhận', IN_PROGRESS: 'Đang xem xét', FOLLOW_UP: 'Cần theo dõi', RESOLVED: 'Đã đóng',
};
const priorities: Record<string, string> = { URGENT: 'Khẩn cấp', UNCERTAIN: 'Cần xác minh', SUPPORT: 'Cần hỗ trợ' };
const metrics = {
  open_urgent_cases: 'Hồ sơ khẩn cấp', awaiting_acknowledgement: 'Chờ tiếp nhận', cases_in_progress: 'Đang xử lý',
  unacknowledged_overdue_cases: 'Quá hạn tiếp nhận', failed_notifications: 'Lỗi gửi thông báo', resolved_cases: 'Đã đóng',
};
const deliveryStatuses: Record<string, string> = {
  NONE: 'Chưa có', PENDING: 'Chờ gửi', RETRY_PENDING: 'Chờ gửi lại', PROCESSING: 'Đang xử lý',
  SENT_SANDBOX: 'Đã mô phỏng', PROVIDER_ACCEPTED: 'Nhà cung cấp đã nhận', DELIVERED: 'Đã chuyển',
  SENT: 'Nhà mạng đã nhận', UNDELIVERED: 'Không chuyển được tới người nhận', DISPATCHING: 'Đang gửi',
  FAILED: 'Gửi thất bại', DEAD_LETTER: 'Đã dừng thử lại', DELIVERY_UNKNOWN: 'Chưa xác định', SUPPRESSED: 'Đã chặn gửi',
  UNREAD: 'Chưa đọc', READ: 'Đã đọc',
};
const resolutions: Record<string, string> = { REVIEW_COMPLETED: 'Đã hoàn tất xem xét', SUPPORT_CONNECTED: 'Đã kết nối hỗ trợ', FALSE_POSITIVE: 'Đánh dấu nhầm', OTHER: 'Lý do khác' };
const caseActions: Record<string, string> = {
  CASE_CREATED: 'Tạo hồ sơ', CASE_REASSESSED: 'Đánh giá lại', CASE_ACKNOWLEDGED: 'Tiếp nhận hồ sơ',
  CASE_ASSIGNED: 'Phân công', CASE_STATUS_UPDATED: 'Cập nhật tiến độ', CASE_RESOLVED: 'Đóng hồ sơ',
  CASE_REOPENED: 'Mở lại hồ sơ',
};
const input = 'rounded-xl border border-[#DCE5D5] bg-white p-2';
const button = 'rounded-xl bg-[#1F5C43] px-4 py-2 text-white disabled:opacity-50';
const secondaryButton = 'rounded-xl border border-[#CADAC9] bg-white px-4 py-2 font-medium disabled:opacity-50';
const dateTime = (value: string) => new Date(value).toLocaleString('vi-VN');
const delivery = (value: string) => deliveryStatuses[value] ?? value;

export function RiskManagementDashboard({ onOpenLegacy, onSignOut, signingOut }: {
  onOpenLegacy?: () => void; onSignOut?: () => void; signingOut?: boolean;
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
    apiClient.getRiskCases(filters).then(result => {
      if (!active) return;
      if (page > 1 && !result.items.length) setPage(page - 1);
      setQueue(result);
    }).catch(error => { if (active) setListError(errorMessage(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [status, priority, assigned, page, reload]);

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
        if (!key.startsWith('detail:')) setReload(value => value + 1);
      } catch (error) { setError(errorMessage(error)); }
    });
  }

  const permissions = detail?.viewer_permissions;
  const Container = onSignOut ? 'main' : 'section';
  return <Container className={onSignOut ? 'min-h-screen bg-[#FAF7EE] p-5 text-[#1F5C43] md:p-8' : ''}>
    <div className={onSignOut ? 'mx-auto max-w-6xl space-y-5' : 'space-y-5'}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Quản lý hồ sơ an toàn</h1>
        <div className="flex flex-wrap gap-4">{onOpenLegacy && <button onClick={onOpenLegacy} className="underline">Yêu cầu hỗ trợ trước đây</button>}
          {onSignOut && <LoadingButton loading={signingOut} onClick={onSignOut} className={button}>Đăng xuất</LoadingButton>}</div>
      </header>
      {queue && <>
        {queue.metrics.delivery_mode === 'SANDBOX' && <p className="text-sm">Chế độ thử nghiệm SMS</p>}
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Object.entries(metrics).map(([key, label]) => <div key={key} className="rounded-2xl border border-[#DCE5D5] bg-white p-4"><dt className="text-sm">{label}</dt><dd className="text-2xl font-bold">{queue.metrics[key]}</dd></div>)}
        </dl>
      </>}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Nhóm hồ sơ">
        {[['ACTIVE', 'Đang mở'], ['RESOLVED', 'Đã đóng'], ['', 'Tất cả']].map(([value, label]) =>
          <button key={value} type="button" aria-pressed={status === value}
            className={status === value ? button : secondaryButton}
            onClick={() => { setStatus(value); setPage(1); }}>{label}</button>
        )}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1">Trạng thái<select className={input} value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}><option value="">Tất cả</option>{Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label className="grid gap-1">Mức ưu tiên<select className={input} value={priority} onChange={event => { setPriority(event.target.value); setPage(1); }}><option value="">Tất cả</option>{Object.entries(priorities).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label className="grid gap-1">Phân công<select className={input} value={assigned} onChange={event => { setAssigned(event.target.value); setPage(1); }}><option value="">Tất cả</option><option value="me">Của tôi</option><option value="unassigned">Chưa phân công</option></select></label>
        <button className={button} onClick={() => setReload(value => value + 1)}>Làm mới</button>
      </div>
      {listError && <p role="alert" className="text-red-700">{listError}</p>}
      {loading ? <LoadingIndicator label="Đang tải hồ sơ…" /> : !listError && queue && <>
        {queue.items.length === 0 ? <p>Không có hồ sơ phù hợp.</p> : <div className="overflow-x-auto rounded-2xl border border-[#DCE5D5] bg-white">
          <table className="w-full text-left text-sm">
            <thead><tr className="border-b border-[#DCE5D5]">{['Hồ sơ', 'Mức ưu tiên', 'Trạng thái', 'Điều phối viên', 'SMS', 'Email người tin cậy', 'Thông báo nội bộ', 'Thao tác'].map(label => <th scope="col" key={label} className="p-3">{label}</th>)}</tr></thead>
            <tbody>{queue.items.map(item => <tr key={item.id} className="border-b border-[#DCE5D5] last:border-0">
              <td className="p-3"><span className="font-semibold">{item.user_reference}</span><span className="block text-xs">{dateTime(item.created_at)}</span></td>
              <td className="p-3">{priorities[item.current_priority] ?? item.current_priority}</td><td className="p-3">{statuses[item.status] ?? item.status}{item.is_overdue && <span className="block text-red-700">Quá hạn</span>}</td>
              <td className="p-3">{item.assigned_moderator?.display_name ?? 'Chưa phân công'}</td><td className="p-3">{delivery(item.sms_status)}</td><td className="p-3">{delivery(item.email_alert_status ?? 'NONE')}</td><td className="p-3">{delivery(item.moderator_notification_status)}</td>
              <td className="p-3"><LoadingButton
                aria-label={`Xem hồ sơ ${item.user_reference}`}
                loading={pending === `detail:${item.id}`} disabled={busy}
                className={`${secondaryButton} whitespace-nowrap`}
                onClick={() => perform(`detail:${item.id}`, () => apiClient.getRiskCase(item.id))}>Xem hồ sơ</LoadingButton></td>
            </tr>)}</tbody>
          </table>
        </div>}
        {queue.total > queue.limit && <nav aria-label="Trang hồ sơ" className="flex items-center gap-4"><button disabled={page <= 1} onClick={() => setPage(page - 1)}>Trang trước</button><span>Trang {queue.page} / {Math.ceil(queue.total / queue.limit)}</span><button disabled={page * queue.limit >= queue.total} onClick={() => setPage(page + 1)}>Trang sau</button></nav>}
      </>}
      {!detail && error && <p role="alert" className="text-red-700">{error}</p>}
    </div>
    {detail && permissions && <aside aria-label="Chi tiết hồ sơ" onKeyDown={event => { if (event.key === 'Escape' && !busy) setDetail(null); }} className="fixed inset-y-0 right-0 z-50 w-full max-w-2xl space-y-5 overflow-y-auto border-l border-[#DCE5D5] bg-[#FAF7EE] p-6 shadow-xl">
      <header className="flex items-start justify-between gap-3"><div><h2 className="text-xl font-bold">{detail.user_reference}</h2><p>{priorities[detail.current_priority]} · {statuses[detail.status]} · {dateTime(detail.created_at)}</p></div><button className={secondaryButton} disabled={busy} onClick={() => setDetail(null)}>Đóng chi tiết</button></header>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-[#E7F1E6] p-3">{notice}</p>}
      <section className="space-y-3 rounded-2xl border border-[#DCE5D5] bg-white p-4">
        <h3 className="font-bold">Xử lý hồ sơ</h3>
        <p className="text-sm">Điều phối viên phụ trách · {detail.assigned_moderator?.display_name ?? 'Chưa phân công'}</p>
        {permissions.can_acknowledge && <LoadingButton loading={pending === 'ack'} disabled={busy} className={button}
          onClick={() => perform('ack', () => apiClient.acknowledgeRiskCase(detail.id), 'Đã tiếp nhận hồ sơ.')}>Tiếp nhận hồ sơ</LoadingButton>}
        {permissions.can_resolve && <details key={detail.id}>
          <summary className="cursor-pointer font-semibold">Đóng hồ sơ</summary>
          <form className="mt-3 space-y-3" onSubmit={event => { event.preventDefault(); perform('resolve', () => apiClient.resolveRiskCase(detail.id, resolution, resolutionNote), 'Đã đóng hồ sơ. Bạn có thể tìm hồ sơ trong mục Đã đóng.'); }}>
            <label className="grid gap-1">Lý do đóng hồ sơ<select className={input} required value={resolution} onChange={event => setResolution(event.target.value)}><option value="">Chọn lý do</option>{Object.entries(resolutions).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></label>
            {permissions.can_update_notes && <label className="grid gap-1">Ghi chú khi đóng<textarea className={input} maxLength={2000} value={resolutionNote} onChange={event => setResolutionNote(event.target.value)} /></label>}
            <p className="text-sm">Khi đóng hồ sơ, email và SMS cảnh báo còn chờ gửi cho người liên hệ sẽ bị hủy.</p>
            <LoadingButton loading={pending === 'resolve'} disabled={busy || !resolution} className={button}>Xác nhận đóng hồ sơ</LoadingButton>
          </form>
        </details>}
        {detail.status === 'RESOLVED' && <div className="space-y-2">
          {detail.resolved_at && <p className="text-sm">Đã đóng lúc {dateTime(detail.resolved_at)}</p>}
          {detail.resolution_code && <p className="text-sm">Lý do · {resolutions[detail.resolution_code] ?? detail.resolution_code}</p>}
          {detail.resolution_note && <p className="whitespace-pre-wrap text-sm">{detail.resolution_note}</p>}
          {permissions.can_reopen && <LoadingButton loading={pending === 'reopen'} disabled={busy} className={button}
            onClick={() => perform('reopen', () => apiClient.reopenRiskCase(detail.id), 'Đã mở lại hồ sơ và chuyển sang Cần theo dõi.')}>Mở lại hồ sơ</LoadingButton>}
        </div>}
      </section>
      {detail.evidence_redacted_reason && <p>{detail.evidence_redacted_reason}</p>}
      {permissions.can_view_sensitive_evidence && <section className="space-y-2"><h3 className="font-bold">Trích đoạn được phép xem</h3>{detail.minimal_evidence.length ? detail.minimal_evidence.map(item => <p key={item.evidence_id} className="whitespace-pre-wrap rounded-xl bg-white p-3">{item.minimal_excerpt}</p>) : <p>Chưa có trích đoạn.</p>}</section>}
      {detail.status !== 'RESOLVED' && permissions.can_assign && <form className="flex flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); perform('assign', () => apiClient.assignRiskCase(detail.id, assignee)); }}>
        <label className="grid gap-1">Điều phối viên<select className={input} disabled={!queue?.available_moderators.length} value={assignee} onChange={event => setAssignee(event.target.value)}><option value="">{queue?.available_moderators.length ? 'Chọn người phụ trách' : 'Chưa có điều phối viên hoạt động'}</option>{queue?.available_moderators.map(person => <option key={person.id} value={person.id}>{person.display_name}</option>)}</select></label>
        <LoadingButton loading={pending === 'assign'} disabled={busy || !assignee || detail.assigned_moderator?.id === assignee} className={button}>Phân công</LoadingButton>
      </form>}
      {permissions.can_update_notes && <form className="space-y-3" onSubmit={event => { event.preventDefault(); perform('notes', () => apiClient.updateRiskCase(detail.id, { moderator_note: note, ...(supportAction.trim() && { support_action: supportAction.trim() }) })); }}>
        <h3 className="font-bold">Tiến độ xem xét</h3>
        <div className="flex gap-2">
          {detail.status === 'ACKNOWLEDGED' && <LoadingButton type="button" loading={pending === 'begin'} disabled={busy} className={button} onClick={() => perform('begin', () => apiClient.updateRiskCase(detail.id, { status: 'IN_PROGRESS', moderator_note: note, ...(supportAction.trim() && { support_action: supportAction.trim() }) }))}>Bắt đầu xem xét</LoadingButton>}
          {detail.status === 'IN_PROGRESS' && <LoadingButton type="button" loading={pending === 'follow'} disabled={busy} className={button} onClick={() => perform('follow', () => apiClient.updateRiskCase(detail.id, { status: 'FOLLOW_UP', moderator_note: note, ...(supportAction.trim() && { support_action: supportAction.trim() }) }))}>Chuyển sang theo dõi</LoadingButton>}
        </div>
        <label className="grid gap-1">Ghi chú điều phối viên<textarea className={input} value={note} maxLength={4000} onChange={event => setNote(event.target.value)} /></label>
        <label className="grid gap-1">Hành động hỗ trợ<input className={input} value={supportAction} maxLength={500} onChange={event => setSupportAction(event.target.value)} /></label>
        <LoadingButton loading={pending === 'notes'} disabled={busy || (note === detail.moderator_notes && !supportAction.trim())} className={button}>Lưu cập nhật</LoadingButton>
      </form>}
      {detail.status === 'RESOLVED' && detail.moderator_notes && <section><h3 className="font-bold">Ghi chú điều phối viên</h3><p className="whitespace-pre-wrap">{detail.moderator_notes}</p></section>}
      {detail.support_actions.length > 0 && <section><h3 className="font-bold">Hành động hỗ trợ</h3><ul>{detail.support_actions.map((item, index) => <li key={`${item.recorded_at}-${index}`}>{dateTime(item.recorded_at)} · {item.action}</li>)}</ul></section>}
      <details><summary className="font-bold">Lịch sử đánh giá</summary><ul>{detail.assessment_history.map(item => <li key={item.id}>{dateTime(item.created_at)} · {item.source_type} · {priorities[item.final_route] ?? item.final_route} · {item.assessment_status}</li>)}</ul></details>
      <details open><summary className="font-bold">Lịch sử gửi thông báo</summary>
        <ul className="mt-2 space-y-3">{detail.notification_history.map(item => <li key={item.id} className="rounded-xl border border-[#DCE5D5] bg-white p-3">
          <p className="font-semibold">{item.channel} · {delivery(item.status)}</p>
          <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
            <dt>Chế độ</dt><dd>{item.delivery_mode}</dd>
            <dt>Số lần thử</dt><dd>{item.attempt_count}</dd>
            {item.provider_name && <><dt>Nhà cung cấp</dt><dd>{item.provider_name}</dd></>}
            {item.masked_recipient && <><dt>Số nhận</dt><dd>{item.masked_recipient}</dd></>}
            {item.provider_message_id && <><dt>Message SID</dt><dd className="break-all font-mono">{item.provider_message_id}</dd></>}
            {item.provider_status && <><dt>Trạng thái gốc</dt><dd>{item.provider_status}</dd></>}
            <dt>Tạo lúc</dt><dd>{dateTime(item.created_at)}</dd>
            {item.last_attempted_at && <><dt>Lần thử gần nhất</dt><dd>{dateTime(item.last_attempted_at)}</dd></>}
            {item.delivered_at && <><dt>{item.delivery_mode === 'SANDBOX' && item.channel === 'SMS' ? 'Mô phỏng lúc' : 'Đã chuyển lúc'}</dt><dd>{dateTime(item.delivered_at)}</dd></>}
            {item.last_error_code && <><dt>Mã lỗi</dt><dd className="break-all">{item.last_error_code}</dd></>}
          </dl>
        </li>)}</ul>
      </details>
      <details><summary className="font-bold">Nhật ký thao tác</summary><ul className="mt-2 space-y-2">{detail.action_timeline.map(item => {
        const code = item.details?.resolution_code;
        return <li key={item.id}>
          {dateTime(item.created_at)} · {item.actor_name} · {caseActions[item.action_type] ?? item.action_type}
          {code && <span> · {resolutions[code] ?? code}</span>}
          {item.previous_resolution_note && <p className="whitespace-pre-wrap">{item.previous_resolution_note}</p>}
        </li>;
      })}</ul></details>
    </aside>}
  </Container>;
}
