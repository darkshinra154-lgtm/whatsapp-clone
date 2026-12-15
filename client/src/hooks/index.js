import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_RECORDING_SECONDS } from '../config';

export function useDebounce(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const fn = (e) => setMatches(e.matches);
    m.addEventListener('change', fn);
    setMatches(m.matches);
    return () => m.removeEventListener('change', fn);
  }, [query]);
  return matches;
}

export const useIsMobile = () => useMediaQuery('(max-width: 767px)');

/** Long press (touch) → callback. Cancels if the finger moves (scrolling). */
export function useLongPress(callback, ms = 450) {
  const timer = useRef(null);
  const start = useRef(null);
  const cancel = useCallback(() => clearTimeout(timer.current), []);
  return {
    onTouchStart: (e) => {
      const t = e.touches[0];
      start.current = { x: t.clientX, y: t.clientY };
      timer.current = setTimeout(() => {
        navigator.vibrate?.(20);
        callback(e);
      }, ms);
    },
    onTouchMove: (e) => {
      const t = e.touches[0];
      if (start.current && Math.hypot(t.clientX - start.current.x, t.clientY - start.current.y) > 10) cancel();
    },
    onTouchEnd: cancel,
    onTouchCancel: cancel,
  };
}

/** Voice recording with the MediaRecorder API. */
export function useVoiceRecorder() {
  const [state, setState] = useState('idle'); // idle | recording | preview
  const [seconds, setSeconds] = useState(0);
  const [blob, setBlob] = useState(null);
  const [level, setLevel] = useState(0);
  const recorder = useRef(null);
  const chunks = useRef([]);
  const stream = useRef(null);
  const timer = useRef(null);
  const startedAt = useRef(0);
  const cancelled = useRef(false);
  const analyser = useRef(null);
  const raf = useRef(null);

  const supported = typeof window !== 'undefined' && 'MediaRecorder' in window && !!navigator.mediaDevices?.getUserMedia;

  const stopTracks = () => {
    clearInterval(timer.current);
    cancelAnimationFrame(raf.current);
    analyser.current?.ctx.close().catch(() => {});
    analyser.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };

  const start = useCallback(async () => {
    if (!supported) throw new Error(window.isSecureContext ? 'Voice recording is not supported in this browser' : 'Voice messages need HTTPS or localhost');
    let s;
    try {
      s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (err) {
      throw new Error(err.name === 'NotAllowedError' ? 'Microphone permission was denied' : 'No microphone available', { cause: err });
    }
    stream.current = s;
    const mimeType = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported?.(t));
    const rec = new MediaRecorder(s, mimeType ? { mimeType } : undefined);
    chunks.current = [];
    cancelled.current = false;
    rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    rec.onstop = () => {
      stopTracks();
      if (cancelled.current) return;
      setBlob(new Blob(chunks.current, { type: rec.mimeType || 'audio/webm' }));
      setState('preview');
    };
    rec.start(250);
    recorder.current = rec;
    startedAt.current = Date.now();
    setSeconds(0);
    setState('recording');
    timer.current = setInterval(() => {
      const sec = (Date.now() - startedAt.current) / 1000;
      setSeconds(sec);
      if (sec >= MAX_RECORDING_SECONDS) recorder.current?.state === 'recording' && recorder.current.stop();
    }, 200);

    // live input level for the recording indicator
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const src = ctx.createMediaStreamSource(s);
      const an = ctx.createAnalyser();
      an.fftSize = 256;
      src.connect(an);
      analyser.current = { ctx, an };
      const data = new Uint8Array(an.frequencyBinCount);
      const tick = () => {
        an.getByteTimeDomainData(data);
        let peak = 0;
        for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
        setLevel(peak / 128);
        raf.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      /* level meter is optional */
    }
  }, [supported]);

  const stop = useCallback(() => {
    setSeconds((Date.now() - startedAt.current) / 1000);
    if (recorder.current?.state === 'recording') recorder.current.stop();
  }, []);

  const cancel = useCallback(() => {
    cancelled.current = true;
    if (recorder.current?.state === 'recording') recorder.current.stop();
    else stopTracks();
    setBlob(null);
    setState('idle');
    setSeconds(0);
  }, []);

  const reset = useCallback(() => {
    setBlob(null);
    setState('idle');
    setSeconds(0);
  }, []);

  useEffect(() => () => {
    cancelled.current = true;
    if (recorder.current?.state === 'recording') recorder.current.stop();
    stopTracks();
  }, []);

  return { supported, state, seconds, blob, level, start, stop, cancel, reset };
}
