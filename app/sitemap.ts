import type { MetadataRoute } from "next";
import {
  availableExperiences,
  experienceUrl,
} from "@/components/explorer/catalog";
import { categories, showPortfolio } from "@/content/projects";
import { publicProjects } from "@/content/cms/public";
import { indexing, siteUrl } from "@/content/site";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!indexing || !siteUrl) return [];
  const experiences = availableExperiences();
  const paths = [
    "/",
    "/progetti",
    "/studio",
    "/servizi",
    "/clienti",
    "/rassegna-stampa",
    "/contatti",
    "/competenze/sisma-emilia-2012",
    ...categories.map((item) => "/progetti/categoria/" + item.slug),
    ...(await publicProjects(showPortfolio)).map(
      (item) => "/progetti/" + item.slug,
    ),
    ...(experiences.length ? ["/esplora"] : []),
    ...experiences.map(experienceUrl),
  ];
  return paths.map((path) => ({ url: new URL(path, siteUrl).href }));
}
