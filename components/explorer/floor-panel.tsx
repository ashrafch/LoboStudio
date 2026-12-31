"use client";

import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import {
  unitArea,
  unitCount,
  type Floor,
  type FloorId,
  type Focus,
} from "./floors";
import styles from "./explorer.module.css";

const metres = (value: number) =>
  value.toLocaleString("it-IT", { maximumFractionDigits: 1 }) + " m²";

/** HTML counterpart of the model: building → floor → unit → room. */
export function FloorPanel({
  floors,
  focus,
  hovered,
  touring,
  onFocus,
  onHover,
  onTour,
}: {
  floors: readonly Floor[];
  focus: Focus;
  hovered: FloorId | null;
  touring: boolean;
  onFocus: (focus: Focus) => void;
  onHover: (floor: FloorId | null) => void;
  onTour: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const floor = floors.find((item) => item.id === focus.floor);
  const unit = floor?.units.find((item) => item.id === focus.unit);
  const level = `${floor?.id}-${unit?.id}`;
  const shown = useRef(level);
  // The pressed button leaves with its level: carry focus to the new heading.
  useEffect(() => {
    const changed = shown.current !== level;
    shown.current = level;
    const veiled = heading.current?.closest<HTMLElement>("[inert]");
    // Escape leaves from outside this panel, and behind the loading veil the
    // starting model reports its own level: there the focus is simply lost.
    const lost =
      changed && (Boolean(veiled) || document.activeElement === document.body);
    if (!moved.current && !lost) return;
    // Stay due until it lands.
    moved.current = true;
    const target = heading.current;
    if (!target) return;
    const land = () => {
      target.focus({ preventScroll: true });
      moved.current = document.activeElement !== target;
    };
    land();
    // The first choice also opens the loading veil, which makes the page
    // inert: wait for it to lift.
    if (!veiled) return;
    const observer = new MutationObserver(() => {
      if (veiled.inert) return;
      observer.disconnect();
      land();
    });
    observer.observe(veiled, { attributeFilter: ["inert"] });
    return () => observer.disconnect();
  }, [level]);
  const go = (next: Focus) => {
    moved.current = next.floor !== focus.floor || next.unit !== focus.unit;
    onFocus(next);
  };

  if (!floor)
    return (
      <div className={styles.panel}>
        <h2 ref={heading} tabIndex={-1}>
          Scegli un piano
        </h2>
        <ul className={styles.floors}>
          {[...floors].reverse().map((item) => (
            <li key={item.id}>
              <button
                type="button"
                data-on={hovered === item.id || undefined}
                onClick={() => go({ floor: item.id })}
                onPointerEnter={() => onHover(item.id)}
                onPointerLeave={() => onHover(null)}
                onFocus={() => onHover(item.id)}
                onBlur={() => onHover(null)}
              >
                <span aria-hidden="true">{item.short}</span>
                <b>{item.label}</b>
                <small>{unitCount(item)}</small>
              </button>
            </li>
          ))}
        </ul>
      </div>
    );

  const index = floors.indexOf(floor);
  return (
    <div className={styles.panel}>
      <button
        type="button"
        className={styles.back}
        onClick={() => go(unit ? { floor: floor.id } : {})}
      >
        <ArrowLeft size={17} aria-hidden="true" />
        {unit ? floor.label : "Tutto l’edificio"}
      </button>
      <h2 ref={heading} tabIndex={-1}>
        {unit ? unit.label : floor.label}
      </h2>
      {unit ? (
        <>
          <p>
            {metres(unitArea(unit))} circa di superficie interna, misurata sul
            modello.
          </p>
          <button
            type="button"
            className={styles.tour}
            aria-pressed={touring}
            onClick={onTour}
          >
            {touring ? (
              <Pause size={17} aria-hidden="true" />
            ) : (
              <Play size={17} aria-hidden="true" />
            )}
            {touring ? "Ferma la visita" : "Visita l’alloggio"}
          </button>
          <ul className={styles.rooms} aria-label="Ambienti">
            {unit.rooms.map((room) => (
              <li key={room.id}>
                {room.stand ? (
                  <button
                    type="button"
                    aria-pressed={focus.room === room.id}
                    onClick={() =>
                      go({ floor: floor.id, unit: unit.id, room: room.id })
                    }
                  >
                    <b>{room.label}</b>
                    <small>{room.area && metres(room.area)}</small>
                  </button>
                ) : (
                  <p>
                    <b>{room.label}</b>
                    <small>{room.area && metres(room.area)}</small>
                  </p>
                )}
              </li>
            ))}
          </ul>
          {focus.room && (
            <button
              type="button"
              className={styles.back}
              onClick={() => go({ floor: floor.id, unit: unit.id })}
            >
              Torna alla pianta dell’alloggio
            </button>
          )}
        </>
      ) : (
        <>
          <p>{floor.note}.</p>
          {floor.units.length > 0 && (
            <ul className={styles.rooms} aria-label="Alloggi">
              {floor.units.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => go({ floor: floor.id, unit: item.id })}
                  >
                    <b>{item.label}</b>
                    <small>{metres(unitArea(item))} circa</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className={styles.steps} role="group" aria-label="Cambia piano">
            {[floors[index - 1], floors[index + 1]].map((item, i) =>
              item ? (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => go({ floor: item.id })}
                >
                  {i === 0 && <ArrowLeft size={16} aria-hidden="true" />}
                  {item.label}
                  {i === 1 && <ArrowRight size={16} aria-hidden="true" />}
                </button>
              ) : (
                <span key={i} />
              ),
            )}
          </div>
        </>
      )}
    </div>
  );
}
