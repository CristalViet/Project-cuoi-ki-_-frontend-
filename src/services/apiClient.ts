import type { ChatCheckinProposal, ChatFeedback, ChatSessionInfo, SafetyAssessment, SafetyGuidance } from '../types';
import type { AuditVerifyResult, CheckIn, ChatMessage, ChatStreamMetaEvent, CommunityLetterDTO, ConsentProfile, EscalationEpisodeDTO, HealthStatusDTO, JournalEntry, ModerationResponse, RiskSnapshot, SafetyPlanData, ScreeningScaleDTO, ScreeningScaleType, ScreeningSubmitResult, StatsOverviewDTO, TrustedContact, WarmSosResult } from '../types';

const API_BASE = (import.meta.env?.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '');
const SESSION_KEY = 'mindcare_main_session';
const CHAT_KEY = 'mindcare_main_chat_session';
const CHAT_PENDING_KEY = 'mindcare_pending_chat';
export interface PendingChat { sessionId: string; id: string; text: string; followup: boolean; createdAt: string }
export interface ChatTurn { user_message: MainChatMessage; assistant_message: MainChatMessage; analysis_queued: boolean; safety_guidance?: SafetyGuidance }
export type ChatRequestState = { status: 'completed'; result: ChatTurn } | { status: 'pending' | 'stale' | 'not_found'; retry_after_seconds: number };
export function readPendingChat(): PendingChat | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(CHAT_PENDING_KEY) || 'null');
    if (value?.userId === getSession()?.user.id && typeof value?.turn?.id === 'string' && typeof value.turn.sessionId === 'string' && typeof value.turn.text === 'string') return value.turn;
  } catch { /* Corrupt storage does not replace server history. */ }
  return null;
}
export function savePendingChat(turn: PendingChat | null) {
  if (turn) sessionStorage.setItem(CHAT_PENDING_KEY, JSON.stringify({ userId: getSession()?.user.id, turn }));
  else sessionStorage.removeItem(CHAT_PENDING_KEY);
}
export const AUTH_EXPIRED_EVENT = 'mindcare:auth-expired';
export interface SessionUser { id: string; display_name: string; role: 'user' | 'support' | 'safety_moderator' | 'admin'; email?: string; timezone?: string }
export interface AdminUser extends SessionUser {
  email: string;
  status: 'active' | 'inactive';
  created_at: string;
}
export interface AdminAnalysisRun {
  id: string;
  analysis_type: 'light' | 'deep';
  status: string;
  model_version: string;
  pipeline_version: string;
  created_at: string;
  completed_at: string | null;
}
export interface RagIndexStatus {
  status: string;
  index_version: string;
  embedding_model: string;
  approved_documents: number;
  built_at: string;
}

export const safetyConsentLabels = {
  ai_journal_personalization: 'Dùng nhật ký để cá nhân hóa phản hồi AI',
  journal_safety_analysis: 'Phân tích tín hiệu an toàn trong nhật ký',
  cross_source_risk_analysis: 'Kết hợp các nguồn dữ liệu đã được phép để đánh giá an toàn',
  trusted_contact_auto_alert: 'Cho phép cảnh báo SMS tự động khi đủ điều kiện',
  trusted_contact_email_alert: 'Cho phép gửi email cảnh báo khẩn cấp cho người tin cậy',
  human_review_disclosure: 'Chia sẻ nội dung cần thiết với điều phối viên khi họ xem xét hồ sơ',
} as const;
export type SafetyConsentKey = keyof typeof safetyConsentLabels;
export interface SafetyConsent { flat: Record<SafetyConsentKey, boolean>; data_shared_disclosure: string }
export interface SafetyContact {
  id: string;
  phone_verification_status: string;
  recipient_acceptance_status: string;
  consent_auto_alert: boolean;
  effective_auto_alert: boolean;
  consent_auto_email_alert?: boolean;
  effective_auto_email_alert?: boolean;
  is_safe_contact: boolean;
  is_active: boolean;
}
export interface SafetyContacts { items: SafetyContact[]; global_auto_alert_consent: boolean; global_auto_email_alert_consent?: boolean; email_alert_available?: boolean; email_alert_repeat_per_event?: boolean; delivery_mode: string; data_shared_disclosure: string }
export interface SafetyAlertStatus { id: string; channel?: 'SMS' | 'EMAIL'; status: string; delivery_mode: string; created_at: string }
type StaffUser = Pick<SessionUser, 'id' | 'display_name' | 'role'>;
export interface RiskCaseSummary {
  id: string;
  user_reference: string;
  current_priority: string;
  status: string;
  is_overdue: boolean;
  assigned_moderator: StaffUser | null;
  created_at: string;
  sms_status: string;
  email_alert_status?: string;
  moderator_notification_status: string;
}
export interface RiskCasePage {
  items: RiskCaseSummary[];
  page: number;
  limit: number;
  total: number;
  metrics: Record<string, number | string>;
  available_moderators: StaffUser[];
}
export interface RiskCaseDetail extends RiskCaseSummary {
  viewer_permissions: Record<'can_view_sensitive_evidence' | 'can_acknowledge' | 'can_assign' | 'can_update_notes' | 'can_resolve' | 'can_reopen', boolean>;
  evidence_redacted_reason: string | null;
  minimal_evidence: { evidence_id: string; source_type: string; minimal_excerpt: string }[];
  assessment_history: { id: string; source_type: string; final_route: string; assessment_status: string; created_at: string }[];
  notification_history: {
    id: string; channel: string; status: string; delivery_mode: string; attempt_count: number; created_at: string;
    provider_name?: string | null; provider_message_id?: string | null; provider_status?: string | null;
    masked_recipient?: string | null; last_attempted_at?: string | null; delivered_at?: string | null;
    last_error_code?: string | null;
  }[];
  action_timeline: {
    id: string; actor_name: string; action_type: string; created_at: string;
    details: { resolution_code?: string; previous_resolution_code?: string };
    previous_resolution_note?: string;
  }[];
  moderator_notes: string;
  support_actions: { action: string; recorded_at: string }[];
  resolved_at: string | null;
  resolution_code: string | null;
  resolution_note: string;
}
type RiskCaseUpdate = { status?: 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'FOLLOW_UP'; moderator_note?: string; support_action?: string };
export interface AuthSession { access_token: string; expiresAt: number; user: SessionUser }
export interface Preferences { reminder_enabled: boolean; reminder_time: string | null; timezone: string }
export interface MainAlert { id: string; status: string; severity: string; trigger_type: string; created_at: string; reason?: string; assigned?: boolean; sent_count?: number }
export type AnalysisStatus = 'queued' | 'running' | 'completed' | 'failed' | 'outdated';
export interface AnalysisRun {
  id: string; analysis_type: 'light' | 'deep'; status: AnalysisStatus;
  period_start: string; period_end: string; failure_code: string | null;
  report_available?: boolean; sufficiency_status: string;
}
export interface InputReview {
  run_id: string; source_type: 'check_in' | 'journal'; source_id: string; source_date: string;
  decision: 'CONTINUE' | 'ASK_FOLLOWUP' | 'SAFETY'; question_code: string | null;
  question: string | null; response_status: 'pending' | 'answered' | 'skipped' | 'not_required';
  sufficiency_status: string; missing_fields: string[]; safety_alert_id: string | null;
  severity: string | null; truth_verified: false; rules_version: string;
}
export interface AIReport {
  run_id: string; status: AnalysisStatus; is_current: boolean;
  period: { start: string; end: string }; completed_at: string; model_version: string;
  sufficiency: { status: string; observed_days: number | null };
  report: {
    summary: string; concern_level: string;
    emotion_summary: { top_label?: string; context_limits?: Record<string, { total: number; included: number; truncated_texts: number }> };
    contributing_factors: (string | { code?: string; text?: string })[];
    recommendations: (string | { type: string; text: string })[];
  };
}
export interface Page<T> { items: T[]; page: number; limit: number; total: number }
interface MainCheckIn { id: string; checkin_date: string; mood_level: number | null; stress_level: number | null; sleep_hours: number | null; note: string; recorded_at: string; mood_label?: string; stress_label?: string; sleep_quality?: CheckIn['sleepQuality'] | ''; emotions?: string[]; allow_ai_personalize?: boolean }
interface MainJournal { checkin_date?: string; checkin_id?: string | null; id: string; content: string; experienced_at: string; created_at: string; title?: string; tag?: string; emotions?: string[]; mood_score?: number | null; image_data?: string | null; allow_ai_ref?: boolean; ai_estimate_label?: string; ai_estimate_score?: number | null; ai_estimate_model?: string; analysis_status?: string }
interface MainContact { id: string; display_name: string; relationship: string; contact_type: 'phone' | 'email'; contact_value: string; verification_status: string; alert_sharing_enabled: boolean; is_active?: boolean; is_safe_contact?: boolean }
interface MainChatMessage { id: string; role: 'user' | 'assistant'; content: string; created_at: string; reply_to_message_id?: string | null; safety_guidance?: SafetyGuidance; metadata?: { status?: string; fallback_kind?: ChatMessage['fallbackKind']; stage?: string; strategy?: string; client_message_id?: string; extracted_checkin_proposal?: ChatCheckinProposal; proposal_status?: ChatMessage['proposalStatus']; feedback?: ChatFeedback } }
export interface CommunityPost {
  id: string; alias: string; title: string; content: string; topic: string; replies_allowed: boolean;
  reply_count: number; status: 'published' | 'hidden'; content_warning: string | null; is_own: boolean; created_at: string; updated_at: string;
}
export interface CommunityReply { id: string; post_id: string; alias: string; content: string; status: 'published' | 'hidden'; is_own: boolean; created_at: string }
export interface CommunityInboxReply extends CommunityReply { post: CommunityPost }
export type CommunityPostInput = Pick<CommunityPost, 'title' | 'content' | 'topic' | 'replies_allowed'>;
export interface CommunityReport { id: string; reason: string; status: 'open' | 'resolved'; target_type: 'post' | 'reply'; target_id: string; post_id: string; content: string; target_status: 'published' | 'hidden'; created_at: string }
export function mapCommunityLetter(row: CommunityPost): CommunityLetterDTO {
  const created = new Date(row.created_at);
  return { id: row.id, alias: row.alias, title: row.title, content: row.content, topic: row.topic,
    time: created.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    date: created.toLocaleDateString('vi-VN'), replyCount: row.reply_count,
    repliesAllowed: row.replies_allowed, status: row.status, decision: 'not_automatically_assessed',
    contentWarning: row.content_warning, isOwn: row.is_own };
}
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
const ERRORS: Record<string, string> = {
  CONFLICT_WITH_EXISTING_CHECKIN: 'Thông tin khác với check-in đã lưu. Hãy sửa đề xuất cho khớp hoặc cập nhật check-in trong màn hình Check-in.',
  PROPOSAL_ALREADY_HANDLED: 'Đề xuất đã được xử lý. Hãy tải lại cuộc trò chuyện.',
  CONTEXT_TOO_LONG: 'Tin nhắn quá dài để xử lý. Hãy chia sẻ ngắn hơn.',
  SESSION_NOT_FOUND: 'Cuộc trò chuyện không còn tồn tại. Hãy chọn hoặc tạo cuộc trò chuyện khác.',
  INPUT_REVIEW_OUTDATED: 'Bản ghi đã thay đổi. Câu hỏi này không còn áp dụng; hãy dùng thông tin mới nhất.',
  INPUT_REVIEW_CLOSED: 'Câu hỏi này đã được xử lý. Hãy tải lại để xem trạng thái mới nhất.',
  CHECKIN_REQUIRED: 'Hãy check-in tâm trạng và mức căng thẳng trước khi viết nhật ký.',
  CHECKIN_INCOMPLETE: 'Hãy hoàn tất tâm trạng và mức căng thẳng trong check-in.',
  INVALID_CREDENTIALS: 'Email hoặc mật khẩu không đúng.', EMAIL_ALREADY_EXISTS: 'Email này đã có tài khoản.',
  PASSWORD_POLICY_FAILED: 'Mật khẩu chưa đạt yêu cầu. Hãy dùng mật khẩu dài và khó đoán hơn.',
  UNAUTHENTICATED: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', ROLE_FORBIDDEN: 'Tài khoản không có quyền thực hiện thao tác này.',
  CALL_POC_DISABLED: 'Thử nghiệm cuộc gọi đang tắt.',
  CALL_POC_ACCOUNT_FORBIDDEN: 'Tài khoản này chưa được cấp quyền thử nghiệm cuộc gọi.',
  CALL_POC_NOT_CONFIGURED: 'Máy chủ thử nghiệm cuộc gọi chưa được cấu hình.',
  CONSULTATION_DISABLED: 'Kết nối chuyên gia đang tạm tắt.',
  EXPERT_UNAVAILABLE: 'Chuyên gia hiện không nhận lịch.',
  CONSULTATION_SELF_BOOKING: 'Bạn không thể đặt lịch với chính mình.',
  CONSULTATION_START_IN_PAST: 'Hãy chọn thời gian trong tương lai.',
  CONSULTATION_CONFLICT: 'Khung giờ vừa có thay đổi hoặc trùng lịch. Hãy thử lại hoặc chọn giờ khác.',
  CONSULTATION_EXPERT_REQUIRED: 'Thao tác này dành cho chuyên gia phụ trách lịch.',
  CONSULTATION_INVALID_TRANSITION: 'Trạng thái lịch đã thay đổi. Hãy tải lại lịch.',
  CONSULTATION_NOT_JOINABLE: 'Bạn chỉ có thể vào phòng trong thời gian lịch đã xác nhận.',
  CONSULTATION_ROOM_UNAVAILABLE: 'Chưa thể mở phòng tư vấn. Hãy thử lại sau.',
  CONSULTATION_SLOT_UNAVAILABLE: 'Khung giờ này không còn mở. Hãy chọn giờ khác.',
  CONSULTATION_SLOT_OVERLAP: 'Khung giờ mới trùng với giờ bạn đã mở.',
  CONSULTATION_SLOT_RESERVED: 'Khung giờ có lịch hẹn. Hãy xử lý lịch hẹn trước khi đóng giờ.',
  CANNOT_REMOVE_LAST_ADMIN: 'Không thể gỡ quyền hoặc vô hiệu hóa tài khoản quản trị cuối cùng hay tài khoản đang đăng nhập.',
  RAG_INDEX_UNAVAILABLE: 'Chỉ mục tài liệu chưa sẵn sàng.',
  ACCOUNT_INACTIVE: 'Tài khoản hiện không hoạt động.', ENCRYPTION_UNAVAILABLE: 'Backend chưa cấu hình khóa mã hóa dữ liệu.',
  DECRYPTION_FAILED: 'Backend không giải mã được dữ liệu. Vui lòng kiểm tra khóa mã hóa.',
  JOB_QUEUE_UNAVAILABLE: 'Backend chưa có hàng đợi xử lý cho chức năng này.', MAIL_PROVIDER_UNAVAILABLE: 'Backend chưa cấu hình dịch vụ gửi email.',
  PROVIDER_UNAVAILABLE: 'Chưa có dịch vụ xác minh cho liên hệ này.', DUPLICATE_CHECKIN: 'Ngày này đã có check-in. Hãy cập nhật bản ghi hiện có.',
  REPLIES_DISABLED: 'Bài viết đã đóng phản hồi hoặc được người quản lý ẩn.',
  INVALID_JOURNAL_IMAGE: 'Ảnh không hợp lệ. Hãy dùng PNG, JPEG hoặc WebP tối đa 4 MB, 16 megapixel.',
  RATE_LIMITED: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.', MESSAGE_IN_PROGRESS: 'Tin nhắn trước vẫn đang được xử lý. Vui lòng chờ rồi thử lại.',
  SAFETY_DETECTOR_UNAVAILABLE: 'Chưa thể kiểm tra an toàn cho tin nhắn. Vui lòng thử lại sau.', CONSENT_REQUIRED: 'Bạn chưa cho phép sử dụng dữ liệu cho chức năng này.',
  REPORT_NOT_CONFIGURED: 'Dịch vụ báo cáo AI chưa sẵn sàng. Vui lòng liên hệ người quản lý ứng dụng.',
  REPORT_MODEL_UNAVAILABLE: 'Model AI miễn phí đã chọn hiện không khả dụng hoặc không hỗ trợ tạo báo cáo. Vui lòng kiểm tra cấu hình model hoặc thử lại sau.',
  REPORT_RATE_LIMITED: 'Dịch vụ AI đã đạt hạn mức miễn phí. Vui lòng thử lại sau.',
  REPORT_PROVIDER_UNAVAILABLE: 'Dịch vụ AI tạm thời không khả dụng. Vui lòng thử lại sau.',
  REPORT_TIMEOUT: 'Tạo báo cáo AI quá thời gian chờ. Bạn có thể thử tạo lại.',
  REPORT_INVALID_OUTPUT: 'AI chưa tạo được báo cáo hợp lệ. Bạn có thể thử lại.',
  REPORT_NO_DATA: 'Chưa có dữ liệu được phép dùng trong khoảng này. Hãy thêm dữ liệu hoặc kiểm tra quyền AI trong Cài đặt.',
  REPORT_CONTEXT_TOO_LONG: 'Dữ liệu vượt giới hạn xử lý của model. Hãy thử khoảng 7 ngày.',
  REPORT_DATA_CHANGED: 'Dữ liệu đã thay đổi trong khi phân tích. Hãy tạo lại báo cáo để dùng dữ liệu mới.',
  RUN_IN_PROGRESS: 'Bạn đang có một báo cáo được xử lý. Vui lòng chờ hoàn tất.',
  ANALYSIS_FAILED: 'Chưa tạo được báo cáo AI. Bạn có thể thử lại.',
  RESULT_NOT_READY: 'Báo cáo AI vẫn đang được xử lý.',
};
export const analysisFailureMessage = (code?: string | null) => ERRORS[code || 'ANALYSIS_FAILED'] || ERRORS.ANALYSIS_FAILED;
export function getSession(): AuthSession | null {
  try {
    const session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null') as AuthSession | null;
    if (session?.access_token && session.user?.id && session.expiresAt > Date.now()) return session;
  } catch { /* Invalid or unavailable session storage means signed out. */ }
  return null;
}
export function clearSession() { sessionStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(CHAT_KEY); sessionStorage.removeItem(CHAT_PENDING_KEY); }
export function errorMessage(error: unknown) { return error instanceof Error ? error.message : 'Không thực hiện được thao tác. Vui lòng thử lại.'; }
function unavailable(feature: string): never { throw new ApiError(501, 'FEATURE_UNAVAILABLE', `${feature} chưa được backend hỗ trợ.`); }
async function rawRequest(path: string, init: RequestInit = {}, auth = true, timeout = 20000): Promise<Response> {
  const session = getSession();
  if (auth && !session) {
    clearSession(); window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    throw new ApiError(401, 'UNAUTHENTICATED', ERRORS.UNAUTHENTICATED);
  }
  const headers = new Headers(init.headers); headers.set('Accept', 'application/json');
  if (init.body) headers.set('Content-Type', 'application/json');
  if (auth) headers.set('Authorization', `Bearer ${session!.access_token}`);
  const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(`${API_BASE}${path}`, { ...init, headers, signal: controller.signal, cache: 'no-store' });
    if (!response.ok) {
      const data = await response.json().catch(() => null); const code = data?.error?.code || `HTTP_${response.status}`;
      if (auth && response.status === 401) { clearSession(); window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT)); }
      throw new ApiError(response.status, code, ERRORS[code] || data?.error?.message || 'Yêu cầu không thành công.');
    }
    return response;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (controller.signal.aborted) throw new ApiError(0, 'TIMEOUT', 'Yêu cầu quá thời gian chờ. Chưa xác nhận được kết quả; hãy tải lại dữ liệu trước khi thử lại.');
    throw new ApiError(0, 'NETWORK_ERROR', 'Không kết nối được máy chủ. Dữ liệu chưa được xác nhận lưu.');
  } finally { clearTimeout(timer); }
}
async function request<T>(path: string, init: RequestInit = {}, auth = true, timeout?: number): Promise<T> {
  const response = await rawRequest(path, init, auth, timeout);
  if (response.status === 204) return undefined as T;
  const envelope = await response.json().catch(() => { throw new ApiError(502, 'INVALID_RESPONSE', 'Máy chủ không trả về JSON API. Hãy kiểm tra cấu hình proxy.'); });
  if (!envelope || !Object.hasOwn(envelope, 'data')) throw new ApiError(502, 'INVALID_RESPONSE', 'Máy chủ trả về dữ liệu không đúng định dạng API.');
  return envelope.data as T;
}
const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

export type CallMode = 'VOICE' | 'VIDEO';
export interface CallCredentials { url: string; token: string; end_at?: string }
export function requestCallPocToken(mode: CallMode) {
  return request<CallCredentials>('/dev/call-poc/token', json('POST', { mode }));
}

export type ConsultationStatus = 'REQUESTED' | 'CONFIRMED' | 'CANCELLED' | 'REJECTED' | 'COMPLETED';
export type ConsultationAction = 'accept' | 'reject' | 'cancel' | 'complete' | 'join';
export interface ConsultationExpert { id: string; display_name: string; specialty: string; bio: string }
export interface ConsultationSlot { id: string; start_at: string; end_at: string }
export interface ConsultationAvailability {
  can_manage: boolean;
  available: Array<ConsultationSlot & { expert: ConsultationExpert }>;
  own: Array<ConsultationSlot & { reserved: boolean }>;
}
export interface ConsultationBooking {
  id: string;
  expert: ConsultationExpert;
  counterpart_name: string;
  perspective: 'user' | 'expert';
  status: ConsultationStatus;
  mode: CallMode;
  start_at: string;
  end_at: string;
  allowed_actions: ConsultationAction[];
}

async function allPages<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const data = await request<Page<T>>(`${path}${path.includes('?') ? '&' : '?'}limit=100&page=${page}`);
    items.push(...data.items); if (items.length >= data.total || !data.items.length) return items;
  }
}
function dateParts(value: string) {
  const date = new Date(value);
  return { dayLabel: date.toLocaleDateString('vi-VN', { weekday: 'short' }), time: date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) };
}
export function mapCheckIn(row: MainCheckIn): CheckIn {
  return { id: row.id, date: row.checkin_date, ...dateParts(`${row.checkin_date}T12:00:00`), time: dateParts(row.recorded_at).time,
    mood: row.mood_level ?? 0, stress: row.stress_level ?? 0, sleepHours: row.sleep_hours ?? 0,
    missingFields: [...(row.mood_level === null ? ['mood' as const] : []), ...(row.stress_level === null ? ['stress' as const] : []), ...(row.sleep_hours === null ? ['sleepHours' as const] : [])],
    moodLabel: row.mood_label || (row.mood_level === null ? 'Chưa ghi nhận' : `Tâm trạng ${row.mood_level}/10`),
    stressLabel: row.stress_label || (row.stress_level === null ? 'Chưa ghi nhận' : `Căng thẳng ${row.stress_level}/10`),
    sleepQuality: row.sleep_quality || '', emotions: row.emotions || [], note: row.note || '', allowAiPersonalize: row.allow_ai_personalize ?? false, createdAt: new Date(row.recorded_at).getTime() };
}
function mapJournal(row: MainJournal): JournalEntry {
  return { id: row.id, checkinDate: row.checkin_date, checkinId: row.checkin_id || undefined, date: row.experienced_at, ...dateParts(row.experienced_at), title: row.title || row.content.split('\n').find(line => line.trim())?.slice(0, 80) || 'Nhật ký cá nhân',
    content: row.content, tag: row.tag || '', emotions: row.emotions || [], moodScore: row.mood_score ?? null, imageUrl: row.image_data || undefined,
    aiEstimateLabel: row.ai_estimate_label || 'Chưa phân tích', aiEstimateScore: row.ai_estimate_score ?? 0, aiEstimateModel: row.ai_estimate_model || '', analysisStatus: row.analysis_status || 'not_analyzed', aiBarWidth: (row.ai_estimate_score ?? 0) * 10, isEncrypted: true, allowAiRef: row.allow_ai_ref ?? false, createdAt: new Date(row.created_at).getTime() };
}
function journalFields(item: JournalEntry) {
  return { content: item.content, title: item.title, image_data: item.imageUrl || null, allow_ai_ref: item.allowAiRef };
}
function mapContact(row: MainContact): TrustedContact {
  return { id: row.id, name: row.display_name, relationship: row.relationship, phone: row.contact_value, contactType: row.contact_type,
    avatarLetter: row.display_name.charAt(0).toUpperCase(), status: row.verification_status === 'verified' ? 'confirmed' : 'pending',
    verificationStatus: row.verification_status, alertSharingEnabled: row.alert_sharing_enabled,
    isActive: row.is_active ?? true, isSafeContact: row.is_safe_contact ?? true,
    permissionScope: row.alert_sharing_enabled ? 'Cho phép chia sẻ cảnh báo sau khi được xem xét.' : 'Chưa cấp quyền chia sẻ cảnh báo.',
    onlyOnSos: true, shareLocation: false, allowAutoCrisisSos: false, neverShareJournal: true };
}
export function mapChatMessage(row: MainChatMessage): ChatMessage {
  return { id: row.id, sender: row.role, text: row.content, time: dateParts(row.created_at).time,
    status: row.metadata?.status, fallbackKind: row.metadata?.fallback_kind,
    clientMessageId: row.metadata?.client_message_id, delivery: 'sent', replyToMessageId: row.reply_to_message_id,
    proposal: row.metadata?.extracted_checkin_proposal, proposalStatus: row.metadata?.proposal_status,
    feedback: row.metadata?.feedback, safetyGuidance: row.safety_guidance };
}
export const DEFAULT_CONSENT_PROFILE: ConsentProfile = { allowAiCheckinPersonalize: false, allowAiJournalContext: false, allowAiChat: false, allowChatContext: false, allowAutoCrisisSos: false, shareCoarseLocationOnSos: false, sosFeatureEnabled: false };
// This is an unavailable presentation state, not a safety assessment.
export const DEFAULT_RISK_SNAPSHOT: RiskSnapshot = { available: false, rInst: 0, rEff: 0, currentTier: 'L0', floorTier: 'L0', floorExpiresAt: null, channelScores: { chat: 0, clin: 0, mood: 0, behav: 0 }, attribution: [], paradoxicalCalmDetected: false, adaptiveScreeningPrompt: null, updatedAt: '' };
export const DEFAULT_SAFETY_PLAN: SafetyPlanData = { warningSigns: [], internalCoping: [], safePlacesAndDistractions: [], trustedPeople: [], professionalContacts: [], safeEnvironmentSteps: [] };
export function estimateVietnameseSentiment(_text: string, _score = 0) { return { aiEstimateLabel: 'Chưa có phân tích AI', aiEstimateScore: 0, aiBarWidth: 0 }; }
export function detectOfflineTextRisk(_text: string) { return { level: 'L0' as import('../types').RiskTier, score: 0, matchedPhrase: null, isToxic: false, available: false }; }

export const apiClient = {
  getConsultationExperts: () => allPages<ConsultationExpert>('/consultations/experts'),
  getConsultationAvailability: (from: string, to: string) =>
    request<ConsultationAvailability>(`/consultations/availability?${new URLSearchParams({ from, to })}`),
  publishConsultationSlot: (start_at: string) =>
    request<ConsultationSlot>('/consultations/availability', json('POST', { start_at })),
  removeConsultationSlot: (id: string) =>
    request<void>(`/consultations/availability/${id}`, { method: 'DELETE' }),
  getConsultationBookings: () => allPages<ConsultationBooking>('/consultations/bookings'),
  createConsultationBooking: (input: { expert_id: string; start_at: string; mode: CallMode }) =>
    request<ConsultationBooking>('/consultations/bookings', json('POST', input)),
  updateConsultationBooking: (id: string, action: Exclude<ConsultationAction, 'join'>) =>
    request<ConsultationBooking>(`/consultations/bookings/${id}/status`, json('POST', { action })),
  getConsultationToken: (id: string) =>
    request<CallCredentials>(`/consultations/bookings/${id}/token`, json('POST', {})),
  async login(email: string, password: string): Promise<AuthSession> {
    const data = await request<{ access_token: string; expires_in: number; user: SessionUser }>('/auth/login', json('POST', { email, password }), false);
    const session = { access_token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000, user: data.user };
    clearSession(); sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); return session;
  },
  async register(email: string, password: string, displayName: string) {
    await request('/auth/register', json('POST', { email, password, display_name: displayName, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' }), false);
    return this.login(email, password);
  },
  async logout() { try { await request('/auth/logout', json('POST', {})); } finally { clearSession(); } },
  getProfile: () => request<SessionUser>('/me'),
  updateProfile: (data: { display_name: string }) => request<SessionUser>('/me', json('PATCH', data)),
  getPreferences: () => request<Preferences>('/me/preferences'),
  updatePreferences: (prefs: Pick<Preferences, 'reminder_enabled' | 'reminder_time'>) => request<Preferences>('/me/preferences', json('PATCH', prefs)),
  requestPasswordReset: (email: string) => request<{ message: string }>('/auth/password-reset/request', json('POST', { email }), false),
  confirmPasswordReset: (uid: string, token: string, newPassword: string) => request<void>('/auth/password-reset/confirm', json('POST', { uid, token, new_password: newPassword }), false),
  async exportData(): Promise<Blob> { return (await rawRequest('/me/data-export?format=json')).blob(); },
  async deleteAccount(password: string) { await request('/me/data-deletion', json('POST', { password, confirmation: 'DELETE_MY_ACCOUNT' })); clearSession(); },
  async checkHealth(): Promise<HealthStatusDTO> {
    // main has no /health: this tests the authenticated API, not the model.
    try { await request('/me'); return { status: 'connected', version: 'main', geminiConfigured: false, model: '', online: true }; }
    catch (error) { if (error instanceof ApiError && error.status === 401) throw error; return { status: 'unavailable', version: 'main', geminiConfigured: false, model: '', online: false }; }
  },
  async getRiskState(): Promise<RiskSnapshot> { return unavailable('Đánh giá rủi ro L0–L4'); },
  async getConsent(): Promise<ConsentProfile> {
    const data = await request<{ effective_scopes: Record<string, boolean> }>('/me/consents?include_history=false'); const scopes = data.effective_scopes;
    return { ...DEFAULT_CONSENT_PROFILE, allowAiCheckinPersonalize: !!scopes.ai_checkin, allowAiJournalContext: !!scopes.ai_journal, allowAiChat: !!scopes.ai_chat, allowChatContext: !!scopes.chat_context };
  },
  async setConsent(scope: string, enabled: boolean) { await request('/me/consents', json('POST', { scope, action: enabled ? 'grant' : 'revoke', policy_version: 'v1.0' })); },
  async updateConsent(profile: ConsentProfile): Promise<ConsentProfile> {
    const current = await this.getConsent();
    const fields = { allowAiCheckinPersonalize: 'ai_checkin', allowAiJournalContext: 'ai_journal', allowAiChat: 'ai_chat', allowChatContext: 'chat_context' } as const;
    for (const field of Object.keys(fields) as (keyof typeof fields)[]) if (Boolean(profile[field]) !== Boolean(current[field])) await this.setConsent(fields[field], Boolean(profile[field]));
    return this.getConsent();
  },
  getCommunityPosts: (mine = false, topic = '', page = 1) => request<Page<CommunityPost>>(`/community/posts?mine=${mine}&topic=${encodeURIComponent(topic)}&page=${page}&limit=20`),
  getCommunityLettersPage: async (mine = false, page = 1): Promise<Page<CommunityLetterDTO>> => {
    const result = await apiClient.getCommunityPosts(mine, '', page);
    return { ...result, items: result.items.map(mapCommunityLetter) };
  },
  getCommunityInbox: (page = 1) => request<Page<CommunityInboxReply>>(`/community/inbox?page=${page}&limit=20`),
  createCommunityPost: (fields: CommunityPostInput) => request<CommunityPost>('/community/posts', json('POST', fields)),
  updateCommunityPost: (id: string, fields: Partial<CommunityPostInput>) => request<CommunityPost>(`/community/posts/${id}`, json('PATCH', fields)),
  deleteCommunityPost: (id: string) => request<void>(`/community/posts/${id}`, { method: 'DELETE' }),
  getCommunityReplies: (id: string) => allPages<CommunityReply>(`/community/posts/${id}/replies`),
  createCommunityReply: (id: string, content: string) => request<CommunityReply>(`/community/posts/${id}/replies`, json('POST', { content })),
  updateCommunityReply: (id: string, content: string) => request<CommunityReply>(`/community/replies/${id}`, json('PATCH', { content })),
  deleteCommunityReply: (id: string) => request<void>(`/community/replies/${id}`, { method: 'DELETE' }),
  hideCommunityPost: (id: string, hidden = true) => request<void>(`/community/posts/${id}/hide`, json(hidden ? 'POST' : 'DELETE', {})),
  reportCommunityContent: (kind: 'post' | 'reply', id: string, reason: string) => request<{ id: string; status: string; message: string }>(`/community/${kind === 'post' ? 'posts' : 'replies'}/${id}/report`, json('POST', { reason })),
  getCommunityPreferences: () => request<{ blocked_topics: string[]; available_topics: string[] }>('/community/preferences'),
  saveCommunityPreferences: (blocked_topics: string[]) => request<{ blocked_topics: string[]; available_topics: string[] }>('/community/preferences', json('PUT', { blocked_topics })),
  getCommunityReports: (status: 'open' | 'resolved' = 'open') => allPages<CommunityReport>(`/admin/community/reports?status=${status}`),
  resolveCommunityReport: (id: string, status: 'open' | 'resolved') => request<CommunityReport>(`/admin/community/reports/${id}`, json('PATCH', { status })),
  moderateCommunityContent: (kind: 'post' | 'reply', id: string, status: 'published' | 'hidden', reason: string) => request(`/admin/community/${kind === 'post' ? 'posts' : 'replies'}/${id}`, json('PATCH', { status, reason })),
  async getTodayCheckIn(): Promise<{ date: string; checkIn: CheckIn | null; completed: boolean }> {
    const result = await request<Page<MainCheckIn> & { current_date: string; journal_ready: boolean }>('/me/checkins?today=true&limit=1');
    return { date: result.current_date, checkIn: result.items[0] ? mapCheckIn(result.items[0]) : null, completed: result.journal_ready };
  },
  async getCheckIns(): Promise<CheckIn[]> { return (await allPages<MainCheckIn>('/me/checkins')).map(mapCheckIn); },
  getPendingInputReviews: () => request<{ items: InputReview[] }>('/me/input-reviews'),
  answerInputReview: (runId: string, action: 'answer' | 'skip', answer?: string) =>
    request<InputReview>(`/me/analysis-runs/${runId}/clarification`, json('POST', { action, ...(action === 'answer' ? { answer } : {}) })),
  async createCheckIn(item: CheckIn) {
    const fields = { stress_level: item.stress, mood_level: item.mood, sleep_hours: item.sleepHours, note: item.note, mood_label: item.moodLabel, stress_label: item.stressLabel, sleep_quality: item.sleepQuality, emotions: item.emotions, allow_ai_personalize: item.allowAiPersonalize };
    const row = /^[0-9a-f]{8}-/i.test(item.id)
      ? await request<MainCheckIn & { light_analysis?: InputReview; safety_assessment?: SafetyAssessment }>(`/me/checkins/${item.id}`, json('PATCH', fields))
      : await request<MainCheckIn & { light_analysis?: InputReview; safety_assessment?: SafetyAssessment }>('/me/checkins', json('POST', { ...fields, checkin_date: item.date }));
    return { checkIn: mapCheckIn(row), riskSnapshot: DEFAULT_RISK_SNAPSHOT, lightAnalysis: row.light_analysis, safetyAssessment: row.safety_assessment };
  },
  async getJournals(): Promise<JournalEntry[]> {
    const rows = await allPages<{ id: string }>('/me/journals'); const result: JournalEntry[] = [];
    // List responses contain previews; fetch full text before allowing editing.
    for (let index = 0; index < rows.length; index += 5) result.push(...await Promise.all(rows.slice(index, index + 5).map(row => request<MainJournal>(`/me/journals/${row.id}`).then(mapJournal))));
    return result;
  },
  async createJournal(item: JournalEntry) {
    const row = await request<MainJournal & { light_analysis?: InputReview; safety_assessment?: SafetyAssessment }>('/me/journals', json('POST', { ...journalFields(item), experienced_at: new Date(item.createdAt).toISOString() }));
    return { journal: mapJournal(row), riskSnapshot: DEFAULT_RISK_SNAPSHOT, lightAnalysis: row.light_analysis, safetyAssessment: row.safety_assessment };
  },
  async updateJournal(id: string, item: JournalEntry) {
    const row = await request<MainJournal & { light_analysis?: InputReview; safety_assessment?: SafetyAssessment }>(`/me/journals/${id}`, json('PATCH', journalFields(item)));
    return { journal: mapJournal(row), riskSnapshot: DEFAULT_RISK_SNAPSHOT, lightAnalysis: row.light_analysis, safetyAssessment: row.safety_assessment };
  },
  async deleteJournal(id: string) { await request(`/me/journals/${id}`, { method: 'DELETE' }); return { deleted: true }; },
  getJournalPrompts: () => request<{ items: { id: string; text: string }[] }>('/me/journal-prompts'),
  async getContacts(): Promise<TrustedContact[]> { return (await request<{ items: MainContact[] }>('/me/trusted-contacts')).items.map(mapContact); },
  async createContact(item: TrustedContact): Promise<TrustedContact> {
    const value = item.contactType === 'email' ? item.phone.trim() : item.phone.replace(/[\s.()\-]/g, '');
    const row = await request<{ id: string; display_name: string; contact_type: 'email' | 'phone'; verification_status: string }>('/me/trusted-contacts', json('POST', { display_name: item.name, relationship: item.relationship, contact_type: item.contactType || 'phone', contact_value: value }));
    return mapContact({ ...row, display_name: row.display_name || item.name.trim(), contact_type: row.contact_type || item.contactType || 'phone', relationship: item.relationship.trim(), contact_value: value, alert_sharing_enabled: false });
  },
  async updateContact(id: string, patch: Partial<TrustedContact>): Promise<TrustedContact> {
    const fields: Record<string, unknown> = {};
    if (patch.name !== undefined) fields.display_name = patch.name;
    if (patch.relationship !== undefined) fields.relationship = patch.relationship;
    if (patch.phone !== undefined) fields.contact_value = patch.contactType === 'email' ? patch.phone.trim() : patch.phone.replace(/[\s.()\-]/g, '');
    if (patch.contactType) fields.contact_type = patch.contactType;
    if (Object.keys(fields).length) await request(`/me/trusted-contacts/${id}`, json('PATCH', fields));
    return (await this.getContacts()).find(contact => contact.id === id)!;
  },
  async deleteContact(id: string) { await request(`/me/trusted-contacts/${id}`, { method: 'DELETE' }); return { deleted: true }; },
  acceptContactInvitation: (token: string, acceptEmailAlerts = false) => request<void>('/trusted-contact-invitations/accept', json('POST', { token, ...(acceptEmailAlerts && { accept_email_alerts: true }) }), false),
  declineContactInvitation: (token: string) => request<void>('/trusted-contact-invitations/decline', json('POST', { token }), false),
  requestContactVerification: (id: string) => request<{ verification_request_status: string }>(`/me/trusted-contacts/${id}/verification-request`, json('POST', {})),
  getSafetyConsents: () => request<SafetyConsent>('/safety/consent'),
  updateSafetyConsent: (key: SafetyConsentKey, enabled: boolean) => request<SafetyConsent>('/safety/consent', json('PATCH', { [key]: enabled })),
  getSafetyContacts: () => request<SafetyContacts>('/safety/trusted-contacts'),
  getTrustedContactAlertStatuses: async () => (await request<{ trusted_contact_alerts: SafetyAlertStatus[] }>('/safety/notifications')).trusted_contact_alerts,
  sendPhoneOtp: (id: string) => request<{ delivery_mode: string; sandbox_otp_preview?: string; expires_in_seconds: number }>(`/safety/trusted-contacts/${id}/verify`, json('POST', { action: 'send_otp' })),
  confirmPhoneOtp: (id: string, otp: string, accepted: boolean) => request<SafetyContact>(`/safety/trusted-contacts/${id}/verify`, json('POST', { action: 'confirm_otp', otp_code: otp, recipient_accepted: accepted })),
  setContactAutoAlert: (id: string, enabled: boolean) => request<SafetyContact>(`/safety/trusted-contacts/${id}`, json('PATCH', { consent_auto_alert: enabled })),
  setContactEmailAlert: (id: string, enabled: boolean) => request<SafetyContact>(`/safety/trusted-contacts/${id}`, json('PATCH', { consent_auto_email_alert: enabled })),
  reportUnsafeContact: (id: string) => request<SafetyContact>(`/safety/trusted-contacts/${id}/report-unsafe`, json('POST', {})),
  getRiskCases: (filters: URLSearchParams) => request<RiskCasePage>(`/admin/risk-cases?${filters}`),
  getAdminUsers: (query: string) => request<Page<AdminUser>>(`/admin/users?${query}`),
  updateAdminUser: (id: string, changes: Pick<AdminUser, 'role' | 'status'>) =>
    request<Pick<AdminUser, 'id' | 'role' | 'status'>>(`/admin/users/${id}`, json('PATCH', changes)),
  getAdminAnalysisRuns: (query: string) => request<Page<AdminAnalysisRun>>(`/admin/analysis-runs?${query}`),
  getRagIndexStatus: () => request<RagIndexStatus>('/admin/rag-index/status'),
  getRiskCase: (id: string) => request<RiskCaseDetail>(`/admin/risk-cases/${id}`),
  acknowledgeRiskCase: (id: string) => request<RiskCaseDetail>(`/admin/risk-cases/${id}/acknowledge`, json('POST', {})),
  assignRiskCase: (id: string, moderatorId: string) => request<RiskCaseDetail>(`/admin/risk-cases/${id}/assign`, json('POST', { moderator_id: moderatorId })),
  updateRiskCase: (id: string, patch: RiskCaseUpdate) => request<RiskCaseDetail>(`/admin/risk-cases/${id}`, json('PATCH', patch)),
  resolveRiskCase: (id: string, code: string, note: string) => request<RiskCaseDetail>(`/admin/risk-cases/${id}/resolve`, json('POST', { resolution_code: code, resolution_note: note })),
  reopenRiskCase: (id: string) => request<RiskCaseDetail>(`/admin/risk-cases/${id}/reopen`, json('POST', {})),
  async setContactSharing(id: string, enabled: boolean) { await this.setConsent(`share_alert_contact:${id}`, enabled); },
  async getSafetyPlan(): Promise<SafetyPlanData> {
    const row = await request<{ coping_steps: { order: number; title: string }[]; personal_notes: string; updated_at: string } | null>('/me/safety-plan');
    return row ? { ...DEFAULT_SAFETY_PLAN, internalCoping: [...row.coping_steps].sort((a, b) => a.order - b.order).map(step => step.title), personalNotes: row.personal_notes, updatedAt: row.updated_at } : { ...DEFAULT_SAFETY_PLAN };
  },
  async saveSafetyPlan(plan: SafetyPlanData): Promise<SafetyPlanData> {
    await request('/me/safety-plan', json('PUT', { enabled: true, coping_steps: plan.internalCoping.map((title, index) => ({ order: index + 1, title })), personal_notes: plan.personalNotes || '' })); return this.getSafetyPlan();
  },
  requestHumanSupport: (message: string) => request<{ alert_id: string; status: string; message: string }>('/me/support-requests', json('POST', { message, preferred_support: 'human' })),
  getAlerts: () => allPages<MainAlert>('/me/alerts'),
  getNotifications: () => allPages<{ id: string; title: string; safe_message: string; is_read: boolean }>('/me/notifications'),
  markNotificationRead: (id: string) => request(`/me/notifications/${id}`, json('PATCH', { is_read: true })),
  getDashboard: (query = '') => request<{ coverage: { observed_days: number; total_days: number }; series: { date: string; observed: boolean; stress_level: number | null; mood_level: number | null; sleep_hours: number | null }[] }>(`/me/dashboard${query}`),
  getLatestReport: () => request<AIReport | null>('/me/analysis-reports/latest'),
  createAnalysisReport: (days: number) => request<{ run_id: string; status: AnalysisStatus }>('/me/analysis-runs', json('POST', { analysis_type: 'deep', window_days: days })),
  getAnalysisRuns: () => request<Page<AnalysisRun>>('/me/analysis-runs?type=deep&limit=1'),
  getAnalysisRun: (id: string) => request<AnalysisRun>(`/me/analysis-runs/${encodeURIComponent(id)}`),
  getAnalysisReport: (id: string) => request<AIReport>(`/me/analysis-runs/${encodeURIComponent(id)}/report`),
  getReportPreview: (query = '') => request<{ observed_days: number; metrics: { avg_mood: number | null; avg_stress: number | null; avg_sleep: number | null } }>(`/me/reports/preview${query}`),
  getTrends: (metric: string, window = 7) => request<{ change: number | null; data_status: string }>(`/me/trends?metric=${encodeURIComponent(metric)}&window=${window}`),
  getReviewAlerts: (role: SessionUser['role']) => allPages<MainAlert>(role === 'admin' ? '/admin/alerts?status=pending_review' : '/support/alerts'),
  getReviewDetail: (id: string) => request<MainAlert>(`/support/alerts/${id}`),
  reviewAlert: (id: string, decision: 'approve' | 'reject', reason: string) => request(`/support/alerts/${id}/review`, json('POST', { decision, reason })),
  getSupportUsers: () => allPages<SessionUser>('/admin/users?role=support&status=active'),
  assignAlert: (id: string, reviewer: string) => request(`/admin/alerts/${id}/assign`, json('POST', { reviewer_user_id: reviewer })),
  async loadChat(): Promise<ChatMessage[]> {
    const page = await request<Page<{ id: string }>>('/me/chat/sessions?limit=1');
    if (!page.items.length) { sessionStorage.removeItem(CHAT_KEY); return []; }
    sessionStorage.setItem(CHAT_KEY, page.items[0].id); return this.getChatMessages(page.items[0].id);
  },
  async getChatMessages(id: string): Promise<ChatMessage[]> {
    let result: ChatMessage[] = []; let cursor: string | null = null;
    do {
      const page: { items: MainChatMessage[]; next_cursor: string | null } = await request(`/me/chat/sessions/${id}/messages?limit=100${cursor ? `&cursor=${cursor}` : ''}`);
      result = [...page.items.map(mapChatMessage), ...result]; cursor = page.next_cursor;
    } while (cursor); return result;
  },
  listChatSessions: () => allPages<ChatSessionInfo>('/me/chat/sessions'),
  selectChat(id: string) { sessionStorage.setItem(CHAT_KEY, id); },
  selectedChat() { return sessionStorage.getItem(CHAT_KEY); },
  async newChat(title = '') { const session = await request<ChatSessionInfo>('/me/chat/sessions', json('POST', { title })); sessionStorage.setItem(CHAT_KEY, session.id); return session; },
  updateChat: (id: string, patch: { title?: string; followup_enabled?: boolean }) => request<ChatSessionInfo>(`/me/chat/sessions/${id}`, json('PATCH', patch)),
  async deleteChat(id: string) { await request(`/me/chat/sessions/${id}`, { method: 'DELETE' }); if (sessionStorage.getItem(CHAT_KEY) === id) sessionStorage.removeItem(CHAT_KEY); },
  chatRequestStatus: (sessionId: string, clientId: string) => request<ChatRequestState>(`/me/chat/sessions/${sessionId}/requests/${encodeURIComponent(clientId)}`),
  recoverChatRequest: (sessionId: string, clientId: string) => request<ChatRequestState>(`/me/chat/sessions/${sessionId}/requests/${encodeURIComponent(clientId)}`, json('POST', {})),
  chatFeedback: (id: string, feedback: ChatFeedback) => request<{ feedback: ChatFeedback }>(`/me/chat/messages/${id}/feedback`, json('PATCH', feedback)),
  confirmChatCheckin: (id: string, confirm: boolean, proposal?: ChatCheckinProposal) => request<{ proposal_status: 'confirmed' | 'rejected'; checkin_id?: string }>(`/me/chat/messages/${id}/confirm-checkin`, json('POST', { confirm, ...(confirm ? proposal : {}) })),
  async sendChat(message: string, clientMessageId: string, sessionId?: string, followup = true) {
    if (!sessionId && !sessionStorage.getItem(CHAT_KEY)) await this.newChat();
    return request<ChatTurn>(`/me/chat/sessions/${sessionId || sessionStorage.getItem(CHAT_KEY)}/messages`, json('POST', { message, client_message_id: clientMessageId, allow_followup_question: followup }), true, 150000);
  },
  async getCommunityLetters(): Promise<CommunityLetterDTO[]> {
    const [feed, mine] = await Promise.all([allPages<CommunityPost>('/community/posts'), allPages<CommunityPost>('/community/posts?mine=true')]);
    return [...new Map([...feed, ...mine].map(post => [post.id, post])).values()]
      .sort((a, b) => b.created_at.localeCompare(a.created_at)).map(mapCommunityLetter);
  },
  async getStatsOverview(_items: CheckIn[] = []): Promise<StatsOverviewDTO> { return unavailable('Tổng hợp thống kê theo hợp đồng v2'); },
  async getScreeningScale(_scale: ScreeningScaleType): Promise<ScreeningScaleDTO> { return unavailable('Sàng lọc PHQ/GAD'); },
  async submitScreening(_scale: ScreeningScaleType, _answers: Record<string, number>): Promise<ScreeningSubmitResult> { return unavailable('Sàng lọc PHQ/GAD'); },
  async moderateContent(_payload: unknown): Promise<ModerationResponse> { return unavailable('Kiểm duyệt cộng đồng'); },
  async triggerWarmSos(_payload: unknown): Promise<WarmSosResult> { return unavailable('Gửi SOS trực tiếp'); },
  async getEscalationEpisodes(): Promise<EscalationEpisodeDTO[]> { return unavailable('Ca can thiệp theo hợp đồng v2'); },
  async updateEpisodeStatus(_id: string, _payload: unknown): Promise<EscalationEpisodeDTO> { return unavailable('Cập nhật ca can thiệp v2'); },
  async triggerBreakGlass(_id: string, _payload: unknown): Promise<EscalationEpisodeDTO> { return unavailable('Break-glass'); },
  async verifyAuditChain(): Promise<AuditVerifyResult> { return unavailable('Kiểm chứng chuỗi audit'); },
};
export interface StreamMochiChatParams { message: string; history?: { sender: string; text: string }[]; latestCheckIn?: { mood: number; stress: number; sleepHours: number; allowAiPersonalize: boolean } }
export interface StreamMochiChatCallbacks { onMeta?: (meta: ChatStreamMetaEvent) => void; onChunk?: (text: string) => void; onSafetyRewrite?: (text: string) => void; onDone?: (text: string, verified: boolean) => void }
// Compatibility for old callback consumers: main returns JSON, not SSE.
export async function streamMochiChat(params: StreamMochiChatParams, callbacks: StreamMochiChatCallbacks) {
  const result = await apiClient.sendChat(params.message, crypto.randomUUID()); callbacks.onChunk?.(result.assistant_message.content); callbacks.onDone?.(result.assistant_message.content, false);
}
