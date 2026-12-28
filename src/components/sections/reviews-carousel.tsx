"use client";

import { useState } from "react";
import Image from "next/image";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { CertificateModal } from "@/components/certificate-modal";

export interface ReviewSlide {
  id: number | string;
  service: string;
  url: string;
}

interface ReviewsCarouselProps {
  reviews: ReviewSlide[];
}

export function ReviewsCarousel({ reviews }: ReviewsCarouselProps) {
  const [selected, setSelected] = useState<ReviewSlide | null>(null);

  return (
    <>
      <Carousel
        opts={{ align: "start", loop: reviews.length > 3 }}
        className="w-full"
      >
        <CarouselContent>
          {reviews.map((review) => (
            <CarouselItem key={review.id} className="md:basis-1/2 lg:basis-1/3">
              <button
                type="button"
                onClick={() => setSelected(review)}
                className="flex h-full w-full cursor-zoom-in flex-col overflow-hidden rounded-lg border border-brand-beige bg-white text-left"
              >
                {/* Reviews are mostly letter scans: show the whole page, don't crop it */}
                <div className="relative h-[320px] w-full bg-brand-beige/30 lg:h-[380px]">
                  <Image
                    src={review.url}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 360px, (min-width: 768px) 50vw, 100vw"
                    className="object-contain p-3"
                  />
                </div>
                <h3 className="p-4 font-label text-sm font-medium text-brand-black">
                  {review.service}
                </h3>
              </button>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious className="left-2 lg:-left-12" />
        <CarouselNext className="right-2 lg:-right-12" />
      </Carousel>

      {selected && (
        <CertificateModal
          title={selected.service}
          url={selected.url}
          isPdf={false}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
