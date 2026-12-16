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
  });

  return (
    <section id="services" className="bg-brand-milk py-20 lg:py-24">
      <Container>
        <div className="mx-auto max-w-3xl text-center">
          <span className="font-label text-sm font-bold uppercase tracking-wide text-brand-green">
            {t("eyebrow")}
          </span>
          <h2 className="mt-4 font-heading text-4xl font-bold leading-tight text-brand-green sm:text-5xl">
            {t("title")}
          </h2>
        </div>

        <div className="mt-16 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => {
            // Fall back to a neutral icon so a bad CMS value never leaves an empty circle
            const Icon = resolveIcon(service.icon) ?? Briefcase;
            return (
              <Link
                key={service.id}
                href={`/services/${service.slug}`}
                className="group flex flex-col rounded-2xl bg-white p-8 text-center shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-green"
              >
                <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-brand-green/10">
                  <Icon className="size-7 text-brand-green" />
                </div>
                <h3 className="mt-6 font-heading text-lg font-bold uppercase text-brand-green">
                  {service.title}
                </h3>
                <p className="mt-4 flex-1 font-body text-sm text-brand-black/80">
                  {service.shortDescription}
                </p>
                <span className="mt-6 inline-flex items-center justify-center gap-2 text-sm font-medium text-brand-green">
                  {t("more")}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
                </span>
              </Link>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
