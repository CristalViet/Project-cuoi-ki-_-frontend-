import { ConnectionState, Room, RoomEvent, Track } from 'livekit-client';
import { errorMessage, type CallCredentials, type CallMode } from './apiClient';

export interface CallMedia {
  id: string;
  video: boolean;
  local: boolean;
  attach(element: HTMLMediaElement): () => void;
}

export interface CallSnapshot {
  status: 'connecting' | 'connected' | 'reconnecting' | 'disconnected';
  mic: boolean;
  camera: boolean;
  audioBlocked: boolean;
  peerPresent: boolean;
  media: CallMedia[];
}

export function callErrorMessage(error: unknown) {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return 'Quyền micrô hoặc camera bị từ chối. Hãy kiểm tra quyền trong trình duyệt hoặc cài đặt thiết bị.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Thiết bị không có micrô hoặc camera khả dụng.';
  }
  return errorMessage(error);
}

export function createCall(mode: CallMode, getCredentials: () => Promise<CallCredentials>, onChange: (snapshot: CallSnapshot) => void) {
  const room = new Room({ adaptiveStream: true, dynacast: true, disconnectOnPageLeave: true });
  const local = room.localParticipant;
  const attachments = new WeakMap<Track, CallMedia>();
  let closed = false;
  let endTimer: ReturnType<typeof setTimeout> | undefined;

  function update() {
    if (closed) return;
    const media: CallMedia[] = [];
    for (const participant of [local, ...room.remoteParticipants.values()]) {
      for (const publication of participant.trackPublications.values()) {
        const track = publication.track;
        const video = track?.kind === Track.Kind.Video;
        const isLocal = participant === local;
        if (!track || (isLocal && (!video || publication.isMuted))) continue;
        let attachment = attachments.get(track);
        if (!attachment) {
          attachment = {
            id: publication.trackSid,
            video,
            local: isLocal,
            attach: (element) => {
              track.attach(element);
              return () => { track.detach(element); };
            },
          };
          attachments.set(track, attachment);
        }
        media.push(attachment);
      }
    }
    const status = room.state === ConnectionState.SignalReconnecting ? 'reconnecting' : room.state;
    onChange({
      status,
      mic: local.isMicrophoneEnabled,
      camera: local.isCameraEnabled,
      audioBlocked: !room.canPlaybackAudio,
      peerPresent: room.remoteParticipants.size > 0,
      media,
    });
  }

  for (const event of [
    RoomEvent.ConnectionStateChanged, RoomEvent.ParticipantConnected, RoomEvent.ParticipantDisconnected,
    RoomEvent.TrackSubscribed, RoomEvent.TrackUnsubscribed, RoomEvent.TrackMuted, RoomEvent.TrackUnmuted,
    RoomEvent.LocalTrackPublished, RoomEvent.LocalTrackUnpublished, RoomEvent.AudioPlaybackStatusChanged,
  ] as const) room.on(event, update);

  return {
    async connect() {
      if (closed) return;
      const { url, token, end_at } = await getCredentials();
      if (closed) return;
      if (end_at) {
        const remaining = Date.parse(end_at) - Date.now();
        if (remaining <= 0) throw new Error('Thời gian tư vấn đã kết thúc.');
        endTimer = setTimeout(() => { void room.disconnect(true).catch(() => {}); }, remaining);
      }
      try {
        await room.connect(url, token);
      } finally {
        if (closed) await room.disconnect(true);
      }
    },
    async close() {
      closed = true;
      clearTimeout(endTimer);
      await room.disconnect(true);
    },
    async toggleMic() {
      const publication = await local.setMicrophoneEnabled(!local.isMicrophoneEnabled);
      if (closed || room.state === ConnectionState.Disconnected) publication?.track?.stop();
    },
    async toggleCamera() {
      if (mode !== 'VIDEO') return;
      const publication = await local.setCameraEnabled(!local.isCameraEnabled);
      if (closed || room.state === ConnectionState.Disconnected) publication?.track?.stop();
    },
    async switchCamera() {
      const cameras = await Room.getLocalDevices('videoinput', false);
      if (cameras.length < 2) throw new Error('Chỉ tìm thấy một camera khả dụng.');
      if (closed) return;
      const current = room.getActiveDevice('videoinput');
      const next = cameras[(cameras.findIndex(camera => camera.deviceId === current) + 1) % cameras.length];
      const camera = local.getTrackPublication(Track.Source.Camera)?.track;
      const switched = await room.switchActiveDevice('videoinput', next.deviceId);
      if (closed || room.state === ConnectionState.Disconnected) camera?.stop();
      if (!switched) {
        throw new Error('Chưa đổi được camera. Vui lòng thử lại.');
      }
    },
    startAudio: () => room.startAudio(),
  };
}
