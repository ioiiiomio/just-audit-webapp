import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/container";
import type { ContactDetailDoc } from "@/lib/contact-details";
import { parseCoordinates } from "@/lib/map-coordinates";
import { OfficeMapClient, type Office } from "./office-map-client";

interface OfficeMapProps {
  locale: string;
  contactDetails: ContactDetailDoc[]; // already sorted by `order`
}

export async function OfficeMap({ locale, contactDetails }: OfficeMapProps) {
  const t = await getTranslations({ locale, namespace: "contact.map" });

  const offices = contactDetails.flatMap((doc): Office[] => {
    if (doc.type !== "address") return [];
    const coordinates = parseCoordinates(doc.mapCoordinates);
    const address = doc.addressValue?.trim();
    return coordinates && address ? [{ address, ...coordinates }] : [];
  });

  if (offices.length === 0) return null;

  return (
    <Container className="mt-16 lg:mt-24">
      <OfficeMapClient
        offices={offices}
        locale={locale}
        labels={{
          title: t("title"),
          mapTitle: t("mapTitle"),
          yandex: t("yandex"),
          twoGis: t("twoGis"),
        }}
      />
    </Container>
  );
}
