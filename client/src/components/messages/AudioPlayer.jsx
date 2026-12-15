import { useEffect, useRef, useState } from 'react';
import { Play, Pause, Mic, Headphones } from 'lucide-react';
import { formatDuration } from '../../utils/format';
import { Avatar } from '../common/ui';

/** Voice/audio player with play/pause, seek, playback speed and duration. */
export default function AudioPlayer({ src, duration: knownDuration, voice = false, sender, mine }) {
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(knownDuration || 0);
  const [rate, setRate] = useState(1);

  useEffect(() => {
    const a = audio.current;
    if (!a) return undefined;
    const onMeta = () => {
      // MediaRecorder WebM files often report Infinity until fully scanned
      if (Number.isFinite(a.duration) && a.duration > 0) setDuration(a.duration);
    };
    const onTime = () => setTime(a.currentTime);
    const onEnd = () => {
      setPlaying(false);
      setTime(0);
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    a.addEventListener('loadedmetadata', onMeta);
    a.addEventListener('durationchange', onMeta);
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('ended', onEnd);
    a.addEventListener('play', onPlay);
    a.addEventListener('pause', onPause);
    return () => {
      a.removeEventListener('loadedmetadata', onMeta);
      a.removeEventListener('durationchange', onMeta);
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('ended', onEnd);
      a.removeEventListener('play', onPlay);
      a.removeEventListener('pause', onPause);
    };
  }, []);

  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) {
      // only one audio plays at a time
      document.querySelectorAll('audio').forEach((el) => el !== a && el.pause());
      a.play().catch(() => {});
    } else a.pause();
  };

  const seek = (e) => {
    const a = audio.current;
    if (!a || !duration) return;
    a.currentTime = (Number(e.target.value) / 100) * duration;
    setTime(a.currentTime);
  };

  const cycleRate = () => {
    const next = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1;
    setRate(next);
    if (audio.current) audio.current.playbackRate = next;
  };

  const pct = duration ? Math.min(100, (time / duration) * 100) : 0;

  return (
    <div className="flex w-[260px] max-w-full items-center gap-2.5 py-1 sm:w-[300px]">
      {voice ? (
        <div className="relative">
          <Avatar user={sender} size={46} />
          <Mic size={16} className={`absolute -right-1 -bottom-1 rounded-full p-0.5 ${mine ? 'text-tick' : 'text-brand'} bg-bubble-in`} />
        </div>
      ) : (
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#ff9f43] text-white">
          <Headphones size={20} />
        </div>
      )}
      <button onClick={toggle} className="grid h-9 w-9 shrink-0 place-items-center text-icon" aria-label={playing ? 'Pause' : 'Play'}>
        {playing ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" />}
      </button>
      <div className="min-w-0 flex-1">
        <input
          type="range"
          min="0"
          max="100"
          step="0.1"
          value={pct}
          onChange={seek}
          aria-label="Seek"
          className="h-1 w-full cursor-pointer accent-brand"
          style={{ background: `linear-gradient(to right, #00a884 ${pct}%, rgba(127,127,127,.35) ${pct}%)`, borderRadius: 4, appearance: 'none' }}
        />
        <div className="mt-1 flex justify-between text-[11px] text-ink-2">
          <span>{formatDuration(playing || time ? time : duration)}</span>
          {playing && (
            <button onClick={cycleRate} className="rounded-full bg-black/10 px-1.5 font-semibold dark:bg-white/10">
              {rate}×
            </button>
          )}
        </div>
      </div>
      <audio ref={audio} src={src} preload="metadata" />
    </div>
  );
}
