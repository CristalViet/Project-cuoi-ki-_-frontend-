import { LoadingButton } from './LoadingButton';
import { useAsyncAction } from '../hooks/useAsyncAction';
import React, { useState } from 'react';
import { apiClient, AuthSession, errorMessage } from '../services/apiClient';

export function AuthScreen({ onAuthenticated }: { onAuthenticated: (session: AuthSession) => void }) {
  const params = new URLSearchParams(window.location.search);
  const [mode, setMode] = useState<'login' | 'register' | 'reset' | 'confirm'>(params.has('uid') && params.has('token') ? 'confirm' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const { busy, run: withPending } = useAsyncAction();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy) return;
    await withPending(mode, async () => {
    setError(''); setNotice('');
    try {
      if (mode === 'reset') setNotice((await apiClient.requestPasswordReset(email)).message);
      else if (mode === 'confirm') {
        await apiClient.confirmPasswordReset(params.get('uid')!, params.get('token')!, password);
        window.history.replaceState({}, '', window.location.pathname);
        setMode('login'); setPassword(''); setNotice('Đã đổi mật khẩu. Bạn có thể đăng nhập.');
      } else onAuthenticated(mode === 'register' ? await apiClient.register(email, password, name) : await apiClient.login(email, password));
    } catch (error) { setError(errorMessage(error)); }
    });
  };
  const inputClass = 'w-full rounded-xl border border-[#DCE5D5] bg-white p-3 text-sm';
  return <main className="min-h-screen bg-[#FAF7EE] flex items-center justify-center p-5 text-[#285C3D]">
    <form onSubmit={submit} className="w-full max-w-md rounded-3xl border border-[#DCE5D5] bg-white p-7 space-y-5 shadow-sm">
      <div><p className="text-sm font-bold">MindCare</p><h1 className="text-2xl font-bold mt-2">{mode === 'register' ? 'Tạo tài khoản' : mode === 'reset' ? 'Khôi phục mật khẩu' : mode === 'confirm' ? 'Đặt mật khẩu mới' : 'Đăng nhập'}</h1></div>
      {mode === 'register' && <label className="block text-sm">Tên hiển thị<input className={inputClass} autoComplete="name" required maxLength={255} value={name} onChange={event => setName(event.target.value)} /></label>}
      {mode !== 'confirm' && <label className="block text-sm">Email<input className={inputClass} type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} /></label>}
      {mode !== 'reset' && <label className="block text-sm">Mật khẩu<input className={inputClass} type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'login' ? 1 : 8} value={password} onChange={event => setPassword(event.target.value)} /></label>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="text-sm">{notice}</p>}
      <LoadingButton loading={busy} disabled={busy} className="w-full rounded-xl bg-[#1F5C43] text-white p-3 font-semibold disabled:opacity-50">{mode === 'reset' ? 'Gửi hướng dẫn' : mode === 'confirm' ? 'Lưu mật khẩu' : mode === 'register' ? 'Đăng ký' : 'Đăng nhập'}</LoadingButton>
      <div className="flex flex-wrap gap-4 text-sm">
        <button type="button" disabled={busy} onClick={() => { setMode(mode === 'register' ? 'login' : 'register'); setError(''); setNotice(''); }}>{mode === 'register' ? 'Đã có tài khoản' : 'Tạo tài khoản'}</button>
        <button type="button" disabled={busy} onClick={() => { setMode(mode === 'reset' || mode === 'confirm' ? 'login' : 'reset'); setError(''); setNotice(''); }}>{mode === 'reset' || mode === 'confirm' ? 'Quay lại đăng nhập' : 'Quên mật khẩu?'}</button>
      </div>
    </form>
  </main>;
}

export function ContactInvitationScreen() {
  const token = new URLSearchParams(window.location.search).get('token') || '';
  const { pending, busy, run: withPending } = useAsyncAction(); const [result, setResult] = useState(''); const [error, setError] = useState('');
  const [acceptEmailAlerts, setAcceptEmailAlerts] = useState(false);
  const respond = async (accept: boolean) => {
    await withPending(accept ? 'accept' : 'decline', async () => {
    setError('');
    try {
      if (accept) await apiClient.acceptContactInvitation(token, acceptEmailAlerts);
      else await apiClient.declineContactInvitation(token);
      setResult(accept ? (acceptEmailAlerts ? 'Đã đồng ý làm người liên hệ và nhận email cảnh báo.' : 'Đã xác nhận lời mời liên hệ.') : 'Đã từ chối lời mời liên hệ.');
    }
    catch (error) { setError(errorMessage(error)); }
    });
  };
  return <main className="min-h-screen bg-[#FAF7EE] p-6 flex items-center justify-center text-[#285C3D]"><section className="max-w-md w-full bg-white rounded-3xl p-6 space-y-5 border">
    <h1 className="font-bold text-xl">Lời mời làm người liên hệ tin cậy</h1><p>Xác nhận nếu bạn đồng ý làm người liên hệ của người đã gửi lời mời này.</p>
    {token && !result && <label className="flex items-start gap-2"><input type="checkbox" checked={acceptEmailAlerts} disabled={busy} onChange={event => setAcceptEmailAlerts(event.target.checked)} />Tôi đồng ý nhận email hỏi thăm khi MindCare phát hiện người đã mời tôi có thể cần hỗ trợ khẩn cấp.</label>}
    {!token && <p role="alert">Liên kết thiếu mã xác minh.</p>}{error && <p role="alert" className="text-red-700">{error}</p>}{result ? <p role="status">{result}</p> : <div className="flex gap-4"><LoadingButton loading={pending === 'accept'} disabled={busy || !token} onClick={() => { void respond(true); }}>Đồng ý</LoadingButton><LoadingButton loading={pending === 'decline'} disabled={busy || !token} onClick={() => { void respond(false); }}>Từ chối</LoadingButton></div>}
    <a className="block underline" href="/app/">Mở MindCare</a>
  </section></main>;
}
