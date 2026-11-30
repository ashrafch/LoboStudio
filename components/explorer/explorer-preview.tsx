import Image from "next/image";
import Link from "next/link";
import type { ExplorerExterior, ExplorerProject } from "./manifest";

export function ExplorerPreview({
  project,
  poster,
}: {
  project: ExplorerProject;
  poster: ExplorerExterior["poster"];
}) {
  return (
    <section aria-labelledby="explorer-title" className="explorer-preview">
      <figure>
        <Image
          src={poster.src}
          alt={poster.alt}
          width={1440}
          height={820}
          sizes="(max-width: 800px) 92vw, 50vw"
          unoptimized
          loading="lazy"
        />
      </figure>
      <div>
        <p className="eyebrow">{project.metadata.title} · Modello esterno</p>
        <h2 id="explorer-title">Esplorare il progetto, prima di viverlo.</h2>
        <p>{project.metadata.previewDescription}</p>
        <Link href="/esplora" className="underlined">
          Esplora in 3D →
        </Link>
      </div>
    </section>
  );
}
