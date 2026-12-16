import { useEffect, useState, type ReactNode } from 'react';
import { Activity, LifeBuoy, MessageSquare, Shield, UsersRound } from 'lucide-react';
import { useAsyncAction } from '../hooks/useAsyncAction';
import {
  apiClient, errorMessage, type AdminUser, type Page, type RagIndexStatus, type SessionUser,
} from '../services/apiClient';
import { CommunityModerationPanel } from './CommunityModerationPanel';
import { SupportRequestsPanel } from './CounselorTriageDrawer';
import { LoadingButton, LoadingIndicator } from './LoadingButton';
import { RiskManagementDashboard } from './RiskManagementDashboard';

const sections = [
  { id: 'safety', label: 'Hồ sơ an toàn', icon: Shield },
  { id: 'users', label: 'Tài khoản', icon: UsersRound },
  { id: 'support', label: 'Yêu cầu hỗ trợ', icon: LifeBuoy },
  { id: 'community', label: 'Kiểm duyệt cộng đồng', icon: MessageSquare },
  { id: 'analysis', label: 'Vận hành AI', icon: Activity },
] as const;

const roles: Record<SessionUser['role'], string> = {
  user: 'Người dùng', support: 'Nhân viên hỗ trợ', safety_moderator: 'Điều phối viên an toàn', admin: 'Quản trị viên',
};
const accountStatuses = { active: 'Đang hoạt động', inactive: 'Vô hiệu hóa' };
const analysisStatuses: Record<string, string> = {
  queued: 'Chờ xử lý', running: 'Đang chạy', completed: 'Hoàn tất', failed: 'Thất bại', outdated: 'Đã lỗi thời',
};
const analysisTypes: Record<string, string> = { light: 'Cơ bản', deep: 'Chuyên sâu' };
const field = 'rounded-xl border border-[#DCE5D5] bg-white px-3 py-2';
const primary = 'rounded-xl bg-[#1F5C43] px-4 py-2 font-medium text-white disabled:opacity-50';
const secondary = 'rounded-xl border border-[#CBDAC8] bg-white px-4 py-2 font-medium disabled:opacity-50';
const localDateTime = (value: string) => new Date(value).toLocaleString('vi-VN');

export function AdminWorkspace({ user, onSignOut, signingOut }: {
  user: SessionUser; onSignOut: () => void; signingOut: boolean;
}) {
  const [section, setSection] = useState<(typeof sections)[number]['id']>('safety');
  return <div className="min-h-screen bg-[#FAF7EE] text-[#1F5C43]">
    <div className="mx-auto grid max-w-[1540px] gap-5 p-4 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-7 lg:p-7">
      <aside className="self-start rounded-2xl border border-[#DCE5D5] bg-white p-4 lg:sticky lg:top-7">
        <header className="mb-4 flex items-start justify-between gap-3 lg:flex-col">
          <div><h1 className="text-xl font-bold">Quản trị MindCare</h1><p className="text-sm">{user.display_name}</p></div>
          <LoadingButton loading={signingOut} onClick={onSignOut} className={secondary}>Đăng xuất</LoadingButton>
        </header>
        <nav aria-label="Quản trị MindCare" className="flex flex-wrap gap-1 lg:grid">
          {sections.map(({ id, label, icon: Icon }) => <button key={id} type="button"
            aria-current={section === id ? 'page' : undefined}
            onClick={() => setSection(id)}
            className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold ${section === id ? 'bg-[#1F5C43] text-white' : 'hover:bg-[#EEF4EA]'}`}>
            <Icon size={18} aria-hidden="true" />{label}
          </button>)}
        </nav>
      </aside>
      <main className="min-w-0 space-y-5">
        {section === 'safety' && <RiskManagementDashboard />}
        {section === 'users' && <UserManagement currentUserId={user.id} />}
        {section === 'support' && <><h2 className="text-2xl font-bold">Yêu cầu hỗ trợ</h2><SupportRequestsPanel role={user.role} /></>}
        {section === 'community' && <><h2 className="text-2xl font-bold">Kiểm duyệt cộng đồng</h2><CommunityModerationPanel /></>}
        {section === 'analysis' && <AnalysisOperations />}
      </main>
    </div>
  </div>;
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
    load(query).then(result => { if (active) setData(result); })
      .catch(error => { if (active) setError(errorMessage(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [load, query, revision]);
  return { data, loading, error, revision, refresh: () => setRevision(value => value + 1) };
}

function Filter({ label, value, choices, onChange, disabled }: {
  label: string; value: string; choices: Record<string, string>; onChange: (value: string) => void; disabled?: boolean;
}) {
  return <label className="grid gap-1 text-sm font-medium">{label}
    <select className={field} value={value} disabled={disabled} onChange={event => onChange(event.target.value)}>
      <option value="">Tất cả</option>
      {Object.entries(choices).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </select>
  </label>;
}

function PaginatedTable({ data, loading, error, headers, onPage, renderRow, empty, disabled }: {
  data: Page<unknown> | null; loading: boolean; error: string; headers: string[];
  onPage: (page: number) => void; renderRow: () => ReactNode; empty: string; disabled?: boolean;
}) {
  if (loading) return <LoadingIndicator label="Đang tải dữ liệu…" />;
  if (error) return <p role="alert" className="text-red-700">{error}</p>;
  if (!data?.items.length) return <p>{empty}</p>;
  const pages = Math.ceil(data.total / data.limit);
  return <>
    <div className="overflow-x-auto rounded-2xl border border-[#DCE5D5] bg-white">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-[#DCE5D5] bg-[#F1F5EC]"><tr>
          {headers.map(label => <th key={label} scope="col" className="px-4 py-3">{label}</th>)}
        </tr></thead>
        <tbody className="divide-y divide-[#DCE5D5] [&_td]:px-4 [&_td]:py-3">{renderRow()}</tbody>
      </table>
    </div>
    {pages > 1 && <nav aria-label="Phân trang" className="flex flex-wrap items-center gap-3 text-sm">
      <button className={secondary} disabled={disabled || data.page <= 1} onClick={() => onPage(data.page - 1)}>Trang trước</button>
      <span>Trang {data.page} / {pages}</span>
      <button className={secondary} disabled={disabled || data.page >= pages} onClick={() => onPage(data.page + 1)}>Trang sau</button>
    </nav>}
  </>;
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
  const query = new URLSearchParams({ page: String(page), ...(role && { role }), ...(status && { status }) });
  const list = useAdminPage(apiClient.getAdminUsers, query.toString());
  const { data, loading } = list;

  useEffect(() => {
    if (!loading && data?.page === page && page > 1 && !data.items.length) setPage(Math.max(1, Math.ceil(data.total / data.limit)));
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

  return <section className="space-y-5">
    <h2 className="text-2xl font-bold">Quản lý tài khoản</h2>
    <div className="flex flex-wrap items-end gap-3">
      <Filter label="Vai trò" choices={roles} value={role} disabled={action.busy || !!editing}
        onChange={value => { setRole(value); setPage(1); }} />
      <Filter label="Trạng thái" choices={accountStatuses} value={status} disabled={action.busy || !!editing}
        onChange={value => { setStatus(value); setPage(1); }} />
      <button className={secondary} disabled={loading || !!editing} onClick={list.refresh}>Làm mới</button>
    </div>
    {notice && <p role="status" className="rounded-xl bg-[#E7F1E6] p-3">{notice}</p>}
    {editing && <form className="space-y-3 rounded-2xl border border-[#CADAC9] bg-white p-4"
      onSubmit={event => { event.preventDefault(); save(editing); }}>
      <h3 className="font-bold">Chỉnh sửa {editing.email}</h3>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm font-medium">Vai trò mới
          <select className={field} value={draft.role} disabled={action.busy}
            onChange={event => setDraft({ ...draft, role: event.target.value as AdminUser['role'] })}>
            {Object.entries(roles).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">Trạng thái mới
          <select className={field} value={draft.status} disabled={action.busy}
            onChange={event => setDraft({ ...draft, status: event.target.value as AdminUser['status'] })}>
            {Object.entries(accountStatuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <LoadingButton type="submit" className={primary} loading={action.busy}
          disabled={draft.role === editing.role && draft.status === editing.status}>Lưu thay đổi</LoadingButton>
        <button type="button" className={secondary} disabled={action.busy} onClick={() => setEditing(null)}>Hủy</button>
      </div>
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </form>}
    <PaginatedTable data={data} loading={loading} error={list.error} onPage={setPage} disabled={!!editing}
      headers={['Tài khoản', 'Vai trò', 'Trạng thái', 'Thao tác']} empty="Không có tài khoản phù hợp."
      renderRow={() => data?.items.map(account => <tr key={account.id}>
        <td><p className="font-semibold">{account.display_name}</p><p className="break-all">{account.email}</p></td>
        <td>{roles[account.role]}</td><td>{accountStatuses[account.status]}</td>
        <td>{account.id === currentUserId ? <span>Đang đăng nhập</span> :
          <button className={secondary} disabled={!!editing} onClick={() => select(account)}
            aria-label={`Chỉnh sửa ${account.email}`}>Chỉnh sửa</button>}</td>
      </tr>)} />
  </section>;
}

function AnalysisOperations() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [analysisType, setAnalysisType] = useState('');
  const [index, setIndex] = useState<RagIndexStatus | null>(null);
  const [indexLoading, setIndexLoading] = useState(true);
  const [indexError, setIndexError] = useState('');
  const query = new URLSearchParams({ page: String(page), ...(status && { status }), ...(analysisType && { analysis_type: analysisType }) });
  const list = useAdminPage(apiClient.getAdminAnalysisRuns, query.toString());
  useEffect(() => {
    let active = true;
    setIndexLoading(true);
    setIndexError('');
    apiClient.getRagIndexStatus().then(result => { if (active) setIndex(result); })
      .catch(error => { if (active) setIndexError(errorMessage(error)); })
      .finally(() => { if (active) setIndexLoading(false); });
    return () => { active = false; };
  }, [list.revision]);

  return <section className="space-y-5">
    <h2 className="text-2xl font-bold">Vận hành AI</h2>
    <section className="space-y-3 rounded-2xl border border-[#DCE5D5] bg-white p-4">
      <h3 className="font-bold">Chỉ mục tài liệu</h3>
      {indexLoading ? <LoadingIndicator label="Đang kiểm tra chỉ mục…" /> : indexError ?
        <p role="status">{indexError}</p> : index && <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <div><dt>Trạng thái</dt><dd className="font-semibold">{index.status === 'ready' ? 'Sẵn sàng' : index.status}</dd></div>
          <div><dt>Phiên bản</dt><dd className="break-all">{index.index_version}</dd></div>
          <div><dt>Tài liệu đã duyệt</dt><dd>{index.approved_documents}</dd></div>
          <div><dt>Mô hình embedding</dt><dd className="break-all">{index.embedding_model}</dd></div>
          <div><dt>Cập nhật lúc</dt><dd>{localDateTime(index.built_at)}</dd></div>
        </dl>}
    </section>
    <h3 className="font-bold">Các lượt phân tích</h3>
    <div className="flex flex-wrap items-end gap-3">
      <Filter label="Trạng thái" choices={analysisStatuses} value={status}
        onChange={value => { setStatus(value); setPage(1); }} />
      <Filter label="Loại phân tích" choices={analysisTypes} value={analysisType}
        onChange={value => { setAnalysisType(value); setPage(1); }} />
      <button className={secondary} disabled={list.loading && indexLoading} onClick={list.refresh}>Làm mới</button>
    </div>
    <PaginatedTable data={list.data} loading={list.loading} error={list.error} onPage={setPage}
      headers={['Loại', 'Trạng thái', 'Mô hình', 'Thời điểm tạo', 'Kết thúc']} empty="Chưa có lượt phân tích phù hợp."
      renderRow={() => list.data?.items.map(item => <tr key={item.id}>
        <td>{analysisTypes[item.analysis_type] ?? item.analysis_type}</td>
        <td>{analysisStatuses[item.status] ?? item.status}</td>
        <td className="break-all">{item.model_version || '—'}</td>
        <td>{localDateTime(item.created_at)}</td>
        <td>{item.completed_at ? localDateTime(item.completed_at) : '—'}</td>
      </tr>)} />
  </section>;
}
