"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { POST_COPY, type Lang } from "@/lib/i18n";
import type { ThoughtNarration } from "@/lib/thoughts";

const SPEEDS = [1, 1.25, 1.5];
const KEY_SEEK_SECONDS = 5;
const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function formatTime(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

type NarrationPlayerProps = {
  narration: ThoughtNarration;
  /** Id of the element holding the post's `<p data-p>` paragraphs. */
  proseId: string;
  /** The post's language, for the player's labels. */
  lang: Lang;
};

/**
 * The "Listen to this post" pill. It drives a real <audio> element and, while
 * playing, marks the paragraph being read inside `#proseId` (prose.css dims the
 * rest). Clicking a paragraph there jumps the audio to it.
 *
 * The post body is server-rendered HTML, so the paragraphs are reached through
 * the DOM instead of React state.
 */
export function NarrationPlayer({ narration, proseId, lang }: NarrationPlayerProps) {
  const { src, duration, paragraphs } = narration;
  const copy = POST_COPY[lang];
  const audioRef = useRef<HTMLAudioElement>(null);
  const fillRef = useRef<HTMLSpanElement>(null);
  const speakingRef = useRef<Element | null>(null);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [speed, setSpeed] = useState(SPEEDS[0]);

  // Reflects a playback position everywhere it shows: the bar, the clock (whole
  // seconds, so React only re-renders once a second) and the lit paragraph.
  const paint = (time: number) => {
    if (fillRef.current) {
      fillRef.current.style.transform = `scaleX(${Math.min(1, time / duration)})`;
    }
    setElapsed(Math.floor(time));

    // Between two paragraphs the one just read stays lit.
    const index = paragraphs.findLastIndex(({ start }) => time >= start);
    const speaking = document.querySelector(`#${proseId} > [data-p="${index}"]`);
    if (speaking === speakingRef.current) return;
    speakingRef.current?.classList.remove("speaking");
    speaking?.classList.add("speaking");
    speakingRef.current = speaking;
  };

  const seek = (time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const clamped = Math.min(duration, Math.max(0, time));
    audio.currentTime = clamped;
    paint(clamped);
  };

  // play() rejects when the browser blocks it or the file fails to load; the
  // play/pause events below own the state, so a rejection just stays paused.
  const play = () => audioRef.current?.play().catch(() => undefined);

  const actionsRef = useRef({ paint, seek, play });
  actionsRef.current = { paint, seek, play };

  // Paragraphs become click targets for as long as the player is mounted.
  useEffect(() => {
    const prose = document.getElementById(proseId);
    if (!prose) return;

    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      // Following a link or selecting text is not a request to seek.
      if (event.target.closest("a") || window.getSelection()?.toString()) return;
      const paragraph = event.target.closest<HTMLElement>("[data-p]");
      const timing = paragraphs[Number(paragraph?.dataset.p)];
      if (!timing) return;
      actionsRef.current.seek(timing.start);
      actionsRef.current.play();
    };

    prose.classList.add("narrated");
    prose.addEventListener("click", onClick);
    return () => {
      prose.classList.remove("narrated", "playing");
      prose.removeEventListener("click", onClick);
      speakingRef.current?.classList.remove("speaking");
      speakingRef.current = null;
    };
  }, [proseId, paragraphs]);

  // `timeupdate` only fires about four times a second, so while playing the
  // bar follows the audio clock every frame instead.
  useEffect(() => {
    document.getElementById(proseId)?.classList.toggle("playing", playing);
    if (!playing) return;

    let frame = requestAnimationFrame(function step() {
      if (audioRef.current) actionsRef.current.paint(audioRef.current.currentTime);
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, proseId]);

  const togglePlay = () => {
    if (audioRef.current?.paused) play();
    else audioRef.current?.pause();
  };

  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    setSpeed(next);
    if (!audioRef.current) return;
    // The default rate too: loading the file resets playbackRate to it.
    audioRef.current.defaultPlaybackRate = next;
    audioRef.current.playbackRate = next;
  };

  const seekToPointer = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    seek(((event.clientX - left) / width) * duration);
  };

  const handleSeekKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = audioRef.current?.currentTime ?? 0;
    const targets: Record<string, number> = {
      ArrowRight: current + KEY_SEEK_SECONDS,
      ArrowUp: current + KEY_SEEK_SECONDS,
      ArrowLeft: current - KEY_SEEK_SECONDS,
      ArrowDown: current - KEY_SEEK_SECONDS,
      Home: 0,
      End: duration,
    };
    if (!(event.key in targets)) return;
    event.preventDefault();
    seek(targets[event.key]);
  };

  return (
    <div className="mt-[26px] grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 rounded-full bg-card py-2.5 pr-3 pl-2.5 shadow-ring">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(event) => paint(event.currentTarget.currentTime)}
      />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? copy.pause : copy.play}
        className={`relative grid size-[34px] cursor-pointer place-items-center rounded-full bg-foreground text-background transition-transform duration-150 ease-out after:absolute after:-inset-1.5 active:scale-[0.97] motion-reduce:transition-none ${FOCUS_RING}`}
      >
        <svg viewBox="0 0 12 12" width="12" height="12" fill="currentColor" aria-hidden="true">
          {playing ? (
            <path d="M2.6 1.6h2.4v8.8H2.6zM7 1.6h2.4v8.8H7z" />
          ) : (
            <path d="M3.2 1.4v9.2L10.6 6z" />
          )}
        </svg>
      </button>

      <div className="min-w-0">
        <span className="block truncate text-[13px] font-medium">
          {copy.listen}
        </span>
        {/* The track is 3px tall; the padding makes it comfortable to hit. */}
        <div
          role="slider"
          tabIndex={0}
          aria-label={copy.position}
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={elapsed}
          aria-valuetext={`${formatTime(elapsed)} ${copy.of} ${formatTime(duration)}`}
          onKeyDown={handleSeekKey}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            seekToPointer(event);
          }}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) {
              seekToPointer(event);
            }
          }}
          className={`-mt-0.5 -mb-2 cursor-pointer touch-pan-y rounded-full py-2 ${FOCUS_RING}`}
        >
          <span className="block h-[3px] overflow-hidden rounded-full bg-hairline">
            <span
              ref={fillRef}
              className="block h-full origin-left bg-foreground"
              style={{ transform: "scaleX(0)" }}
            />
          </span>
        </div>
      </div>

      <span className="font-mono text-[11.5px] text-muted-foreground tabular-nums">
        {formatTime(elapsed)} / {formatTime(duration)}
      </span>

      <button
        type="button"
        onClick={cycleSpeed}
        aria-label={`${copy.speed}: ${speed}×. ${copy.changeSpeed}`}
        className={`relative min-w-[34px] cursor-pointer rounded-full px-1.5 py-[5px] text-center font-mono text-[11px] text-muted-foreground tabular-nums shadow-[0_0_0_1px_var(--hairline)] transition-[transform,color] duration-150 ease-out after:absolute after:-inset-1.5 hover:text-foreground active:scale-[0.97] motion-reduce:transition-none ${FOCUS_RING}`}
      >
        {speed}×
      </button>
    </div>
  );
}
