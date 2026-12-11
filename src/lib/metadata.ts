import type { Metadata } from "next";
import { SITE } from "@/lib/site";

/**
 * Shared social share image for every page (Open Graph + Twitter).
 * File: public/og-image.jpg (1200x630).
 */
export const OG_IMAGE: { url: string; width: number; height: number; alt: string } = {
  url: "/og-image.jpg",
  width: 1200,
  height: 630,
  alt: "Krillion Unblocked — free daily browser games",
};

/**
 * One metadata builder for every page, so openGraph / Twitter tags can
 * never drift apart again: each page passes its own title, description
 * and path, and gets the canonical URL, og:image and Twitter card for free.
 * Pass `ogImage` (a /og/<slug>.jpg path) for a per-game share image;
 * pages without one keep the shared site image.
 */
export function pageMetadata(opts: {
  title: string;
  description: string;
  path: string;
  type?: "website" | "article";
  publishedTime?: string;
  ogImage?: string;
}): Metadata {
  const image = opts.ogImage
    ? { url: opts.ogImage, width: 1200, height: 630, alt: opts.title }
    : OG_IMAGE;
  return {
    title: opts.title,
    description: opts.description,
    alternates: { canonical: opts.path },
    openGraph: {
      title: opts.title,
      description: opts.description,
      url: `${SITE.url}${opts.path}`,
      type: opts.type ?? "website",
      ...(opts.publishedTime ? { publishedTime: opts.publishedTime } : {}),
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: opts.title,
      description: opts.description,
      images: [image.url],
    },
  };
}
