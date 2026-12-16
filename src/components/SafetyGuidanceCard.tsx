import type { SafetyGuidance } from '../types';

const titles: Record<SafetyGuidance['ui_mode'], string> = {
  urgent_crisis: 'Hỗ trợ an toàn ngay lúc này',
  clarification_review: 'Tín hiệu cần được xem xét',
  clarification: 'Mochi muốn hiểu thêm',
  supportive_resources: 'Các lựa chọn hỗ trợ',
};

export function SafetyGuidanceCard({ guidance, message, onOpenSupport, onDismiss }: {
  guidance: SafetyGuidance;
  message?: string | null;
  onOpenSupport?: () => void;
  onDismiss?: () => void;
}) {
  const urgent = guidance.ui_mode === 'urgent_crisis';
  return <section aria-label={titles[guidance.ui_mode]} className={`space-y-2 rounded-2xl border p-4 text-sm ${urgent ? 'border-[#EAB59E] bg-[#FFEFE6] text-[#8C2F16]' : 'border-[#DCE5D5] bg-[#F1F6EC] text-[#285C3D]'}`}>
    <div role={urgent ? 'alert' : 'status'}>
      <h2 className="font-semibold">{titles[guidance.ui_mode]}</h2>
      {message && <p>{message}</p>}
      {['ERROR', 'TIMEOUT', 'INVALID_OUTPUT'].includes(guidance.assessment_status) && <p>Một phần đánh giá an toàn chưa hoàn tất.</p>}
      {(guidance.case_status === 'OPEN' || guidance.moderator_disclosure) && <p>Hồ sơ đã được ghi nhận để xem xét.</p>}
      {(urgent || guidance.case_id) && <p>{guidance.alert_disclosure}</p>}
      {guidance.email_alert_disclosure && <p>{guidance.email_alert_disclosure}</p>}
    </div>
    {urgent && !!guidance.crisis_resources?.length && <ul aria-label="Liên hệ khẩn cấp" className="space-y-1">
      {guidance.crisis_resources.map(resource => <li key={resource.id}>
        <a className="font-semibold underline" href={`tel:${resource.phone.replace(/\D/g, '')}`}>{resource.name} · {resource.phone}</a>
        <span className="block">{resource.description}</span>
      </li>)}
    </ul>}
    <div className="flex flex-wrap gap-4">
      {guidance.human_support_available && onOpenSupport && <button type="button" className="font-semibold underline" onClick={onOpenSupport}>Mở Phao An Toàn</button>}
      {onDismiss && <button type="button" className="underline" onClick={onDismiss}>Đóng hướng dẫn</button>}
    </div>
  </section>;
}
