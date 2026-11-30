"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { useInView } from "motion/react";
import * as m from "motion/react-m";
import { CarouselCards, type RailSlide } from "./kokonutui/carousel-cards";
import { useReducedPreference } from "./motion/settings";
import { gestureTransition } from "./motion/transitions";

export function Featured({ slides }: { slides: RailSlide[] }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);
  const featuredRef = useRef<HTMLElement>(null);
  const rotation = useRef<HTMLButtonElement>(null);
  const inView = useInView(featuredRef, { amount: 0.25 });
  const reducedMotion = useReducedPreference();
  const slide = slides[index];
  const automatic = playing && !reducedMotion;
  const rotating = automatic && inView && !hovered && slides.length > 1;
  const duration = slide?.video ? 12000 : 6000;

  useEffect(() => {
    if (!rotating) return;
    let timer: number;
    function schedule() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      timer = window.setTimeout(() => {
        const section = featuredRef.current;
        if (document.hidden || !section) return;
        const { top, bottom, height } = section.getBoundingClientRect();
        const visibleHeight = Math.min(bottom, innerHeight) - Math.max(top, 0);
        if (visibleHeight <= 0 || visibleHeight < height * 0.25) return;
        const video = section.querySelector("video");
        if (video && !video.paused && !video.ended) {
          schedule();
          return;
        }
        setIndex((current) => (current + 1) % slides.length);
      }, duration);
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [rotating, index, slides.length, duration]);

  const select = useCallback((next: number) => {
    setPlaying(false);
    setIndex(next);
  }, []);
  const move = (offset: number) =>
    select((index + offset + slides.length) % slides.length);

  if (!slide) return null;
  const tap = reducedMotion ? undefined : { scale: 0.95 };
  return (
    <section
      ref={featuredRef}
      aria-roledescription="carosello"
      aria-label="Progetti in evidenza"
      className="featured"
      onPointerEnter={(event) =>
        event.pointerType === "mouse" && setHovered(true)
      }
      onPointerLeave={() => setHovered(false)}
      onFocusCapture={(event) => {
        if (
          event.target !== rotation.current ||
          event.target.matches(":focus-visible")
        )
          setPlaying(false);
      }}
      onPointerDownCapture={(event) => {
        if (!rotation.current?.contains(event.target as Node))
          setPlaying(false);
      }}
    >
      {slides.length > 1 && (
        <div className="caption featured-caption">
          <span className="sr-only" aria-live={automatic ? "off" : "polite"}>
            {slide.title}
          </span>
          <div className="slider-controls">
            <span aria-live="off">
              {String(index + 1).padStart(2, "0")} /{" "}
              {String(slides.length).padStart(2, "0")}
            </span>
            <m.button
              className="icon rotation-control"
              type="button"
              ref={rotation}
              aria-label={
                automatic ? "Pausa del carosello" : "Riprendi il carosello"
              }
              disabled={reducedMotion}
              onClick={() => setPlaying((on) => !on)}
              whileTap={tap}
              transition={gestureTransition}
            >
              {automatic ? (
                <Pause size={17} aria-hidden="true" />
              ) : (
                <Play size={17} aria-hidden="true" />
              )}
              <span>{automatic ? "Pausa" : "Riprendi"}</span>
            </m.button>
            <m.button
              className="icon"
              aria-label="Progetto precedente"
              type="button"
              onClick={() => move(-1)}
              whileTap={tap}
              transition={gestureTransition}
            >
              <ArrowLeft size={19} aria-hidden="true" />
            </m.button>
            <m.button
              className="icon"
              aria-label="Progetto successivo"
              type="button"
              onClick={() => move(1)}
              whileTap={tap}
              transition={gestureTransition}
            >
              <ArrowRight size={19} aria-hidden="true" />
            </m.button>
          </div>
        </div>
      )}
      <CarouselCards
        slides={slides}
        index={index}
        onIndexChange={select}
        onVideoPlay={() => setPlaying(false)}
      />
      {slides.length > 1 && (
        <div
          className="slide-index"
          role="group"
          aria-label="Seleziona una foto o un video"
        >
          {slides.map((item, position) => (
            <button
              type="button"
              key={item.video ? item.src : item.href}
              aria-label={"Mostra " + item.title}
              aria-pressed={position === index}
              onClick={() => select(position)}
            >
              <span aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
