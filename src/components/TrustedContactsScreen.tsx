import { LoadingButton, LoadingIndicator } from './LoadingButton';
import { useAsyncAction } from '../hooks/useAsyncAction';
import React, { useEffect, useState } from 'react';
import { ConsentProfile, SafetyPlanData, TrustedContact } from '../types';
import { apiClient, DEFAULT_SAFETY_PLAN, errorMessage } from '../services/apiClient';
interface Props {
  contacts: TrustedContact[]; consentProfile?: ConsentProfile;
  onUpdateConsent?: (next: ConsentProfile) => Promise<void> | void;
  onUpdateContact?: (id: string, patch: Partial<TrustedContact>) => Promise<void> | void;
  onDeleteContact?: (id: string) => Promise<void> | void;
  onOpenAddContact: () => void; onBack: () => void;
}
export const TrustedContactsScreen: React.FC<Props> = ({ contacts, onUpdateContact, onDeleteContact, onOpenAddContact, onBack }) => {
  const [editing, setEditing] = useState<TrustedContact | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [plan, setPlan] = useState<SafetyPlanData>(DEFAULT_SAFETY_PLAN);
  const [steps, setSteps] = useState(''); const [notes, setNotes] = useState('');
  const [planLoaded, setPlanLoaded] = useState(false);
  const { pending, busy, run: withPending } = useAsyncAction();
  const [error, setError] = useState(''); const [notice, setNotice] = useState('');
  const [sharing, setSharing] = useState<Record<string, boolean>>({});
  useEffect(() => {
    let active = true;
    apiClient.getSafetyPlan().then(value => { if (active) { setPlan(value); setSteps(value.internalCoping.join('\n')); setNotes(value.personalNotes || ''); setPlanLoaded(true); } }).catch(error => { if (active) setError(errorMessage(error)); });
    return () => { active = false; };
  }, []);
  const run = (key: string, action: () => Promise<unknown>, success: string) => withPending(key, async () => {
    setError(''); setNotice('');
    try { await action(); setNotice(success); } catch (error) { setError(errorMessage(error)); }
  });
  const card = 'rounded-2xl border border-[#DCE5D5] bg-white p-5 space-y-3';
  const input = 'block w-full rounded-xl border border-[#DCE5D5] p-3';
  return <div className="p-5 md:p-8 max-w-4xl w-full mx-auto space-y-5 pb-24 text-[#285C3D]">
    <header className="flex flex-wrap gap-4 items-center"><button onClick={onBack}>← Quay lại</button><h1 className="text-xl font-bold">Người tin cậy & Kế hoạch an toàn</h1><button onClick={onOpenAddContact} className="rounded-xl bg-[#E7F1DF] p-3">Thêm liên hệ</button></header>
    {error && <p role="alert" className="bg-red-50 text-red-800 p-3 rounded-xl">{error}</p>}
    {notice && <p role="status" className="bg-[#E7F1DF] p-3 rounded-xl">{notice}</p>}
    {!contacts.length && <p>Chưa có liên hệ tin cậy.</p>}
    {contacts.map(contact => <section key={contact.id} className={card}>
      <h2 className="font-bold">{contact.name}</h2><p>{contact.relationship} · {contact.phone}</p>
      <p className="text-sm">Trạng thái: {contact.verificationStatus === 'verified' ? 'Đã xác minh' : contact.verificationStatus === 'declined' ? 'Đã từ chối' : 'Chờ xác minh'}</p>
      <div className="flex flex-wrap gap-4"><button disabled={busy} onClick={() => { setEditing({ ...contact }); setError(''); }}>Sửa</button><button disabled={busy} onClick={() => setDeleting(contact.id)}>Gỡ liên hệ</button>
        {contact.verificationStatus === 'pending' && contact.contactType === 'email' && <LoadingButton loading={pending === `verify:${contact.id}`} disabled={busy} onClick={() => { void run(`verify:${contact.id}`, () => apiClient.requestContactVerification(contact.id), 'Đã gửi lời mời xác minh qua email.'); }}>Gửi lời mời xác minh</LoadingButton>}
      </div>
      {contact.contactType === 'phone' && contact.status === 'pending' && <p className="text-sm">Xác minh qua số điện thoại chưa được hỗ trợ.</p>}
      <label className="flex gap-3"><input type="checkbox" disabled={busy || contact.status !== 'confirmed'} checked={sharing[contact.id] ?? Boolean(contact.alertSharingEnabled)} onChange={event => { const enabled = event.target.checked; void run(`sharing:${contact.id}`, async () => { await apiClient.setContactSharing(contact.id, enabled); setSharing(previous => ({ ...previous, [contact.id]: enabled })); }, 'Đã cập nhật quyền chia sẻ cảnh báo.'); }} />Cho phép nhận cảnh báo sau khi người hỗ trợ xem xét{pending === `sharing:${contact.id}` && <LoadingIndicator label="Đang lưu…" />}</label>
      {deleting === contact.id && <div className="flex gap-4"><span>Gỡ liên hệ này?</span><LoadingButton loading={pending === `delete:${contact.id}`} disabled={busy} onClick={() => { void run(`delete:${contact.id}`, async () => { await onDeleteContact?.(contact.id); setDeleting(null); }, 'Đã gỡ liên hệ.'); }}>Xác nhận gỡ</LoadingButton><button disabled={busy} onClick={() => setDeleting(null)}>Hủy</button></div>}
    </section>)}
    {editing && <form className={card} onSubmit={event => { event.preventDefault(); void run('edit-contact', async () => { await onUpdateContact?.(editing.id, editing); setEditing(null); }, 'Đã cập nhật liên hệ.'); }}>
      <h2 className="font-bold">Sửa liên hệ</h2><label>Họ tên<input className={input} required value={editing.name} onChange={event => setEditing({ ...editing, name: event.target.value })} /></label>
      <label>Mối quan hệ<input className={input} required value={editing.relationship} onChange={event => setEditing({ ...editing, relationship: event.target.value })} /></label>
      <label>{editing.contactType === 'email' ? 'Email' : 'Số điện thoại'}<input className={input} type={editing.contactType === 'email' ? 'email' : 'tel'} required value={editing.phone} onChange={event => setEditing({ ...editing, phone: event.target.value })} /></label>
      <p className="text-sm">Đổi địa chỉ liên hệ sẽ yêu cầu xác minh lại và thu hồi quyền chia sẻ cũ.</p>
      <LoadingButton loading={pending === 'edit-contact'} disabled={busy} className="rounded-xl bg-[#E7F1DF] p-3">Lưu thay đổi</LoadingButton><button disabled={busy} type="button" className="ml-4" onClick={() => setEditing(null)}>Hủy</button>
    </form>}
    <form className={card} onSubmit={event => { event.preventDefault(); void run('plan', async () => { setPlan(await apiClient.saveSafetyPlan({ ...plan, internalCoping: steps.split('\n').map(value => value.trim()).filter(Boolean), personalNotes: notes })); }, 'Đã lưu kế hoạch an toàn.'); }}>
      <h2 className="font-bold">Kế hoạch an toàn cá nhân</h2><label>Các bước tự hỗ trợ (mỗi dòng một bước, tối đa 20 bước)<textarea className={input} rows={5} value={steps} onChange={event => setSteps(event.target.value)} /></label>
      <label>Ghi chú riêng<textarea className={input} maxLength={5000} rows={4} value={notes} onChange={event => setNotes(event.target.value)} /></label>
      <LoadingButton loading={pending === 'plan'} disabled={busy || !planLoaded} className="rounded-xl bg-[#1F5C43] text-white p-3 disabled:opacity-40">Lưu kế hoạch</LoadingButton>
    </form>
  </div>;
};
