"use client";

import { useMotionValueEvent, useScroll } from "motion/react";
import { useRef, useState } from "react";
import { useReducedPreference } from "./motion/settings";
import { ProjectImage } from "./project-image";
import { ServicePhoto } from "./service-photo";

export type AtlasService = {
  id: string;
  title: string;
  description: string;
  photo: { src: string; alt: string; credit: string } | null;
};

/** The services as one compact sequence: the list scrolls, the photo of the
 * service in reading position stays pinned beside it and changes with it.
 * Small screens and reduced motion get each photo inline instead. */
export function ServiceAtlas({ services }: { services: AtlasService[] }) {
  const list = useRef<HTMLOListElement>(null);
  const reduced = useReducedPreference();
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({
    target: list,
    offset: ["start 0.5", "end 0.5"],
  });
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    setActive(Math.min(services.length - 1, Math.floor(p * services.length)));
  });
  const current = services[active];

  return (
    <div className="service-atlas" data-reduced={reduced}>
      <ol ref={list} className="service-atlas-list">
        {services.map((service, index) => (
          <li
            key={service.id}
            className="service-atlas-item"
            data-active={index === active}
          >
            <span className="service-atlas-number" aria-hidden="true">
              {String(index + 1).padStart(2, "0")}
            </span>
            <div className="service-atlas-copy">
              <h3 id={service.id} tabIndex={-1}>
                {service.title}
              </h3>
              <p>{service.description}</p>
            </div>
            {service.photo && (
              <div className="service-atlas-inline">
                <ServicePhoto
                  photo={service.photo}
                  sizes="(max-width: 900px) 90vw, 1px"
                />
              </div>
            )}
          </li>
        ))}
      </ol>
      <div className="service-atlas-stage" aria-hidden="true">
        <div className="service-atlas-frames">
          {services.map((service, index) =>
            service.photo ? (
              <div
                key={service.id}
                className="service-atlas-frame"
                data-active={index === active}
                data-past={index < active}
              >
                <ProjectImage
                  src={service.photo.src}
                  alt=""
                  sizes="(max-width: 1440px) 52vw, 760px"
                />
              </div>
            ) : null,
          )}
          <span className="service-atlas-counter">
            {String(active + 1).padStart(2, "0")} /{" "}
            {String(services.length).padStart(2, "0")}
          </span>
        </div>
        <p className="service-atlas-caption">
          <strong>{current?.title}</strong>
          {current?.photo?.credit && <span>{current.photo.credit}</span>}
        </p>
      </div>
    </div>
  );
}
