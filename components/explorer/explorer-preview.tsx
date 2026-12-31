import Image from "next/image";
import Link from "next/link";
import { LoopVideo } from "../motion/loop-video";
import type { ExplorerExterior, ExplorerProject } from "./manifest";

export function ExplorerPreview({
  project,
  exterior: { poster, loop },
}: {
  project: ExplorerProject;
  exterior: ExplorerExterior;
}) {
  return (
    <section aria-labelledby="explorer-title" className="explorer-preview">
      <figure>
        {loop ? (
          <LoopVideo
            src={loop.src}
            poster={loop.src + ".webp"}
            label={loop.label}
          />
        ) : (
          <Image
            src={poster.src}
            alt={poster.alt}
            width={1200}
            height={900}
            sizes="(max-width: 800px) 92vw, 50vw"
            unoptimized
            loading="lazy"
          />
        )}
      </figure>
      <div>
        <p className="eyebrow">{project.metadata.title} · Modello navigabile</p>
        <h2 id="explorer-title">Esplorare il progetto, prima di viverlo.</h2>
        <p>{project.metadata.previewDescription}</p>
        <Link href="/esplora" className="underlined">
          Esplora in 3D →
        </Link>
      </div>
    </section>
  );
}
