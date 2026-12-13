"use client";

import Image from "next/image";
import { useState } from "react";
import { ProductImage } from "@/components/product-image";

export default function Gallery({ images, name }: { images: { id: number; image_url: string; alt_text: string | null }[]; name: string }) {
  const [active, setActive] = useState(0);
  if (images.length === 0) return <ProductImage src={null} alt={name} className="aspect-square rounded-3xl" />;
  const current = images[Math.min(active, images.length - 1)];
  return (
    <div className="grid gap-3">
      <div className="relative aspect-square overflow-hidden rounded-3xl bg-[#f1f1f4]">
        <Image src={current.image_url} alt={current.alt_text || name} fill priority sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
      </div>
      {images.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Product photos">
          {images.map((img, i) => (
            <li key={img.id} className="shrink-0">
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Show photo ${i + 1} of ${images.length}`}
                aria-current={i === active}
                className={`relative block size-20 overflow-hidden rounded-xl border-2 bg-[#f1f1f4] ${i === active ? "border-ink" : "border-transparent hover:border-line"}`}
              >
                <Image src={img.image_url} alt="" fill sizes="80px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
