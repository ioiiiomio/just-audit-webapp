import Image from "next/image";
import { getPayload } from "payload";
import config from "@payload-config";
import { Container } from "@/components/ui/container";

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
        <ul className="flex flex-wrap justify-center gap-4 sm:gap-6">
          {items.map((item, index) => (
            <li
              key={item.id ?? index}
              className="flex w-[calc(50%-8px)] flex-col items-center rounded-2xl bg-white p-6 text-center shadow-sm sm:w-[calc(33.333%-16px)] lg:w-[calc(25%-18px)]"
            >
              <div className="relative h-20 w-full">
                {/* The name is printed below, so the logo itself is decorative */}
                <Image
                  src={item.logo}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 220px, (min-width: 640px) 30vw, 45vw"
                  className="object-contain"
                />
              </div>
              <p className="mt-4 font-label text-sm font-medium text-brand-black">
                {item.name}
              </p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
