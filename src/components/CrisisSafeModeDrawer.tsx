import { LoadingButton, LoadingIndicator } from './LoadingButton';
import { useAsyncAction } from '../hooks/useAsyncAction';
import React, { useEffect, useState } from 'react';
import { ConsentProfile, RiskSnapshot, SafetyPlanData, TrustedContact } from '../types';
import { apiClient, DEFAULT_SAFETY_PLAN, errorMessage } from '../services/apiClient';

interface Props {
  isOpen: boolean;
  riskSnapshot: RiskSnapshot;
  contacts: TrustedContact[];
  consentProfile: ConsentProfile;
  onClose: () => void;
  onOpenBreathing: () => void;
  onOpenSafetyPlanEditor: () => void;
}

const EMERGENCY_HOTLINES = [
  { number: '115', href: 'tel:115', label: 'Cấp cứu y tế', desc: '24/7 toàn quốc' },
  { number: '111', href: 'tel:111', label: 'Tổng đài Quốc gia', desc: 'Bảo vệ & hỗ trợ 24/7' },
  { number: '096 306 1414', href: 'tel:0963061414', label: 'Đường dây nóng Ngày Mai', desc: 'Hỗ trợ tâm lý cộng đồng' },
  { number: '1900 1267', href: 'tel:19001267', label: 'Tư vấn sức khỏe tâm thần', desc: 'Kết nối chuyên gia' },
] as const;

export const CrisisSafeModeDrawer: React.FC<Props> = ({
  isOpen,
  contacts,
  onClose,
  onOpenBreathing,
  onOpenSafetyPlanEditor,
}) => {
  const [plan, setPlan] = useState<SafetyPlanData>(DEFAULT_SAFETY_PLAN);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const { busy, run: withPending } = useAsyncAction();
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [result, setResult] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setError('');
    setLoadingPlan(true);
    apiClient
      .getSafetyPlan()
      .then((value) => {
        if (active) setPlan(value);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoadingPlan(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    await withPending('support', async () => {
      setError('');
      try {
        setResult((await apiClient.requestHumanSupport(message)).message);
      } catch (err) {
        setError(errorMessage(err));
      }
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="crisis-drawer-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="ui-overlay fixed inset-0 z-[80] bg-[#173E30]/50 backdrop-blur-xs flex items-end md:items-center justify-center p-3"
    >
      <section className="ui-dialog bg-[#FAF7EE] border border-[#DCE5D8] rounded-3xl p-5 md:p-6 max-w-xl w-full max-h-[90dvh] overflow-y-auto space-y-5 text-[#173E30] shadow-2xl">
        <header className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#FFE7DC] border border-[#EAB59E] flex items-center justify-center text-[#9E3B1E] shrink-0">
              <span className="material-symbols-outlined text-[22px]">shield_with_heart</span>
            </div>
            <div>
              <h2 id="crisis-drawer-title" className="font-bold text-[18px] leading-snug text-[#173E30]">
                Phao An Toàn &amp; Hỗ trợ khẩn cấp
              </h2>
              <p className="text-[12.5px] text-[#5C6B5F] mt-0.5">
                Bạn không phải đi qua lúc này một mình.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Phao An Toàn"
            className="w-11 h-11 rounded-full flex items-center justify-center text-[#5C6B5F] hover:bg-[#E7F1DF] hover:text-[#1F5C43] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5C43] transition-colors shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[22px]">close</span>
          </button>
        </header>

        {error && (
          <p role="alert" className="rounded-2xl bg-[#FFEFE6] border border-[#EAB59E] px-4 py-3 text-[13px] text-[#9E3B1E]">
            {error}
          </p>
        )}

        {/* 1-tap Vietnamese Emergency Hotlines */}
        <div className="rounded-2xl bg-[#FFFCF7] border border-[#EAB59E] p-4 space-y-3">
          <p className="text-[13.5px] leading-relaxed text-[#285C3D]">
            Nếu bạn đang gặp nguy hiểm ngay lúc này, hãy chạm để gọi trực tiếp đường dây hỗ trợ gần nhất hoặc nhờ người tin tưởng ở bên cạnh.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {EMERGENCY_HOTLINES.map((item) => (
              <a
                key={item.number}
                href={item.href}
                className="min-h-[48px] rounded-2xl bg-[#FFEFE6] hover:bg-[#FFE3D4] border border-[#EAB59E] px-3.5 py-2.5 flex items-center justify-between gap-2 text-[#8C2F16] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E3B1E] transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-bold tabular-nums leading-tight">{item.number}</p>
                  <p className="text-[11.5px] text-[#7A3F2B] truncate">{item.label}</p>
                </div>
                <span className="material-symbols-outlined text-[20px] shrink-0">call</span>
              </a>
            ))}
          </div>
        </div>

        {/* Personal Safety Plan */}
        <div className="rounded-2xl bg-[#FFFCF7] border border-[#DCE5D8] p-4 space-y-3">
          <h3 className="font-bold text-[15px] text-[#1F5C43]">Kế hoạch tự hỗ trợ của bạn</h3>
          {loadingPlan ? (
            <LoadingIndicator label="Đang tải kế hoạch…" />
          ) : plan.internalCoping.length ? (
            <ol className="list-decimal pl-5 space-y-1.5 text-[13.5px] text-[#285C3D] leading-relaxed">
              {plan.internalCoping.map((step, index) => (
                <li key={index}>{step}</li>
              ))}
            </ol>
          ) : (
            <p className="text-[13px] text-[#5C6B5F]">
              Bạn chưa lưu các bước tự xoa dịu cá nhân. Có thể tạo nhanh để dùng bất cứ khi nào cần.
            </p>
          )}
          {plan.personalNotes && (
            <p className="text-[13px] text-[#285C3D] bg-[#FAF7EE] rounded-xl p-3 whitespace-pre-wrap border border-[#E7E8DE]">
              {plan.personalNotes}
            </p>
          )}
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenBreathing();
              }}
              className="min-h-[44px] px-4 rounded-full bg-[#1F5C43] hover:bg-[#174834] text-white text-[13.5px] font-bold inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5C43] focus-visible:ring-offset-2 active:scale-[0.98] transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">air</span>
              <span>Mở bài tập thở 4-7-8</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSafetyPlanEditor();
              }}
              className="min-h-[44px] px-4 rounded-full bg-white hover:bg-[#E7F1DF] border border-[#CFE2CA] text-[#1F5C43] text-[13.5px] font-semibold inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5C43] active:scale-[0.98] transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">edit_note</span>
              <span>Chỉnh sửa kế hoạch</span>
            </button>
          </div>
        </div>

        {/* Trusted Contacts */}
        <div className="space-y-2.5">
          <h3 className="font-bold text-[15px] text-[#1F5C43]">Người tin cậy của bạn</h3>
          {contacts.length ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {contacts.map((contact) => (
                <a
                  key={contact.id}
                  href={`${contact.contactType === 'email' ? 'mailto' : 'tel'}:${contact.phone}`}
                  className="min-h-[44px] rounded-2xl bg-white hover:bg-[#E7F1DF] border border-[#DCE5D8] px-3.5 py-2.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-[#1F5C43] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5C43] transition-colors"
                >
                  <span className="truncate">
                    {contact.name} · <span className="font-normal text-[#5C6B5F]">{contact.phone}</span>
                  </span>
                  <span className="material-symbols-outlined text-[18px] shrink-0">
                    {contact.contactType === 'email' ? 'mail' : 'call'}
                  </span>
                </a>
              ))}
            </div>
          ) : (
            <p className="text-[13px] text-[#5C6B5F]">
              Chưa có liên hệ tin cậy. Bạn có thể thêm trong phần Kế hoạch an toàn.
            </p>
          )}
        </div>

        {/* Human Support Request */}
        <form onSubmit={send} className="space-y-3 border-t border-[#DCE5D8] pt-4">
          <div>
            <h3 className="font-bold text-[15px] text-[#1F5C43]">Nhắn người hỗ trợ xem xét</h3>
            <p className="text-[12.5px] text-[#5C6B5F] mt-1 leading-relaxed">
              Lời nhắn sẽ được ghi nhận để đội ngũ hỗ trợ phản hồi sớm nhất (hệ thống không tự động gửi tin nhắn SOS tới người thân của bạn).
            </p>
          </div>
          <label className="block space-y-1.5 text-[13px] font-semibold text-[#1F5C43]">
            <span>Điều bạn muốn chia sẻ</span>
            <textarea
              required
              maxLength={1000}
              rows={3}
              placeholder="Mô tả ngắn điều bạn đang trải qua hoặc cách bạn muốn được liên hệ…"
              className="block w-full rounded-2xl border border-[#CFE2CA] bg-white p-3 text-[13.5px] font-normal text-[#173E30] placeholder-[#819486] focus:outline-none focus:border-[#1F5C43] focus:ring-2 focus:ring-[#1F5C43]/20"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
          </label>
          <LoadingButton
            loading={busy}
            disabled={busy || !message.trim() || Boolean(result)}
            className="min-h-[44px] px-5 rounded-full bg-[#1F5C43] hover:bg-[#174834] text-white text-[13.5px] font-bold inline-flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer transition-colors"
          >
            Gửi yêu cầu hỗ trợ
          </LoadingButton>
          {result && (
            <p role="status" className="rounded-2xl bg-[#E7F1DF] border border-[#C8DEC1] px-4 py-2.5 text-[13px] text-[#1F5C43] font-medium">
              {result}
            </p>
          )}
        </form>
      </section>
    </div>
  );
};
