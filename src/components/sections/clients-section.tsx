import type { CSSProperties } from "react";
import Image from "next/image";
import { getPayload } from "payload";
import config from "@payload-config";
import { Container } from "@/components/ui/container";

const MAX_COLUMNS = 6;

export async function ClientsSection({ locale }: { locale: string }) {
  const payload = await getPayload({ config });
  const clients = await payload.findGlobal({
    slug: "clients",
    locale: locale as "ru" | "kz" | "en",
    depth: 1, // resolves `logo` to the full Media doc
  });

  // Switched off in the admin: render nothing at all, not even a wrapper
  if (!clients.enabled) return null;

  const items = (clients.items ?? []).flatMap((item) => {
    const logo = typeof item.logo === "object" ? item.logo?.url : null;
    return logo ? [{ id: item.id, name: item.name, logo }] : [];
  });
  if (items.length === 0) return null;

  return (
    <section id="clients" className="bg-brand-milk py-20 lg:py-28">
      <Container>
        {clients.title && (
          <h2 className="mb-12 text-center font-heading text-4xl font-bold text-brand-green sm:text-5xl">
            {clients.title}
          </h2>
        )}
        {/* Cells sit 1px apart and each draws a 1px ring into that gap, so neighbours
            share one hairline; overflow-hidden cuts the lines on the outer edge. */}
        <div
          className="mx-auto overflow-hidden lg:max-w-[calc(var(--cols)*12rem)]"
          style={{ "--cols": Math.min(items.length, MAX_COLUMNS) } as CSSProperties}
        >
          <ul className="grid grid-cols-2 gap-px sm:grid-cols-3 lg:grid-cols-[repeat(var(--cols),minmax(0,1fr))]">
            {items.map((item, index) => (
              <li
                key={item.id ?? index}
                className="flex aspect-square flex-col items-center gap-3 bg-white p-5 text-center ring-1 ring-[#D8D3CA]"
              >
                <div className="relative w-full flex-1">
                  {/* The name is printed below, so the logo itself is decorative */}
                  <Image
                    src={item.logo}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 160px, (min-width: 640px) 30vw, 45vw"
                    className="object-contain"
                  />
                </div>
                <p className="line-clamp-2 font-label text-xs font-medium text-brand-black/80">
                  {item.name}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
