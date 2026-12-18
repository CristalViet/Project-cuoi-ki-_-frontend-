import type { MainTab } from '../types';

type NavTab = MainTab | 'consultation';

interface BottomNavProps {
  activeTab: NavTab;
  onTabChange: (tab: MainTab) => void;
  onFloatingAdd?: () => void;
  onOpenConsultation?: () => void;
}

const mainTabs = [
  { id: 'home', label: 'Hôm nay', icon: 'home' },
  { id: 'journal', label: 'Nhật ký', icon: 'menu_book' },
  { id: 'ai', label: 'Tâm sự', icon: 'chat_bubble_outline' },
  { id: 'stats', label: 'Thống kê', icon: 'bar_chart' },
] as const;

const consultation = { id: 'consultation', label: 'Chuyên gia', icon: 'video_call' } as const;

export function BottomNavigation({ activeTab, onTabChange, onFloatingAdd, onOpenConsultation }: BottomNavProps) {
  const renderTab = (item: (typeof mainTabs)[number] | typeof consultation, onClick: () => void) => {
    const active = activeTab === item.id;
    return (
      <button
        key={item.id}
        onClick={onClick}
        aria-label={item.id === 'consultation' ? 'Kết nối chuyên gia' : item.label}
        aria-current={active ? 'page' : undefined}
        className="flex min-h-[46px] min-w-0 flex-1 flex-col items-center justify-center transition-all duration-150 active:scale-95 cursor-pointer"
        type="button"
      >
        <span className={`flex h-8 w-full max-w-14 items-center justify-center rounded-full transition-all ${
          active ? 'bg-[var(--color-highlight)] text-[var(--color-primary)] shadow-2xs'
            : 'text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]'
        }`}>
          <span
            aria-hidden="true"
            className="material-symbols-outlined text-[20px]"
            style={{ fontVariationSettings: active ? "'FILL' 1, 'wght' 500" : "'FILL' 0, 'wght' 400" }}
          >
            {item.icon}
          </span>
        </span>
        <span className={`mt-0.5 text-[10.5px] leading-tight tracking-tight ${
          active ? 'font-bold text-[var(--color-primary)]' : 'font-medium text-[var(--color-text-secondary)]'
        }`}>{item.label}</span>
      </button>
    );
  };

  return (
    <nav
      aria-label="Thanh điều hướng chính"
      className="md:hidden fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[420px] z-40 flex items-center px-2 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[var(--color-surface)]/95 backdrop-blur-md border-t border-[var(--color-border)] shadow-[0_-2px_12px_rgba(31,92,67,0.04)]"
    >
      {mainTabs.slice(0, 2).map(item => renderTab(item, () => onTabChange(item.id)))}
      <div className="relative -top-2 flex min-w-0 flex-1 flex-col items-center">
        <button
          onClick={onFloatingAdd}
          aria-label="Mở tác vụ nhanh"
          title="Thêm nhanh"
          type="button"
          className="flex aspect-square w-full max-w-13 items-center justify-center rounded-full bg-[var(--color-primary)] text-white shadow-[0_4px_16px_rgba(31,92,67,0.32)] ring-2 ring-[var(--color-background)] transition-all hover:bg-[#174834] active:scale-95 cursor-pointer"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[26px] font-bold">add</span>
        </button>
        <span className="mt-0.5 text-[11px] font-bold leading-tight text-[var(--color-primary)]">Thêm</span>
      </div>
      {mainTabs.slice(2).map(item => renderTab(item, () => onTabChange(item.id)))}
      {onOpenConsultation && renderTab(consultation, onOpenConsultation)}
    </nav>
  );
}
