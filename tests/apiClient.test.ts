import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { apiClient, ApiError, AUTH_EXPIRED_EVENT, clearSession, DEFAULT_CONSENT_PROFILE, DEFAULT_RISK_SNAPSHOT, getSession, mapChatMessage, mapCheckIn, readPendingChat, savePendingChat } from '../src/services/apiClient';
import type { CheckIn, JournalEntry } from '../src/types';
import type { CommunityInboxReply, CommunityPost } from '../src/services/apiClient';

class MemoryStorage {
  values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
  clear() { this.values.clear(); }
}
const storage = new MemoryStorage();
Object.defineProperty(globalThis, 'sessionStorage', { value: storage });
Object.defineProperty(globalThis, 'window', { value: new EventTarget() });
const loginData = { access_token: 'test-token', expires_in: 1800, user: { id: 'user-1', display_name: 'An', role: 'user' } };
const reply = (data: unknown, status = 200) => new Response(JSON.stringify({ data, meta: { request_id: 'test' } }), { status, headers: { 'Content-Type': 'application/json' } });
let calls: { path: string; init: RequestInit; body: any }[] = [];
let handler: (path: string, body: any) => Response = () => reply(null);
beforeEach(() => {
  storage.clear(); calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const path = String(url).replace('/api/v1', ''); const body = init.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ path, init, body });
    if (path === '/auth/login') return reply(loginData);
    return handler(path, body);
  };
});
const login = () => apiClient.login('an@example.test', 'password');

test('safety guidance survives chat history mapping with unchanged legacy message metadata', async () => {
  await login();
  const created_at = '2026-12-15T00:00:00Z';
  const safety_guidance = {
    ui_mode: 'urgent_crisis', assessment_status: 'VALID', case_id: 'case-1', case_status: 'OPEN',
    alert_disclosure: 'Đang chờ gửi.', moderator_disclosure: null, human_support_available: true,
  } as const;
  const assistant = { id: 'assistant', role: 'assistant', content: 'Hướng dẫn', created_at, metadata: { status: 'safety_override' } } as const;
  handler = path => path.includes('request-status') ? reply(null) : reply({ items: [{ ...assistant, safety_guidance }], next_cursor: null });
  const [message] = await apiClient.getChatMessages('session');
  assert.deepEqual(message.safetyGuidance, safety_guidance);
  assert.equal(mapChatMessage(assistant).safetyGuidance, undefined);
});

test('safety mutations send explicit recipient acceptance and only the selected consent', async () => {
  await login();
  handler = () => reply({});
  await apiClient.confirmPhoneOtp('contact-1', '123456', false);
  assert.deepEqual(calls.at(-1)?.body, { action: 'confirm_otp', otp_code: '123456', recipient_accepted: false });
  await apiClient.updateSafetyConsent('journal_safety_analysis', true);
  assert.equal(calls.at(-1)?.path, '/safety/consent');
  assert.deepEqual(calls.at(-1)?.body, { journal_safety_analysis: true });
  await apiClient.reportUnsafeContact('contact-1');
  assert.equal(calls.at(-1)?.path, '/safety/trusted-contacts/contact-1/report-unsafe');
});

test('chat selection, follow-up and session deletion target the selected server session', async () => {
  await login();
  handler = (path, body) => path.endsWith('/messages') ? reply({ user_message: { id: 'u' }, assistant_message: { id: 'a' } })
    : calls.at(-1)?.init.method === 'DELETE' ? new Response(null, { status: 204 }) : reply({ id: 'chosen', ...body });
  apiClient.selectChat('old');
  await apiClient.sendChat('Xin chào', 'stable-id', 'chosen', false);
  assert.equal(calls.at(-1)!.path, '/me/chat/sessions/chosen/messages');
  assert.equal(calls.at(-1)!.body.allow_followup_question, false);
  await apiClient.updateChat('chosen', { title: 'Học kỳ', followup_enabled: false });
  assert.equal(calls.at(-1)!.init.method, 'PATCH');
  assert.deepEqual(calls.at(-1)!.body, { title: 'Học kỳ', followup_enabled: false });
  apiClient.selectChat('chosen'); await apiClient.deleteChat('chosen');
  assert.equal(apiClient.selectedChat(), null);
});

test('reconciliation reads status and recovery posts without ever submitting inference', async () => {
  await login(); handler = () => reply({ status: 'stale', retry_after_seconds: 0 });
  assert.equal((await apiClient.chatRequestStatus('s', 'turn:1')).status, 'stale');
  assert.equal(calls.at(-1)!.path, '/me/chat/sessions/s/requests/turn%3A1');
  await apiClient.recoverChatRequest('s', 'turn:1');
  assert.equal(calls.at(-1)!.init.method, 'POST');
  assert.deepEqual(calls.at(-1)!.body, {});
  assert.equal(calls.filter(call => call.path.endsWith('/messages')).length, 0);
});

test('history maps proposal, feedback and reply links without exposing internal metadata', async () => {
  await login();
  handler = () => reply({ items: [
    { id: 'u', role: 'user', content: 'Mình ngủ 5 giờ', created_at: '2026-11-29T10:00:00Z', metadata: {
      client_message_id: 'turn-1', proposal_status: 'pending', extracted_checkin_proposal: { checkin_date: '2026-11-29', sleep_hours: 5 } } },
    { id: 'a', role: 'assistant', content: 'Mình lắng nghe.', created_at: '2026-11-29T10:00:01Z', reply_to_message_id: 'u',
      metadata: { status: 'ok', feedback: { helpful: true, recommendation_status: 'tried' }, source_refs: ['private'] } },
    { id: 'fallback', role: 'assistant', content: 'Bạn có thể thử lại.', created_at: '2026-11-29T10:00:02Z',
      metadata: { status: 'degraded', fallback_kind: 'invalid_response', fallback_reason: 'INVALID_MODEL_OUTPUT' } },
  ], next_cursor: null });
  const rows = await apiClient.getChatMessages('s');
  assert.equal(rows[0].proposal?.sleep_hours, 5);
  assert.equal(rows[0].clientMessageId, 'turn-1');
  assert.equal(rows[1].replyToMessageId, 'u');
  assert.equal(rows[1].feedback?.helpful, true);
  assert.equal('source_refs' in rows[1], false);
  assert.equal(rows[2].fallbackKind, 'invalid_response');
  assert.equal('fallback_reason' in rows[2], false);
});

test('proposal confirm, reject and feedback preserve the API contract', async () => {
  await login(); handler = () => reply({ proposal_status: 'confirmed' });
  await apiClient.confirmChatCheckin('u', true, { checkin_date: '2026-11-29', sleep_hours: 6 });
  assert.deepEqual(calls.at(-1)!.body, { confirm: true, checkin_date: '2026-11-29', sleep_hours: 6 });
  await apiClient.confirmChatCheckin('u', false);
  assert.deepEqual(calls.at(-1)!.body, { confirm: false });
  await apiClient.chatFeedback('a', { helpful: null, recommendation_status: 'saved' });
  assert.equal(calls.at(-1)!.path, '/me/chat/messages/a/feedback');
  assert.deepEqual(calls.at(-1)!.body, { helpful: null, recommendation_status: 'saved' });
});

test('pending turns survive reload but cannot leak into another account or logout', async () => {
  await login();
  const turn = { id: 'stable', sessionId: 's', text: 'Bản nháp', followup: false, createdAt: new Date().toISOString() };
  savePendingChat(turn); assert.deepEqual(readPendingChat(), turn);
  storage.setItem('mindcare_main_session', JSON.stringify({ ...getSession(), user: { id: 'other' } }));
  assert.equal(readPendingChat(), null);
  clearSession(); assert.equal(storage.getItem('mindcare_pending_chat'), null);
});

test('login is public; protected calls use JWT and never the demo client ID', async () => {
  await login(); handler = () => reply({ id: 'user-1' }); await apiClient.getProfile();
  assert.equal(new Headers(calls[0].init.headers).has('Authorization'), false);
  assert.equal(new Headers(calls[1].init.headers).get('Authorization'), 'Bearer test-token');
  assert.equal(new Headers(calls[1].init.headers).has('X-MindCare-Client-Id'), false);
  assert.equal(getSession()?.user.id, 'user-1');
});
test('expired session sends no API call and notifies the app', async () => {
  await login(); const session = getSession()!; storage.setItem('mindcare_main_session', JSON.stringify({ ...session, expiresAt: 1 }));
  let expired = 0; const listener = () => expired++; window.addEventListener(AUTH_EXPIRED_EVENT, listener);
  await assert.rejects(apiClient.getProfile(), (error: ApiError) => error.code === 'UNAUTHENTICATED');
  window.removeEventListener(AUTH_EXPIRED_EVENT, listener); assert.equal(expired, 1); assert.equal(calls.length, 1);
});
test('server 401 clears auth; business errors are surfaced without fallback data', async () => {
  await login(); handler = () => new Response(JSON.stringify({ error: { code: 'ENCRYPTION_UNAVAILABLE' } }), { status: 503 });
  await assert.rejects(apiClient.getJournals(), (error: ApiError) => error.status === 503 && error.code === 'ENCRYPTION_UNAVAILABLE');
  assert.ok(getSession());
  handler = () => new Response(JSON.stringify({ error: { code: 'UNAUTHENTICATED' } }), { status: 401 });
  await assert.rejects(apiClient.getProfile()); assert.equal(getSession(), null);
});
test('network failures cannot turn into a successful save', async () => {
  await login(); globalThis.fetch = async () => { throw new TypeError('offline'); };
  await assert.rejects(apiClient.createCheckIn({ id: '', date: '2026-11-20', mood: 6, stress: 4, sleepHours: 7, note: '' } as CheckIn), (error: ApiError) => error.code === 'NETWORK_ERROR');
});
test('all check-in pages load and null metrics remain explicitly missing', async () => {
  await login(); const row = { id: 'id', checkin_date: '2026-11-20', mood_level: null, stress_level: 0, sleep_hours: null, note: '', recorded_at: '2026-11-20T08:00:00Z' };
  handler = path => reply({ items: [row], total: 2, page: path.includes('page=2') ? 2 : 1, limit: 1 });
  const rows = await apiClient.getCheckIns(); assert.equal(rows.length, 2);
  assert.deepEqual(rows[0].missingFields, ['mood', 'sleepHours']); assert.equal(rows[0].stress, 0);
  assert.equal(mapCheckIn(row).moodLabel, 'Chưa ghi nhận');
});
test('check-in create and update send only main contract fields', async () => {
  await login(); handler = (_path, body) => reply({ id: 'abc', ...body, recorded_at: '2026-11-20T08:00:00Z' });
  const item = { id: 'ci-local', date: '2026-11-20', mood: 6, stress: 4, sleepHours: 7, note: 'Ghi chú', allowAiPersonalize: true } as CheckIn;
  await apiClient.createCheckIn(item);
  assert.deepEqual(calls.at(-1)!.body, { stress_level: 4, mood_level: 6, sleep_hours: 7, note: 'Ghi chú', allow_ai_personalize: true, checkin_date: '2026-11-20' });
  await apiClient.createCheckIn({ ...item, id: '12345678-1234-1234-1234-123456789abc' });
  assert.equal(calls.at(-1)!.init.method, 'PATCH'); assert.equal(Object.hasOwn(calls.at(-1)!.body, 'checkin_date'), false);
});
test('journal editing loads full content instead of saving a truncated preview', async () => {
  await login(); const full = 'Nội dung đầy đủ '.repeat(30);
  handler = path => path.includes('journals?') ? reply({ items: [{ id: 'journal-1', preview: full.slice(0, 120) }], total: 1 }) : reply({ id: 'journal-1', content: full, experienced_at: '2026-11-20T08:00:00Z', created_at: '2026-11-20T08:00:00Z' });
  const [journal] = await apiClient.getJournals(); assert.equal(journal.content, full); assert.equal(journal.moodScore, null);
  await apiClient.updateJournal(journal.id, { ...journal, content: full + 'Sửa' });
  assert.deepEqual(calls.find(call => call.init.method === 'PATCH')!.body, { content: full + 'Sửa', title: journal.title, image_data: null, allow_ai_ref: false });
});
test('consent changes are recorded only for changed scopes', async () => {
  await login(); let enabled = false;
  handler = (path, body) => { if (path === '/me/consents') { assert.equal(body.scope, 'ai_journal'); enabled = true; return reply({}); } return reply({ effective_scopes: { ai_journal: enabled } }); };
  const result = await apiClient.updateConsent({ ...DEFAULT_CONSENT_PROFILE, allowAiJournalContext: true });
  assert.equal(result.allowAiJournalContext, true); assert.equal(calls.filter(call => call.init.method === 'POST' && call.path === '/me/consents').length, 1);
});
test('contact status comes from the server; phone formatting is normalized', async () => {
  await login(); handler = (path, body) => path === '/me/trusted-contacts' && body ? reply({ id: 'contact-1' }, 201) : reply({ items: [{ id: 'contact-1', display_name: 'An', relationship: 'Bạn', contact_type: 'phone', contact_value: '+84912345678', verification_status: 'pending', alert_sharing_enabled: false }] });
  const contact = await apiClient.createContact({ name: 'An', relationship: 'Bạn', phone: '+84 912.345.678', status: 'confirmed' } as any);
  assert.equal(contact.status, 'pending'); assert.equal(calls.find(call => call.path === '/me/trusted-contacts' && call.body)!.body.contact_value, '+84912345678');
});
test('chat creates a persisted session and sends an idempotency ID, not client history', async () => {
  await login(); handler = (path, body) => path === '/me/chat/sessions' ? reply({ id: 'session-1' }, 201) : reply({ user_message: { id: 'user-message' }, assistant_message: { id: 'assistant-message', role: 'assistant', content: 'Chào bạn', metadata: { status: 'ok' } } }, 201);
  const result = await apiClient.sendChat('Xin chào', 'stable-id'); assert.equal(result.assistant_message.content, 'Chào bạn');
  assert.equal(calls.at(-1)!.path, '/me/chat/sessions/session-1/messages');
  assert.deepEqual(calls.at(-1)!.body, { message: 'Xin chào', client_message_id: 'stable-id', allow_followup_question: true });
  await apiClient.sendChat('Xin chào', 'stable-id'); assert.equal(calls.filter(call => call.path === '/me/chat/sessions').length, 1);
});
test('204 deletion is accepted; unsupported features never fabricate a result', async () => {
  await login(); handler = () => new Response(null, { status: 204 });
  assert.deepEqual(await apiClient.deleteJournal('journal-1'), { deleted: true });
  await assert.rejects(apiClient.getRiskState(), (error: ApiError) => error.code === 'FEATURE_UNAVAILABLE');
  await assert.rejects(apiClient.triggerWarmSos({})); assert.equal(DEFAULT_RISK_SNAPSHOT.available, false);
  clearSession(); assert.equal(getSession(), null);
});

test('invalid API HTML cannot be mistaken for JSON data', async () => {
  await login(); handler = () => new Response('<html>SPA</html>', { headers: { 'Content-Type': 'text/html' } });
  await assert.rejects(apiClient.getProfile(), (error: ApiError) => error.code === 'INVALID_RESPONSE');
});
test('successful journal creation uses the acknowledged response without a second read that could mask success', async () => {
  await login(); handler = path => {
    assert.equal(path, '/me/journals');
    return reply({ id: 'created-journal', content: 'Nội dung được lưu', experienced_at: '2026-11-20T08:00:00Z', created_at: '2026-11-20T08:00:00Z' }, 201);
  };
  const result = await apiClient.createJournal({ content: ' Nội dung được lưu ', createdAt: Date.parse('2026-11-20T08:00:00Z') } as JournalEntry);
  assert.equal(result.journal.id, 'created-journal'); assert.equal(result.journal.content, 'Nội dung được lưu');
  assert.equal(calls.filter(call => call.path.includes('journals')).length, 1);
});
test('safety plan uses main steps and private notes schema', async () => {
  await login(); handler = (_path, body) => body ? reply({}) : reply({ coping_steps: [{ order: 2, title: 'Bước hai' }, { order: 1, title: 'Bước một' }], personal_notes: 'Riêng tư', updated_at: '2026-11-20T08:00:00Z' });
  const result = await apiClient.saveSafetyPlan({ warningSigns: [], internalCoping: ['Bước một', 'Bước hai'], safePlacesAndDistractions: [], trustedPeople: [], professionalContacts: [], safeEnvironmentSteps: [], personalNotes: 'Riêng tư' });
  assert.deepEqual(calls.find(call => call.init.method === 'PUT')!.body, { enabled: true, coping_steps: [{ order: 1, title: 'Bước một' }, { order: 2, title: 'Bước hai' }], personal_notes: 'Riêng tư' });
  assert.deepEqual(result.internalCoping, ['Bước một', 'Bước hai']);
});
test('contact invitation can be accepted without login', async () => {
  handler = () => new Response(null, { status: 204 });
  await apiClient.acceptContactInvitation('signed-test-token');
  assert.equal(calls[0].path, '/trusted-contact-invitations/accept');
  assert.equal(new Headers(calls[0].init.headers).has('Authorization'), false);
});
test('review and assignment use the correct role-specific API paths', async () => {
  await login(); handler = () => reply({ items: [], total: 0 });
  await apiClient.getReviewAlerts('admin'); await apiClient.getReviewAlerts('support');
  await apiClient.assignAlert('alert-1', 'support-1'); await apiClient.reviewAlert('alert-1', 'reject', 'Lý do');
  assert.deepEqual(calls.slice(1).map(call => call.path), ['/admin/alerts?status=pending_review&limit=100&page=1', '/support/alerts?limit=100&page=1', '/admin/alerts/alert-1/assign', '/support/alerts/alert-1/review']);
  assert.deepEqual(calls.at(-1)!.body, { decision: 'reject', reason: 'Lý do' });
});

test('check-in metadata from server preserves labels, emotions, sleep quality and record permission', async () => {
  await login();
  const item = { id: 'local', date: '2026-11-20', mood: 8, stress: 2, sleepHours: 7.5, note: 'Đủ giấc', moodLabel: 'Vui', stressLabel: 'Nhẹ', sleepQuality: 'refreshed', emotions: ['Biết ơn'], allowAiPersonalize: false } as CheckIn;
  handler = (_path, fields) => reply({ id: 'confirmed', ...fields, recorded_at: '2026-11-20T08:00:00Z' });
  const { checkIn } = await apiClient.createCheckIn(item);
  assert.equal(checkIn.moodLabel, 'Vui'); assert.equal(checkIn.stressLabel, 'Nhẹ'); assert.equal(checkIn.sleepQuality, 'refreshed');
  assert.deepEqual(checkIn.emotions, ['Biết ơn']); assert.equal(checkIn.allowAiPersonalize, false);
  assert.equal(calls.at(-1)!.body.allow_ai_personalize, false);
});
test('journal saves content and permissions, keeps mood read-only from the server', async () => {
  await login();
  const item = { id: 'journal', title: 'Tiêu đề', content: 'Nội dung', tag: 'Vui', emotions: ['Vui'], moodScore: 0, imageUrl: 'data:image/png;base64,AAAA', allowAiRef: false, createdAt: Date.parse('2026-11-20T08:00:00Z'), aiEstimateScore: 9 } as JournalEntry;
  handler = (_path, fields) => reply({ ...fields, mood_score: 0, emotions: ['Vui'], id: 'journal', title: 'Tiêu đề từ máy chủ', image_data: 'data:image/jpeg;base64,NORMALIZED', ai_estimate_score: null, analysis_status: 'not_analyzed', experienced_at: '2026-11-20T08:00:00Z', created_at: '2026-11-20T08:00:00Z' });
  const { journal } = await apiClient.createJournal(item);
  assert.equal(journal.title, 'Tiêu đề từ máy chủ'); assert.equal(journal.imageUrl, 'data:image/jpeg;base64,NORMALIZED');
  assert.equal(journal.moodScore, 0); assert.equal(journal.aiEstimateScore, 0); assert.equal(journal.analysisStatus, 'not_analyzed');
  for (const field of ['ai_estimate_score', 'mood_score', 'emotions', 'tag']) assert.equal(Object.hasOwn(calls.at(-1)!.body, field), false); assert.deepEqual(journal.emotions, ['Vui']);
  await apiClient.updateJournal(item.id, { ...item, imageUrl: undefined }); assert.equal(calls.at(-1)!.body.image_data, null);
});
test('community CRUD, reports, preferences and moderation use authenticated main routes', async () => {
  await login(); handler = path => path.includes('?') ? reply({ items: [], total: 0, page: 1, limit: 20 }) : reply({});
  await apiClient.getCommunityPosts(true, 'Cảm xúc', 2);
  assert.equal(calls.at(-1)!.path, '/community/posts?mine=true&topic=C%E1%BA%A3m%20x%C3%BAc&page=2&limit=20');
  await apiClient.createCommunityPost({ title: 'A', content: 'B', topic: 'Cảm xúc', replies_allowed: true });
  await apiClient.updateCommunityPost('post', { replies_allowed: false });
  await apiClient.createCommunityReply('post', 'Phản hồi'); await apiClient.updateCommunityReply('reply', 'Sửa');
  await apiClient.reportCommunityContent('reply', 'reply', 'Cần xem xét');
  assert.equal(calls.at(-1)!.path, '/community/replies/reply/report'); assert.deepEqual(calls.at(-1)!.body, { reason: 'Cần xem xét' });
  await apiClient.saveCommunityPreferences(['Cảm xúc']); assert.deepEqual(calls.at(-1)!.body, { blocked_topics: ['Cảm xúc'] });
  await apiClient.moderateCommunityContent('post', 'post', 'hidden', 'Người quản lý quyết định');
  assert.equal(calls.at(-1)!.path, '/admin/community/posts/post');
  await apiClient.resolveCommunityReport('report', 'resolved'); assert.deepEqual(calls.at(-1)!.body, { status: 'resolved' });
  handler = () => new Response(null, { status: 204 });
  await apiClient.hideCommunityPost('post'); await apiClient.hideCommunityPost('post', false); assert.equal(calls.at(-1)!.init.method, 'DELETE');
  await apiClient.deleteCommunityReply('reply'); await apiClient.deleteCommunityPost('post');
});


test('daily journal gate uses backend account date and explicit completeness, preserving zero scores', async () => {
  await login();
  handler = path => {
    assert.equal(path, '/me/checkins?today=true&limit=1');
    return reply({ current_date: '2026-11-24', journal_ready: true, items: [{ id: 'checkin', checkin_date: '2026-11-24', mood_level: 0, stress_level: 0, sleep_hours: null, note: '', recorded_at: '2026-11-23T17:10:00Z' }], total: 1 });
  };
  const day = await apiClient.getTodayCheckIn();
  assert.equal(day.date, '2026-11-24'); assert.equal(day.completed, true); assert.equal(day.checkIn?.mood, 0); assert.equal(day.checkIn?.stress, 0);
  handler = () => reply({ current_date: '2026-11-24', journal_ready: false, items: [], total: 0 });
  assert.deepEqual(await apiClient.getTodayCheckIn(), { date: '2026-11-24', completed: false, checkIn: null });
});
test('journal gate and save failures are surfaced, never converted into successful check-in or journal', async () => {
  await login(); handler = () => new Response(JSON.stringify({ error: { code: 'CHECKIN_REQUIRED' } }), { status: 409 });
  await assert.rejects(apiClient.createJournal({ content: 'Bản nháp', createdAt: Date.now() } as JournalEntry), (error: ApiError) => error.code === 'CHECKIN_REQUIRED');
  globalThis.fetch = async () => { throw new TypeError('offline'); };
  await assert.rejects(apiClient.getTodayCheckIn(), (error: ApiError) => error.code === 'NETWORK_ERROR');
});

test('paper mailbox merges paginated feed and own letters without demo data or duplicate IDs', async () => {
  await login();
  const post = { id: 'own', alias: 'Mầm lá thật', title: 'Thư của tôi', content: 'Nội dung từ server', topic: 'Cảm xúc', replies_allowed: true, reply_count: 2, status: 'published', content_warning: null, is_own: true, created_at: '2026-11-20T08:00:00Z', updated_at: '2026-11-20T08:00:00Z' };
  handler = path => reply({ items: path.includes('mine=true') ? [{ ...post, id: 'hidden', status: 'hidden' }, post] : [post], total: path.includes('mine=true') ? 2 : 1 });
  const letters = await apiClient.getCommunityLetters();
  assert.equal(letters.length, 2); assert.equal(letters.find(item => item.id === 'hidden')?.status, 'hidden');
  assert.equal(letters[0].alias, 'Mầm lá thật'); assert.equal(letters[0].replyCount, 2); assert.equal(letters[0].decision, 'not_automatically_assessed');
});
test('paper mailbox preserves empty responses and surfaces failures instead of inserting sample letters', async () => {
  await login(); handler = () => reply({ items: [], total: 0 });
  assert.deepEqual(await apiClient.getCommunityLetters(), []);
  handler = () => new Response(JSON.stringify({ error: { code: 'SERVER_UNAVAILABLE' } }), { status: 503 });
  await assert.rejects(apiClient.getCommunityLetters(), (error: ApiError) => error.status === 503);
});

test('paper mailbox pages preserve server pagination without fetching other pages or per-letter details', async () => {
  await login();
  const post: CommunityPost = { id: 'own', alias: 'Server alias', title: 'Original title', content: 'Original content', topic: 'Study', replies_allowed: false, reply_count: 3, status: 'hidden', content_warning: 'Sensitive', is_own: true, created_at: '2026-11-20T08:00:00Z', updated_at: '2026-11-20T08:00:00Z' };
  handler = path => reply({ items: [{ ...post, is_own: path.includes('mine=true') }], page: path.includes('page=3') ? 3 : 1, limit: 20, total: 65 });
  const getLettersPage = apiClient.getCommunityLettersPage;
  const first = await getLettersPage();
  assert.equal(first.items[0].isOwn, false);
  const own = await getLettersPage(true, 3);
  assert.deepEqual({ page: own.page, limit: own.limit, total: own.total }, { page: 3, limit: 20, total: 65 });
  assert.equal(own.items.length, 1); assert.equal(own.items[0].id, 'own');
  assert.equal(own.items[0].title, post.title); assert.equal(own.items[0].content, post.content);
  assert.equal(own.items[0].replyCount, 3); assert.equal(own.items[0].repliesAllowed, false);
  assert.equal(own.items[0].status, 'hidden'); assert.equal(own.items[0].contentWarning, 'Sensitive');
  assert.equal(own.items[0].isOwn, true); assert.equal(own.items[0].decision, 'not_automatically_assessed');
  assert.deepEqual(calls.slice(1).map(call => call.path), [
    '/community/posts?mine=false&topic=&page=1&limit=20',
    '/community/posts?mine=true&topic=&page=3&limit=20',
  ]);
});

test('community inbox pages include their original post without per-post or reply-history requests', async () => {
  await login();
  const post: CommunityPost = { id: 'original-post', alias: 'Owner alias', title: 'Original title', content: 'Original content', topic: 'Study', replies_allowed: true, reply_count: 21, status: 'published', content_warning: null, is_own: true, created_at: '2026-11-20T08:00:00Z', updated_at: '2026-11-20T08:00:00Z' };
  const item: CommunityInboxReply = { id: 'reply-1', post_id: post.id, alias: 'Reply alias', content: 'Server reply', status: 'published', is_own: false, created_at: '2026-11-21T08:00:00Z', post };
  handler = path => reply({ items: [{ ...item, id: path.includes('page=2') ? 'reply-21' : item.id }], page: path.includes('page=2') ? 2 : 1, limit: 20, total: 21 });
  const first = await apiClient.getCommunityInbox();
  assert.deepEqual(first, { items: [item], page: 1, limit: 20, total: 21 });
  const second = await apiClient.getCommunityInbox(2);
  assert.deepEqual(second, { items: [{ ...item, id: 'reply-21' }], page: 2, limit: 20, total: 21 });
  assert.deepEqual(calls.slice(1).map(call => call.path), ['/community/inbox?page=1&limit=20', '/community/inbox?page=2&limit=20']);
  assert.equal(new Headers(calls.at(-1)!.init.headers).get('Authorization'), 'Bearer test-token');
});

test('bounded mailbox and inbox pages preserve empty server responses', async () => {
  await login();
  const empty = { items: [], page: 1, limit: 20, total: 0 };
  handler = () => reply(empty);
  assert.deepEqual(await apiClient.getCommunityLettersPage(), empty);
  assert.deepEqual(await apiClient.getCommunityInbox(), empty);
  assert.equal(calls.length, 3);
});

test('bounded mailbox and inbox failures stay errors without falling back to full history or sample data', async () => {
  await login();
  handler = () => new Response(JSON.stringify({ error: { code: 'SERVER_UNAVAILABLE', message: 'Temporarily unavailable' } }), { status: 503 });
  await assert.rejects(apiClient.getCommunityLettersPage(), (error: ApiError) => error.status === 503 && error.code === 'SERVER_UNAVAILABLE');
  await assert.rejects(apiClient.getCommunityInbox(), (error: ApiError) => error.status === 503 && error.code === 'SERVER_UNAVAILABLE');
  assert.deepEqual(calls.slice(1).map(call => call.path), ['/community/posts?mine=false&topic=&page=1&limit=20', '/community/inbox?page=1&limit=20']);
  globalThis.fetch = async () => { throw new TypeError('offline'); };
  await assert.rejects(apiClient.getCommunityLettersPage(), (error: ApiError) => error.code === 'NETWORK_ERROR');
  await assert.rejects(apiClient.getCommunityInbox(), (error: ApiError) => error.code === 'NETWORK_ERROR');
});

test('AI reports create the selected window and read persisted job status and report with JWT', async () => {
  await login();
  handler = () => reply({ run_id: 'run-1', status: 'queued' }, 202);
  assert.deepEqual(await apiClient.createAnalysisReport(30), { run_id: 'run-1', status: 'queued' });
  assert.equal(calls.at(-1)!.path, '/me/analysis-runs');
  assert.deepEqual(calls.at(-1)!.body, { analysis_type: 'deep', window_days: 30 });
  assert.equal(new Headers(calls.at(-1)!.init.headers).get('Authorization'), 'Bearer test-token');
  handler = () => reply({ items: [{ id: 'run-1', status: 'running' }], total: 1 });
  assert.equal((await apiClient.getAnalysisRuns()).items[0].status, 'running');
  assert.equal(calls.at(-1)!.path, '/me/analysis-runs?type=deep&limit=1');
  handler = () => reply({ id: 'run-1', status: 'completed' });
  assert.equal((await apiClient.getAnalysisRun('run-1')).status, 'completed');
  assert.equal(calls.at(-1)!.path, '/me/analysis-runs/run-1');
  handler = () => reply({ run_id: 'run-1', report: { summary: 'Tóm tắt thật' } });
  assert.equal((await apiClient.getAnalysisReport('run-1')).report.summary, 'Tóm tắt thật');
  assert.equal(calls.at(-1)!.path, '/me/analysis-runs/run-1/report');
  await apiClient.getLatestReport(); assert.equal(calls.at(-1)!.path, '/me/analysis-reports/latest');
});

test('AI report provider and consent failures are shown without inventing a report', async () => {
  await login();
  for (const code of ['REPORT_NOT_CONFIGURED', 'REPORT_RATE_LIMITED', 'REPORT_MODEL_UNAVAILABLE', 'CONSENT_REQUIRED']) {
    handler = () => new Response(JSON.stringify({ error: { code } }), { status: 503 });
    await assert.rejects(apiClient.createAnalysisReport(7), (error: ApiError) => error.code === code && !error.message.includes('undefined'));
  }
});

test('saved input exposes server Light decision including safety routing without inventing risk scores', async () => {
  await login();
  const review = { run_id: 'light-1', decision: 'SAFETY', safety_alert_id: 'alert-1', severity: 'urgent' };
  handler = (_path, body) => reply({ id: 'saved', ...body, recorded_at: '2026-11-20T08:00:00Z', light_analysis: review });
  const check = await apiClient.createCheckIn({ id: '', date: '2026-11-20', mood: 2, stress: 10, sleepHours: 3, note: '' } as CheckIn);
  assert.deepEqual(check.lightAnalysis, review);
  assert.deepEqual(check.riskSnapshot, DEFAULT_RISK_SNAPSHOT);
  const journal = await apiClient.createJournal({ content: 'Dữ liệu thử', createdAt: Date.now() } as JournalEntry);
  assert.deepEqual(journal.lightAnalysis, review);
  const updated = await apiClient.updateJournal('saved', { content: 'Dữ liệu thử', createdAt: Date.now() } as JournalEntry);
  assert.deepEqual(updated.lightAnalysis, review);
});

test('Light questions recover from server; optional answer and skip use persisted review route', async () => {
  await login(); handler = () => reply({ items: [{ run_id: 'light-1', response_status: 'pending' }] });
  assert.equal((await apiClient.getPendingInputReviews()).items[0].run_id, 'light-1');
  assert.equal(calls.at(-1)!.path, '/me/input-reviews');
  handler = () => reply({ run_id: 'light-1', response_status: 'answered' });
  await apiClient.answerInputReview('light-1', 'answer', 'Áp lực vì công việc');
  assert.equal(calls.at(-1)!.path, '/me/analysis-runs/light-1/clarification');
  assert.deepEqual(calls.at(-1)!.body, { action: 'answer', answer: 'Áp lực vì công việc' });
  await apiClient.answerInputReview('light-1', 'skip');
  assert.deepEqual(calls.at(-1)!.body, { action: 'skip' });
  assert.equal(new Headers(calls.at(-1)!.init.headers).get('Authorization'), 'Bearer test-token');
});

test('stale Light question errors are surfaced instead of marking a reply saved', async () => {
  await login();
  handler = () => new Response(JSON.stringify({ error: { code: 'INPUT_REVIEW_OUTDATED' } }), { status: 409 });
  await assert.rejects(apiClient.answerInputReview('old', 'answer', 'Trả lời'),
    (error: ApiError) => error.code === 'INPUT_REVIEW_OUTDATED' && error.message.includes('đã thay đổi'));
});
