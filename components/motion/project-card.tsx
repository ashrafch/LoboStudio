import Link from "next/link";
import type { ReactNode } from "react";
import { ScrollReveal } from "./reveal";

export function ProjectCard({
  href,
  image,
  children,
}: {
  href: string;
  image: ReactNode;
  children: ReactNode;
}) {
  return (
    <ScrollReveal as="article">
      <Link className="project-tile" href={href}>
        <div className="project-picture">
          <div className="project-card-image">{image}</div>
        </div>
        {children}
      </Link>
    </ScrollReveal>
  );
}
