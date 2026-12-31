import { ExplorerPreview } from "@/components/explorer/explorer-preview";
import {
  availableExperiences,
  experienceUrl,
} from "@/components/explorer/catalog";
import { exteriorBuildings } from "@/components/explorer/manifest";
import { RainaldiCinematicHero } from "@/components/rainaldi/home-hero";
import { ConstructionFilm } from "@/components/rainaldi/construction-film";
import {
  pageDefaults,
  homeSubtitle,
  homeCta,
} from "@/content/cms/page-defaults";
import Link from "next/link";
import { pageMetadata } from "@/content/metadata";
import { site } from "@/content/site";
import {
  categories,
  clientPreview,
  localPreview,
  mediaUrl,
  portfolioReleased,
  showPortfolio,
} from "@/content/projects";
import { pageContent, publicProjects } from "@/content/cms/public";
import { ContentBlocks } from "@/components/content-blocks";
import { Featured } from "@/components/featured";
import { FilmIntro } from "@/components/film-intro";
import { ContactCallout } from "@/components/editorial";
import { ServiceCarousel } from "@/components/service-carousel";
import { previewVideos } from "@/content/preview-videos";
import { orderFeatured } from "@/content/projects/presentation";
import { defaultShowcaseOrder } from "@/content/projects/showcase";
import { HeroReveal } from "@/components/motion/reveal";
import {
  ArchitecturalShowcase,
  type ShowcaseProject,
} from "@/components/architectural-showcase";

export const metadata = pageMetadata(
  "/",
  "LoboStudio — Studio di ingegneria",
  site.description,
);

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ hero?: string; heroDebug?: string }>;
}) {
  const setting = portfolioReleased ? "film" : process.env.LOBO_RAINALDI_HERO;
  const configured = setting === "premium" ? "immersive" : setting;
  const enabled =
    showPortfolio &&
    !clientPreview &&
    (configured === "editorial" ||
      configured === "film" ||
      configured === "construction" ||
      configured === "cinematic" ||
      configured === "immersive");
  // The other hero studies stay in the preview: the public build has the film.
  const query = portfolioReleased
    ? { hero: "film" }
    : enabled
      ? await searchParams
      : { hero: "original" };
  const requested = query.hero === "premium" ? "immersive" : query.hero;
  const mode =
    requested === "editorial" ||
    requested === "film" ||
    requested === "immersive" ||
    requested === "construction" ||
    requested === "cinematic" ||
    requested === "original"
      ? requested
      : configured;
  const cinematic = enabled && mode !== "original";
  const [projects, home, servicePage] = await Promise.all([
    publicProjects(showPortfolio),
    pageContent("home"),
    pageContent("servizi"),
  ]);
  const rainaldi = availableExperiences().find(
    (project) => project.projectId === "rainaldi",
  );
  const explorerExterior = rainaldi && exteriorBuildings(rainaldi)[0]?.exterior;
  const showExisting = home?.mode !== "sostituisci";
  const hasFilmIntro = localPreview && showExisting && !cinematic;
  const slides = orderFeatured(
    projects.filter((project) => project.featured),
    home?.featuredOrder,
  )
    .slice(0, 6)
    .map((project) => ({
      src: mediaUrl(project.gallery[0].file),
      alt: project.gallery[0].alt,
      title: project.title,
      category: categories.find(({ slug }) => slug === project.category)?.label,
      location: project.location,
      href: "/progetti/" + project.slug,
    }));
  const featuredSlides = localPreview
    ? [
        ...slides,
        ...Object.entries(previewVideos).map(([name, video]) => ({
          title: video.title,
          src: "/anteprima-media/" + name,
          video: true as const,
        })),
      ]
    : slides;
  const showcase = (
    home?.showcaseOrder ?? defaultShowcaseOrder
  ).flatMap<ShowcaseProject>((slug) => {
    const project = projects.find((item) => item.slug === slug);
    const image = project?.gallery[0];
    if (!project || !image) return [];
    return [
      {
        slug,
        title: project.title,
        category: categories.find((item) => item.slug === project.category)!
          .label,
        summary: project.summary ?? project.description,
        photos: [
          { src: mediaUrl(image.file), alt: image.alt },
          ...project.gallery
            .slice(1, 5)
            .map(({ file, alt }) => ({ src: mediaUrl(file), alt })),
        ],
      },
    ];
  });
  const film = mode === "film";
  const hero = film ? (
    <ConstructionFilm
      title={home?.title || pageDefaults.home.title}
      subtitle={home?.subtitle || homeSubtitle}
      intro={home?.intro || pageDefaults.home.intro}
      cta={home?.cta || homeCta}
      explore={rainaldi && experienceUrl(rainaldi)}
    />
  ) : (
    <RainaldiCinematicHero
      mode={
        mode === "editorial" || mode === "immersive" || mode === "construction"
          ? mode
          : "cinematic"
      }
      title={home?.title || pageDefaults.home.title}
      subtitle={home?.subtitle || homeSubtitle}
      intro={home?.intro || pageDefaults.home.intro}
      cta={home?.cta || homeCta}
      probe={
        query.heroDebug === "fixed"
          ? "fixed"
          : query.heroDebug === "1"
            ? "observe"
            : undefined
      }
    />
  );
  return (
    <>
      {hasFilmIntro && (
        <FilmIntro
          src="/anteprima-media/bologna-work-in-progress"
          title={previewVideos["bologna-work-in-progress"].title}
        />
      )}
      {cinematic &&
        (mode === "immersive" || mode === "editorial" || film) &&
        hero}
      <div className="frame home" id="inizio-home">
        {cinematic &&
          mode !== "immersive" &&
          mode !== "editorial" &&
          !film &&
          hero}
        {cinematic && featuredSlides.length > 0 && (
          <header
            className="home-archive-title"
            id="home-in-evidenza"
            tabIndex={-1}
          >
            <h2>Progetti in evidenza</h2>
            <Link className="underlined" href="/progetti">
              Archivio completo ↗
            </Link>
          </header>
        )}
        <div
          id={
            cinematic && featuredSlides.length === 0
              ? "home-in-evidenza"
              : undefined
          }
          className={
            cinematic
              ? "cover"
              : featuredSlides.length
                ? "cover has-photo"
                : "cover"
          }
        >
          {!cinematic && (
            <HeroReveal className="cover-copy">
              <p className="eyebrow" data-hero-line>
                {localPreview ? "Bologna" : "Studio di ingegneria"}
              </p>
              <h1 data-hero-line>{home?.title || pageDefaults.home.title}</h1>
              <p className="cover-subtitle" data-hero-line>
                {home?.subtitle || homeSubtitle}
              </p>
              <p data-hero-line>{home?.intro || pageDefaults.home.intro}</p>
              <Link className="underlined" href="/progetti" data-hero-line>
                {home?.cta || homeCta} →
              </Link>
            </HeroReveal>
          )}
          <Featured
            slides={featuredSlides}
            prioritizeFirstImage={!cinematic && !hasFilmIntro}
          />
        </div>
        {showExisting && (
          <>
            <nav aria-label="Archivio per categoria" className="archive-strip">
              {categories.map((category) => (
                <Link
                  key={category.slug}
                  href={"/progetti/categoria/" + category.slug}
                >
                  {category.label}
                  <span aria-hidden="true">↗</span>
                </Link>
              ))}
            </nav>
            {showcase.length > 0 && (
              <ArchitecturalShowcase projects={showcase} />
            )}
            <ServiceCarousel photos={servicePage?.servicePhotos} />
            {cinematic &&
              (mode === "editorial" || film) &&
              rainaldi &&
              explorerExterior && (
                <ExplorerPreview
                  project={rainaldi}
                  exterior={explorerExterior}
                />
              )}
            <section
              className="section split home-profile"
              aria-labelledby="home-profile-title"
            >
              <div>
                <p className="eyebrow">Lo studio</p>
                <h2 id="home-profile-title">
                  {localPreview ? "Lorenzo Bolelli" : "Il progetto integrato"}
                </h2>
              </div>
              <div className="reading">
                <p>
                  {localPreview
                    ? "Dal 1995 lo studio di Bologna affianca alla progettazione architettonica e strutturale la ricerca sul risparmio energetico, nelle nuove costruzioni e nel recupero degli edifici storici."
                    : "Architettura e struttura si sviluppano insieme, dalle prime verifiche di fattibilità alla realizzazione."}
                </p>
                <Link className="underlined" href="/studio">
                  Profilo e metodo →
                </Link>
              </div>
            </section>
          </>
        )}
        <ContentBlocks content={home} />
      </div>
      <ContactCallout />
    </>
  );
}
