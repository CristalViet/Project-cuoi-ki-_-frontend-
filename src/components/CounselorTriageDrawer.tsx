import { LoadingButton, LoadingIndicator } from './LoadingButton';
import { useAsyncAction } from '../hooks/useAsyncAction';
import { CommunityModerationPanel } from './CommunityModerationPanel';
import React, { useEffect, useState } from 'react';
import { apiClient, errorMessage, MainAlert, SessionUser } from '../services/apiClient';
interface Props { isOpen: boolean; onClose: () => void; user: SessionUser }
export const CounselorTriageDrawer: React.FC<Props> = ({ isOpen, onClose, user }) => {
  if (!isOpen) return null;
  return <div role="dialog" aria-modal="true" aria-label="Xem xét yêu cầu hỗ trợ" className="ui-overlay fixed inset-0 z-[80] bg-[#173E30]/45 flex justify-center items-center p-4">
    <section className="ui-dialog bg-[#FAF7EE] rounded-3xl p-6 max-w-3xl w-full max-h-[90vh] overflow-auto space-y-5 text-[#285C3D]">
      <header className="flex justify-between"><h1 className="text-xl font-bold">Yêu cầu hỗ trợ</h1><button onClick={onClose} aria-label="Đóng danh sách hỗ trợ">✕</button></header>
      {user.role === 'user' ? <p>Chức năng này dành cho tài khoản hỗ trợ hoặc quản trị viên.</p> : <>
        <SupportRequestsPanel role={user.role} />
        <CommunityModerationPanel />
      </>}
    </section>
  </div>;
};

export function SupportRequestsPanel({ role }: { role: SessionUser['role'] }) {
  const [alerts, setAlerts] = useState<MainAlert[]>([]); const [supportUsers, setSupportUsers] = useState<SessionUser[]>([]);
  const [selected, setSelected] = useState<MainAlert | null>(null); const [reviewer, setReviewer] = useState('');
  const [reason, setReason] = useState(''); const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [busy, setBusy] = useState(false);
  const action = useAsyncAction();
  const pending = action.pending;
  const locked = busy || action.busy;
  const refresh = async () => {
    setAlerts(await apiClient.getReviewAlerts(role));
    if (role === 'admin') setSupportUsers(await apiClient.getSupportUsers());
  };
  useEffect(() => {
    let active = true; setBusy(true);
    Promise.all([apiClient.getReviewAlerts(role), role === 'admin' ? apiClient.getSupportUsers() : Promise.resolve([])]).then(([items, reviewers]) => { if (active) { setAlerts(items); setSupportUsers(reviewers); } }).catch(error => { if (active) setError(errorMessage(error)); }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [role]);
  const run = (key: string, operation: () => Promise<unknown>) => action.run(key, async () => {
    setError(''); setNotice('');
    try { await operation(); await refresh(); setSelected(null); setReason(''); setNotice('Đã cập nhật yêu cầu.'); } catch (error) { setError(errorMessage(error)); }
  });
  return <div className="space-y-4">
        {error && <p role="alert" className="text-red-700">{error}</p>}{notice && <p role="status">{notice}</p>}
        {busy && <LoadingIndicator label="Đang tải yêu cầu…" />}{!busy && !error && !alerts.length && <p>Chưa có yêu cầu trong danh sách.</p>}
        {alerts.map(alert => <article key={alert.id} className="space-y-3 rounded-xl border border-[#DCE5D5] bg-white p-4"><p>{alert.id}</p><p>{alert.severity} · {alert.status}</p>
          {role === 'support' ? <LoadingButton loading={pending === `detail:${alert.id}`} disabled={locked} onClick={() => { void action.run(`detail:${alert.id}`, async () => { setError(''); try { setSelected(await apiClient.getReviewDetail(alert.id)); } catch (error) { setError(errorMessage(error)); } }); }}>Xem chi tiết</LoadingButton> : alert.assigned ? <p>Đã phân công</p> : <button disabled={locked} className="font-semibold underline" onClick={() => { setSelected(alert); setReviewer(''); }}>Phân công người hỗ trợ</button>}
        </article>)}
        {selected && <section className="border rounded-xl p-4 space-y-3"><h2 className="font-bold">{selected.id}</h2><p className="whitespace-pre-wrap">{selected.reason}</p>
          {role === 'admin' ? <><select aria-label="Người hỗ trợ" className="border rounded-xl p-3 w-full" value={reviewer} disabled={locked || !supportUsers.length} onChange={event => setReviewer(event.target.value)}><option value="">{supportUsers.length ? 'Chọn người hỗ trợ' : 'Chưa có tài khoản hỗ trợ đang hoạt động'}</option>{supportUsers.map(person => <option key={person.id} value={person.id}>{person.display_name}</option>)}</select><LoadingButton loading={pending === 'assign'} disabled={locked || !reviewer} onClick={() => { void run('assign', () => apiClient.assignAlert(selected.id, reviewer)); }}>Xác nhận phân công</LoadingButton></> : selected.status === 'pending_review' && <>
            <label>Lý do xem xét<textarea required maxLength={1000} className="block w-full border p-3 rounded-xl" value={reason} onChange={event => setReason(event.target.value)} /></label>
            <p className="text-sm">Chấp thuận có thể đưa cảnh báo vào hàng đợi gửi tới liên hệ đã xác minh và được cấp quyền.</p>
            <div className="flex gap-5">{(['approve', 'reject'] as const).map(decision => <LoadingButton loading={pending === decision} disabled={locked || !reason.trim()} key={decision} onClick={() => { void run(decision, () => apiClient.reviewAlert(selected.id, decision, reason)); }}>{decision === 'approve' ? 'Chấp thuận' : 'Từ chối'}</LoadingButton>)}</div>
          </>}
        </section>}
  </div>;
}
