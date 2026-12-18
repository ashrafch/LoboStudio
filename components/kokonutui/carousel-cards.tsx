"use client";

/**
 * Adapted from Kokonut UI Momentum Rail v2.0.0 by @dorianbaffier (MIT).
 * https://kokonutui.com/docs/cards/carousel-cards
 */
import Link from "next/link";
import { ArrowUpRight, Play } from "lucide-react";
import * as m from "motion/react-m";
import {
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import { useReducedPreference } from "../motion/settings";
import { gestureTransition, instant, revealEase } from "../motion/transitions";
import { ProjectImage } from "../project-image";
import styles from "./carousel-cards.module.css";

const ProjectLink = m.create(Link);
const imageVariants = { rest: { scale: 1 }, engaged: { scale: 1.028 } };

export type RailSlide = { title: string; src: string } & (
  | { video: true }
  | {
      video?: false;
      href: string;
      alt: string;
      category?: string;
      location?: string;
    }
);

const STIFFNESS = 170;
const DAMPING = 26; // about 2·√170: critically damped, so no bounce at the card
const DECELERATION = 0.997; // UIScrollView's normal rate, per ms
const DRAG_THRESHOLD = 4;

// One matching neighbour on each side of a wrap keeps the card peeks stable.
const LOOP_BUFFER = 2;

const rubber = (overshoot: number, size: number) =>
  Math.sign(overshoot) *
  (1 - 1 / ((Math.abs(overshoot) * 0.55) / size + 1)) *
  size;

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

interface RailState {
  mode: "idle" | "pressing" | "dragging" | "spring";
  pointerId: number;
  startX: number;
  startPos: number;
  pos: number;
  vel: number;
  target: number;
  samples: { t: number; x: number }[];
  raf: number;
  last: number;
  width: number;
  maxScroll: number;
  suppressClick: boolean;
  /** The press caught a moving rail, so letting go must settle it. */
  caught: boolean;
}

const maxScroll = (scroller: HTMLElement) =>
  scroller.scrollWidth - scroller.clientWidth;

const snapPoints = (scroller: HTMLElement, track: HTMLUListElement) => {
  const max = maxScroll(scroller);
  return Array.from(track.children, (child) => {
    const card = child as HTMLElement;
    const center = track.offsetLeft + card.offsetLeft + card.offsetWidth / 2;
    return clamp(center - scroller.clientWidth / 2, 0, max);
  });
};

const nearestIndex = (points: number[], pos: number) => {
  let best = 0;
  for (let i = 1; i < points.length; i++) {
    if (Math.abs(points[i] - pos) < Math.abs(points[best] - pos)) {
      best = i;
    }
  }
  return best;
};

// Release velocity in px/ms from the last 100ms of samples; a pause before
// letting go means no flick.
const releaseVelocity = (samples: RailState["samples"], now: number) => {
  const first = samples[0];
  const last = samples.at(-1) ?? first;
  const dt = last.t - first.t;
  if (dt <= 0 || now - last.t > 60) {
    return 0;
  }
  return -(last.x - first.x) / dt;
};

function useMomentumRail(
  scrollerRef: RefObject<HTMLElement | null>,
  trackRef: RefObject<HTMLUListElement | null>,
  onIndex: (index: number) => void,
  count: number,
) {
  const padding = count > 1 ? LOOP_BUFFER : 0;
  const logicalIndex = useCallback(
    (position: number) => (position - padding + count) % count,
    [count, padding],
  );
  const state = useRef<RailState>({
    mode: "idle",
    pointerId: -1,
    startX: 0,
    startPos: 0,
    pos: 0,
    vel: 0,
    target: 0,
    samples: [],
    raf: 0,
    last: 0,
    width: 0,
    maxScroll: 0,
    suppressClick: false,
    caught: false,
  });
  const observedIndex = useRef(0);
  const select = useCallback(
    (index: number) => {
      observedIndex.current = index;
      onIndex(index);
    },
    [onIndex],
  );

  // Write a virtual position: the in-range part scrolls natively, the rest
  // becomes a damped translate on the track (the rubber band).
  const apply = useCallback(
    (pos: number) => {
      const scroller = scrollerRef.current;
      const track = trackRef.current;
      if (!(scroller && track)) {
        return;
      }
      const { width, maxScroll } = state.current;
      const inRange = clamp(pos, 0, maxScroll);
      scroller.scrollLeft = inRange;
      const over = pos - inRange;
      track.style.transform =
        Math.abs(over) > 0.1
          ? `translate3d(${(-rubber(over, width)).toFixed(2)}px,0,0)`
          : "";
    },
    [scrollerRef, trackRef],
  );

  // Native scroll snap is off while JS owns the position.
  const setFree = useCallback(
    (free: boolean) => {
      const scroller = scrollerRef.current;
      if (scroller) {
        scroller.dataset.free = String(free);
      }
    },
    [scrollerRef],
  );

  const settle = useCallback(
    (pos: number) => {
      const scroller = scrollerRef.current;
      const track = trackRef.current;
      if (!(scroller && track) || !padding) return pos;
      const points = snapPoints(scroller, track);
      const position = nearestIndex(points, pos);
      return Math.abs(points[position] - pos) < 2
        ? points[padding + logicalIndex(position)]
        : pos;
    },
    [scrollerRef, trackRef, padding, logicalIndex],
  );

  const step = useCallback(
    function advance(now: number) {
      const s = state.current;
      const dt = Math.min((now - s.last) / 1000, 1 / 30);
      s.last = now;
      // Semi-implicit Euler substeps keep the spring stable at any frame rate.
      const h = dt / 4;
      for (let i = 0; i < 4; i++) {
        const accel = -STIFFNESS * (s.pos - s.target) - DAMPING * s.vel;
        s.vel += accel * h;
        s.pos += s.vel * h;
      }
      if (Math.abs(s.pos - s.target) < 0.5 && Math.abs(s.vel) < 8) {
        s.pos = settle(s.target);
        s.vel = 0;
        s.mode = "idle";
        apply(s.pos);
        setFree(false);
        return;
      }
      apply(s.pos);
      s.raf = requestAnimationFrame(advance);
    },
    [apply, setFree, settle],
  );

  const springTo = useCallback(
    (target: number, velocity: number) => {
      const s = state.current;
      const scroller = scrollerRef.current;
      if (!scroller) {
        return;
      }
      cancelAnimationFrame(s.raf);
      // A spring, drag or caught press carries its own virtual position,
      // overshoot included.
      if (s.mode === "idle") {
        s.pos = scroller.scrollLeft;
      }
      s.width = scroller.clientWidth;
      s.maxScroll = maxScroll(scroller);
      s.target = target;
      s.vel = velocity;
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        s.mode = "idle";
        s.pos = settle(target);
        setFree(true);
        apply(s.pos);
        setFree(false);
        return;
      }
      s.mode = "spring";
      setFree(true);
      s.last = performance.now();
      s.raf = requestAnimationFrame(step);
    },
    [apply, scrollerRef, setFree, settle, step],
  );

  const goTo = useCallback(
    (index: number) => {
      const scroller = scrollerRef.current;
      const track = trackRef.current;
      if (!(scroller && track)) {
        return;
      }
      const s = state.current;
      const points = snapPoints(scroller, track);
      const i = clamp(index, 0, count - 1);
      const at = nearestIndex(points, scroller.scrollLeft);
      // The forward wrap travels one card into the trailing copy. The
      // spring then settles on the same frame at its canonical position.
      const previous = logicalIndex(at);
      const physical =
        previous === count - 1 && i === 0
          ? at + 1
          : count > 2 && previous === 0 && i === count - 1
            ? at - 1
            : padding + i;
      springTo(
        points[physical] ?? points[padding + i],
        s.mode === "spring" ? s.vel : 0,
      );
      observedIndex.current = i;
    },
    [count, logicalIndex, padding, scrollerRef, springTo, trackRef],
  );

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const track = trackRef.current;
    if (!(scroller && track) || !padding) return;
    scroller.dataset.loop = "true";
    const align = () => {
      if (state.current.mode !== "idle") return;
      setFree(true);
      scroller.scrollLeft = snapPoints(scroller, track)[
        padding + observedIndex.current
      ];
      setFree(false);
    };
    align();
    if (typeof ResizeObserver === "undefined") return;
    const resize = new ResizeObserver(align);
    resize.observe(scroller);
    resize.observe(track);
    return () => resize.disconnect();
  }, [count, padding, scrollerRef, setFree, trackRef]);

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const track = trackRef.current;
    if (!(scroller && track)) {
      return;
    }
    const s = state.current;
    let scrollRaf = 0;
    // Only a deliberate horizontal gesture may change the slide from the
    // scroll position. Vertical page scrolling over the rail, layout, image
    // loading and the loop alignment also move scrollLeft: those are put
    // back on the current slide instead of being read as a choice (they used
    // to open the rail on a paused video).
    let intentAt = -Infinity;
    const intent = () => {
      intentAt = performance.now();
    };
    const intended = () => performance.now() - intentAt < 900;

    const realign = () => {
      const target = snapPoints(scroller, track)[
        padding + observedIndex.current
      ];
      if (target === undefined || Math.abs(scroller.scrollLeft - target) < 1)
        return;
      setFree(true);
      scroller.scrollLeft = target;
      setFree(false);
    };

    const onScroll = () => {
      cancelAnimationFrame(scrollRaf);
      scrollRaf = requestAnimationFrame(() => {
        if (s.mode !== "idle") return;
        if (!intended()) {
          realign();
          return;
        }
        intent(); // the momentum of a swipe still counts
        const index = logicalIndex(
          nearestIndex(snapPoints(scroller, track), scroller.scrollLeft),
        );
        if (index !== observedIndex.current) select(index);
      });
    };

    const onScrollEnd = () => {
      if (s.mode !== "idle") return;
      const position = settle(scroller.scrollLeft);
      if (position !== scroller.scrollLeft) {
        setFree(true);
        apply(position);
        setFree(false);
      }
    };

    let clickTimer: ReturnType<typeof setTimeout>;
    const suppressNextClick = () => {
      s.suppressClick = true;
      clearTimeout(clickTimer);
      clickTimer = setTimeout(() => {
        s.suppressClick = false;
      }, 0);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) {
        return;
      }
      if ((e.target as Element).closest("video, button")) {
        return;
      }
      cancelAnimationFrame(s.raf);
      // Catching a moving rail keeps its virtual position, overshoot included.
      s.caught = s.mode === "spring";
      s.pos = s.caught ? s.pos : scroller.scrollLeft;
      s.mode = "pressing";
      s.pointerId = e.pointerId;
      s.width = scroller.clientWidth;
      s.maxScroll = maxScroll(scroller);
      s.startX = e.clientX;
      s.startPos = s.pos;
      s.samples = [{ t: e.timeStamp, x: e.clientX }];
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerId !== s.pointerId) {
        return;
      }
      const dx = e.clientX - s.startX;
      if (s.mode === "pressing" && Math.abs(dx) > DRAG_THRESHOLD) {
        s.mode = "dragging";
        scroller.setPointerCapture(e.pointerId);
        scroller.dataset.dragging = "true";
        setFree(true);
      }
      if (s.mode !== "dragging") {
        return;
      }
      s.pos = s.startPos - dx;
      apply(s.pos);
      s.samples.push({ t: e.timeStamp, x: e.clientX });
      while (s.samples.length > 2 && e.timeStamp - s.samples[0].t > 100) {
        s.samples.shift();
      }
    };

    const onRelease = (e: PointerEvent) => {
      if (e.pointerId !== s.pointerId) {
        return;
      }
      s.pointerId = -1;
      if (s.mode !== "dragging") {
        if (s.caught) {
          // A rail caught mid-flight (or mid-rubber-band) and let go
          // settles on the nearest card instead of freezing there. Like a
          // native list, the tap that stopped it does not open a card.
          suppressNextClick();
          const points = snapPoints(scroller, track);
          const index = nearestIndex(points, s.pos);
          springTo(points[index], 0);
          select(logicalIndex(index));
          return;
        }
        // A press that never became a drag hands back to native snapping.
        s.mode = "idle";
        setFree(false);
        return;
      }
      scroller.dataset.dragging = "false";
      suppressNextClick();
      const v = releaseVelocity(s.samples, e.timeStamp);
      const reduced = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const travel = clamp(
        (v * DECELERATION) / (1 - DECELERATION),
        -s.width,
        s.width,
      );
      const projected = reduced ? s.pos : s.pos + travel;
      const points = snapPoints(scroller, track);
      const index = nearestIndex(points, projected);
      springTo(points[index], v * 1000);
      select(logicalIndex(index));
    };

    // A drag that ends over a card must not follow its link.
    const onClickCapture = (e: MouseEvent) => {
      if (s.suppressClick) {
        e.preventDefault();
        e.stopPropagation();
        s.suppressClick = false;
      }
    };

    // A horizontal wheel or swipe is a choice; a vertical one scrolls the page.
    const onWheel = (e: WheelEvent) => {
      const horizontal =
        e.shiftKey || Math.abs(e.deltaX) > Math.max(2, Math.abs(e.deltaY));
      if (!horizontal) return;
      intent();
      onNativeInput();
    };
    let touch: { x: number; y: number } | undefined;
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      touch = t && { x: t.clientX, y: t.clientY };
      onNativeInput();
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!(t && touch)) return;
      if (Math.abs(t.clientX - touch.x) > Math.abs(t.clientY - touch.y))
        intent();
    };

    // Wheel or touch takes over from a running spring.
    const onNativeInput = () => {
      if (s.mode !== "spring") {
        return;
      }
      cancelAnimationFrame(s.raf);
      s.mode = "idle";
      apply(clamp(s.pos, 0, maxScroll(scroller)));
      setFree(false);
    };

    // Arrow keys step one card; Home and End jump to the ends.
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target !== scroller) {
        return;
      }
      const last = count - 1;
      const index = logicalIndex(
        nearestIndex(
          snapPoints(scroller, track),
          s.mode === "spring" ? s.target : scroller.scrollLeft,
        ),
      );
      let next = -1;
      switch (e.key) {
        case "ArrowLeft":
          next = index - 1;
          break;
        case "ArrowRight":
          next = index + 1;
          break;
        case "Home":
          next = 0;
          break;
        case "End":
          next = last;
          break;
        default:
          return;
      }
      e.preventDefault();
      next = clamp(next, 0, last);
      goTo(next);
      select(next);
    };

    scroller.addEventListener("keydown", onKeyDown);
    scroller.addEventListener("scroll", onScroll, { passive: true });
    scroller.addEventListener("scrollend", onScrollEnd);
    scroller.addEventListener("pointerdown", onPointerDown);
    scroller.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onRelease);
    window.addEventListener("pointercancel", onRelease);
    scroller.addEventListener("lostpointercapture", onRelease);
    scroller.addEventListener("click", onClickCapture, true);
    scroller.addEventListener("wheel", onWheel, { passive: true });
    scroller.addEventListener("touchstart", onTouchStart, { passive: true });
    scroller.addEventListener("touchmove", onTouchMove, { passive: true });
    return () => {
      cancelAnimationFrame(scrollRaf);
      cancelAnimationFrame(s.raf);
      clearTimeout(clickTimer);
      scroller.removeEventListener("keydown", onKeyDown);
      scroller.removeEventListener("scroll", onScroll);
      scroller.removeEventListener("scrollend", onScrollEnd);
      scroller.removeEventListener("pointerdown", onPointerDown);
      scroller.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onRelease);
      window.removeEventListener("pointercancel", onRelease);
      scroller.removeEventListener("lostpointercapture", onRelease);
      scroller.removeEventListener("click", onClickCapture, true);
      scroller.removeEventListener("wheel", onWheel);
      scroller.removeEventListener("touchstart", onTouchStart);
      scroller.removeEventListener("touchmove", onTouchMove);
    };
  }, [
    apply,
    count,
    goTo,
    logicalIndex,
    padding,
    scrollerRef,
    select,
    setFree,
    settle,
    springTo,
    trackRef,
  ]);

  return { goTo, observedIndex };
}

export function CarouselCards({
  slides,
  prioritizeFirstImage,
  index,
  onIndexChange,
  onVideoPlay,
  onVideoUnmute,
}: {
  slides: RailSlide[];
  prioritizeFirstImage: boolean;
  index: number;
  onIndexChange: (index: number) => void;
  onVideoPlay: (video: HTMLVideoElement) => void;
  onVideoUnmute: (video: HTMLVideoElement) => void;
}) {
  const scrollerRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLUListElement>(null);
  const railId = useId();
  const reduced = useReducedPreference();
  const { goTo, observedIndex } = useMomentumRail(
    scrollerRef,
    trackRef,
    onIndexChange,
    slides.length,
  );

  useEffect(() => {
    if (observedIndex.current !== index) goTo(index);
  }, [goTo, index, observedIndex]);

  const copies =
    slides.length > 1
      ? Array.from({ length: slides.length + 2 * LOOP_BUFFER }, (_, slot) => {
          const relative = slot - LOOP_BUFFER;
          return {
            position: (relative + slides.length) % slides.length,
            copy: relative < 0 || relative >= slides.length,
            slot: relative,
          };
        })
      : slides.map((_, position) => ({
          position,
          copy: false,
          slot: position,
        }));

  return (
    <m.section
      aria-label="Scorri le schede con i tasti freccia"
      className={styles.scroller}
      ref={scrollerRef}
      initial={false}
      whileInView={reduced ? undefined : { opacity: [0.85, 1], y: [8, 0] }}
      viewport={{ once: true, amount: 0.2 }}
      transition={reduced ? instant : { duration: 0.42, ease: revealEase }}
      tabIndex={slides.length > 1 ? 0 : undefined}
      data-single={slides.length === 1 || undefined}
    >
      <ul className={styles.track} ref={trackRef}>
        {copies.map(({ position, copy, slot }) => {
          const item = slides[position];
          const isActive = position === index;
          const photo = !item.video && (
            <>
              <div className={styles.media}>
                <m.div
                  className={styles.image}
                  variants={imageVariants}
                  transition={reduced ? instant : gestureTransition}
                >
                  <ProjectImage
                    src={item.src}
                    alt={copy ? "" : item.alt}
                    priority={prioritizeFirstImage && !copy && position === 0}
                    sizes="(max-width: 760px) 84vw, (max-width: 1580px) 48vw, 760px"
                  />
                </m.div>
              </div>
              <span className={styles.title}>
                {item.title}
                <ArrowUpRight size={18} aria-hidden="true" />
              </span>
            </>
          );
          return (
            <li
              className={styles.card}
              key={(item.video ? item.src : item.href) + ":" + slot}
              aria-hidden={copy || !isActive || undefined}
              inert={copy || !isActive}
              data-copy={copy || undefined}
              data-active={copy ? undefined : isActive}
              data-copy-active={copy && isActive ? true : undefined}
            >
              {item.video ? (
                <>
                  <div className={styles.media}>
                    {isActive && !copy ? (
                      <video
                        src={item.src}
                        controls
                        playsInline
                        preload="metadata"
                        aria-label={item.title}
                        onPlay={({ currentTarget }) =>
                          onVideoPlay(currentTarget)
                        }
                        onVolumeChange={({ currentTarget }) => {
                          if (!currentTarget.muted)
                            onVideoUnmute(currentTarget);
                        }}
                      />
                    ) : (
                      <div
                        className={styles.videoPlaceholder}
                        aria-hidden="true"
                      >
                        {/* The first frame stands in for the clip, so a
                            neighbouring video never reads as a stalled player. */}
                        <video
                          src={item.src + "#t=0.1"}
                          muted
                          playsInline
                          preload="metadata"
                          tabIndex={-1}
                        />
                        <Play size={28} />
                      </div>
                    )}
                  </div>
                  <span className={styles.title}>{item.title}</span>
                </>
              ) : (
                <>
                  {copy ? (
                    <div className={styles.link}>{photo}</div>
                  ) : (
                    <ProjectLink
                      href={item.href}
                      className={styles.link}
                      aria-label={item.title}
                      aria-describedby={`${railId}-${position}`}
                      draggable={false}
                      prefetch={false}
                      initial={false}
                      animate="rest"
                      whileHover={reduced ? undefined : "engaged"}
                      whileFocus={reduced ? undefined : "engaged"}
                    >
                      {photo}
                    </ProjectLink>
                  )}
                  <span
                    className={styles.meta}
                    id={copy ? undefined : `${railId}-${position}`}
                  >
                    {[item.category, item.location].filter(Boolean).join(" · ")}
                  </span>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </m.section>
  );
}
