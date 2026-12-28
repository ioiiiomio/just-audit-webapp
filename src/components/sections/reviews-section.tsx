import { getPayload } from "payload";
import config from "@payload-config";
import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/container";
import { ReviewsCarousel, type ReviewSlide } from "./reviews-carousel";

const MAX_REVIEWS = 20;

export async function ReviewsSection({ locale }: { locale: string }) {
  const payload = await getPayload({ config });
  const [t, { docs }] = await Promise.all([
    getTranslations({ locale, namespace: "services" }),
    payload.find({
      collection: "reviews",
      locale: locale as "ru" | "kz" | "en",
      sort: ["order", "-createdAt"],
      limit: MAX_REVIEWS,
      depth: 1, // resolves `service` and `image`
    }),
  ]);

  const reviews = docs.flatMap((doc): ReviewSlide[] => {
    const service = typeof doc.service === "object" ? doc.service : null;
    const image = typeof doc.image === "object" ? doc.image : null;
    return service?.title && image?.url
      ? [{ id: doc.id, service: service.title, url: image.url }]
      : [];
  });

  if (reviews.length === 0) return null;

  return (
    <section id="reviews" className="bg-brand-milk py-20 lg:py-28">
      <Container>
        <h2 className="mb-12 text-center font-heading text-4xl font-bold text-brand-green sm:text-5xl">
          {t("reviews")}
        </h2>
        <ReviewsCarousel reviews={reviews} />
      </Container>
    </section>
  );
}
