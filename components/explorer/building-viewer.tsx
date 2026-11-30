"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Minus, Plus, RotateCcw } from "lucide-react";
import { orbitRevision, type OrbitCommand } from "../rainaldi/frame-protocol";
import type { ExplorerExterior } from "./manifest";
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
}: {
  title: string;
  exterior: ExplorerExterior;
}) {
  const iframe = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<"poster" | "loading" | "ready" | "failed">(
    "poster",
  );
  const mounted = state === "loading" || state === "ready";

  useEffect(() => {
    if (!mounted) return;
    const narrow = matchMedia("(max-width:800px), (max-height:440px)");
    const sync = () =>
      iframe.current?.contentWindow?.postMessage(
        {
          channel: "rainaldi",
          mode: "orbit",
          revision: orbitRevision,
          progress: 1,
          compact: narrow.matches,
        },
        location.origin,
      );
    const timeout = window.setTimeout(() => setState("failed"), 25000);
    function receive(event: MessageEvent) {
      if (
        event.origin !== location.origin ||
        event.source !== iframe.current?.contentWindow ||
        event.data?.channel !== "rainaldi" ||
        event.data.mode !== "orbit" ||
        event.data.revision !== orbitRevision
      )
        return;
      switch (event.data.type) {
        case "listening":
          sync();
          break;
        case "ready":
          window.clearTimeout(timeout);
          setState("ready");
          break;
        case "failed":
          window.clearTimeout(timeout);
          setState("failed");
          break;
      }
    }
    window.addEventListener("message", receive);
    narrow.addEventListener("change", sync);
    sync();
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("message", receive);
      narrow.removeEventListener("change", sync);
    };
  }, [mounted]);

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
            ref={iframe}
            src={exterior.frame}
            title={"Modello tridimensionale navigabile · " + title}
            aria-hidden={state !== "ready"}
            data-ready={state === "ready"}
            tabIndex={-1}
          />
        )}
      </div>
      <div className={styles.toolbar}>
        <div>
          <p role="status">
            {state === "loading"
              ? "Caricamento del modello 3D…"
              : state === "failed"
                ? "Vista statica. Il modello 3D non è disponibile in questo momento."
                : state === "ready"
                  ? "Trascina per ruotare. Usa la rotella o due dita per lo zoom."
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
              else if (state !== "loading") setState("loading");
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
    </section>
  );
}
