import Image from "next/image";
import type { CSSProperties } from "react";
import type { ImageKey } from "@/content/images";
import { getImage } from "@/lib/images";

type Props = {
  image: ImageKey;
  sizes: string;
  /** Frame shape: r34, r45, r32 or r169, plus any layout class. */
  className?: string;
  /** Leave empty when a caption or link already names the picture. */
  alt?: string;
  /** Overrides the focal point in the image map. */
  focus?: string;
  /** A closer crop into the photograph, held on a point given in percent. */
  crop?: { scale: number; at: string };
  /** "now" uncovers it on load, "scroll" as it arrives, "none" stays still. */
  wipe?: "now" | "scroll" | "none";
  priority?: boolean;
  style?: CSSProperties;
};

/** A photograph in a frame. The frame owns the ratio, the image map the focus. */
export function Plate({ image, sizes, className = "", alt, focus, crop, wipe = "scroll", priority, style }: Props) {
  const source = getImage(image);
  const first = priority ?? wipe === "now";
  return (
    <div className={`pl ${className}`} data-wipe={wipe === "none" ? undefined : wipe} style={style}>
      <Image
        src={source.src}
        alt={alt ?? source.alt}
        width={source.width}
        height={source.height}
        sizes={sizes}
        quality={82}
        preload={first}
        loading={first ? undefined : "lazy"}
        style={{
          objectPosition: focus ?? source.focus,
          ...(crop && { transform: `scale(${crop.scale})`, transformOrigin: crop.at }),
        }}
      />
    </div>
  );
}
