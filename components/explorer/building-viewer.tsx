"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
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
import styles from "./explorer.module.css";

const commands = [
  ["left", "Ruota a sinistra", ArrowLeft],
  ["right", "Ruota a destra", ArrowRight],
  ["out", "Allontana", Minus],
  ["in", "Avvicina", Plus],
] as const;

export function BuildingViewer({
  title,
  exterior,
  readings,
  initialView = "realistic",
}: {
  title: string;
  exterior: ExplorerExterior;
  readings: readonly ExplorerReading[];
  initialView?: "realistic" | "drawing";
}) {
  const iframe = useRef<HTMLIFrameElement>(null);
  const [started, setStarted] = useState(false);
  const [choice, setView] = useState<"realistic" | "drawing" | null>(null);
  const view =
    choice ?? (readings.includes("design") ? initialView : "realistic");
  const [exploded, setExploded] = useState(false);
  const sync = useCallback(
    () =>
      iframe.current?.contentWindow?.postMessage(
        {
          channel: "rainaldi",
          mode: "orbit",
          revision: orbitRevision,
          progress: 1,
          compact: matchMedia("(max-width:800px), (max-height:440px)").matches,
        },
        location.origin,
      ),
    [],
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
  const mounted = started && !failed;
  const state = failed
    ? "failed"
    : ready
      ? "ready"
      : started
        ? "loading"
        : "poster";

  // The frame starts realistic; bring it to the requested reading once ready.
  // Repeating the command after a click is harmless: it is idempotent.
  useEffect(() => {
    if (ready && view === "drawing")
      iframe.current?.contentWindow?.postMessage(
        {
          channel: "rainaldi",
          mode: "orbit",
          revision: orbitRevision,
          command: "view-drawing",
        },
        location.origin,
      );
  }, [ready, view]);

  useEffect(() => {
    if (!mounted) return;
    const narrow = matchMedia("(max-width:800px), (max-height:440px)");
    narrow.addEventListener("change", sync);
    return () => narrow.removeEventListener("change", sync);
  }, [mounted, sync]);

  const send = (command: OrbitCommand) =>
    iframe.current?.contentWindow?.postMessage(
      {
        channel: "rainaldi",
        mode: "orbit",
        revision: orbitRevision,
        command,
      },
      location.origin,
    );

  return (
    <section aria-label={"Visualizzatore 3D · " + title} data-viewer={state}>
      <div className={styles.toolbar}>
        <div>
          <p role={state === "loading" ? undefined : "status"}>
            {state === "failed"
              ? "Vista statica. Il modello 3D non è disponibile in questo momento."
              : state === "ready"
                ? view === "drawing"
                  ? "Vista di progetto: modello bianco con gli spigoli dei volumi" +
                    (exploded ? ", piani separati." : ".")
                  : "Trascina per ruotare. Usa la rotella o due dita per lo zoom."
                : "Vista d’insieme dell’esterno"}
          </p>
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
      {state === "ready" && readings.includes("design") && (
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
                  send(value === "drawing" ? "view-drawing" : "view-realistic");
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
      <div className={styles.viewport}>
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
      </div>
    </section>
  );
}
