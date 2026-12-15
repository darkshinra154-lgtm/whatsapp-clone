import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { callApi } from '../services/api';
import { useAuth } from './AuthContext';
import { useSocket, useSocketEvent } from './SocketContext';

const CallContext = createContext(null);

const PC_CONFIG_FALLBACK = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }] };

export function CallProvider({ children }) {
  const { socket } = useSocket();
  const { user } = useAuth();
  const userId = user?.id;
  const [call, setCall] = useState({ status: 'idle' });
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);

  const pcRef = useRef(null);
  const pendingCandidates = useRef([]);
  const localStreamRef = useRef(null);
  const callRef = useRef(call);
  callRef.current = call;

  const patch = useCallback((p) => setCall((c) => ({ ...c, ...p })), []);

  const cleanup = useCallback(() => {
    pcRef.current?.getSenders().forEach((s) => s.track?.stop());
    pcRef.current?.close();
    pcRef.current = null;
    pendingCandidates.current = [];
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);
  }, []);

  const finish = useCallback(
    (endMessage) => {
      patch({ status: 'ended', endMessage, remoteMedia: null });
      cleanup();
      setCall((c) => (c.status === 'ended' ? c : { ...c, status: 'ended' }));
      setTimeout(() => setCall({ status: 'idle' }), 1800);
    },
    [cleanup, patch]
  );

  const getMedia = useCallback(async (type) => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: type === 'video' ? { facingMode: 'user' } : false });
    localStreamRef.current = stream;
    setLocalStream(stream);
    return stream;
  }, []);

  const createPeer = useCallback(async (callId, iceServers) => {
    const pc = new RTCPeerConnection({ iceServers: iceServers || PC_CONFIG_FALLBACK.iceServers });
    pcRef.current = pc;
    localStreamRef.current?.getTracks().forEach((t) => pc.addTrack(t, localStreamRef.current));
    const remote = new MediaStream();
    setRemoteStream(remote);
    pc.ontrack = (e) => e.streams[0].getTracks().forEach((t) => remote.addTrack(t));
    pc.onicecandidate = (e) => {
      if (e.candidate) socket?.emit('call:ice-candidate', { callId, candidate: e.candidate.toJSON() });
    };
    pc.onconnectionstatechange = () => {
      if (!pcRef.current) return;
      if (pc.connectionState === 'connected') patch({ status: 'active', connectedAt: callRef.current.connectedAt || Date.now(), reconnecting: false });
      else if (['disconnected', 'failed'].includes(pc.connectionState)) patch({ reconnecting: true });
      else if (pc.connectionState === 'closed') patch({ reconnecting: false });
    };
    return pc;
  }, [patch, socket]);

  /* ------------------------------ outgoing ------------------------------ */
  const startCall = useCallback(
    async (conversation, type) => {
      if (callRef.current.status !== 'idle' && callRef.current.status !== 'ended') return;
      const peer = conversation.type === 'private' ? conversation.participants.find((p) => p.id !== userId) : null;
      patch({ status: 'preparing', type, conversation, conversationId: conversation.id, peer, muted: false, cameraOff: false, remoteMedia: null });
      try {
        await getMedia(type);
        const r = await new Promise((resolve, reject) => socket.timeout(20000).emit('call:initiate', { conversationId: conversation.id, type }, (err, res) => (err || !res?.ok ? reject(new Error(res?.error || 'Call failed')) : resolve(res))));
        patch({ status: 'ringing', callId: r.callId, peer: r.callee || peer });
        const { iceServers } = await callApi.config().catch(() => ({}));
        const pc = await createPeer(r.callId, iceServers);
        pc.oniceconnectionstatechange = () => {};
      } catch (err) {
        cleanup();
        patch({ status: 'ended', endMessage: err.message });
        setTimeout(() => setCall({ status: 'idle' }), 2500);
      }
    },
    [cleanup, createPeer, getMedia, patch, socket, userId]
  );

  /* ------------------------------ incoming ------------------------------ */
  useSocketEvent('call:incoming', ({ callId, type, conversationId, caller }) => {
    setCall({ status: 'incoming', callId, type, conversationId, peer: caller, muted: false, cameraOff: false, remoteMedia: null });
  });

  const acceptCall = useCallback(async () => {
    const c = callRef.current;
    if (c.status !== 'incoming') return;
    patch({ status: 'connecting' });
    try {
      await new Promise((resolve, reject) => socket.timeout(15000).emit('call:accept', { callId: c.callId }, (err, r) => (err || !r?.ok ? reject(new Error(r?.error || 'Cannot accept')) : resolve(r))));
      await getMedia(c.type);
      const { iceServers } = await callApi.config().catch(() => ({}));
      await createPeer(c.callId, iceServers);
    } catch (err) {
      socket?.emit('call:end', { callId: c.callId });
      finish(err.message);
    }
  }, [createPeer, finish, getMedia, patch, socket]);

  const rejectCall = useCallback(() => {
    const c = callRef.current;
    if (c.callId) socket?.emit('call:reject', { callId: c.callId });
    cleanup();
    setCall({ status: 'idle' });
  }, [cleanup, socket]);

  const hangUp = useCallback(() => {
    const c = callRef.current;
    if (c.callId) socket?.emit('call:end', { callId: c.callId });
    cleanup();
    setCall({ status: 'idle' });
  }, [cleanup, socket]);

  /* ------------------------------ signaling ----------------------------- */
  // Caller: the callee accepted → send the offer
  useSocketEvent('call:accept', async ({ callId }) => {
    const pc = pcRef.current;
    if (!pc) return;
    patch({ status: 'connecting' });
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket?.emit('call:offer', { callId, sdp: { type: offer.type, sdp: offer.sdp } });
      for (const cand of pendingCandidates.current) socket?.emit('call:ice-candidate', { callId, candidate: cand });
      pendingCandidates.current = [];
    } catch {
      finish('Call failed');
    }
  });

  // Callee: offer received → answer
  useSocketEvent('call:offer', async ({ callId, sdp }) => {
    const pc = pcRef.current;
    if (!pc) return;
    try {
      await pc.setRemoteDescription(sdp);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket?.emit('call:answer', { callId, sdp: { type: answer.type, sdp: answer.sdp } });
      for (const cand of pendingCandidates.current) socket?.emit('call:ice-candidate', { callId, candidate: cand });
      pendingCandidates.current = [];
    } catch {
      finish('Call failed');
    }
  });

  // Caller: answer received
  useSocketEvent('call:answer', async ({ sdp }) => {
    const pc = pcRef.current;
    if (!pc || pc.signalingState === 'stable') return;
    try {
      await pc.setRemoteDescription(sdp);
    } catch {
      finish('Call failed');
    }
  });

  useSocketEvent('call:ice-candidate', async ({ candidate }) => {
    const pc = pcRef.current;
    if (!pc) return;
    try {
      if (pc.remoteDescription) await pc.addIceCandidate(candidate);
      else pendingCandidates.current.push(candidate);
    } catch {
      /* candidate arrived out of order; ICE will retry */
    }
  });

  useSocketEvent('call:media-state', ({ audio, video, from }) => {
    if (from === userId) return;
    patch({ remoteMedia: { audio, video } });
  });

  useSocketEvent('call:end', ({ reason, status }) => {
    const c = callRef.current;
    if (c.status === 'idle') return;
    const messages = {
      rejected: 'Call declined',
      'no-answer': 'No answer',
      busy: 'Line busy',
      cancelled: 'Cancelled',
      disconnected: 'Connection lost',
      hangup: 'Call ended',
      'answered-elsewhere': 'Answered on another device',
    };
    if (status === 'ongoing') return; // my other device answered; this tab keeps ringing
    finish(messages[reason] || 'Call ended');
  });

  /* ------------------------------ controls ------------------------------ */
  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const enabled = stream.getAudioTracks().some((t) => t.enabled);
    stream.getAudioTracks().forEach((t) => (t.enabled = !enabled));
    patch({ muted: enabled });
    const c = callRef.current;
    if (c.callId) socket?.emit('call:media-state', { callId: c.callId, audio: !enabled, video: !c.cameraOff });
  }, [patch, socket]);

  const toggleCamera = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const enabled = stream.getVideoTracks().some((t) => t.enabled);
    stream.getVideoTracks().forEach((t) => (t.enabled = !enabled));
    patch({ cameraOff: enabled });
    const c = callRef.current;
    if (c.callId) socket?.emit('call:media-state', { callId: c.callId, audio: !c.muted, video: !enabled });
  }, [patch, socket]);

  const switchCamera = useCallback(async () => {
    const stream = localStreamRef.current;
    if (!stream || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
      if (cams.length < 2) return;
      const current = stream.getVideoTracks()[0]?.getSettings().deviceId;
      const next = cams.find((d) => d.deviceId !== current) || cams[0];
      const newStream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { deviceId: next.deviceId } });
      const pc = pcRef.current;
      const sender = pc?.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) await sender.replaceTrack(newStream.getVideoTracks()[0]);
      stream.getVideoTracks().forEach((t) => t.stop());
      const merged = new MediaStream([...stream.getAudioTracks(), ...newStream.getVideoTracks()]);
      localStreamRef.current = merged;
      setLocalStream(merged);
    } catch {
      /* switching failed; keep current camera */
    }
  }, []);

  useEffect(() => () => cleanup(), [cleanup]);

  const value = useMemo(
    () => ({ call, localStream, remoteStream, startCall, acceptCall, rejectCall, hangUp, toggleMute, toggleCamera, switchCamera }),
    [call, localStream, remoteStream, startCall, acceptCall, rejectCall, hangUp, toggleMute, toggleCamera, switchCamera]
  );

  return <CallContext.Provider value={value}>{children}</CallContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useCall = () => useContext(CallContext);
