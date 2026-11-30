import { localPreview } from "./projects";

export const site = {
  name: "LoboStudio",
  description:
    "Portfolio di architettura, strutture e progettazione integrata.",
};
export const contact = localPreview
  ? {
      person: "Studio di Ingegneria Lorenzo Bolelli",
      email: "studiobolelli@gmail.com",
      phone: "051 313981",
      tel: "+39051313981",
      address: "Via Marzabotto, 8 · Bologna",
    }
  : null;

function readSiteUrl(value: string | undefined) {
  if (!value) return;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && url.href === url.origin + "/") return url;
  } catch {
    return;
  }
}

const preview = localPreview || process.env.LOBO_LOCAL_PREVIEW === "1";
export const siteUrl = preview ? undefined : readSiteUrl(process.env.SITE_URL);

function previewOrigin() {
  if (!preview || !process.env.CMS_ORIGIN) return;
  const url = URL.parse(process.env.CMS_ORIGIN);
  if (
    url &&
    (url.protocol === "https:" || url.protocol === "http:") &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
    url.href === url.origin + "/"
  )
    return url;
}

export const metadataOrigin = siteUrl ?? previewOrigin();
export const indexing = Boolean(
  siteUrl &&
  process.env.LOBO_INDEXING === "1" &&
  process.env.NODE_ENV === "production",
);
