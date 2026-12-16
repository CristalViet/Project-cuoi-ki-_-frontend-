import { useEffect, useState, type ReactNode } from 'react';
import {
  Activity,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  Database,
  FileCheck2,
  LifeBuoy,
  LogOut,
  MessageSquare,
  Pencil,
  RefreshCw,
  Shield,
  Sparkles,
  UsersRound,
  X,
} from 'lucide-react';
import { useAsyncAction } from '../hooks/useAsyncAction';
import {
  apiClient,
  errorMessage,
  type AdminUser,
  type Page,
  type RagIndexStatus,
  type SessionUser,
} from '../services/apiClient';
import { CommunityModerationPanel } from './CommunityModerationPanel';
import { SupportRequestsPanel } from './CounselorTriageDrawer';
import { LoadingButton, LoadingIndicator } from './LoadingButton';
import { MindCareBrandLogo } from './MochiIllustrations';
import { RiskManagementDashboard } from './RiskManagementDashboard';

const sections = [
  {
    id: 'safety',
    group: 'safety',
    label: 'Hồ sơ an toàn',
    subtitle: 'Theo dõi cảnh báo rủi ro, phân công điều phối viên và giám sát trạng thái gửi tin khẩn cấp.',
    icon: Shield,
  },
  {
    id: 'support',
    group: 'safety',
    label: 'Yêu cầu hỗ trợ',
    subtitle: 'Tiếp nhận và phân công nhân sự xem xét các yêu cầu kết nối hỗ trợ từ người dùng.',
    icon: LifeBuoy,
  },
  {
    id: 'community',
    group: 'safety',
    label: 'Kiểm duyệt cộng đồng',
    subtitle: 'Xem xét báo cáo bài viết và phản hồi trong Góc sẻ chia để giữ không gian an toàn, ấm áp.',
    icon: MessageSquare,
  },
  {
    id: 'users',
    group: 'system',
    label: 'Tài khoản',
    subtitle: 'Quản lý danh sách thành viên, phân quyền nhân sự vận hành và trạng thái hoạt động tài khoản.',
    icon: UsersRound,
  },
  {
    id: 'analysis',
    group: 'system',
    label: 'Vận hành AI',
    subtitle: 'Giám sát chỉ mục tri thức RAG và lịch sử các tiến trình phân tích tâm lý bằng AI.',
    icon: Activity,
  },
] as const;

type SectionId = (typeof sections)[number]['id'];

const roles: Record<SessionUser['role'], string> = {
  user: 'Người dùng',
  support: 'Nhân viên hỗ trợ',
  safety_moderator: 'Điều phối viên an toàn',
  admin: 'Quản trị viên',
};

const roleBadgeStyles: Record<SessionUser['role'], string> = {
  admin: 'bg-[#1F5C43] text-white border-[#1F5C43]',
  safety_moderator: 'bg-[#FFF0E1] text-[#9E472A] border-[#ECC5A8]',
  support: 'bg-[#E7F1DF] text-[#1F5C43] border-[#C8DEC1]',
  user: 'bg-[#FFF8EF] text-[#756455] border-[#E7E8DE]',
};

const accountStatuses = { active: 'Đang hoạt động', inactive: 'Vô hiệu hóa' };

const analysisStatuses: Record<string, string> = {
  queued: 'Chờ xử lý',
  running: 'Đang chạy',
  completed: 'Hoàn tất',
  failed: 'Thất bại',
  outdated: 'Đã lỗi thời',
};

const analysisStatusStyles: Record<string, { badge: string; dot: string }> = {
  completed: {
    badge: 'bg-[#E7F1DF] text-[#1F5C43] border-[#C8DEC1]',
    dot: 'bg-[#10B981]',
  },
  running: {
    badge: 'bg-[#FFF0E1] text-[#A7683F] border-[#EBD4B9]',
    dot: 'bg-[#E78A45] animate-pulse',
  },
  queued: {
    badge: 'bg-[#FFF8EF] text-[#A7683F] border-[#EBD4B9]',
    dot: 'bg-[#F59E0B]',
  },
  failed: {
    badge: 'bg-[#FFE7DC] text-[#9E3B1E] border-[#EAB59E]',
    dot: 'bg-[#D94E28]',
  },
  outdated: {
    badge: 'bg-[#F4F1EA] text-[#756455] border-[#E2DDD2]',
    dot: 'bg-[#AC9583]',
  },
};

const analysisTypes: Record<string, string> = { light: 'Cơ bản', deep: 'Chuyên sâu' };

export const adminFieldCls =
  'rounded-xl border border-[var(--color-border)] bg-white px-3.5 py-2 text-sm text-[var(--color-text-primary)] shadow-2xs focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/15 disabled:bg-[#F5F3EC] disabled:opacity-60';
export const adminPrimaryBtnCls =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_4px_12px_rgba(31,92,67,0.18)] hover:brightness-105 disabled:opacity-50 disabled:shadow-none';
export const adminSecondaryBtnCls =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-[#CBDAC8] bg-white px-3.5 py-2 text-sm font-semibold text-[var(--color-text-primary)] hover:bg-[var(--color-surface-mint)]/65 disabled:opacity-50';
export const adminCardCls =
  'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[0_2px_12px_rgba(31,92,67,0.04)]';

const localDateTime = (value: string) => new Date(value).toLocaleString('vi-VN');

function formatDuration(start: string, end: string | null): string {
  if (!end) return '—';
  const ms = Date.parse(end) - Date.parse(start);
  if (!Number.isFinite(ms) || ms < 0) return '—';
  if (ms < 1000) return `${ms} ms`;
  const secs = Math.round(ms / 100) / 10;
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  const rem = Math.round(secs % 60);
  return `${mins}p ${rem}s`;
}

export function AdminWorkspace({
  user,
  onSignOut,
  signingOut,
}: {
  user: SessionUser;
  onSignOut: () => void;
  signingOut: boolean;
}) {
  const [section, setSection] = useState<SectionId>('safety');
  const [collapsed, setCollapsed] = useState(false);

  const activeMeta = sections.find((item) => item.id === section) ?? sections[0];
  const ActiveIcon = activeMeta.icon;
  const safetySections = sections.filter((item) => item.group === 'safety');
  const systemSections = sections.filter((item) => item.group === 'system');
  const avatarInitial = (user.display_name?.trim()?.[0] || 'A').toUpperCase();

  return (
    <div className="min-h-[100dvh] bg-[var(--color-background)] text-[var(--color-text-primary)] selection:bg-[var(--color-surface-mint)] selection:text-[var(--color-primary)] md:flex">
      {/* Desktop & Tablet Cozy Forest Left Sidebar */}
      <aside
        aria-label="Quản trị MindCare"
        className={`hidden md:flex flex-col sticky top-0 h-screen shrink-0 border-r border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur-md z-30 transition-[width] duration-200 select-none ${
          collapsed ? 'w-[80px]' : 'w-[264px]'
        }`}
      >
        {/* Top Brand + Collapse Button */}
        <div
          className={`flex items-center border-b border-[var(--color-border)]/80 px-4 py-4 ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          {!collapsed ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <MindCareBrandLogo size={24} />
              <span className="rounded-full border border-[#C8DEC1] bg-[var(--color-surface-mint)] px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-[var(--color-primary)]">
                Admin
              </span>
            </div>
          ) : (
            <button
              onClick={() => setCollapsed(false)}
              type="button"
              aria-label="Mở rộng thanh bên"
              title="Mở rộng thanh bên"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-highlight)] text-[var(--color-primary)] transition hover:brightness-95"
            >
              <Shield size={19} />
            </button>
          )}

          {!collapsed && (
            <button
              onClick={() => setCollapsed(true)}
              type="button"
              aria-label="Thu gọn thanh bên"
              title="Thu gọn thanh bên"
              className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--color-text-secondary)] transition hover:bg-[var(--color-surface-mint)] hover:text-[var(--color-primary)]"
            >
              <ChevronLeft size={18} />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center pt-2.5">
            <button
              onClick={() => setCollapsed(false)}
              type="button"
              aria-label="Mở rộng thanh bên"
              title="Mở rộng thanh bên"
              className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--color-text-secondary)] transition hover:bg-[var(--color-surface-mint)] hover:text-[var(--color-primary)]"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}

        {/* Navigation Groups */}
        <nav aria-label="Điều hướng phân hệ quản trị" className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5 no-scrollbar">
          {!collapsed && (
            <p className="px-2.5 pb-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-text-secondary)]/80">
              An toàn &amp; Hỗ trợ
            </p>
          )}
          {safetySections.map(({ id, label, icon: Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                title={collapsed ? label : undefined}
                aria-current={active ? 'page' : undefined}
                onClick={() => setSection(id)}
                className={`group flex w-full items-center gap-3 rounded-2xl transition whitespace-nowrap ${
                  collapsed ? 'justify-center h-11 px-0' : 'px-3.5 py-2.5 text-left'
                } ${
                  active
                    ? 'bg-[var(--color-highlight)] text-[var(--color-primary)] font-bold shadow-[inset_0_0_0_1px_rgba(31,92,67,0.14)]'
                    : 'text-[var(--color-text-secondary)] font-medium hover:bg-[var(--color-surface-mint)]/60 hover:text-[var(--color-primary)]'
                }`}
              >
                <Icon size={19} className="shrink-0" aria-hidden="true" />
                {!collapsed && <span className="truncate text-[13.5px]">{label}</span>}
              </button>
            );
          })}

          <div className="my-3 h-px bg-[var(--color-border)]/80" />

          {!collapsed && (
            <p className="px-2.5 pb-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-text-secondary)]/80">
              Hệ thống &amp; Vận hành
            </p>
          )}
          {systemSections.map(({ id, label, icon: Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                title={collapsed ? label : undefined}
                aria-current={active ? 'page' : undefined}
                onClick={() => setSection(id)}
                className={`group flex w-full items-center gap-3 rounded-2xl transition whitespace-nowrap ${
                  collapsed ? 'justify-center h-11 px-0' : 'px-3.5 py-2.5 text-left'
                } ${
                  active
                    ? 'bg-[var(--color-highlight)] text-[var(--color-primary)] font-bold shadow-[inset_0_0_0_1px_rgba(31,92,67,0.14)]'
                    : 'text-[var(--color-text-secondary)] font-medium hover:bg-[var(--color-surface-mint)]/60 hover:text-[var(--color-primary)]'
                }`}
              >
                <Icon size={19} className="shrink-0" aria-hidden="true" />
                {!collapsed && <span className="truncate text-[13.5px]">{label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Bottom Admin Profile & Sign Out */}
        <div className="border-t border-[var(--color-border)]/80 p-3 space-y-2.5">
          {!collapsed ? (
            <div className="flex items-center gap-2.5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-warm)] px-3 py-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#C8DAC4] bg-[var(--color-highlight)] text-xs font-extrabold text-[var(--color-primary)]">
                {avatarInitial}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold text-[var(--color-text-primary)]">
                  {user.display_name}
                </p>
                <p className="truncate text-[11px] font-medium text-[var(--color-text-secondary)]">
                  {roles[user.role] ?? 'Quản trị MindCare'}
                </p>
              </div>
            </div>
          ) : (
            <div
              title={`${user.display_name} · ${roles[user.role]}`}
              className="mx-auto flex h-9 w-9 items-center justify-center rounded-full border border-[#C8DAC4] bg-[var(--color-highlight)] text-xs font-extrabold text-[var(--color-primary)]"
            >
              {avatarInitial}
            </div>
          )}

          <LoadingButton
            loading={signingOut}
            onClick={onSignOut}
            title={collapsed ? 'Đăng xuất' : undefined}
            aria-label={collapsed ? 'Đăng xuất' : undefined}
            className={`flex w-full items-center justify-center gap-2 rounded-xl border border-[#DCE5D5] bg-white py-2 text-xs font-semibold text-[var(--color-text-secondary)] hover:border-[#EAB59E] hover:bg-[#FFF5F0] hover:text-[#9E3B1E] disabled:opacity-50 ${
              collapsed ? 'px-0 h-10' : 'px-3'
            }`}
          >
            <LogOut size={15} aria-hidden="true" />
            {!collapsed && <span>Đăng xuất</span>}
          </LoadingButton>
        </div>
      </aside>

      {/* Mobile Header & Horizontal Pill Tabs */}
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur-md md:hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <MindCareBrandLogo size={22} />
            <span className="rounded-full border border-[#C8DEC1] bg-[var(--color-surface-mint)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--color-primary)]">
              Quản trị
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline text-xs font-semibold text-[var(--color-text-secondary)] truncate max-w-[120px]">
              {user.display_name}
            </span>
            <LoadingButton
              loading={signingOut}
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBDAC8] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--color-text-primary)]"
            >
              <LogOut size={14} aria-hidden="true" />
              <span>Đăng xuất</span>
            </LoadingButton>
          </div>
        </div>
        <nav
          aria-label="Quản trị MindCare di động"
          className="flex gap-1.5 overflow-x-auto px-4 pb-3 no-scrollbar"
        >
          {sections.map(({ id, label, icon: Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setSection(id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-[var(--color-primary)] text-white shadow-xs'
                    : 'border border-[var(--color-border)] bg-white text-[var(--color-text-secondary)]'
                }`}
              >
                <Icon size={15} aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0">
        <div className="mx-auto max-w-[1380px] space-y-6 p-4 sm:p-6 lg:p-8">
          {/* Contextual Top Banner */}
          <div className={`${adminCardCls} flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6`}>
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#C8DEC1] bg-[var(--color-surface-mint)] text-[var(--color-primary)]">
                <ActiveIcon size={21} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Không gian Quản trị MindCare
                  </p>
                </div>
                <h1 className="text-xl font-extrabold tracking-tight text-[var(--color-text-primary)] sm:text-2xl">
                  {activeMeta.label}
                </h1>
                <p className="mt-0.5 text-xs sm:text-sm text-[var(--color-text-secondary)]">
                  {activeMeta.subtitle}
                </p>
              </div>
            </div>
          </div>

          <main className="min-w-0 space-y-6">
            {section === 'safety' && <RiskManagementDashboard embedded />}
            {section === 'users' && <UserManagement currentUserId={user.id} />}
            {section === 'support' && <SupportRequestsPanel role={user.role} />}
            {section === 'community' && <CommunityModerationPanel embedded />}
            {section === 'analysis' && <AnalysisOperations />}
          </main>
        </div>
      </div>
    </div>
  );
}

function useAdminPage<T>(load: (query: string) => Promise<Page<T>>, query: string) {
  const [data, setData] = useState<Page<T> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    load(query)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((error) => {
        if (active) setError(errorMessage(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [load, query, revision]);
  return { data, loading, error, revision, refresh: () => setRevision((value) => value + 1) };
}

function Filter({
  label,
  value,
  choices,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  choices: Record<string, string>;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">
      <span>{label}</span>
      <select
        className={`${adminFieldCls} min-w-[160px] font-medium normal-case`}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Tất cả</option>
        {Object.entries(choices).map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

function PaginatedTable({
  data,
  loading,
  error,
  headers,
  onPage,
  renderRow,
  empty,
  disabled,
}: {
  data: Page<unknown> | null;
  loading: boolean;
  error: string;
  headers: string[];
  onPage: (page: number) => void;
  renderRow: () => ReactNode;
  empty: string;
  disabled?: boolean;
}) {
  if (loading) {
    return (
      <div className={`${adminCardCls} flex items-center justify-center py-14`}>
        <LoadingIndicator label="Đang tải dữ liệu…" className="text-[var(--color-primary)] font-medium" />
      </div>
    );
  }
  if (error) {
    return (
      <div role="alert" className="rounded-2xl border border-[#EAB59E] bg-[#FFE7DC]/70 px-4 py-3.5 text-sm font-medium text-[#9E3B1E]">
        {error}
      </div>
    );
  }
  if (!data?.items.length) {
    return (
      <div className={`${adminCardCls} px-6 py-12 text-center`}>
        <p className="text-sm font-semibold text-[var(--color-text-secondary)]">{empty}</p>
      </div>
    );
  }
  const pages = Math.ceil(data.total / data.limit);
  return (
    <div className="space-y-4">
      <div className={`${adminCardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--color-border)] bg-[#F3F6EE] text-[11.5px] font-bold uppercase tracking-wider text-[var(--color-text-secondary)]">
              <tr>
                {headers.map((label) => (
                  <th key={label} scope="col" className="px-4 py-3.5 whitespace-nowrap">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)] [&_td]:px-4 [&_td]:py-3.5 [&_tr:hover]:bg-[var(--color-surface-warm)]/70">
              {renderRow()}
            </tbody>
          </table>
        </div>
      </div>

      {pages > 1 && (
        <nav
          aria-label="Phân trang"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 text-sm"
        >
          <span className="text-xs font-medium text-[var(--color-text-secondary)]">
            Tổng cộng <strong className="text-[var(--color-text-primary)]">{data.total}</strong> bản ghi · Trang{' '}
            <strong className="text-[var(--color-text-primary)]">{data.page}</strong> / {pages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className={adminSecondaryBtnCls}
              disabled={disabled || data.page <= 1}
              onClick={() => onPage(data.page - 1)}
            >
              Trang trước
            </button>
            <button
              type="button"
              className={adminSecondaryBtnCls}
              disabled={disabled || data.page >= pages}
              onClick={() => onPage(data.page + 1)}
            >
              Trang sau
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}

function UserManagement({ currentUserId }: { currentUserId: string }) {
  const [page, setPage] = useState(1);
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [draft, setDraft] = useState<Pick<AdminUser, 'role' | 'status'>>({ role: 'user', status: 'active' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const action = useAsyncAction();
  const query = new URLSearchParams({
    page: String(page),
    ...(role && { role }),
    ...(status && { status }),
  });
  const list = useAdminPage(apiClient.getAdminUsers, query.toString());
  const { data, loading } = list;

  useEffect(() => {
    if (!loading && data?.page === page && page > 1 && !data.items.length) {
      setPage(Math.max(1, Math.ceil(data.total / data.limit)));
    }
  }, [data, loading, page]);

  function select(account: AdminUser) {
    setError('');
    setNotice('');
    setEditing(account);
    setDraft({ role: account.role, status: account.status });
  }

  function save(account: AdminUser) {
    void action.run('save', async () => {
      setError('');
      try {
        await apiClient.updateAdminUser(account.id, draft);
        setEditing(null);
        setNotice(`Đã cập nhật tài khoản ${account.email}.`);
        list.refresh();
      } catch (error) {
        setError(errorMessage(error));
      }
    });
  }

  return (
    <section aria-label="Quản lý tài khoản" className="space-y-5">
      {/* Filter Toolbar */}
      <div className={`${adminCardCls} flex flex-wrap items-end justify-between gap-4 p-4 sm:p-5`}>
        <div className="flex flex-wrap items-end gap-3">
          <Filter
            label="Vai trò"
            choices={roles}
            value={role}
            disabled={action.busy || !!editing}
            onChange={(value) => {
              setRole(value);
              setPage(1);
            }}
          />
          <Filter
            label="Trạng thái"
            choices={accountStatuses}
            value={status}
            disabled={action.busy || !!editing}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
          {(role || status) && (
            <button
              type="button"
              disabled={action.busy || !!editing}
              onClick={() => {
                setRole('');
                setStatus('');
                setPage(1);
              }}
              className="rounded-xl px-3 py-2 text-xs font-semibold text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-warm)] hover:text-[var(--color-primary)]"
            >
              Xóa bộ lọc
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          {data && (
            <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-warm)] px-3 py-1 text-xs font-bold text-[var(--color-text-secondary)]">
              {data.total} tài khoản
            </span>
          )}
          <button
            type="button"
            className={adminSecondaryBtnCls}
            disabled={loading || !!editing}
            onClick={list.refresh}
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-[#C8DEC1] bg-[#E7F1DF] px-4 py-3 text-sm font-semibold text-[#1F5C43]"
        >
          <CheckCircle2 size={17} className="shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {/* Edit Account Card */}
      {editing && (
        <form
          className="space-y-4 rounded-2xl border-2 border-[#BFD5BA] bg-[var(--color-surface-warm)] p-5 shadow-sm"
          onSubmit={(event) => {
            event.preventDefault();
            save(editing);
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#C8DAC4] bg-[var(--color-highlight)] text-sm font-extrabold text-[var(--color-primary)]">
                {(editing.display_name?.trim()?.[0] || editing.email[0] || 'U').toUpperCase()}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-base font-extrabold text-[var(--color-text-primary)]">
                  Chỉnh sửa {editing.email}
                </h2>
                <p className="truncate text-xs text-[var(--color-text-secondary)]">
                  Tên hiển thị: <strong>{editing.display_name}</strong>
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={action.busy}
              onClick={() => setEditing(null)}
              aria-label="Đóng khung chỉnh sửa"
              className="rounded-xl p-1.5 text-[var(--color-text-secondary)] hover:bg-white hover:text-[var(--color-primary)]"
            >
              <X size={18} />
            </button>
          </div>

          <div className="flex flex-wrap items-end gap-3 pt-1">
            <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">
              <span>Vai trò mới</span>
              <select
                className={`${adminFieldCls} min-w-[210px] font-medium normal-case`}
                value={draft.role}
                disabled={action.busy}
                onChange={(event) => setDraft({ ...draft, role: event.target.value as AdminUser['role'] })}
              >
                {Object.entries(roles).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-[var(--color-text-secondary)]">
              <span>Trạng thái mới</span>
              <select
                className={`${adminFieldCls} min-w-[180px] font-medium normal-case`}
                value={draft.status}
                disabled={action.busy}
                onChange={(event) => setDraft({ ...draft, status: event.target.value as AdminUser['status'] })}
              >
                {Object.entries(accountStatuses).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center gap-2">
              <LoadingButton
                type="submit"
                className={adminPrimaryBtnCls}
                loading={action.busy}
                disabled={draft.role === editing.role && draft.status === editing.status}
              >
                Lưu thay đổi
              </LoadingButton>
              <button
                type="button"
                className={adminSecondaryBtnCls}
                disabled={action.busy}
                onClick={() => setEditing(null)}
              >
                Hủy
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-[#EAB59E] bg-[#FFE7DC]/80 px-3.5 py-2.5 text-sm font-medium text-[#9E3B1E]">
              {error}
            </p>
          )}
        </form>
      )}

      <PaginatedTable
        data={data}
        loading={loading}
        error={list.error}
        onPage={setPage}
        disabled={!!editing}
        headers={['Tài khoản', 'Vai trò', 'Trạng thái', 'Ngày tham gia', 'Thao tác']}
        empty="Không có tài khoản phù hợp với bộ lọc hiện tại."
        renderRow={() =>
          data?.items.map((account) => {
            const isSelf = account.id === currentUserId;
            const isEditingRow = editing?.id === account.id;
            return (
              <tr key={account.id} className={isEditingRow ? 'bg-[var(--color-surface-mint)]/45' : undefined}>
                <td>
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#C8DAC4] bg-[var(--color-highlight)] text-xs font-extrabold text-[var(--color-primary)]">
                      {(account.display_name?.trim()?.[0] || account.email[0] || 'U').toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-[var(--color-text-primary)]">{account.display_name}</p>
                      <p className="break-all text-xs text-[var(--color-text-secondary)]">{account.email}</p>
                    </div>
                  </div>
                </td>
                <td>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-bold whitespace-nowrap ${
                      roleBadgeStyles[account.role] ?? roleBadgeStyles.user
                    }`}
                  >
                    {roles[account.role] ?? account.role}
                  </span>
                </td>
                <td>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold whitespace-nowrap ${
                      account.status === 'active'
                        ? 'border-[#C8DEC1] bg-[#E7F1DF] text-[#1F5C43]'
                        : 'border-[#E2DDD2] bg-[#F4F1EA] text-[#756455]'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        account.status === 'active' ? 'bg-[#10B981]' : 'bg-[#AC9583]'
                      }`}
                    />
                    {accountStatuses[account.status]}
                  </span>
                </td>
                <td className="whitespace-nowrap text-xs text-[var(--color-text-secondary)]">
                  {account.created_at ? localDateTime(account.created_at) : '—'}
                </td>
                <td>
                  {isSelf ? (
                    <span className="inline-flex items-center rounded-full border border-[#C8DEC1] bg-[var(--color-surface-warm)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text-secondary)]">
                      Đang đăng nhập
                    </span>
                  ) : (
                    <button
                      type="button"
                      className={adminSecondaryBtnCls}
                      disabled={!!editing}
                      onClick={() => select(account)}
                      aria-label={`Chỉnh sửa ${account.email}`}
                    >
                      <Pencil size={13} aria-hidden="true" />
                      <span>Chỉnh sửa</span>
                    </button>
                  )}
                </td>
              </tr>
            );
          })
        }
      />
    </section>
  );
}

function AnalysisOperations() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [analysisType, setAnalysisType] = useState('');
  const [index, setIndex] = useState<RagIndexStatus | null>(null);
  const [indexLoading, setIndexLoading] = useState(true);
  const [indexError, setIndexError] = useState('');

  const query = new URLSearchParams({
    page: String(page),
    ...(status && { status }),
    ...(analysisType && { analysis_type: analysisType }),
  });
  const list = useAdminPage(apiClient.getAdminAnalysisRuns, query.toString());

  useEffect(() => {
    let active = true;
    setIndexLoading(true);
    setIndexError('');
    apiClient
      .getRagIndexStatus()
      .then((result) => {
        if (active) setIndex(result);
      })
      .catch((error) => {
        if (active) setIndexError(errorMessage(error));
      })
      .finally(() => {
        if (active) setIndexLoading(false);
      });
    return () => {
      active = false;
    };
  }, [list.revision]);

  const isIndexReady = index?.status === 'ready';

  return (
    <section aria-label="Vận hành AI" className="space-y-6">
      {/* RAG Document Index Health Card */}
      <section className={`${adminCardCls} p-5 sm:p-6 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-surface-mint)] text-[var(--color-primary)]">
              <Database size={18} aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[var(--color-text-primary)]">
                Chỉ mục tài liệu tri thức (RAG)
              </h2>
              <p className="text-xs text-[var(--color-text-secondary)]">
                 Kho tài liệu tham chiếu lâm sàng &amp; hướng dẫn tâm lý đã phê duyệt cho AI
              </p>
            </div>
          </div>

          {!indexLoading && !indexError && index && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                isIndexReady
                  ? 'border-[#C8DEC1] bg-[#E7F1DF] text-[#1F5C43]'
                  : 'border-[#EBD4B9] bg-[#FFF0E1] text-[#A7683F]'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${isIndexReady ? 'bg-[#10B981]' : 'bg-[#E78A45]'}`}
              />
              {isIndexReady ? 'Sẵn sàng phục vụ' : index.status}
            </span>
          )}
        </div>

        {indexLoading ? (
          <div className="py-4">
            <LoadingIndicator label="Đang kiểm tra chỉ mục…" className="text-[var(--color-primary)]" />
          </div>
        ) : indexError ? (
          <p
            role="status"
            className="rounded-xl border border-[#EBD4B9] bg-[#FFF8EF] px-4 py-3 text-sm font-medium text-[#A7683F]"
          >
            {indexError}
          </p>
        ) : (
          index && (
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-warm)] p-3.5">
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-secondary)]">
                  <FileCheck2 size={14} className="text-[var(--color-primary)]" aria-hidden="true" />
                  Tài liệu đã duyệt
                </dt>
                <dd className="mt-1 text-2xl font-extrabold tabular-nums text-[var(--color-text-primary)]">
                  {index.approved_documents}
                </dd>
              </div>

              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-warm)] p-3.5">
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-secondary)]">
                  <Sparkles size={14} className="text-[var(--color-secondary)]" aria-hidden="true" />
                  Phiên bản chỉ mục
                </dt>
                <dd className="mt-1 break-all font-mono text-xs font-bold text-[var(--color-text-primary)]">
                  {index.index_version}
                </dd>
              </div>

              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-warm)] p-3.5">
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-secondary)]">
                  <Cpu size={14} className="text-[var(--color-primary)]" aria-hidden="true" />
                  Mô hình embedding
                </dt>
                <dd className="mt-1 break-all font-mono text-xs font-bold text-[var(--color-text-primary)]">
                  {index.embedding_model}
                </dd>
              </div>

              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-warm)] p-3.5">
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-secondary)]">
                  <Clock size={14} className="text-[var(--color-text-secondary)]" aria-hidden="true" />
                  Cập nhật lúc
                </dt>
                <dd className="mt-1 text-sm font-bold text-[var(--color-text-primary)]">
                  {localDateTime(index.built_at)}
                </dd>
              </div>
            </dl>
          )
        )}
      </section>

      {/* Analysis Runs Filter & Table */}
      <div className="space-y-4">
        <div className={`${adminCardCls} flex flex-wrap items-end justify-between gap-4 p-4 sm:p-5`}>
          <div className="space-y-3 sm:space-y-0 sm:flex sm:flex-wrap sm:items-end sm:gap-3">
            <div className="mr-2 self-center">
              <h2 className="text-base font-extrabold text-[var(--color-text-primary)]">
                Các lượt phân tích AI
              </h2>
              <p className="text-xs text-[var(--color-text-secondary)]">
                Tiến trình đánh giá cơ bản (Light) và báo cáo chuyên sâu (Deep)
              </p>
            </div>
            <Filter
              label="Trạng thái"
              choices={analysisStatuses}
              value={status}
              onChange={(value) => {
                setStatus(value);
                setPage(1);
              }}
            />
            <Filter
              label="Loại phân tích"
              choices={analysisTypes}
              value={analysisType}
              onChange={(value) => {
                setAnalysisType(value);
                setPage(1);
              }}
            />
          </div>

          <div className="flex items-center gap-3">
            {list.data && (
              <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-warm)] px-3 py-1 text-xs font-bold text-[var(--color-text-secondary)]">
                {list.data.total} lượt chạy
              </span>
            )}
            <button
              type="button"
              className={adminSecondaryBtnCls}
              disabled={list.loading && indexLoading}
              onClick={list.refresh}
            >
              <RefreshCw size={15} className={list.loading ? 'animate-spin' : ''} aria-hidden="true" />
              <span>Làm mới</span>
            </button>
          </div>
        </div>

        <PaginatedTable
          data={list.data}
          loading={list.loading}
          error={list.error}
          onPage={setPage}
          headers={['Loại phân tích', 'Trạng thái', 'Mô hình', 'Thời điểm tạo', 'Kết thúc', 'Thời lượng']}
          empty="Chưa có lượt phân tích phù hợp."
          renderRow={() =>
            list.data?.items.map((item) => {
              const st = analysisStatusStyles[item.status] ?? analysisStatusStyles.outdated;
              const isDeep = item.analysis_type === 'deep';
              return (
                <tr key={item.id}>
                  <td>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold whitespace-nowrap ${
                        isDeep
                          ? 'border-[#C8DEC1] bg-[var(--color-highlight)] text-[#1F5C43]'
                          : 'border-[var(--color-border)] bg-[var(--color-surface-warm)] text-[var(--color-text-secondary)]'
                      }`}
                    >
                      {analysisTypes[item.analysis_type] ?? item.analysis_type}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold whitespace-nowrap ${st.badge}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                      {analysisStatuses[item.status] ?? item.status}
                    </span>
                  </td>
                  <td>
                    <span className="inline-block break-all rounded-lg border border-[var(--color-border)] bg-white px-2 py-0.5 font-mono text-xs text-[var(--color-text-primary)]">
                      {item.model_version || '—'}
                    </span>
                  </td>
                  <td className="whitespace-nowrap text-xs text-[var(--color-text-secondary)]">
                    {localDateTime(item.created_at)}
                  </td>
                  <td className="whitespace-nowrap text-xs text-[var(--color-text-secondary)]">
                    {item.completed_at ? localDateTime(item.completed_at) : '—'}
                  </td>
                  <td className="whitespace-nowrap font-mono text-xs font-semibold text-[var(--color-text-primary)]">
                    {formatDuration(item.created_at, item.completed_at)}
                  </td>
                </tr>
              );
            })
          }
        />
      </div>
    </section>
  );
}
