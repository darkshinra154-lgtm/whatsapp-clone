import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Mic, MicOff, Video, VideoOff, PhoneOff, Phone, SwitchCamera, Minimize2, Maximize2 } from 'lucide-react';
import { useCall } from '../../context/CallContext';
import { Avatar } from '../common/ui';
import { formatDuration } from '../../utils/format';

function VideoEl({ stream, muted, className, mirror }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream || null;
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} className={`${className} ${mirror ? '-scale-x-100' : ''}`} />;
}

function Timer({ since }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return <span className="tabular-nums">{formatDuration((now - since) / 1000)}</span>;
}

const ControlButton = ({ onClick, label, active, danger, children, big }) => (
  <button
    onClick={onClick}
    aria-label={label}
    title={label}
    className={`grid place-items-center rounded-full transition active:scale-95 ${big ? 'h-16 w-16' : 'h-14 w-14'} ${danger ? 'bg-danger text-white hover:brightness-110' : active ? 'bg-white text-[#111b21]' : 'bg-white/15 text-white hover:bg-white/25'}`}
  >
    {children}
  </button>
);

/** Incoming call dialog + full-screen active call UI. */
export default function CallScreen() {
  const { call, localStream, remoteStream, acceptCall, rejectCall, hangUp, toggleMute, toggleCamera, switchCamera } = useCall();
  const [minimized, setMinimized] = useState(false);
  const [canSwitch, setCanSwitch] = useState(false);

  useEffect(() => {
    if (call.status === 'idle') setMinimized(false);
    if (call.type === 'video' && navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices.enumerateDevices().then((d) => setCanSwitch(d.filter((x) => x.kind === 'videoinput').length > 1)).catch(() => {});
    }
  }, [call.status, call.type]);

  if (call.status === 'idle') return null;
  const peer = call.peer || {};
  const isVideo = call.type === 'video';

  if (call.status === 'incoming') {
    return createPortal(
      <div className="animate-fade-in fixed inset-0 z-[80] flex items-end justify-center bg-black/50 p-4 sm:items-center">
        <div className="w-full max-w-sm rounded-3xl bg-[#111b21] p-8 text-center text-white shadow-2xl">
          <div className="mx-auto w-fit rounded-full">
            <div className="animate-pulse-ring rounded-full">
              <Avatar user={peer} size={110} />
            </div>
          </div>
          <h2 className="mt-6 text-2xl font-medium">{peer.name}</h2>
          <p className="mt-1 text-white/70">Incoming {isVideo ? 'video' : 'voice'} call…</p>
          <div className="mt-10 flex justify-around">
            <div className="flex flex-col items-center gap-2">
              <ControlButton danger big label="Decline" onClick={rejectCall}>
                <PhoneOff size={26} />
              </ControlButton>
              <span className="text-sm text-white/70">Decline</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <button onClick={acceptCall} aria-label="Accept" className="grid h-16 w-16 animate-bounce place-items-center rounded-full bg-accent text-white">
                {isVideo ? <Video size={26} /> : <Phone size={26} />}
              </button>
              <span className="text-sm text-white/70">Accept</span>
            </div>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  const statusText =
    call.status === 'preparing'
      ? 'Starting…'
      : call.status === 'ringing'
        ? 'Ringing…'
        : call.status === 'connecting'
          ? 'Connecting…'
          : call.status === 'ended'
            ? call.endMessage || 'Call ended'
            : call.reconnecting
              ? 'Reconnecting…'
              : null;
  const showRemoteVideo = isVideo && remoteStream && call.status === 'active' && call.remoteMedia?.video !== false;

  if (minimized && call.status !== 'ended') {
    return createPortal(
      <div className="fixed right-4 bottom-24 z-[80] flex items-center gap-3 rounded-full bg-[#111b21] py-2 pr-2 pl-2 text-white shadow-2xl md:bottom-6">
        <Avatar user={peer} size={36} />
        <div className="text-sm">
          <div className="font-medium">{peer.name}</div>
          <div className="text-xs text-white/70">{call.connectedAt ? <Timer since={call.connectedAt} /> : statusText}</div>
        </div>
        <button onClick={() => setMinimized(false)} className="grid h-9 w-9 place-items-center rounded-full bg-white/15" aria-label="Expand call">
          <Maximize2 size={16} />
        </button>
        <button onClick={hangUp} className="grid h-9 w-9 place-items-center rounded-full bg-danger" aria-label="End call">
          <PhoneOff size={16} />
        </button>
        {/* keep remote audio playing while minimized */}
        {remoteStream && <VideoEl stream={remoteStream} className="hidden" />}
      </div>,
      document.body
    );
  }

  return createPortal(
    <div className="animate-fade-in fixed inset-0 z-[80] flex flex-col bg-[#0b141a] text-white">
      {showRemoteVideo ? (
        <VideoEl stream={remoteStream} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <>
          {remoteStream && <VideoEl stream={remoteStream} className="hidden" />}
          <div className="absolute inset-0 bg-gradient-to-b from-[#075E54] to-[#0b141a] opacity-60" />
        </>
      )}

      <header className="relative z-10 flex items-start justify-between p-4">
        <button onClick={() => setMinimized(true)} className="grid h-10 w-10 place-items-center rounded-full bg-black/20" aria-label="Minimize call">
          <Minimize2 size={18} />
        </button>
        <span className="rounded-full bg-black/20 px-3 py-1 text-xs">🔒 Peer-to-peer · WebRTC</span>
      </header>

      {!showRemoteVideo && (
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-4">
          <div className={call.status === 'ringing' ? 'animate-pulse-ring rounded-full' : ''}>
            <Avatar user={peer} size={130} />
          </div>
          <h2 className="text-3xl font-light">{peer.name}</h2>
          <p className="text-white/80">{statusText || <Timer since={call.connectedAt} />}</p>
          {call.status === 'active' && call.remoteMedia?.audio === false && <p className="text-sm text-white/70">{peer.name?.split(' ')[0]} muted their microphone</p>}
          {isVideo && call.status === 'active' && call.remoteMedia?.video === false && <p className="text-sm text-white/70">Camera is off</p>}
        </div>
      )}
      {showRemoteVideo && (
        <div className="relative z-10 flex-1 px-4">
          <div className="inline-block rounded-full bg-black/30 px-3 py-1 text-sm">
            {peer.name} · {statusText || <Timer since={call.connectedAt} />}
          </div>
        </div>
      )}

      {isVideo && localStream && !call.cameraOff && (
        <VideoEl stream={localStream} muted mirror className="absolute right-4 bottom-32 z-20 h-44 w-32 rounded-xl border border-white/20 object-cover shadow-xl sm:h-52 sm:w-40" />
      )}

      <div className="safe-bottom relative z-10 flex justify-center gap-4 px-4 pt-4 pb-8">
        {call.status !== 'ended' && (
          <>
            <ControlButton label={call.muted ? 'Unmute' : 'Mute'} active={call.muted} onClick={toggleMute}>
              {call.muted ? <MicOff size={24} /> : <Mic size={24} />}
            </ControlButton>
            {isVideo && (
              <ControlButton label={call.cameraOff ? 'Turn camera on' : 'Turn camera off'} active={call.cameraOff} onClick={toggleCamera}>
                {call.cameraOff ? <VideoOff size={24} /> : <Video size={24} />}
              </ControlButton>
            )}
            {isVideo && canSwitch && (
              <ControlButton label="Switch camera" onClick={switchCamera}>
                <SwitchCamera size={24} />
              </ControlButton>
            )}
            <ControlButton danger label="End call" onClick={hangUp}>
              <PhoneOff size={24} />
            </ControlButton>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
