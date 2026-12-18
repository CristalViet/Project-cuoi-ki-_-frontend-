import { LoadingButton, LoadingIndicator } from './LoadingButton';
import { useAsyncAction } from '../hooks/useAsyncAction';
import React, { useEffect, useState } from 'react';
import { CheckIn, ConsentProfile, HealthStatusDTO, JournalEntry, RiskSnapshot } from '../types';
import { apiClient, DEFAULT_CONSENT_PROFILE, errorMessage, Preferences, safetyConsentLabels, type SafetyConsent, type SafetyConsentKey, SessionUser } from '../services/apiClient';

interface SettingsScreenProps {
  checkIns: CheckIn[]; journals: JournalEntry[]; consentProfile?: ConsentProfile; riskSnapshot?: RiskSnapshot;
  healthStatus?: HealthStatusDTO | null; onHealthStatusUpdate?: (status: HealthStatusDTO) => void;
  onUpdateConsent?: (next: ConsentProfile) => Promise<void> | void;
  onJournalConsentChange?: (enabled: boolean) => void;
  onOpenCounselorTriage?: () => void; onOpenCrisisSafeMode?: () => void; onBack: () => void;
  onOpenCallPoc?: () => void;
  user: SessionUser; onSignedOut: () => void;
}
export const SettingsScreen: React.FC<SettingsScreenProps> = ({ user, onSignedOut, consentProfile = DEFAULT_CONSENT_PROFILE, onUpdateConsent, onJournalConsentChange, onBack, onOpenCrisisSafeMode, onOpenCallPoc }) => {
  const [profile, setProfile] = useState(user);
  const [name, setName] = useState(user.display_name);
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [loadingPreferences, setLoadingPreferences] = useState(true);
  const { pending, busy, run: withPending } = useAsyncAction();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [safetyConsent, setSafetyConsent] = useState<SafetyConsent | null>(null);
  const [safetyError, setSafetyError] = useState('');
  useEffect(() => {
    let active = true;
    Promise.all([apiClient.getProfile(), apiClient.getPreferences()]).then(([p, preferences]) => {
      if (active) { setProfile(p); setName(p.display_name); setPrefs(preferences); }
    }).catch(error => { if (active) setError(errorMessage(error)); }).finally(() => { if (active) setLoadingPreferences(false); });
    apiClient.getSafetyConsents().then(value => { if (active) setSafetyConsent(value); })
      .catch(error => { if (active) setSafetyError(errorMessage(error)); });
    return () => { active = false; };
  }, []);
  const run = (key: string, action: () => Promise<unknown>, success: string) => withPending(key, async () => {
    setError(''); setMessage('');
    try { await action(); setMessage(success); } catch (error) { setError(errorMessage(error)); }
  });
  const card = 'rounded-2xl border border-[#DCE5D5] bg-white p-5 space-y-4';
  const input = 'block w-full rounded-xl border border-[#DCE5D5] p-3 mt-1';
  const consentFields = [
    ['allowAiCheckinPersonalize', 'Cho phép phân tích check-in'],
    ['allowAiChat', 'Cho phép phân tích hội thoại'],
    ['allowChatContext', 'Cho phép sử dụng ngữ cảnh để cá nhân hóa trò chuyện'],
  ] as const;
  return <div className="p-5 md:p-8 max-w-4xl w-full mx-auto space-y-5 pb-24 text-[#285C3D]">
    <header className="flex gap-4 items-center"><button onClick={onBack}>← Quay lại</button><h1 className="text-xl font-bold">Cài đặt & Quyền riêng tư</h1></header>
    {onOpenCallPoc && (
      <button type="button" className="rounded-xl bg-surface-mint px-4 py-2 font-medium" onClick={onOpenCallPoc}>
        Thử nghiệm cuộc gọi
      </button>
    )}
    {error && <p role="alert" className="bg-red-50 text-red-800 p-3 rounded-xl">{error}</p>}
    {message && <p role="status" className="bg-[#E7F1DF] p-3 rounded-xl">{message}</p>}
    <form className={card} onSubmit={event => { event.preventDefault(); void run('profile', async () => { setProfile(await apiClient.updateProfile({ display_name: name })); }, 'Đã lưu tên hiển thị.'); }}>
      <div className="flex items-center justify-between gap-3"><h2 className="font-bold">Tài khoản</h2><LoadingButton loading={pending === 'logout'} type="button" className="text-sm font-semibold underline underline-offset-2" disabled={busy} onClick={() => { void run('logout', async () => { await apiClient.logout().catch(() => undefined); onSignedOut(); }, ''); }}>Đăng xuất</LoadingButton></div><p>{profile.email}</p><p>Vai trò: {profile.role}</p>
      <label className="block">Tên hiển thị<input className={input} required maxLength={255} value={name} onChange={event => setName(event.target.value)} /></label>
      <LoadingButton loading={pending === 'profile'} disabled={busy} className="rounded-xl bg-[#1F5C43] text-white p-3">Lưu hồ sơ</LoadingButton>
    </form>
    <section className={card}><h2 className="font-bold">Quyền sử dụng dữ liệu</h2><p className="text-sm">Các quyền này áp dụng cho toàn bộ loại dữ liệu. Bạn có thể thu hồi bất cứ lúc nào.</p>
      {consentFields.map(([field, label]) => <label className="flex gap-3 items-start" key={field}><input type="checkbox" disabled={busy} checked={Boolean(consentProfile[field])} onChange={event => { void run(field, async () => { await onUpdateConsent?.({ ...consentProfile, [field]: event.target.checked }); }, 'Đã cập nhật quyền sử dụng dữ liệu.'); }} />{label}{pending === field && <LoadingIndicator label="Đang cập nhật…" />}</label>)}
    </section>
    <section className={card}>
      <h2 className="font-bold">Quyền an toàn và hỗ trợ</h2>
      {safetyError && <p role="alert" className="text-red-700">{safetyError}</p>}
      {safetyConsent ? <>
        {Object.entries(safetyConsentLabels).map(([key, label]) => {
          const field = key as SafetyConsentKey;
          return <label key={field} className="flex items-start gap-3">
            <input type="checkbox" role="switch" disabled={busy} checked={safetyConsent.flat[field]} onChange={event => {
              const enabled = event.target.checked;
              void run(field, async () => {
                const updated = await apiClient.updateSafetyConsent(field, enabled);
                setSafetyConsent(updated);
                if (field === 'ai_journal_personalization') onJournalConsentChange?.(updated.flat[field]);
              }, 'Đã cập nhật quyền an toàn.');
            }} />{label}{pending === field && <LoadingIndicator label="Đang cập nhật…" />}
          </label>;
        })}
        <p className="text-sm">{safetyConsent.data_shared_disclosure}</p>
      </> : !safetyError && <LoadingIndicator label="Đang tải quyền an toàn…" />}
    </section>
    <form className={card} onSubmit={event => { event.preventDefault(); if (prefs) void run('preferences', async () => { setPrefs(await apiClient.updatePreferences({ reminder_enabled: prefs.reminder_enabled, reminder_time: prefs.reminder_time })); }, 'Đã lưu tùy chọn nhắc nhở.'); }}>
      <h2 className="font-bold">Tùy chọn nhắc nhở</h2>
      <p className="text-sm">Máy chủ lưu tùy chọn; chức năng gửi thông báo theo lịch chưa được triển khai.</p>
      {prefs ? <><label className="flex gap-3"><input type="checkbox" checked={prefs.reminder_enabled} onChange={event => setPrefs({ ...prefs, reminder_enabled: event.target.checked })} />Bật tùy chọn nhắc hằng ngày</label>
        <label>Giờ nhắc<input type="time" className={input} required={prefs.reminder_enabled} value={prefs.reminder_time || ''} onChange={event => setPrefs({ ...prefs, reminder_time: event.target.value || null })} /></label>
        <p className="text-sm">Múi giờ: {prefs.timezone}</p><LoadingButton loading={pending === 'preferences'} disabled={busy} className="rounded-xl bg-[#E7F1DF] p-3">Lưu tùy chọn</LoadingButton></> : loadingPreferences ? <LoadingIndicator label="Đang tải tùy chọn…" /> : <p>Chưa tải được tùy chọn.</p>}
    </form>
    <section className={card}><h2 className="font-bold">Dữ liệu cá nhân</h2>
      <LoadingButton loading={pending === 'export'} disabled={busy} className="rounded-xl bg-[#E7F1DF] p-3" onClick={() => { void run('export', async () => {
        const blob = await apiClient.exportData(); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'mindcare-export.json'; a.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }, 'Đã tải bản xuất dữ liệu từ máy chủ.'); }}>Xuất dữ liệu từ máy chủ</LoadingButton>
      <button className="block text-red-700" onClick={() => setDeleting(value => !value)}>Xóa tài khoản và dữ liệu</button>
      {deleting && <form className="space-y-3" onSubmit={event => { event.preventDefault(); void run('delete-account', async () => { await apiClient.deleteAccount(password); onSignedOut(); }, ''); }}>
        <p>Thao tác này xóa tài khoản và dữ liệu trên máy chủ. Nhập mật khẩu và DELETE_MY_ACCOUNT để xác nhận.</p>
        <input aria-label="Mật khẩu xác nhận xóa" type="password" autoComplete="current-password" required className={input} value={password} onChange={event => setPassword(event.target.value)} />
        <input aria-label="Nội dung xác nhận xóa" className={input} value={confirmation} onChange={event => setConfirmation(event.target.value)} />
        <LoadingButton loading={pending === 'delete-account'} disabled={busy || confirmation !== 'DELETE_MY_ACCOUNT'} className="rounded-xl bg-red-700 text-white p-3 disabled:opacity-40">Xóa vĩnh viễn</LoadingButton>
      </form>}
    </section>
    <section className={card}><h2 className="font-bold">Hỗ trợ</h2><button onClick={onOpenCrisisSafeMode}>Mở kế hoạch an toàn & yêu cầu hỗ trợ</button></section>
  </div>;
};
