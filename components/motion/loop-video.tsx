"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useReducedPreference } from "./settings";

/** Silent illustrative loop: plays only while visible, never with reduced
 * motion unless asked, and can always be paused. */
export function LoopVideo({
  src,
  poster,
  label,
}: {
  /** Path without suffix: `-av1.mp4` and `.mp4` must both exist. */
  src: string;
  poster: string;
  label: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const reduced = useReducedPreference();
  const [choice, setChoice] = useState<boolean | null>(null);
  const wanted = choice ?? !reduced;
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const media = video.current;
    if (!media) return;
    if (!wanted) {
      media.pause();
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void media.play().catch(() => {});
        else media.pause();
      },
      { threshold: 0.25 },
    );
    observer.observe(media);
    return () => observer.disconnect();
  }, [wanted]);

  return (
    <div className="loop-video">
      <video
        ref={video}
        muted
        loop
        playsInline
        preload="none"
        poster={poster}
        aria-label={label}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      >
        <source
          src={src + "-av1.mp4"}
          type={'video/mp4; codecs="av01.0.08M.08"'}
        />
        <source src={src + ".mp4"} type="video/mp4" />
      </video>
      <button
        type="button"
        aria-label={playing ? "Metti in pausa il video" : "Avvia il video"}
        onClick={() => {
          setChoice(!playing);
          if (!playing) void video.current?.play().catch(() => {});
        }}
      >
        {playing ? (
          <Pause size={18} aria-hidden="true" />
        ) : (
          <Play size={18} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
