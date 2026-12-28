"use client";

import { useState } from "react";
import Image from "next/image";
import { CertificateModal } from "@/components/certificate-modal";

export interface GridImage {
  id: number | string;
  url: string;
  alt: string;
}

interface ImageGridProps {
  images: GridImage[];
  openLabel: string;
}

/** Photo grid, three per row (two on phones). Click a photo to enlarge it. */
export function ImageGrid({ images, openLabel }: ImageGridProps) {
  const [selected, setSelected] = useState<GridImage | null>(null);

  if (images.length === 0) return null;

  return (
    <>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6">
        {images.map((image, index) => (
          <li key={`${image.id}-${index}`}>
            <button
              type="button"
              aria-label={image.alt ? `${openLabel}: ${image.alt}` : openLabel}
              onClick={() => setSelected(image)}
              className="group relative block aspect-[4/3] w-full cursor-zoom-in overflow-hidden rounded-2xl bg-brand-beige/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-green focus-visible:ring-offset-2"
            >
              <Image
                src={image.url}
                alt=""
                fill
                sizes="(min-width: 1536px) 400px, (min-width: 640px) 33vw, 50vw"
                className="object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </button>
          </li>
        ))}
      </ul>

      {selected && (
        <CertificateModal
          title={selected.alt}
          url={selected.url}
          isPdf={false}
          fit="image"
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
