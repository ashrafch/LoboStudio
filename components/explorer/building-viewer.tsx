"use client";

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Layers,
  Minus,
  Plus,
  RotateCcw,
} from "lucide-react";
import { orbitRevision, type OrbitCommand } from "../rainaldi/frame-protocol";
import { ArchitecturalLoader } from "../rainaldi/architectural-loader";
import { useRendererLoading } from "../rainaldi/use-renderer-loading";
import type { ExplorerExterior, ExplorerReading } from "./manifest";
import { FloorPanel } from "./floor-panel";
import { resolveFocus, type Floor, type FloorId, type Focus } from "./floors";
import styles from "./explorer.module.css";

const commands = [
  ["left", "Ruota a sinistra", ArrowLeft],
  ["right", "Ruota a destra", ArrowRight],
  ["out", "Allontana", Minus],
  ["in", "Avvicina", Plus],
] as const;

const never = () => () => {};

export function BuildingViewer({
  title,
  exterior,
  readings,
  floors = [],
  initialView = "realistic",
  initialFocus,
  children,
}: {
  title: string;
  exterior: ExplorerExterior;
  readings: readonly ExplorerReading[];
  floors?: readonly Floor[];
  initialView?: "realistic" | "drawing";
  /** A link to a floor opens the model on it. */
  initialFocus?: Focus;
  children?: ReactNode;
}) {
  const iframe = useRef<HTMLIFrameElement>(null);
  const [started, setStarted] = useState(Boolean(initialFocus?.floor));
  const [choice, setView] = useState<"realistic" | "drawing" | null>(null);
  const view =
    choice ?? (readings.includes("design") ? initialView : "realistic");
  const viewport = useRef<HTMLDivElement>(null);
  const [exploded, setExploded] = useState(false);
  const [focus, setFocus] = useState<Focus>(initialFocus ?? {});
  const [travelling, setTravelling] = useState(false);
  const [hovered, setHovered] = useState<FloorId | null>(null);
  const [touring, setTouring] = useState(false);
  const [notice, setNotice] = useState("");
  const post = useCallback(
    (message: object) =>
      iframe.current?.contentWindow?.postMessage(
        {
          channel: "rainaldi",
          mode: "orbit",
          revision: orbitRevision,
          ...message,
        },
        location.origin,
      ),
    [],
  );
  const sync = useCallback(
    () =>
      post({
        progress: 1,
        compact: matchMedia("(max-width:800px), (max-height:440px)").matches,
      }),
    [post],
  );
  const { connect, phase, ready, failed, retry } = useRendererLoading(
    "orbit",
    orbitRevision,
    sync,
  );
  const attach = useCallback(
    (element: HTMLIFrameElement | null) => {
      iframe.current = element;
      connect(element);
    },
    [connect],
  );
  // A linked floor starts at once, but never in the server HTML: the frame
  // would announce itself before anything listens.
  const hydrated = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  const mounted = hydrated && started && !failed;
  const state = failed
    ? "failed"
    : ready
      ? "ready"
      : started
        ? "loading"
        : "poster";
  const floor = floors.find((item) => item.id === focus.floor);
  const unit = floor?.units.find((item) => item.id === focus.unit);
  const room = unit?.rooms.find((item) => item.id === focus.room);

  // The frame starts on the realistic exterior: bring it to the requested
  // reading or floor once ready. Both messages are idempotent.
  useEffect(() => {
    if (!ready) return;
    if (focus.floor) post({ explore: focus });
    else if (view === "drawing") post({ command: "view-drawing" });
  }, [ready, view, focus, post]);

  useEffect(() => {
    if (!mounted) return;
    const narrow = matchMedia("(max-width:800px), (max-height:440px)");
    narrow.addEventListener("change", sync);
    return () => narrow.removeEventListener("change", sync);
  }, [mounted, sync]);

  const adopt = useCallback((next: Focus) => {
    setFocus(next);
    if (next.floor) {
      setView("realistic");
      setExploded(false);
    }
  }, []);

  // The visitor can also choose directly on the model.
  useEffect(() => {
    function receive(event: MessageEvent) {
      if (
        event.origin !== location.origin ||
        event.source !== iframe.current?.contentWindow ||
        event.data?.channel !== "rainaldi" ||
        event.data?.revision !== orbitRevision
      )
        return;
      const { type } = event.data;
      if (type === "travel" || type === "focus") {
        adopt(resolveFocus(event.data.focus ?? {}));
        setTravelling(type === "travel");
        setHovered(null);
      } else if (type === "hover") setHovered(event.data.floor ?? null);
      else if (type === "interrupt") setTouring(false);
      else if (type === "floor-failed") {
        setTouring(false);
        setNotice("Questo piano non è disponibile in questo momento.");
      }
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [adopt]);

  // Keep the address shareable without adding history entries.
  useEffect(() => {
    if (!started) return;
    const url = new URL(location.href);
    for (const [key, value] of [
      ["piano", focus.floor],
      ["alloggio", focus.unit],
    ] as const)
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    if (url.href !== location.href) history.replaceState(null, "", url);
  }, [started, focus.floor, focus.unit]);

  const choose = useCallback(
    (next: Focus) => {
      setNotice("");
      setHovered(null);
      adopt(next);
      if (ready) {
        setTravelling(true);
        post({ explore: next });
      } else if (next.floor) {
        if (failed) retry();
        setStarted(true);
      }
    },
    [adopt, failed, post, ready, retry],
  );

  // Guided visit: pause in every room, then go back to the plan.
  useEffect(() => {
    if (!touring || travelling || !ready || !unit) return;
    const stops = unit.rooms.filter((item) => item.stand);
    const next =
      stops[stops.findIndex((item) => item.id === focus.room) + 1] ?? null;
    const timer = window.setTimeout(
      () => {
        if (!next) setTouring(false);
        choose({ floor: focus.floor, unit: unit.id, room: next?.id });
      },
      focus.room ? 2800 : 0,
    );
    return () => window.clearTimeout(timer);
  }, [touring, travelling, ready, unit, focus.floor, focus.room, choose]);

  // On a phone the choices sit below the model: bring it back into view, after
  // the panel has moved the keyboard focus to its new heading.
  const reveal = () =>
    requestAnimationFrame(() => {
      const box = viewport.current?.getBoundingClientRect();
      if (box && box.top < 0)
        viewport.current!.scrollIntoView({
          block: "start",
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
        });
    });
  const manual = (next: Focus) => {
    setTouring(false);
    choose(next);
    reveal();
  };
  const send = (command: OrbitCommand) => {
    setTouring(false);
    post({ command });
  };

  const status =
    state === "failed"
      ? "Vista statica. Il modello 3D non è disponibile in questo momento."
      : state !== "ready"
        ? "Vista d’insieme dell’esterno"
        : notice
          ? notice
          : room
            ? room.label + ". Trascina per guardarti intorno."
            : unit
              ? "Scegli un ambiente per entrare."
              : floor
                ? floor.units.length
                  ? "Pianta dal modello. Scegli un alloggio."
                  : "Pianta dal modello delle parti comuni."
                : view === "drawing"
                  ? "Vista di progetto: modello bianco con gli spigoli dei volumi" +
                    (exploded ? ", piani separati." : ".")
                  : floors.length
                    ? "Trascina per ruotare. Scegli un piano per aprirlo."
                    : "Trascina per ruotare. Usa la rotella o due dita per lo zoom.";

  return (
    <section
      aria-label={"Visualizzatore 3D · " + title}
      data-viewer={state}
      data-level={room ? "room" : unit ? "unit" : floor ? "floor" : "building"}
      data-travelling={travelling || undefined}
      className={styles.stage}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !floor) return;
        manual(
          room
            ? { floor: floor.id, unit: unit!.id }
            : unit
              ? { floor: floor.id }
              : {},
        );
      }}
    >
      <aside className={styles.side}>
        {children}
        {floors.length > 0 && (
          <FloorPanel
            floors={floors}
            focus={focus}
            hovered={hovered}
            touring={touring}
            onFocus={manual}
            onHover={(id) => {
              setHovered(id);
              if (ready) post({ hover: id });
            }}
            onTour={() => {
              setTouring(!touring);
              if (!touring) reveal();
            }}
          />
        )}
        {floors.length > 0 && (
          <p className={styles.caveat}>
            Murature, porte e superfici provengono dal modello dello studio e
            sono da confermare. Arredi, finiture interne e uso degli ambienti
            sono illustrativi.
          </p>
        )}
      </aside>
      <div ref={viewport} className={styles.viewport}>
        {state !== "ready" && (
          <Image
            fill
            unoptimized
            src={exterior.poster.src}
            alt={exterior.poster.alt}
            priority
          />
        )}
        {mounted && (
          <iframe
            ref={attach}
            src={exterior.frame}
            title={"Modello tridimensionale navigabile · " + title}
            aria-hidden={state !== "ready"}
            data-ready={state === "ready"}
            tabIndex={-1}
          />
        )}
        <ArchitecturalLoader phase={phase} visible={state === "loading"} />
        {state === "ready" && !floor && readings.includes("design") && (
          <div className={styles.modes}>
            <div role="group" aria-label="Lettura del modello">
              {(
                [
                  ["realistic", "Realistico"],
                  ["drawing", "Progetto"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={view === value}
                  onClick={() => {
                    setView(value);
                    send(
                      value === "drawing" ? "view-drawing" : "view-realistic",
                    );
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            {readings.includes("exploded") && (
              <button
                type="button"
                aria-pressed={exploded}
                onClick={() => {
                  setExploded(!exploded);
                  send(exploded ? "assemble" : "explode");
                }}
              >
                <Layers size={17} aria-hidden="true" />
                Piani esplosi
              </button>
            )}
          </div>
        )}
        <div className={styles.toolbar}>
          <div>
            <p role={state === "loading" ? undefined : "status"}>{status}</p>
            <noscript>
              <p>Attiva JavaScript per navigare il modello 3D.</p>
            </noscript>
          </div>
          <div
            role="group"
            aria-label="Comandi inquadratura"
            className={styles.controls}
          >
            <button
              type="button"
              className={styles.launch}
              aria-disabled={state === "loading" || undefined}
              aria-label={
                state === "ready" ? "Ripristina inquadratura" : undefined
              }
              title={state === "ready" ? "Ripristina inquadratura" : undefined}
              onClick={() => {
                if (state === "ready") send("reset");
                else if (state !== "loading") {
                  setView(null);
                  setExploded(false);
                  retry();
                  setStarted(true);
                }
              }}
            >
              {state === "ready" ? (
                <RotateCcw size={19} aria-hidden="true" />
              ) : state === "loading" ? (
                "Caricamento…"
              ) : state === "failed" ? (
                "Riprova il modello 3D"
              ) : (
                "Avvia il modello 3D"
              )}
            </button>
            {state === "ready" &&
              commands.map(([command, label, Icon]) => (
                <button
                  key={command}
                  type="button"
                  aria-label={label}
                  title={label}
                  onClick={() => send(command)}
                >
                  <Icon size={19} aria-hidden="true" />
                </button>
              ))}
          </div>
        </div>
      </div>
    </section>
  );
}
