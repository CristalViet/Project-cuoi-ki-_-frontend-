// Run with the isolated Django chat_e2e_settings backend, Vite on 3037,
// and a dedicated headless Chrome profile with --remote-debugging-port=9267.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const origin = process.env.CHAT_E2E_ORIGIN || 'http://127.0.0.1:3037';
const debuggerOrigin = process.env.CHAT_E2E_DEBUGGER || 'http://127.0.0.1:9267';
const targets = await (await fetch(`${debuggerOrigin}/json/list`)).json();
const ws = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl);
await new Promise(resolve => ws.addEventListener('open', resolve, { once: true }));
let sequence = 0;
const pending = new Map(), errors = [];
ws.onmessage = event => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const callback = pending.get(message.id); pending.delete(message.id);
    message.error ? callback.reject(message.error) : callback.resolve(message.result);
  }
  if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
};
const cdp = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++sequence; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params }));
});
const run = async expression => {
  const result = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
};
const wait = async expression => {
  for (let attempt = 0; attempt < 150; attempt++) {
    if (await run(expression)) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw Error(`Timed out: ${expression}`);
};
const click = text => run(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()===${JSON.stringify(text)}&&!b.disabled)?.click()`);
const setValue = (selector, value) => run(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:el.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));})()`);
const chatSelector = '[aria-label="Chọn cuộc trò chuyện"]';
const ready = () => wait(`!!document.querySelector('${chatSelector}')&&!document.querySelector('${chatSelector}').disabled`);
const openAI = async () => {
  await wait(`Array.from(document.querySelectorAll('button')).some(b=>b.textContent.includes('Tâm sự với AI'))`);
  await run(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('Tâm sự với AI')).click()`);
  await ready();
};
const sendText = async text => {
  await setValue('textarea', text);
  await run(`document.querySelector('[aria-label="Gửi tin nhắn"]').click()`);
  await ready();
};
let auth;
async function api(endpoint, method = 'GET', body) {
  const response = await fetch(`${origin}/api/v1${endpoint}`, { method,
    headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${auth.access_token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body) });
  if (response.status === 204) return;
  const result = await response.json();
  assert.ok(response.ok, JSON.stringify(result)); return result.data;
}
try {
  await cdp('Page.enable'); await cdp('Runtime.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await cdp('Page.navigate', { url: origin });
  await wait('document.readyState === "complete"');
  const email = `chat-e2e-${Date.now()}@example.test`, password = 'Browser-test-only-4X!q8';
  await api('/auth/register', 'POST', { email, password, display_name: 'Chat kiểm thử', timezone: 'Asia/Ho_Chi_Minh' });
  auth = await api('/auth/login', 'POST', { email, password });
  await run(`sessionStorage.clear();sessionStorage.setItem('mindcare_main_session',${JSON.stringify(JSON.stringify({ ...auth, expiresAt: Date.now() + 1500000 }))})`);
  await cdp('Page.reload'); await openAI();

  await click('Trò chuyện mới'); await ready();
  const sessionId = await run(`document.querySelector('${chatSelector}').value`);
  await click('Đổi tên'); await setValue('[aria-label="Tên cuộc trò chuyện"]', 'Học kỳ cuối');
  await click('Lưu tên'); await wait(`!document.querySelector('[aria-label="Tên cuộc trò chuyện"]')`);
  await run(`document.querySelector('[aria-label="Quản lý cuộc trò chuyện"] input[type=checkbox]').click()`); await ready();
  assert.equal((await api(`/me/chat/sessions/${sessionId}`)).followup_enabled, false);
  await sendText('Mình ngủ 5 giờ và stress 8/10.');
  await wait(`document.body.innerText.includes('Lưu thông tin bạn vừa chia sẻ vào check-in?')`);
  await setValue('[aria-label="Số giờ ngủ"]', '6'); await click('Xác nhận lưu check-in'); await ready();
  await wait(`document.body.innerText.includes('Đã lưu thông tin vào check-in.')`);
  assert.equal((await api('/me/checkins?today=true')).items[0].sleep_hours, 6);
  await click('Hữu ích'); await ready();
  await setValue('[aria-label="Trạng thái gợi ý"]', 'tried'); await ready();
  let history = await api(`/me/chat/sessions/${sessionId}/messages`);
  assert.equal(history.items.at(-1).metadata.feedback.helpful, true);
  assert.equal(history.items.at(-1).metadata.feedback.recommendation_status, 'tried');

  // Simulate a lost response after a successful commit. Reconciliation must not send twice.
  await run(`window.realFetch=window.fetch;window.fetch=async(...args)=>{const response=await window.realFetch(...args);if(String(args[0]).endsWith('/messages')&&args[1]?.method==='POST'){window.fetch=window.realFetch;throw new TypeError('simulated lost response');}return response;}`);
  await sendText('Mình đang cố gắng từng ngày.');
  await wait(`document.querySelectorAll('[aria-label="Đánh giá câu trả lời"]').length===2`);
  history = await api(`/me/chat/sessions/${sessionId}/messages`);
  assert.equal(history.items.length, 4);

  // A send that never reaches the server stays retryable with the original ID.
  await run(`window.fetch=async(...args)=>{if(String(args[0]).endsWith('/messages')&&args[1]?.method==='POST'){window.fetch=window.realFetch;throw new TypeError('simulated offline send');}return window.realFetch(...args);}`);
  await setValue('textarea', 'Mình muốn nghỉ một chút.');
  await run(`document.querySelector('[aria-label="Gửi tin nhắn"]').click()`);
  await wait(`Array.from(document.querySelectorAll('button')).some(b=>b.textContent==='Gửi lại tin nhắn'&&!b.disabled)`);
  const originalId = await run(`JSON.parse(sessionStorage.getItem('mindcare_pending_chat')).turn.id`);
  await click('Gửi lại tin nhắn'); await ready();
  history = await api(`/me/chat/sessions/${sessionId}/messages`);
  assert.equal(history.items.filter(row=>row.metadata.client_message_id===originalId).length, 1);

  // Recover an abandoned reservation after reload, with no local pending record.
  const backend = path.resolve('../mindcare-backend');
  execFileSync(path.resolve('../venv/bin/python'), ['-c', `import os; os.environ['DJANGO_SETTINGS_MODULE']='mindcare.tests.chat_e2e_settings'; import django; django.setup(); from mindcare.models import User,ChatMessage; from mindcare.services.chat import _reserve; from django.utils import timezone; from datetime import timedelta; user=User.objects.get(email='${email}'); msg=_reserve(user,'${sessionId}','Lượt bị gián đoạn','abandoned-browser-test',True)[1]; ChatMessage.objects.filter(pk=msg.pk).update(created_at=timezone.now()-timedelta(seconds=200))`],
    { cwd: backend, env: { ...process.env, DATABASE_URL: '' } });
  await cdp('Page.reload'); await openAI();
  await run(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim().startsWith('Mở cuộc trò chuyện'))?.click()`);
  await wait(`document.body.innerText.includes('Lượt trò chuyện trước bị gián đoạn.')`);
  history = await api(`/me/chat/sessions/${sessionId}/messages`);
  assert.equal(history.items.filter(row=>row.role==='assistant').length, 4);

  // A second tab owns a server turn unknown to this tab. Preserve the new draft.
  execFileSync(path.resolve('../venv/bin/python'), ['-c', `import os; os.environ['DJANGO_SETTINGS_MODULE']='mindcare.tests.chat_e2e_settings'; import django; django.setup(); from mindcare.models import User,ChatMessage; from mindcare.services.chat import _reserve; from django.utils import timezone; from datetime import timedelta; user=User.objects.get(email='${email}'); msg=_reserve(user,'${sessionId}','Tin từ tab khác','other-tab-browser-test',True)[1]; ChatMessage.objects.filter(pk=msg.pk).update(created_at=timezone.now()-timedelta(seconds=200))`],
    { cwd: backend, env: { ...process.env, DATABASE_URL: '' } });
  await sendText('Bản nháp mới vẫn còn.');
  await wait(`document.querySelector('textarea').value==='Bản nháp mới vẫn còn.'`);
  history = await api(`/me/chat/sessions/${sessionId}/messages`);
  assert.equal(history.items.filter(row=>row.role==='assistant').length, 5);
  assert.equal(history.items.filter(row=>row.content==='Bản nháp mới vẫn còn.').length, 0);
  await sendText('Bản nháp mới vẫn còn.');
  history = await api(`/me/chat/sessions/${sessionId}/messages`);
  assert.equal(history.items.filter(row=>row.content==='Bản nháp mới vẫn còn.').length, 1);

  await click('Trò chuyện mới'); await ready();
  const second = await run(`document.querySelector('${chatSelector}').value`);
  assert.notEqual(second, sessionId);
  await click('Xóa'); await click('Xác nhận xóa'); await ready();
  assert.equal(await run(`document.querySelector('${chatSelector}').value`), sessionId);
  assert.ok(await run(`document.body.innerText.includes('✓ Hữu ích')`));

  await fs.mkdir('/tmp/mindcare-chat-qa', { recursive: true });
  for (const [width, height] of [[1440, 1000], [390, 844], [320, 740]]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 640 });
    await new Promise(resolve => setTimeout(resolve, 250));
    assert.equal(await run('document.documentElement.scrollWidth>innerWidth'), false, `overflow at ${width}`);
    await fs.writeFile(`/tmp/mindcare-chat-qa/chat-${width}.png`, Buffer.from((await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'));
  }
  assert.deepEqual(errors, []);
  console.log('PASS: sessions, follow-up setting, proposal editing/confirmation, feedback, lost response, retry without duplicate, reload recovery, other-tab recovery with draft preserved, desktop/mobile layout. AI response is a test fixture.');
} finally { ws.close(); }
