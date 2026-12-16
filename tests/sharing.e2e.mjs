// Isolated UI regression checks; no database, real account or AI endpoint is used.
// Start Vite on 3038 and a dedicated headless Chrome profile with CDP on 9268,
// then run: node tests/sharing.e2e.mjs
// Override SHARING_E2E_ORIGIN / SHARING_E2E_DEBUGGER when using other ports.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const origin = process.env.SHARING_E2E_ORIGIN || 'http://127.0.0.1:3038';
const debuggerOrigin = process.env.SHARING_E2E_DEBUGGER || 'http://127.0.0.1:9268';
const targets = await (await fetch(`${debuggerOrigin}/json/list`)).json();
const target = targets.find(item => item.type === 'page' && item.url.startsWith(origin))
  || targets.find(item => item.type === 'page');
assert.ok(target, 'The dedicated headless Chrome instance needs a page target.');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', reject, { once: true });
});

let sequence = 0;
let preloadId;
const pending = new Map();
const errors = [];
ws.onmessage = event => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const callback = pending.get(message.id);
    pending.delete(message.id);
    clearTimeout(callback.timer);
    message.error ? callback.reject(message.error) : callback.resolve(message.result);
  }
  if (message.method === 'Runtime.exceptionThrown') {
    errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
  }
};
const cdp = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++sequence;
  const timer = setTimeout(() => { pending.delete(id); reject(Error(`CDP timed out: ${method}`)); }, 15000);
  pending.set(id, { resolve, reject, timer });
  ws.send(JSON.stringify({ id, method, params }));
});
const run = async expression => {
  const result = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
};
const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const wait = async (expression, label = expression) => {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (await run(expression)) return;
    await pause(100);
  }
  throw Error(`Timed out: ${label}`);
};
const visibleButton = text => `Array.from(document.querySelectorAll('button')).find(button =>
  button.getClientRects().length && !button.disabled && button.textContent.includes(${JSON.stringify(text)}))`;
const click = async text => {
  await wait(`!!(${visibleButton(text)})`, `visible enabled button: ${text}`);
  assert.equal(await run(`(()=>{const button=${visibleButton(text)}; if(!button)return false; button.click();return true;})()`), true);
};
const clickLabel = async label => {
  const selector = `Array.from(document.querySelectorAll('button')).find(button=>button.getClientRects().length&&!button.disabled&&button.getAttribute('aria-label')===${JSON.stringify(label)})`;
  await wait(`!!(${selector})`, `button with label: ${label}`);
  await run(`(${selector}).click()`);
};

// Executed before the app's JS. All API requests are intercepted, including
// unknown routes, which fail the test instead of reaching the configured backend.
function installMocks(config) {
  const user = { id: 'sharing-ui-fixture-user', display_name: 'Sharing UI fixture', role: 'user', timezone: 'Asia/Ho_Chi_Minh' };
  sessionStorage.clear();
  localStorage.clear();
  sessionStorage.setItem('mindcare_main_session', JSON.stringify({
    access_token: 'isolated-ui-test-token', expiresAt: Date.now() + 1500000, user,
  }));
  window.confirm = () => true;
  const post = (kind, number, isOwn = false) => ({
    id: `${kind}-${number}`, alias: isOwn ? 'Fixture author' : `Fixture sender ${number}`,
    title: `Fixture ${kind} title ${number}`, content: `Fixture ${kind} letter ${number}`,
    topic: 'Cảm xúc', replies_allowed: true, reply_count: 0, status: 'published',
    content_warning: null, is_own: isOwn,
    created_at: new Date(Date.UTC(2026, 10, 30, 12, 0, -number)).toISOString(),
    updated_at: '2026-11-30T12:00:00Z',
  });
  const feed = Array.from({ length: 45 }, (_, index) => post('public', index + 1));
  const mine = Array.from({ length: 25 }, (_, index) => post('own', index + 1, true));
  // An old original post is intentionally outside the first page of My letters.
  const original = { ...mine[24], reply_count: 25 };
  const inbox = Array.from({ length: 25 }, (_, index) => ({
    id: `inbox-${index + 1}`, post_id: original.id, alias: `Fixture reply author ${index + 1}`,
    content: `Fixture received reply ${index + 1}`, status: 'published', is_own: false,
    created_at: new Date(Date.UTC(2026, 11, 1, 12, 0, -index)).toISOString(), post: original,
  }));
  // Reply 25 simulates a previously archived item outside the first inbox page.
  localStorage.setItem(`mindcare_mailbox_archived_${user.id}`, JSON.stringify(['inbox-25']));
  localStorage.setItem(`mindcare_mailbox_handled_${user.id}`, JSON.stringify(
    config.handleAllReplies ? inbox.map(item => item.id) : ['inbox-25']));
  const state = window.__sharingMock = {
    calls: [], unexpected: [], inboxMode: config.inboxMode || 'success',
    feedMode: config.feedMode || 'success', holdFeedPages: [],
    pendingInbox: [], pendingFeed: [], blockedTopics: [],
    releaseInbox() {
      state.inboxMode = 'success';
      state.pendingInbox.splice(0).forEach(resolve => resolve());
    },
    releaseFeed() {
      state.feedMode = 'success'; state.holdFeedPages = [];
      state.pendingFeed.splice(0).forEach(resolve => resolve());
    },
  };
  const response = (data, status = 200) => new Response(JSON.stringify({
    data, meta: { request_id: 'isolated-sharing-ui-test' },
  }), { status, headers: { 'Content-Type': 'application/json' } });
  const failure = () => new Response(JSON.stringify({ error: {
    code: 'SERVER_UNAVAILABLE', message: 'Fixture inbox unavailable',
  } }), { status: 503, headers: { 'Content-Type': 'application/json' } });
  const page = (rows, url) => {
    const number = Number(url.searchParams.get('page') || 1);
    const limit = Number(url.searchParams.get('limit') || 20);
    return { items: rows.slice((number - 1) * limit, number * limit), page: number, limit, total: rows.length };
  };
  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, location.href);
    if (!url.pathname.startsWith('/api/')) return nativeFetch(input, init);
    const pathname = url.pathname.replace(/^\/api\/v1/, '');
    const method = init.method || 'GET';
    state.calls.push({ path: pathname, query: url.search, method });
    if (method === 'GET') {
      if (pathname === '/me') return response(user);
      if (pathname === '/me/consents') return response({ effective_scopes: {} });
      if (['/me/checkins', '/me/journals', '/me/notifications', '/me/chat/sessions'].includes(pathname)) return response(page([], url));
      if (['/me/trusted-contacts', '/me/input-reviews'].includes(pathname)) return response({ items: [] });
      if (pathname === '/community/posts') {
        const own = url.searchParams.get('mine') === 'true';
        const rows = own ? mine : feed.filter(item => !state.blockedTopics.includes(item.topic));
        // Snapshot at request time, so releasing it after a mutation really
        // exercises an outdated response rather than reading the new fixture.
        const result = page(rows, url);
        if (!own && (state.feedMode === 'hold' || state.holdFeedPages.includes(result.page))) {
          await new Promise((resolve, reject) => {
            state.pendingFeed.push(resolve);
            init.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
          });
        }
        return response(result);
      }
      if (pathname === '/community/preferences') return response({ blocked_topics: state.blockedTopics, available_topics: ['Cảm xúc'] });
      if (pathname === '/community/inbox') {
        const result = page(inbox, url);
        if (state.inboxMode === 'hold') {
          await new Promise((resolve, reject) => {
            state.pendingInbox.push(resolve);
            init.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
          });
        }
        return state.inboxMode === 'fail' ? failure() : response(result);
      }
      if (/^\/community\/posts\/[^/]+\/replies$/.test(pathname)) return response(page([], url));
    }
    if (method === 'PUT' && pathname === '/community/preferences') {
      state.blockedTopics = JSON.parse(init.body).blocked_topics;
      return response({ blocked_topics: state.blockedTopics, available_topics: ['Cảm xúc'] });
    }
    if (method === 'DELETE' && /^\/community\/posts\/[^/]+$/.test(pathname)) {
      const id = pathname.split('/').at(-1);
      const index = mine.findIndex(item => item.id === id);
      if (index >= 0) mine.splice(index, 1);
      for (let index = inbox.length - 1; index >= 0; index--) {
        if (inbox[index].post_id === id) inbox.splice(index, 1);
      }
      return new Response(null, { status: 204 });
    }
    state.unexpected.push({ path: pathname, query: url.search, method });
    return new Response(JSON.stringify({ error: { code: 'UNEXPECTED_MOCK_REQUEST', message: `${method} ${pathname}` } }), { status: 500 });
  };
}

const communityCalls = () => run(`__sharingMock.calls.filter(call=>call.path.startsWith('/community/'))`);
const counts = async () => {
  const calls = await communityCalls();
  return {
    feed: calls.filter(call => call.path === '/community/posts' && !call.query.includes('mine=true')).length,
    mine: calls.filter(call => call.path === '/community/posts' && call.query.includes('mine=true')).length,
    inbox: calls.filter(call => call.path === '/community/inbox').length,
    preferences: calls.filter(call => call.path === '/community/preferences').length,
    replies: calls.filter(call => /\/posts\/[^/]+\/replies$/.test(call.path)).length,
  };
};
const startScenario = async config => {
  if (preloadId) await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: preloadId });
  ({ identifier: preloadId } = await cdp('Page.addScriptToEvaluateOnNewDocument', {
    source: `(${installMocks.toString()})(${JSON.stringify(config)})`,
  }));
  await cdp('Page.navigate', { url: `${origin}/app/?sharing-ui-test=${Date.now()}` });
  await wait(`!!window.__sharingMock && !!(${visibleButton('Góc sẻ chia')})`, 'authenticated app shell');
  await click('Góc sẻ chia');
  await wait(`__sharingMock.calls.filter(call=>call.path.startsWith('/community/')).length>=3`, 'initial community requests');
};
const receiveButton = () => `!!(${visibleButton('Nhận một lá thư')}) || !!(${visibleButton('Mở thư')})`;
const screenshot = async name => {
  const directory = process.env.SHARING_E2E_ARTIFACTS || path.join(os.tmpdir(), 'mindcare-sharing-qa');
  await fs.mkdir(directory, { recursive: true });
  const file = path.join(directory, `${name}.png`);
  await fs.writeFile(file, Buffer.from((await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'));
  return file;
};

try {
  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await cdp('Network.enable');
  await cdp('Network.setBypassServiceWorker', { bypass: true });
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });

  await startScenario({ inboxMode: 'hold' });
  await wait(receiveButton(), 'receive-letter button while inbox is still pending');
  assert.equal(await run('__sharingMock.pendingInbox.length'), 1, 'The inbox must remain unresolved while the feed is usable.');
  await pause(350);
  assert.deepEqual(await counts(), { feed: 1, mine: 0, inbox: 1, preferences: 1, replies: 0 },
    'Opening the mailbox must fetch only a first feed page, one inbox page, and preferences.');
  assert.equal(await run(`!!document.querySelector('[aria-label="Đang đồng bộ hòm thư cộng đồng"]')`), false);
  await click('Nhận một lá thư');
  await wait(`document.body.innerText.includes('Fixture public letter')`, 'a public letter opens without waiting for inbox');
  assert.equal(await run('__sharingMock.pendingInbox.length'), 1);
  await screenshot('sharing-feed-with-delayed-inbox');
  await run('__sharingMock.releaseInbox()');

  // My letters is lazy, and pagination must not fan out into per-post reply calls.
  await click('Thư của tôi');
  await wait(`document.body.innerText.includes('Fixture own letter 1')`, 'first own-letter page');
  assert.deepEqual(await counts(), { feed: 1, mine: 1, inbox: 1, preferences: 1, replies: 1 },
    'Only the explicitly opened public letter may request its own replies.');
  await click('Tải thêm thư của tôi');
  await wait(`document.body.innerText.includes('Fixture own letter 21')`, 'second own-letter page');
  assert.equal((await counts()).mine, 2);
  assert.equal((await counts()).replies, 1);
  assert.equal(await run(`__sharingMock.calls.filter(call=>call.path==='/community/posts'&&call.query.includes('mine=true')).some(call=>call.query.includes('page=2'))`), true);

  await click('Về hòm thư');
  await click('Tải thêm thư');
  await wait(`__sharingMock.calls.some(call=>call.path==='/community/posts'&&call.query.includes('mine=false')&&call.query.includes('page=2'))`);
  assert.equal((await counts()).feed, 2);

  // The archived reply is outside inbox page one; users can still load and view it.
  await click('Hộp lưu trữ');
  await wait(`!!(${visibleButton('Tải thêm phản hồi')})`);
  await click('Tải thêm phản hồi');
  await wait(`document.body.innerText.includes('Fixture received reply 25')`, 'archived reply on inbox page two');
  assert.equal((await counts()).inbox, 2);
  assert.equal((await counts()).replies, 1);
  assert.deepEqual(await run('__sharingMock.unexpected'), []);

  // The reverse race matters too: a ready inbox must work while feed is pending.
  await startScenario({ feedMode: 'hold' });
  await wait(`!!(${visibleButton('Mở phản hồi')})`, 'inbox usable while feed remains pending');
  assert.equal(await run('__sharingMock.pendingFeed.length'), 1);
  await click('Mở phản hồi');
  await wait(`document.body.innerText.includes('Fixture received reply 1') && document.body.innerText.includes('Fixture own letter 25')`, 'reply and original post before feed resolves');
  assert.equal(await run('__sharingMock.pendingFeed.length'), 1);
  await run('__sharingMock.releaseFeed()');
  assert.deepEqual(await run('__sharingMock.unexpected'), []);

  // A blocked topic changes pagination. An older page-two response must not
  // replace the refreshed empty page or resurrect its stale "load more" flag.
  await startScenario({ handleAllReplies: true });
  await wait(`!!(${visibleButton('Tải thêm thư')})`);
  await run('__sharingMock.holdFeedPages=[2]');
  await click('Tải thêm thư');
  await wait('__sharingMock.pendingFeed.length===1', 'feed page two held');
  await click('Nhận một lá thư');
  await clickLabel('Tùy chọn lá thư');
  await click('Không nhận thư chủ đề Cảm xúc');
  await wait(`document.body.innerText.includes('Đang ẩn thư: Cảm xúc')`, 'topic filter saved');
  await wait(`!(${visibleButton('Tải thêm thư')})`, 'filtered feed pagination reset');
  const filteredFeedCalls = (await counts()).feed;
  const filterRequests = await run(`__sharingMock.calls.filter(call=>call.path==='/community/posts'&&!call.query.includes('mine=true'))`);
  assert.equal(filterRequests.at(-1).query.includes('page=1'), true, 'Changing a topic filter must restart at page one.');
  await run('__sharingMock.releaseFeed()');
  await pause(200);
  assert.equal(await run(`!!(${visibleButton('Tải thêm thư')})`), false, 'Old page two must not restore pagination after the filter change.');
  assert.equal((await counts()).feed, filteredFeedCalls);
  assert.deepEqual(await run('__sharingMock.unexpected'), []);

  // Deleting an own post resets offsets and invalidates an older inbox response
  // that still contains the deleted post and its replies.
  await startScenario({ inboxMode: 'hold' });
  await click('Thư của tôi');
  await wait(`document.body.innerText.includes('Fixture own letter 1')`);
  await click('Tải thêm thư của tôi');
  await wait(`!!(${visibleButton('Fixture own letter 25')})`);
  await click('Fixture own letter 25');
  await clickLabel('Tùy chọn lá thư');
  await run(`__sharingMock.inboxMode='success'`);
  await click('Xóa thư');
  await wait(`__sharingMock.calls.some(call=>call.method==='DELETE'&&call.path==='/community/posts/own-25')`);
  await wait(`__sharingMock.calls.filter(call=>call.path==='/community/posts'&&call.query.includes('mine=true')).length===3`, 'own-letter offsets reset after deletion');
  await wait(`__sharingMock.calls.filter(call=>call.path==='/community/inbox').length===2`, 'new inbox request supersedes held response');
  const ownRequests = await run(`__sharingMock.calls.filter(call=>call.path==='/community/posts'&&call.query.includes('mine=true'))`);
  assert.equal(ownRequests.at(-1).query.includes('page=1'), true);
  await run('__sharingMock.releaseInbox()');
  await pause(200);
  assert.equal(await run(`document.body.innerText.includes('Fixture own letter 25')`), false, 'Deleted own post must not reappear from the older inbox response.');
  await click('Tải thêm thư của tôi');
  await wait(`!(${visibleButton('Tải thêm thư của tôi')})`, 'remaining own posts loaded after reset');
  assert.equal(await run(`document.body.innerText.includes('Fixture own letter 24')`), true);
  await click('Về hòm thư');
  await wait(receiveButton());
  assert.equal(await run(`!!(${visibleButton('Mở phản hồi')})`), false, 'Replies to the deleted post must not reappear from a stale response.');
  assert.deepEqual(await run('__sharingMock.unexpected'), []);

  // An inbox error leaves the feed usable; retry must touch only the inbox.
  await startScenario({ inboxMode: 'fail' });
  await wait(`document.body.innerText.includes('Chưa tải được phản hồi')`, 'independent inbox error');
  await wait(receiveButton(), 'feed remains usable after inbox failure');
  const beforeRetry = await counts();
  assert.deepEqual(beforeRetry, { feed: 1, mine: 0, inbox: 1, preferences: 1, replies: 0 });
  await run(`__sharingMock.inboxMode='success'`);
  await run(`Array.from(document.querySelectorAll('[role="alert"]')).find(alert=>alert.textContent.includes('Chưa tải được phản hồi')).querySelector('button').click()`);
  await wait(`!!(${visibleButton('Mở phản hồi')})`, 'inbox retry succeeds');
  assert.deepEqual(await counts(), { ...beforeRetry, inbox: 2 }, 'Inbox retry must not reload the feed, preferences or own posts.');
  assert.equal(await run(`Array.from(document.querySelectorAll('[role="alert"]')).some(alert=>alert.textContent.includes('Chưa tải được phản hồi'))`), false);
  assert.deepEqual(await run('__sharingMock.unexpected'), []);

  const screenshots = [];
  for (const [width, height] of [[1440, 1000], [390, 844], [320, 740]]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 640 });
    await pause(200);
    assert.equal(await run('document.documentElement.scrollWidth>innerWidth'), false, `horizontal overflow at ${width}px`);
    screenshots.push(await screenshot(`sharing-${width}`));
  }
  assert.deepEqual(errors, [], 'The React app must not emit uncaught exceptions.');
  console.log(JSON.stringify({ status: 'PASS', checks: [
    'feed usable while inbox pending', 'three initial community requests', 'no per-own-post reply fanout',
    'lazy own posts and page two', 'feed pagination', 'archived inbox page two',
    'inbox usable while feed pending', 'topic filter ignores stale page two',
    'deletion resets pagination and ignores stale inbox',
    'independent inbox error and retry', 'desktop/mobile overflow',
  ], screenshots }, null, 2));
} finally {
  if (preloadId) await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: preloadId }).catch(() => undefined);
  for (const request of pending.values()) clearTimeout(request.timer);
  ws.close();
}
