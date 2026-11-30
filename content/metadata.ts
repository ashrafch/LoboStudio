import type { Metadata } from "next";
import { metadataOrigin, site, siteUrl } from "./site";

export function sharingMetadata(
  title: string,
  description: string,
  url?: URL,
): Pick<Metadata, "openGraph" | "twitter"> {
  const images = metadataOrigin
    ? [
        {
          url: new URL("/opengraph-image", metadataOrigin),
          width: 1200,
          height: 630,
          alt: "LoboStudio · Architettura e ingegneria",
        },
      ]
    : [];
  return {
    openGraph: {
      title,
      description,
      url,
      siteName: site.name,
      locale: "it_IT",
      type: "website",
      images,
    },
    twitter: {
      title,
      description,
      card: images.length ? "summary_large_image" : "summary",
      images,
    },
  };
}

export function pageMetadata(
  path: string,
  title: string,
  description: string,
): Metadata {
  const url = siteUrl && new URL(path, siteUrl);
  return {
    title: path === "/" ? { absolute: title } : title,
    description,
    alternates: url ? { canonical: url } : undefined,
    ...sharingMetadata(title, description, url),
  };
}
