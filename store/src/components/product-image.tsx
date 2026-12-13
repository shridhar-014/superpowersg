import Image from "next/image";

/** Product photo, or a neutral branded tile when the product has no image yet. */
export function ProductImage({
  src,
  alt,
  sizes = "(max-width: 768px) 50vw, 25vw",
  priority = false,
  className = "",
}: {
  src: string | null | undefined;
  alt: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <div className={`relative overflow-hidden bg-[#f1f1f4] ${className}`}>
      {src ? (
        <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[#b5b5bf]" role="img" aria-label={alt}>
          <svg width="40%" height="40%" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="max-h-20 max-w-20">
            <circle cx="32" cy="32" r="22" />
            <path d="M32 10l7 9-4 10h-6l-4-10 7-9zM10 30l9-2 6 9-3 9-8 1M54 30l-9-2-6 9 3 9 8 1M22 52l3-6h14l3 6" strokeLinejoin="round" />
          </svg>
        </div>
      )}
    </div>
  );
}
