import Image from "next/image";
import Link from "next/link";
import type { ExplorerProject } from "./manifest";

export function ExplorerPreview({
  project,
  poster,
  projectHref,
}: {
  project: ExplorerProject;
  poster: string;
  projectHref?: string;
}) {
  return (
    <section aria-labelledby="explorer-title" className="explorer-preview">
      <figure>
        <Image
          src={poster}
          alt={`Veduta di ${project.metadata.title} nel contesto residenziale concettuale`}
          width={1440}
          height={820}
          sizes="(max-width: 800px) 92vw, 50vw"
          unoptimized
          loading="lazy"
        />
      </figure>
      <div>
        <p className="eyebrow">{project.metadata.title} · In sviluppo</p>
        <h2 id="explorer-title">Esplorare il progetto, prima di viverlo.</h2>
        <p>{project.metadata.previewDescription}</p>
        <Link href={projectHref ?? "/progetti"} className="underlined">
          {projectHref ? "Scheda del progetto" : "Esplora i progetti"} →
        </Link>
      </div>
    </section>
  );
}
