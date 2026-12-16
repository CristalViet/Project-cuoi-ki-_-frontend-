import { LoadingButton, LoadingIndicator } from './LoadingButton';
import { useAsyncAction } from '../hooks/useAsyncAction';
import React, { useEffect, useState } from 'react';
import { ConsentProfile, SafetyPlanData, TrustedContact } from '../types';
import { apiClient, DEFAULT_SAFETY_PLAN, errorMessage, type SafetyAlertStatus, type SafetyContact, type SafetyContacts } from '../services/apiClient';
interface Props {
  contacts: TrustedContact[]; consentProfile?: ConsentProfile;
  onUpdateConsent?: (next: ConsentProfile) => Promise<void> | void;
  onUpdateContact?: (id: string, patch: Partial<TrustedContact>) => Promise<void> | void;
  onDeleteContact?: (id: string) => Promise<void> | void;
  onRefreshContacts: () => Promise<void>;
  onContactReported: (id: string) => void;
  onOpenAddContact: () => void; onBack: () => void;
}
export const TrustedContactsScreen: React.FC<Props> = ({ contacts, onUpdateContact, onDeleteContact, onRefreshContacts, onContactReported, onOpenAddContact, onBack }) => {
  const [editing, setEditing] = useState<TrustedContact | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [plan, setPlan] = useState<SafetyPlanData>(DEFAULT_SAFETY_PLAN);
  const [steps, setSteps] = useState(''); const [notes, setNotes] = useState('');
  const [planLoaded, setPlanLoaded] = useState(false);
  const { pending, busy, run: withPending } = useAsyncAction();
  const [error, setError] = useState(''); const [notice, setNotice] = useState('');
  const [sharing, setSharing] = useState<Record<string, boolean>>({});
  const [safety, setSafety] = useState<SafetyContacts | null>(null);
  const [safetyError, setSafetyError] = useState('');
  const [unsafeId, setUnsafeId] = useState<string | null>(null);
  const [otpContact, setOtpContact] = useState<{ id: string; preview?: string } | null>(null);
  const [otp, setOtp] = useState('');
  const [acceptance, setAcceptance] = useState('');
  const [deliveryHistory, setDeliveryHistory] = useState<SafetyAlertStatus[] | null>(null);
  useEffect(() => {
    let active = true;
    apiClient.getSafetyPlan().then(value => { if (active) { setPlan(value); setSteps(value.internalCoping.join('\n')); setNotes(value.personalNotes || ''); setPlanLoaded(true); } }).catch(error => { if (active) setError(errorMessage(error)); });
    apiClient.getSafetyContacts().then(value => { if (active) setSafety(value); })
      .catch(error => { if (active) setSafetyError(errorMessage(error)); });
    return () => { active = false; };
  }, []);
  const run = (key: string, action: () => Promise<unknown>, success: string) => withPending(key, async () => {
    setError(''); setNotice('');
    try { await action(); setNotice(success); } catch (error) { setError(errorMessage(error)); }
  });
  const card = 'rounded-2xl border border-[#DCE5D5] bg-white p-5 space-y-3';
  const input = 'block w-full rounded-xl border border-[#DCE5D5] p-3';
  function updateSafetyContact(updated: SafetyContact) {
    setSafety(previous => previous && { ...previous, items: previous.items.map(item => item.id === updated.id ? updated : item) });
  }

  function clearSharing(id: string) {
    setSharing(previous => { const updated = { ...previous }; delete updated[id]; return updated; });
  }
  return <div className="p-5 md:p-8 max-w-4xl w-full mx-auto space-y-5 pb-24 text-[#285C3D]">
    <header className="flex flex-wrap gap-4 items-center"><button onClick={onBack}>← Quay lại</button><h1 className="text-xl font-bold">Người tin cậy & Kế hoạch an toàn</h1><button onClick={onOpenAddContact} className="rounded-xl bg-[#E7F1DF] p-3">Thêm liên hệ</button></header>
    {error && <p role="alert" className="bg-red-50 text-red-800 p-3 rounded-xl">{error}</p>}
    {notice && <p role="status" className="bg-[#E7F1DF] p-3 rounded-xl">{notice}</p>}
    {!contacts.length && <p>Chưa có liên hệ tin cậy.</p>}
    {safetyError && <p role="alert" className="text-sm text-red-700">{safetyError}</p>}
    {safety?.delivery_mode === 'SANDBOX' && <p className="text-sm">SMS thử nghiệm dùng số từ +12025550100 đến +12025550199.</p>}
    {safety?.email_alert_available && safety.email_alert_repeat_per_event && <p className="text-sm">Đang bật email theo từng lượt cảnh báo đủ điều kiện.</p>}
    {safety && <p className="text-sm">{safety.data_shared_disclosure}</p>}
    {contacts.some(contact => contact.contactType === 'email') && <LoadingButton loading={pending === 'refresh-contacts'} disabled={busy}
      onClick={() => { void run('refresh-contacts', async () => {
        await onRefreshContacts();
        setSafety(await apiClient.getSafetyContacts());
      }, 'Đã cập nhật trạng thái liên hệ.'); }}>Cập nhật trạng thái xác minh</LoadingButton>}
    {contacts.map(contact => {
      const detail = safety?.items.find(item => item.id === contact.id);
      const inactive = contact.isActive === false || contact.isSafeContact === false || (detail && (!detail.is_active || !detail.is_safe_contact));
      const sandboxVerified = detail?.phone_verification_status === 'sandbox_verified' && safety?.delivery_mode === 'SANDBOX';
      const verified = detail?.phone_verification_status === 'verified' || sandboxVerified;
      const accepted = detail?.recipient_acceptance_status === 'accepted';
      const declined = detail?.recipient_acceptance_status === 'declined';
      return <section key={contact.id} className={card}>
      <h2 className="font-bold">{contact.name}</h2><p>{contact.relationship} · {contact.phone}</p>
      <p className="text-sm">Trạng thái: {contact.verificationStatus === 'verified' ? 'Đã xác minh' : contact.verificationStatus === 'declined' ? 'Đã từ chối' : 'Chờ xác minh'}</p>
      <div className="flex flex-wrap gap-4"><button disabled={busy} onClick={() => { setEditing({ ...contact }); setError(''); }}>Sửa</button><button disabled={busy} onClick={() => setDeleting(contact.id)}>Gỡ liên hệ</button>
        {contact.contactType === 'email' && !inactive && (contact.verificationStatus === 'pending'
          || (contact.verificationStatus === 'verified' && detail?.recipient_acceptance_status === 'pending')) &&
          <LoadingButton loading={pending === `verify:${contact.id}`} disabled={busy} onClick={() => { void run(`verify:${contact.id}`, () => apiClient.requestContactVerification(contact.id), 'Đã gửi lời mời qua email.'); }}>
            {contact.verificationStatus === 'verified' ? 'Mời nhận email cảnh báo' : 'Gửi lời mời xác minh'}
          </LoadingButton>}
      </div>
      {inactive && <p className="text-sm">{(detail?.is_safe_contact ?? contact.isSafeContact) === false ? 'Đã báo cáo liên hệ không an toàn.' : 'Liên hệ đã ngừng hoạt động.'}</p>}
      {contact.contactType === 'phone' && detail && !inactive && <div className="space-y-3 border-t border-[#DCE5D5] pt-3">
        <p className="text-sm">{sandboxVerified ? 'Đã xác minh thử nghiệm.' : verified ? 'Đã xác minh số điện thoại.' : 'Chờ xác minh số điện thoại.'} {accepted ? 'Người liên hệ đã đồng ý.' : detail.recipient_acceptance_status === 'declined' ? 'Người liên hệ đã từ chối.' : 'Chưa có xác nhận đồng ý.'}</p>
        {(!verified || declined) && <LoadingButton loading={pending === `otp:${contact.id}`} disabled={busy} onClick={() => {
          void run(`otp:${contact.id}`, async () => {
            const result = await apiClient.sendPhoneOtp(contact.id);
            setOtp(''); setAcceptance('');
            setOtpContact({ id: contact.id, preview: result.sandbox_otp_preview });
          }, safety?.delivery_mode === 'SANDBOX' ? 'Đã tạo mã thử nghiệm.' : 'Nhà cung cấp SMS đã nhận yêu cầu gửi mã.');
        }}>{otpContact?.id === contact.id ? 'Gửi mã mới' : 'Gửi mã xác minh'}</LoadingButton>}
        {otpContact?.id === contact.id && <form className="space-y-2" onSubmit={event => {
          event.preventDefault();
          void run(`confirm:${contact.id}`, async () => {
            updateSafetyContact(await apiClient.confirmPhoneOtp(contact.id, otp.trim(), acceptance === 'accept'));
            setOtpContact(null); setOtp(''); setAcceptance('');
            await onRefreshContacts();
          }, 'Đã lưu kết quả xác minh.');
        }}>
          {otpContact.preview && <p className="text-sm">Mã thử nghiệm <strong>{otpContact.preview}</strong></p>}
          <label>Mã xác minh<input className={input} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={otp} onChange={event => setOtp(event.target.value)} /></label>
          <label>Phản hồi của người liên hệ<select className={input} value={acceptance} required onChange={event => setAcceptance(event.target.value)}><option value="">Chọn phản hồi</option><option value="accept">Đã đồng ý nhận cảnh báo</option><option value="decline">Đã từ chối nhận cảnh báo</option></select></label>
          <LoadingButton loading={pending === `confirm:${contact.id}`} disabled={busy} className="rounded-xl bg-[#E7F1DF] p-2">Xác nhận mã</LoadingButton>
        </form>}
        <label className="flex gap-3"><input type="checkbox" role="switch" checked={detail.consent_auto_alert}
          disabled={busy || (!detail.consent_auto_alert && (!verified || !accepted || !safety?.global_auto_alert_consent))}
          onChange={event => { const enabled = event.target.checked; void run(`auto:${contact.id}`, async () => {
            updateSafetyContact(await apiClient.setContactAutoAlert(contact.id, enabled));
          }, 'Đã cập nhật quyền SMS của liên hệ.'); }} />Cho phép cảnh báo SMS tự động cho liên hệ này</label>
        {!safety?.global_auto_alert_consent && <p className="text-sm">Bạn có thể bật quyền cảnh báo SMS tự động trong Cài đặt.</p>}
        {detail.effective_auto_alert && <p className="text-sm">Đã cấp quyền SMS cho liên hệ này.</p>}
      </div>}
      {contact.contactType === 'email' && detail && !inactive && <div className="space-y-2 border-t border-[#DCE5D5] pt-3">
        <label className="flex gap-3"><input type="checkbox" role="switch" checked={Boolean(detail.consent_auto_email_alert)}
          disabled={busy || (!detail.consent_auto_email_alert && (!accepted || !safety?.global_auto_email_alert_consent || !safety?.email_alert_available))}
          onChange={event => { const enabled = event.target.checked; void run(`auto-email:${contact.id}`, async () => {
            updateSafetyContact(await apiClient.setContactEmailAlert(contact.id, enabled));
          }, 'Đã cập nhật quyền email của liên hệ.'); }} />Cho phép gửi email cảnh báo khẩn cấp cho liên hệ này</label>
        {!accepted && <p className="text-sm">Người liên hệ cần chọn đồng ý nhận email cảnh báo trong thư mời.</p>}
        {!safety?.global_auto_email_alert_consent && <p className="text-sm">Bật quyền gửi email cảnh báo trong Cài đặt.</p>}
        {!safety?.email_alert_available && <p className="text-sm">Kênh email cảnh báo chưa được bật trên máy chủ.</p>}
      </div>}
      <label className="flex gap-3"><input type="checkbox" disabled={busy || inactive || contact.status !== 'confirmed'} checked={!inactive && (sharing[contact.id] ?? Boolean(contact.alertSharingEnabled))} onChange={event => { const enabled = event.target.checked; void run(`sharing:${contact.id}`, async () => { await apiClient.setContactSharing(contact.id, enabled); setSharing(previous => ({ ...previous, [contact.id]: enabled })); }, 'Đã cập nhật quyền chia sẻ cảnh báo.'); }} />Cho phép nhận cảnh báo sau khi người hỗ trợ xem xét{pending === `sharing:${contact.id}` && <LoadingIndicator label="Đang lưu…" />}</label>
      {detail && !inactive && (unsafeId === contact.id ? <div className="flex flex-wrap gap-3">
        <p>Dừng gửi cảnh báo cho liên hệ này?</p><LoadingButton loading={pending === `unsafe:${contact.id}`} disabled={busy} onClick={() => {
          void run(`unsafe:${contact.id}`, async () => {
            updateSafetyContact(await apiClient.reportUnsafeContact(contact.id));
            onContactReported(contact.id);
            setUnsafeId(null);
          }, 'Đã báo cáo liên hệ không an toàn.');
        }}>Xác nhận báo cáo</LoadingButton><button disabled={busy} onClick={() => setUnsafeId(null)}>Hủy</button>
      </div> : <button className="text-sm text-red-700 underline" disabled={busy} onClick={() => setUnsafeId(contact.id)}>Báo cáo liên hệ không an toàn</button>)}
      {deleting === contact.id && <div className="flex gap-4"><span>Gỡ liên hệ này?</span><LoadingButton loading={pending === `delete:${contact.id}`} disabled={busy} onClick={() => { void run(`delete:${contact.id}`, async () => { await onDeleteContact?.(contact.id); setDeleting(null); }, 'Đã gỡ liên hệ.'); }}>Xác nhận gỡ</LoadingButton><button disabled={busy} onClick={() => setDeleting(null)}>Hủy</button></div>}
    </section>;
    })}
    {editing && <form className={card} onSubmit={event => { event.preventDefault(); void run('edit-contact', async () => {
      await onUpdateContact?.(editing.id, editing);
      clearSharing(editing.id);
      setOtpContact(null);
      setEditing(null);
      if (safety) setSafety(await apiClient.getSafetyContacts());
    }, 'Đã cập nhật liên hệ.'); }}>
      <h2 className="font-bold">Sửa liên hệ</h2><label>Họ tên<input className={input} required value={editing.name} onChange={event => setEditing({ ...editing, name: event.target.value })} /></label>
      <label>Mối quan hệ<input className={input} required value={editing.relationship} onChange={event => setEditing({ ...editing, relationship: event.target.value })} /></label>
      <label>{editing.contactType === 'email' ? 'Email' : 'Số điện thoại'}<input className={input} type={editing.contactType === 'email' ? 'email' : 'tel'} required value={editing.phone} onChange={event => setEditing({ ...editing, phone: event.target.value })} /></label>
      <p className="text-sm">Đổi địa chỉ liên hệ sẽ yêu cầu xác minh lại và thu hồi quyền chia sẻ cũ.</p>
      <LoadingButton loading={pending === 'edit-contact'} disabled={busy} className="rounded-xl bg-[#E7F1DF] p-3">Lưu thay đổi</LoadingButton><button disabled={busy} type="button" className="ml-4" onClick={() => setEditing(null)}>Hủy</button>
    </form>}
    <section className={card}>
      <h2 className="font-bold">Trạng thái cảnh báo gần đây</h2>
      <LoadingButton loading={pending === 'deliveries'} disabled={busy} onClick={() => {
        void run('deliveries', async () => setDeliveryHistory(await apiClient.getTrustedContactAlertStatuses()), '');
      }}>{deliveryHistory ? 'Làm mới trạng thái' : 'Xem trạng thái cảnh báo'}</LoadingButton>
      {deliveryHistory?.length === 0 && <p>Chưa có cảnh báo nào.</p>}
      {deliveryHistory && deliveryHistory.length > 0 && <ul className="space-y-2">
        {deliveryHistory.map(item => <li key={item.id}>
          <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString('vi-VN')}</time> · {item.channel === 'EMAIL' ? 'Email' : 'SMS'} · {formatDelivery(item)}
        </li>)}
      </ul>}
    </section>
    <form className={card} onSubmit={event => { event.preventDefault(); void run('plan', async () => { setPlan(await apiClient.saveSafetyPlan({ ...plan, internalCoping: steps.split('\n').map(value => value.trim()).filter(Boolean), personalNotes: notes })); }, 'Đã lưu kế hoạch an toàn.'); }}>
      <h2 className="font-bold">Kế hoạch an toàn cá nhân</h2><label>Các bước tự hỗ trợ (mỗi dòng một bước, tối đa 20 bước)<textarea className={input} rows={5} value={steps} onChange={event => setSteps(event.target.value)} /></label>
      <label>Ghi chú riêng<textarea className={input} maxLength={5000} rows={4} value={notes} onChange={event => setNotes(event.target.value)} /></label>
      <LoadingButton loading={pending === 'plan'} disabled={busy || !planLoaded} className="rounded-xl bg-[#1F5C43] text-white p-3 disabled:opacity-40">Lưu kế hoạch</LoadingButton>
    </form>
  </div>;
};

function formatDelivery(item: SafetyAlertStatus) {
  switch (item.status) {
    case 'SENT_SANDBOX': return 'Đã mô phỏng SMS';
    case 'PROVIDER_ACCEPTED': return item.channel === 'EMAIL' ? 'Máy chủ email đã nhận thư' : 'Nhà cung cấp đã nhận yêu cầu gửi';
    case 'SENT': return 'Nhà mạng đã nhận SMS để chuyển tiếp';
    case 'DELIVERED': return 'Nhà cung cấp báo SMS đã được chuyển tới';
    case 'PENDING':
    case 'DISPATCHING': return 'Đang xử lý';
    case 'RETRY_PENDING': return 'Chờ gửi lại';
    case 'SUPPRESSED': return 'Đã dừng gửi';
    case 'FAILED':
    case 'UNDELIVERED':
    case 'DEAD_LETTER': return 'Gửi thất bại';
    default: return 'Chưa xác định kết quả gửi';
  }
}
