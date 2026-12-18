import { pageMetadata } from "@/content/metadata";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { ContactCallout } from "@/components/editorial";
import { EditorialPage } from "@/components/editorial-page";
import { ServiceAtlas } from "@/components/service-atlas";
import { pageContent } from "@/content/cms/public";
import { services, servicePhoto } from "@/content/services";

export const metadata = pageMetadata(
  "/servizi",
  "Servizi",
  "Fattibilità, progettazione e coordinamento tecnico.",
);
export default async function Page() {
  const page = await pageContent("servizi");
  return (
    <>
      <EditorialPage
        page="servizi"
        introAside={
          <nav className="service-index" aria-label="Indice delle competenze">
            <ul>
              {services.map(({ id, title }, index) => (
                <li key={id}>
                  <a href={"#" + id}>
                    <span className="service-index-number">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {title}
                    <ArrowDown size={16} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        }
      >
        <section className="section" aria-labelledby="competenze">
          <h2 id="competenze">Competenze</h2>
          <ServiceAtlas
            services={services.map((service) => ({
              id: service.id,
              title: service.title,
              description: service.description,
              photo: servicePhoto(service, page?.servicePhotos),
            }))}
          />
        </section>
        <nav className="service-related" aria-label="Approfondimenti">
          <Link href="/progetti">
            Esplora i progetti
            <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
          <Link href="/competenze/sisma-emilia-2012">
            Archivio sisma Emilia 2012
            <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
        </nav>
      </EditorialPage>
      {page?.mode !== "sostituisci" && <ContactCallout />}
    </>
  );
}
