import { useEffect, useRef, useState } from 'react';
import { LoadingButton } from './LoadingButton';
import { callErrorMessage, createCall, type CallMedia, type CallSnapshot } from '../services/callPoc';
import { apiClient, requestCallPocToken, type CallMode, type ConsultationBooking } from '../services/apiClient';

const statuses = {
  connecting: 'Đang kết nối…',
  connected: 'Đã kết nối',
  reconnecting: 'Đang kết nối lại…',
  disconnected: 'Đã ngắt kết nối',
};

function Media({ media }: { media: CallMedia }) {
  const video = useRef<HTMLVideoElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const element = media.video ? video.current : audio.current;
    if (element) return media.attach(element);
  }, [media]);
  return media.video ? (
    <video ref={video} muted={media.local} autoPlay playsInline
      aria-label={media.local ? 'Camera của bạn' : 'Camera của người tham gia'}
      className="aspect-video w-full rounded-2xl bg-black object-contain" />
  ) : <audio ref={audio} autoPlay />;
}

export default function CallRoomScreen({ booking, onExit }: { booking?: ConsultationBooking; onExit: () => void }) {
  const call = useRef<ReturnType<typeof createCall> | null>(null);
  const [mode, setMode] = useState<CallMode>('VOICE');
  const [snapshot, setSnapshot] = useState<CallSnapshot | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => () => {
    const current = call.current;
    call.current = null;
    void current?.close().catch(() => {});
  }, []);

  async function join(nextMode: CallMode) {
    const previous = call.current;
    setMode(nextMode);
    setMessage('');
    setSnapshot({ status: 'connecting', mic: false, camera: false, audioBlocked: false, peerPresent: false, media: [] });
    const getCredentials = booking ? () => apiClient.getConsultationToken(booking.id) : () => requestCallPocToken(nextMode);
    const next = createCall(nextMode, getCredentials, setSnapshot);
    call.current = next;
    try {
      await previous?.close();
      if (call.current === next) await next.connect();
    } catch (error) {
      await next.close().catch(() => {});
      if (call.current === next) {
        call.current = null;
        setSnapshot(null);
        setMessage(callErrorMessage(error));
      }
    }
  }

  async function control(action: 'toggleMic' | 'toggleCamera' | 'switchCamera' | 'startAudio') {
    const current = call.current;
    if (!current || busy) return;
    setBusy(true);
    setMessage('');
    try {
      await current[action]();
    } catch (error) {
      if (call.current === current) setMessage(callErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const inCall = snapshot && snapshot.status !== 'disconnected';
  const connected = snapshot?.status === 'connected';
  const button = 'rounded-2xl border border-border-subtle bg-surface-card px-4 py-2 font-medium';
  const title = booking ? 'Phòng tư vấn' : 'Thử nghiệm cuộc gọi';

  return (
    <section className="w-full px-4 py-8 text-text-primary" aria-label={title}>
      <section className="mx-auto max-w-3xl space-y-5 rounded-3xl border border-border-subtle bg-surface-card p-5 sm:p-8">
        <button type="button" className={button} onClick={onExit}>{booking ? 'Về lịch tư vấn' : 'Quay lại cài đặt'}</button>
        <h1 className="text-2xl font-semibold">{title}</h1>
        {booking && <p>{booking.counterpart_name} · {booking.mode === 'VOICE' ? 'Gọi thoại' : 'Gọi video'}</p>}
        {!inCall && <>
          <div className="flex flex-wrap gap-2">
            {booking ? (
              <button type="button" className={button} onClick={() => void join(booking.mode)}>
                {snapshot?.status === 'disconnected' ? 'Kết nối lại' : 'Tham gia'}
              </button>
            ) : <>
              <p className="w-full">Hai tài khoản thử nghiệm chọn cùng một loại cuộc gọi để vào chung phòng.</p>
              <button type="button" className={button} onClick={() => void join('VOICE')}>Gọi thoại</button>
              <button type="button" className={button} onClick={() => void join('VIDEO')}>Gọi video</button>
            </>}
          </div>
        </>}
        {snapshot && <p role="status">{statuses[snapshot.status]}{connected && !snapshot.peerPresent && ' · Đang chờ người tham gia'}</p>}
        {message && <p role="alert">{message}</p>}
        {inCall && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {snapshot.media.map(media => <Media key={media.id} media={media} />)}
            </div>
            <div className="flex flex-wrap gap-2">
              <LoadingButton type="button" className={button} disabled={!connected || busy} onClick={() => void control('toggleMic')}>
                {snapshot.mic ? 'Tắt micrô' : 'Bật micrô'}
              </LoadingButton>
              {mode === 'VIDEO' && <>
                <button type="button" className={button} disabled={!connected || busy} onClick={() => void control('toggleCamera')}>
                  {snapshot.camera ? 'Tắt camera' : 'Bật camera'}
                </button>
                {snapshot.camera && (
                  <button type="button" className={button} disabled={!connected || busy} onClick={() => void control('switchCamera')}>Đổi camera</button>
                )}
              </>}
              {connected && snapshot.audioBlocked && (
                <button type="button" className={button} disabled={busy} onClick={() => void control('startAudio')}>Phát âm thanh</button>
              )}
              <button type="button" className={button} onClick={onExit}>Rời phòng</button>
            </div>
          </>
        )}
      </section>
    </section>
  );
}
