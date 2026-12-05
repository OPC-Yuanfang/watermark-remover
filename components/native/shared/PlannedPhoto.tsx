import { imageDerivatives } from "../../../lib/images";

type PlannedPhotoProps = {
  /** Original under public/, e.g. "/images/hero-reveal-bench.png". */
  src: string;
  alt: string;
  caption: string;
  /** Displayed crop as a CSS aspect-ratio value, e.g. "3 / 1" (object-fit covers). */
  ratio?: string;
  /** srcset sizes hint matching the width the photo renders at. */
  sizes?: string;
  className?: string;
  /** Load eagerly at high priority: for the photo that paints on the first screen. */
  priority?: boolean;
};

const BAND_SIZES = "(min-width: 1180px) 1136px, calc(100vw - 48px)";

// A page-media entry from the design asset plan: the original file with its
// avif/webp derivatives (lib/images.ts), intrinsic dimensions from the
// manifest, lazy-loaded, captioned in one line.
export default function PlannedPhoto({
  src,
  alt,
  caption,
  ratio,
  sizes = BAND_SIZES,
  className,
  priority = false,
}: PlannedPhotoProps) {
  const derived = imageDerivatives(src);
  return (
    <figure className={className ? `planned-photo ${className}` : "planned-photo"}>
      <picture>
        {(derived?.sources ?? []).map((source) => (
          <source key={source.type} type={source.type} srcSet={source.srcSet} sizes={sizes} />
        ))}
        <img
          src={src}
          alt={alt}
          width={derived?.width ?? 1880}
          height={derived?.height ?? 1253}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          style={ratio ? { aspectRatio: ratio } : undefined}
        />
      </picture>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
