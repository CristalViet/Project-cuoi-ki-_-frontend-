import { LoadingButton } from './LoadingButton';
import { useAsyncAction } from '../hooks/useAsyncAction';
import React, { useState } from 'react';
import { TrustedContact } from '../types';
import { errorMessage } from '../services/apiClient';
interface Props { onSaveContact: (contact: TrustedContact) => Promise<void> | void; onBack: () => void }
export const AddContactScreen: React.FC<Props> = ({ onSaveContact, onBack }) => {
  const [name, setName] = useState(''); const [relationship, setRelationship] = useState('Bạn thân');
  const [kind, setKind] = useState<'phone' | 'email'>('email'); const [value, setValue] = useState('');
  const { busy, run: withPending } = useAsyncAction(); const [error, setError] = useState('');
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    await withPending('save', async () => { setError('');
    try { await onSaveContact({ id: '', name: name.trim(), relationship, phone: value.trim(), contactType: kind, avatarLetter: name[0], status: 'pending', permissionScope: '', onlyOnSos: true, shareLocation: false, allowAutoCrisisSos: false, neverShareJournal: true }); }
    catch (error) { setError(errorMessage(error)); }
    });
  };
  return <form onSubmit={submit} className="p-6 max-w-2xl mx-auto w-full space-y-5 text-[#285C3D]">
    <header className="flex gap-4"><button type="button" onClick={onBack}>← Quay lại</button><h1 className="text-xl font-bold">Thêm người hỗ trợ</h1></header>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <label className="block">Họ tên<input required maxLength={255} className="block w-full rounded-xl border p-3" value={name} onChange={event => setName(event.target.value)} /></label>
    <label className="block">Mối quan hệ<input required maxLength={64} className="block w-full rounded-xl border p-3" value={relationship} onChange={event => setRelationship(event.target.value)} /></label>
    <label className="block">Loại liên hệ<select className="block w-full rounded-xl border p-3" value={kind} onChange={event => { setKind(event.target.value as 'email' | 'phone'); setValue(''); }}><option value="email">Email</option><option value="phone">Số điện thoại</option></select></label>
    <label className="block">{kind === 'email' ? 'Email' : 'Số điện thoại'}<input type={kind === 'email' ? 'email' : 'tel'} required className="block w-full rounded-xl border p-3" value={value} onChange={event => setValue(event.target.value)} /></label>
    <p className="text-sm">Liên hệ được lưu ở trạng thái chờ xác minh. Xác minh qua email cần dịch vụ gửi thư; xác minh số điện thoại chưa được hỗ trợ.</p>
    <LoadingButton loading={busy} disabled={busy} className="rounded-xl bg-[#1F5C43] p-3 text-white disabled:opacity-50">Lưu liên hệ</LoadingButton>
  </form>;
};
