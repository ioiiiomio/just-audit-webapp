import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getPayload } from "payload";
import config from "@payload-config";
import { RichText } from "@payloadcms/richtext-lexical/react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft, Briefcase, Quote, Star } from "lucide-react";

import type { Media, Service } from "@/payload-types";
import type { Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { buildAlternates } from "@/lib/seo";
import { resolveIcon } from "@/lib/resolve-icon";
import { CmsLinkButton, HeadingRule } from "@/components/ui/project-ui";
import { GalleryCarousel } from "@/components/ui/gallery-carousel";

export const revalidate = 3600;

type Params = Promise<{ locale: Locale; slug: string }>;

const SITE = "https://www.justaudit.kz";
const BASE_PATH = "/services";

const getService = cache(async (slug: string, locale: Locale): Promise<Service | null> => {
  const payload = await getPayload({ config });
  const { docs } = await payload.find({
    collection: "services",
    where: { slug: { equals: slug } },
    locale,
    fallbackLocale: "ru",
    depth: 1,
    limit: 1,
  });
  return docs[0] ?? null;
});

const asMedia = (m: number | Media | null | undefined): Media | null =>
  m && typeof m === "object" && m.url ? m : null;

const absoluteUrl = (url: string) => (url.startsWith("http") ? url : `${SITE}${url}`);

// An editor who clears the field leaves one empty paragraph behind
const hasRichText = (value: Service["description"]) =>
  Boolean(
    value?.root?.children?.some((node) => {
      const children = (node as { children?: unknown[] }).children;
      return Array.isArray(children) && children.length > 0;
    }),
  );

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  const service = await getService(slug, locale);
  if (!service) return {};

  const description = service.shortDescription?.slice(0, 160) || undefined;
  const image = asMedia(service.heroImage);

  return {
    title: service.title,
    description,
    alternates: buildAlternates(locale, `${BASE_PATH}/${slug}`),
    openGraph: {
      title: service.title,
      description,
      url: `${SITE}/${locale}${BASE_PATH}/${slug}`,
      images: image?.url
        ? [{ url: absoluteUrl(image.url), width: image.width ?? undefined, height: image.height ?? undefined, alt: image.alt ?? service.title }]
        : undefined,
    },
  };
}

export default async function ServicePage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const service = await getService(slug, locale);
  if (!service) notFound();

  const t = await getTranslations("services");
  const tNav = await getTranslations("nav");

  const Icon = resolveIcon(service.icon) ?? Briefcase;
  const heroImage = asMedia(service.heroImage);
  const gallery = (service.gallery ?? [])
    .map(asMedia)
    .filter((m): m is Media => !!m)
    .map((m) => ({ id: m.id, url: m.url!, alt: m.alt ?? "" }));
  const reviews = (service.reviews ?? []).filter((r) => r.text?.trim());
  const ctaLink = { label: tNav("cta"), url: `/${locale}#contact` };

  return (
    <main className="min-h-screen">
      {/* ── Hero ─────────────────────────────────────────── */}
      <section className="container mx-auto px-4 pb-12 pt-10">
        <Link
          href="/#services"
          className="inline-flex items-center gap-2 text-sm text-primary/70 transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {t("back")}
        </Link>

        <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:items-center lg:gap-14">
          <div>
            <span className="inline-flex size-14 items-center justify-center rounded-full bg-brand-green/10">
              <Icon className="size-7 text-brand-green" aria-hidden />
            </span>
            <h1 className="mt-6 font-heading text-4xl font-bold leading-tight text-brand-green md:text-5xl">
              {service.title}
            </h1>
            <HeadingRule />
            {service.shortDescription && (
              <p className="mt-8 max-w-xl whitespace-pre-line leading-relaxed text-foreground/80">
                {service.shortDescription}
              </p>
            )}
            <CmsLinkButton link={ctaLink} className="mt-8" />
          </div>

          {heroImage && (
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl">
              <Image
                src={heroImage.url!}
                alt={heroImage.alt ?? service.title}
                fill
                priority
                sizes="(min-width: 1536px) 740px, (min-width: 1024px) 50vw, 100vw"
                className="object-cover"
              />
            </div>
          )}
        </div>
      </section>

      {/* ── Description ──────────────────────────────────── */}
      {hasRichText(service.description) && (
        <section className="container mx-auto px-4 py-12">
          <div className="max-w-3xl space-y-4 leading-relaxed text-foreground/80 [&_a]:text-brand-green [&_a]:underline [&_h2]:mt-8 [&_h2]:font-heading [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-brand-green [&_h3]:mt-6 [&_h3]:font-heading [&_h3]:text-xl [&_h3]:font-bold [&_h3]:text-brand-green [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-6 [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6">
            <RichText data={service.description!} />
          </div>
        </section>
      )}

      {/* ── Photos ───────────────────────────────────────── */}
      {gallery.length > 0 && (
        <section className="container mx-auto px-4 py-12">
          <h2 className="mb-10 text-center font-heading text-3xl font-bold text-brand-green">
            {t("gallery")}
          </h2>
          <GalleryCarousel images={gallery} />
        </section>
      )}

      {/* ── Reviews ──────────────────────────────────────── */}
      {reviews.length > 0 && (
        <section className="bg-brand-milk py-16">
          <div className="container mx-auto px-4">
            <h2 className="mb-10 text-center font-heading text-3xl font-bold text-brand-green">
              {t("reviews")}
            </h2>
            <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {reviews.map((review) => (
                <li key={review.id} className="flex flex-col rounded-2xl bg-white p-8 shadow-sm">
                  <Quote className="h-7 w-7 text-brand-green/30" aria-hidden />
                  {review.rating ? (
                    <div className="mt-4 flex gap-1" aria-label={`${review.rating}/5`}>
                      {Array.from({ length: 5 }, (_, i) => (
                        <Star
                          key={i}
                          className={i < review.rating! ? "h-4 w-4 fill-brand-green text-brand-green" : "h-4 w-4 text-brand-green/25"}
                          aria-hidden
                        />
                      ))}
                    </div>
                  ) : null}
                  <p className="mt-4 flex-1 whitespace-pre-line leading-relaxed text-foreground/80">
                    {review.text}
                  </p>
                  <div className="mt-6 border-t border-brand-beige pt-4">
                    <p className="font-heading font-bold text-brand-green">{review.author}</p>
                    {review.role && <p className="text-sm text-muted-foreground">{review.role}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ── CTA ──────────────────────────────────────────── */}
      <section className="container mx-auto px-4 py-16 text-center">
        <h2 className="font-heading text-3xl font-bold text-brand-green">{t("ctaTitle")}</h2>
        <CmsLinkButton link={ctaLink} className="mt-8" />
      </section>
    </main>
  );
}
