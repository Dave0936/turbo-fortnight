import Image from "next/image";
import type { ImageKey } from "@/content/images";
import { getImage } from "@/lib/images";

type Props = {
  image: ImageKey;
  /** Frame shape and position, e.g. "aspect-[3/4]". */
  className: string;
  sizes: string;
  /** Tight crop into part of the photograph. x and y are percentages. */
  crop?: { scale: number; x: number; y: number };
  /** Overrides the focal point set in the image map. */
  focus?: string;
  /** Leave empty when a caption or link already names the picture. */
  alt?: string;
  /** "now" plays on load, "scroll" as it arrives, "none" stays still. */
  wipe?: "now" | "scroll" | "none";
};

/** A photograph in a frame. The frame owns the ratio, the image map the focus. */
export function Plate({ image, className, sizes, crop, focus, alt, wipe = "scroll" }: Props) {
  const source = getImage(image);
  const opening = wipe === "now";
  const picture = (
    <Image
      src={source.src}
      alt={alt ?? source.alt}
      fill
      sizes={sizes}
      quality={82}
      preload={opening}
      loading={opening ? undefined : "lazy"}
      className="object-cover"
      style={{ objectPosition: focus ?? source.focus }}
    />
  );
  return (
    <div
      className={`relative overflow-hidden ${className}`}
      data-wipe={wipe === "none" ? undefined : wipe}
    >
      {crop ? (
        <div
          className="absolute inset-0"
          style={{ transform: `scale(${crop.scale})`, transformOrigin: `${crop.x}% ${crop.y}%` }}
        >
          {picture}
        </div>
      ) : (
        picture
      )}
    </div>
  );
}
