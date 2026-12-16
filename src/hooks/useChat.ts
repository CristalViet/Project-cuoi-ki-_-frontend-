import { useEffect, useRef, useState } from 'react';
import { apiClient, ApiError, errorMessage, mapChatMessage, readPendingChat, savePendingChat } from '../services/apiClient';
import type { ChatTurn, PendingChat } from '../services/apiClient';
import type { ChatCheckinProposal, ChatFeedback, ChatMessage, ChatSessionInfo } from '../types';

export function useChat(enabled: boolean, onError: (message: string) => void, onCheckin: () => Promise<void>) {
  const [sessions, setSessions] = useState<ChatSessionInfo[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState<PendingChat | null>(null);
  const [failed, setFailed] = useState(false);
  const lock = useRef(false);
  const mounted = useRef(true);
  const callbacks = useRef({ onError, onCheckin });
  callbacks.current = { onError, onCheckin };
  const active = sessions.find(session => session.id === activeId);

  function remember(turn: PendingChat | null) {
    savePendingChat(turn); setPending(turn);
  }
  function temporary(turn: PendingChat, delivery: ChatMessage['delivery']): ChatMessage {
    return { id: `pending-${turn.id}`, clientMessageId: turn.id, sender: 'user', text: turn.text,
      time: new Date(turn.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }), delivery };
  }
  function applyResult(turn: PendingChat, result: ChatTurn) {
    if (!mounted.current) return;
    setMessages(previous => [...previous.filter(row => row.clientMessageId !== turn.id &&
      row.id !== result.user_message.id && row.id !== result.assistant_message.id),
      mapChatMessage(result.user_message), mapChatMessage({ ...result.assistant_message,
        safety_guidance: result.safety_guidance ?? result.assistant_message.safety_guidance })]);
    remember(null); setFailed(false);
    setSessions(previous => previous.map(session => session.id === turn.sessionId
      ? { ...session, updated_at: result.assistant_message.created_at } : session));
  }
  async function reconcile(turn: PendingChat) {
    let state = await apiClient.chatRequestStatus(turn.sessionId, turn.id);
    if (state.status === 'stale') state = await apiClient.recoverChatRequest(turn.sessionId, turn.id);
    if (!mounted.current) return;
    if (state.status === 'completed') { applyResult(turn, state.result); return true; }
    else {
      const missing = state.status === 'not_found';
      setFailed(missing);
      setMessages(previous => previous.map(row => row.clientMessageId === turn.id
        ? { ...row, delivery: missing ? 'failed' : 'reconciling' } : row));
    }
    return false;
  }

  async function load(id?: string) {
    const list = await apiClient.listChatSessions();
    if (!mounted.current) return;
    setSessions(list);
    const stored = readPendingChat();
    const selected = id || stored?.sessionId || apiClient.selectedChat();
    const session = list.find(row => row.id === selected) || list[0];
    if (!session) { setActiveId(null); setMessages([]); remember(null); setReady(true); return; }
    const history = await apiClient.getChatMessages(session.id);
    if (!mounted.current) return;
    apiClient.selectChat(session.id); setActiveId(session.id); setMessages(history);
    setReady(true);
    let outstanding = stored?.sessionId === session.id ? stored : null;
    // A browser reload or another tab can leave a server reservation without local state.
    const replied = new Set(history.map(row => row.replyToMessageId).filter(Boolean));
    const unfinished = history.find(row => row.sender === 'user' && row.clientMessageId && !replied.has(row.id));
    if (!outstanding && unfinished?.clientMessageId) {
      outstanding = { id: unfinished.clientMessageId, sessionId: session.id, text: unfinished.text,
        followup: session.followup_enabled, createdAt: new Date().toISOString() };
    }
    if (outstanding) {
      remember(outstanding); setFailed(false);
      if (!history.some(row => row.clientMessageId === outstanding!.id)) setMessages([...history, temporary(outstanding, 'reconciling')]);
      await reconcile(outstanding);
    } else remember(null);
    setReady(true);
  }

  useEffect(() => {
    mounted.current = true;
    if (enabled) void load().catch(error => { if (mounted.current) callbacks.current.onError(errorMessage(error)); });
    return () => { mounted.current = false; };
  }, [enabled]);

  // Poll only reconciliation, never repeat inference automatically. Resume on reconnect.
  useEffect(() => {
    if (!pending || failed) return;
    const poll = async () => {
      if (lock.current || !navigator.onLine) return;
      lock.current = true;
      try { await reconcile(pending); }
      catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          remember(null); setFailed(false); void load().catch(() => undefined);
        }
      } finally { lock.current = false; }
    };
    const timer = window.setInterval(poll, 4000);
    window.addEventListener('online', poll);
    return () => { window.clearInterval(timer); window.removeEventListener('online', poll); };
  }, [pending, failed]);

  async function operate(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try { await action(); }
    catch (error) { callbacks.current.onError(errorMessage(error)); throw error; }
    finally { lock.current = false; if (mounted.current) setBusy(false); }
  }

  async function send(text: string, retry = false) {
    if (!text.trim() || lock.current || !ready) return;
    if (pending && !retry) throw new Error('Hãy hoàn tất tin nhắn đang chờ trước khi gửi tin mới.');
    setSending(true);
    try {
      await operate(async () => {
        let session = active;
        if (!session) {
          session = await apiClient.newChat(); setSessions(previous => [session!, ...previous]); setActiveId(session.id);
        }
        const turn = retry && pending ? pending : { id: crypto.randomUUID(), text: text.trim(), sessionId: session.id,
          followup: session.followup_enabled, createdAt: new Date().toISOString() };
        remember(turn); setFailed(false);
        setMessages(previous => [...previous.filter(row => row.clientMessageId !== turn.id), temporary(turn, 'sending')]);
        try {
          // A retry always checks the saved outcome before submitting the same ID.
          if (retry) {
            const status = await apiClient.chatRequestStatus(turn.sessionId, turn.id);
            if (status.status !== 'not_found') { await reconcile(turn); return; }
          }
          const result = await apiClient.sendChat(turn.text, turn.id, turn.sessionId, turn.followup);
          applyResult(turn, result);
        } catch (error) {
          if (error instanceof ApiError && error.code === 'MESSAGE_IN_PROGRESS') {
            // Another tab may own the unfinished turn. Recover that turn, and keep
            // this unsent message in the composer instead of endlessly retrying it.
            remember(null);
            await load(turn.sessionId);
            throw error;
          }
          const uncertain = !(error instanceof ApiError) || error.status === 0 || error.status >= 500 || error.code === 'MESSAGE_IN_PROGRESS';
          if (uncertain) {
            setMessages(previous => previous.map(row => row.clientMessageId === turn.id ? { ...row, delivery: 'reconciling' } : row));
            try { if (await reconcile(turn)) return; } catch { /* The timer resumes reconciliation after network recovery. */ }
          } else {
            // Validation failures never committed this request; allow correction in the composer.
            remember(null); setMessages(previous => previous.map(row => row.clientMessageId === turn.id ? { ...row, delivery: 'failed' } : row));
            throw error;
          }
          callbacks.current.onError(errorMessage(error));
        }
      });
    } finally {
      if (mounted.current) setSending(false);
    }
  }

  return {
    sessions, activeId, active, messages, busy, sending, ready, pending, failed,
    send: (text: string) => send(text),
    retry: () => pending ? send(pending.text, true) : Promise.resolve(),
    refresh: () => operate(async () => { if (pending) await reconcile(pending); else await load(activeId || undefined); }),
    select: (id: string) => operate(async () => { if (!pending) await load(id); }),
    create: () => operate(async () => {
      if (pending) return;
      const session = await apiClient.newChat(); await load(session.id);
    }),
    update: (patch: { title?: string; followup_enabled?: boolean }) => operate(async () => {
      if (!activeId) return;
      const session = await apiClient.updateChat(activeId, patch);
      setSessions(previous => previous.map(row => row.id === session.id ? session : row));
    }),
    remove: () => operate(async () => {
      if (!activeId || pending) return;
      await apiClient.deleteChat(activeId); await load();
    }),
    feedback: (id: string, patch: ChatFeedback) => operate(async () => {
      const result = await apiClient.chatFeedback(id, patch);
      setMessages(previous => previous.map(row => row.id === id ? { ...row, feedback: result.feedback } : row));
    }),
    confirm: (id: string, confirm: boolean, proposal?: ChatCheckinProposal) => operate(async () => {
      const result = await apiClient.confirmChatCheckin(id, confirm, proposal);
      setMessages(previous => previous.map(row => row.id === id ? { ...row, proposalStatus: result.proposal_status, proposal: proposal || row.proposal } : row));
      if (confirm) await callbacks.current.onCheckin();
    }),
  };
}

export type ChatController = ReturnType<typeof useChat>;
