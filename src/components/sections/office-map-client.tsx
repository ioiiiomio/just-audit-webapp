"use client";

import { useState } from "react";
import { ExternalLink, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Office {
  address: string;
  lat: number;
  lng: number;
}

interface OfficeMapClientProps {
  offices: Office[];
  locale: string;
  labels: { title: string; mapTitle: string; yandex: string; twoGis: string };
}

// Google's embed needs no API key and, unlike the free Yandex widget, shows no ads.
function embedUrl({ lat, lng }: Office, locale: string) {
  const hl = locale === "kz" ? "kk" : locale;
  return `https://www.google.com/maps?q=${lat},${lng}&z=16&hl=${hl}&output=embed`;
}

export function OfficeMapClient({
  offices,
  locale,
  labels,
}: OfficeMapClientProps) {
  const [active, setActive] = useState(0);
  const office = offices[active] ?? offices[0];

  const directions = [
    {
      label: labels.yandex,
      href: `https://yandex.kz/maps/?pt=${office.lng},${office.lat}&z=17&l=map`,
    },
    {
      label: labels.twoGis,
      href: `https://2gis.kz/geo/${office.lng},${office.lat}`,
    },
  ];

  return (
    <div>
      <h3 className="font-heading text-3xl font-bold text-brand-green">
        {labels.title}
      </h3>
      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
        <div className="flex flex-col gap-4">
          <ul className="flex flex-col gap-3">
            {offices.map((item, index) => (
              <li key={`${item.lat},${item.lng},${index}`}>
                <button
                  type="button"
                  aria-pressed={index === active}
                  onClick={() => setActive(index)}
                  className={cn(
                    "flex w-full items-start gap-3 rounded-2xl border bg-white p-5 text-left font-body text-sm text-brand-black transition-colors",
                    index === active
                      ? "border-brand-green"
                      : "border-brand-beige hover:border-brand-green/50",
                  )}
                >
                  <MapPin
                    className="mt-0.5 size-5 shrink-0 text-brand-green"
                    aria-hidden="true"
                  />
                  {item.address}
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {directions.map((link) => (
              <a
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-body text-sm text-brand-green underline-offset-4 hover:underline"
              >
                {link.label}
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
        <iframe
          key={active}
          title={`${labels.mapTitle}: ${office.address}`}
          src={embedUrl(office, locale)}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
          className="h-[320px] w-full rounded-2xl border border-brand-beige bg-brand-beige/30 lg:h-[460px]"
        />
      </div>
    </div>
  );
}
