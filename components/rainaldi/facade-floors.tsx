"use client";

import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef, useState } from "react";
import {
  floors,
  unitArea,
  unitCount,
  type FloorId,
  type Unit,
} from "../explorer/floors";
import { useReducedPreference } from "../motion/settings";
import styles from "./facade-floors.module.css";

const plans = "/__rainaldi/floors/plan-";

/** Storeys traced by hand on facade.webp, in the units of its viewBox. */
const facadeBox = "-795 -270 3834 2157";
const storeys: Record<FloorId, string> = {
  P4: "303,180 497,140 700,137 842,118 1290,133 1440,155 1628,180 1628,283 1763,286 1763,356 1580,362 505,362 297,396 117,394 117,292 305,280",
  P3: "180,396 297,396 505,362 1580,362 1763,356 1757,488 1855,487 1855,562 1636,578 1636,600 1450,606 1072,630 957,622 510,638 243,608 107,585 65,578 65,507 180,516",
  P2: "107,585 243,608 510,638 957,622 1072,630 1450,606 1636,600 1636,578 1882,562 1882,775 1615,812 1393,843 1045,887 970,868 705,903 660,885 505,918 455,897 118,805",
  P1: "118,805 455,897 505,918 660,885 705,903 970,868 1045,887 1393,843 1615,812 1712,798 1712,985 1600,1010 1600,1030 1025,1128 915,1105 455,1183 122,1030",
  PT: "122,1030 455,1183 915,1105 1025,1128 1600,1030 1655,1018 1655,1130 1480,1210 1370,1230 1215,1252 1000,1285 845,1290 518,1350 148,1183",
};
/** Middle of each storey, as a share of the facade picture height. */
const rise: Record<FloorId, number> = {
  P4: 0.25,
  P3: 0.35,
  P2: 0.46,
  P1: 0.58,
  PT: 0.68,
};
// Same extent as scripts/rainaldi/floor-plans.py: north points right.
const [x0, x1, y0, y1] = [-8.2, 9, -10.9, 14];
const planBox = `0 0 ${(y1 - y0) * 100} ${(x1 - x0) * 100}`;
const onPlan = ([x, y]: readonly [number, number]) =>
  `${((y - y0) * 100).toFixed(0)},${((x - x0) * 100).toFixed(0)}`;
const centre = (unit: Unit) => {
  const xs = unit.outline.map((p) => p[0]);
  const ys = unit.outline.map((p) => p[1]);
  const middle = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2;
  return {
    left: `${((middle(ys) - y0) / (y1 - y0)) * 100}%`,
    top: `${((middle(xs) - x0) / (x1 - x0)) * 100}%`,
  };
};

/** Preview of the Explorer on the finished facade of the Home film: point at
 * a storey, open its plan, continue in the 3D model. */
export function FacadeFloors({
  active,
  href,
}: {
  /** True once the construction is complete and the facade is held. */
  active: boolean;
  href: string;
}) {
  const reduced = useReducedPreference();
  const [hovered, setHovered] = useState<FloorId | null>(null);
  const [open, setOpen] = useState<FloorId | null>(null);
  const [unit, setUnit] = useState<string | null>(null);
  const [wasActive, setWasActive] = useState(active);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  if (wasActive !== active) {
    // Scrolling back into the film closes the plan.
    setWasActive(active);
    if (!active) {
      setOpen(null);
      setHovered(null);
    }
  }
  const floor = floors.find((item) => item.id === open);
  const pointed = floors.find((item) => item.id === hovered);

  useEffect(() => {
    if (!active) return;
    // Warm the cache for the plans, one after the other.
    let cancelled = false;
    void (async () => {
      for (const id of ["P1", "P4", "P3", "PT"]) {
        const image = new Image();
        image.src = plans + id + ".webp";
        await image.decode().catch(() => {});
        if (cancelled) return;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [active]);

  const show = (id: FloorId, from?: HTMLElement) => {
    opener.current = from ?? opener.current;
    setUnit(null);
    setHovered(null);
    setOpen(id);
    if (from) requestAnimationFrame(() => heading.current?.focus());
  };
  const close = () => {
    setOpen(null);
    const id = opener.current?.dataset.floor;
    if (id)
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLElement>(`[data-facade-panel] [data-floor=${id}]`)
          ?.focus(),
      );
  };
  const target = (id: FloorId, unitId?: string) =>
    `${href}?piano=${id}${unitId ? "&alloggio=" + unitId : ""}`;
  const ease = [0.2, 0.7, 0.15, 1] as const;

  return (
    <div
      className={styles.root}
      data-active={active || undefined}
      data-open={open ?? undefined}
      inert={!active}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) close();
      }}
    >
      <svg
        className={styles.facade}
        viewBox={facadeBox}
        aria-hidden="true"
        data-hovered={hovered ?? undefined}
      >
        <path
          className={styles.dim}
          d={`M-795-270H3039V1887H-795Z ${hovered ? "M" + storeys[hovered].split(" ").join("L") + "Z" : ""}`}
        />
        {floors.map((item, i) => (
          <polygon
            key={item.id}
            points={storeys[item.id]}
            data-on={hovered === item.id || undefined}
            style={{ "--i": i } as React.CSSProperties}
            pathLength={1}
            onPointerEnter={(event) =>
              event.pointerType !== "touch" && setHovered(item.id)
            }
            onPointerLeave={() => setHovered(null)}
            onClick={() => show(item.id)}
          />
        ))}
      </svg>

      <AnimatePresence>
        {floor && (
          <m.div
            key="paper"
            className={styles.paper}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.55 }}
          />
        )}
      </AnimatePresence>
      <div className={styles.table}>
        <AnimatePresence initial={false}>
          {floor && (
            <m.div
              key={floor.id}
              className={styles.plan}
              initial={
                reduced
                  ? { opacity: 0 }
                  : {
                      opacity: 0,
                      rotateX: 74,
                      rotateZ: -14,
                      scale: 0.42,
                      y: `${(rise[floor.id] - 0.5) * 90}%`,
                    }
              }
              animate={{ opacity: 1, rotateX: 0, rotateZ: 0, scale: 1, y: 0 }}
              exit={
                reduced
                  ? { opacity: 0 }
                  : { opacity: 0, rotateX: 62, scale: 0.6, y: "-30%" }
              }
              transition={{
                duration: reduced ? 0 : 1.25,
                ease,
                opacity: { duration: reduced ? 0 : 0.4 },
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={plans + (floor.id === "P2" ? "P1" : floor.id) + ".webp"}
                alt={`Pianta illustrativa del ${floor.label.toLowerCase()} vista dall’alto`}
                width={2400}
                height={1658}
              />
              <svg viewBox={planBox} aria-hidden="true">
                {floor.units.map((item) => (
                  <polygon
                    key={item.id}
                    points={item.outline.map(onPlan).join(" ")}
                    data-on={unit === item.id || undefined}
                    data-off={(unit && unit !== item.id) || undefined}
                  />
                ))}
              </svg>
              {floor.units.map((item, i) => (
                <Link
                  key={item.id}
                  href={target(floor.id, item.id)}
                  className={styles.unit}
                  style={{ ...centre(item), "--i": i } as React.CSSProperties}
                  tabIndex={-1}
                  aria-hidden="true"
                  onPointerEnter={() => setUnit(item.id)}
                  onPointerLeave={() => setUnit(null)}
                >
                  <b>{item.label}</b>
                  <span>{unitArea(item)} m² circa</span>
                </Link>
              ))}
            </m.div>
          )}
        </AnimatePresence>
      </div>

      <div className={styles.panel} data-facade-panel>
        <div className={styles.head}>
          <h2 ref={heading} tabIndex={-1}>
            {floor ? floor.label : (pointed?.label ?? "Entra nel palazzo")}
          </h2>
          {floor && (
            <button type="button" onClick={close} aria-label="Chiudi la pianta">
              <X size={19} aria-hidden="true" />
            </button>
          )}
        </div>
        <p>
          {floor
            ? floor.note + "."
            : pointed
              ? unitCount(pointed) + ". Aprilo per vedere la pianta."
              : "Scegli un piano per aprirlo e vederne la pianta."}
        </p>
        <div className={styles.lift} role="group" aria-label="Piani">
          {[...floors].reverse().map((item) => (
            <button
              key={item.id}
              type="button"
              data-floor={item.id}
              aria-label={`${item.short}, ${item.label}`}
              aria-pressed={open === item.id}
              data-on={hovered === item.id || undefined}
              onPointerEnter={(event) =>
                event.pointerType !== "touch" && !open && setHovered(item.id)
              }
              onPointerLeave={() => setHovered(null)}
              onFocus={() => !open && setHovered(item.id)}
              onBlur={() => setHovered(null)}
              onClick={(event) => show(item.id, event.currentTarget)}
            >
              {item.short}
            </button>
          ))}
        </div>
        {floor && (
          <>
            {floor.units.length > 0 && (
              <ul>
                {floor.units.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={target(floor.id, item.id)}
                      onPointerEnter={() => setUnit(item.id)}
                      onPointerLeave={() => setUnit(null)}
                      onFocus={() => setUnit(item.id)}
                      onBlur={() => setUnit(null)}
                    >
                      {item.label}
                      <small>{unitArea(item)} m² circa</small>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link className={styles.enter} href={target(floor.id)}>
              Esplora in 3D
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <small className={styles.note}>
              Pianta dal modello dello studio, da confermare.
              {floor.units.length > 0 && " Arredi illustrativi."}
            </small>
          </>
        )}
      </div>
    </div>
  );
}
