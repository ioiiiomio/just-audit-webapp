// src/components/sections/services-section.tsx
import { getPayload } from "payload";
import config from "@payload-config";
import { getTranslations } from "next-intl/server";
import { ArrowRight, Briefcase } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { resolveIcon } from "@/lib/resolve-icon";
import { Container } from "@/components/ui/container";

export async function ServicesSection({ locale }: { locale: string }) {
  const t = await getTranslations("services");
  const payload = await getPayload({ config });

  const { docs: services } = await payload.find({
    collection: "services",
    locale: locale as "ru" | "kz" | "en",
    sort: "order",
    limit: 50, // Payload returns only 10 by default
  });

  return (
    <section id="services" className="bg-brand-milk py-14 lg:py-20">
      <Container>
        <div className="mx-auto max-w-3xl text-center">
          <span className="font-label text-sm font-bold uppercase tracking-wide text-brand-green">
            {t("eyebrow")}
          </span>
          <h2 className="mt-4 font-heading text-4xl font-bold leading-tight text-brand-green sm:text-5xl sm:leading-tight">
            {t("title")}
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:mt-12 lg:gap-5">
          {services.map((service) => {
            // Fall back to a neutral icon so a bad CMS value never leaves an empty circle
            const Icon = resolveIcon(service.icon) ?? Briefcase;
            return (
              <Link
                key={service.id}
                href={`/services/${service.slug}`}
                className="group flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-green sm:gap-5 sm:p-6"
              >
                <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-green/10 sm:size-14">
                  <Icon className="size-6 text-brand-green" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-heading text-xl font-bold leading-snug text-brand-green">
                    {service.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 font-body text-sm text-brand-black/80">
                    {service.shortDescription}
                  </p>
                </div>
                <ArrowRight
                  className="size-5 shrink-0 text-brand-green transition-transform group-hover:translate-x-1"
                  aria-hidden
                />
              </Link>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
