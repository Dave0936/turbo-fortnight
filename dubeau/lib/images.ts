import "server-only";
import { existsSync } from "node:fs";
import path from "node:path";
import { IMAGE_DIR, images, type ImageKey, type Picture, type Source } from "@/content/images";

export type ResolvedImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
  focus?: string;
};

const present = (source: Source) =>
  existsSync(path.join(process.cwd(), "public", IMAGE_DIR, source.file));

const resolved = (picture: Picture, source: Source): ResolvedImage => ({
  src: `${IMAGE_DIR}/${source.file}`,
  alt: picture.alt,
  width: source.width,
  height: source.height,
  focus: source.focus,
});

/** The first file in the map that exists. A missing picture stops the build. */
export function getImage(key: ImageKey): ResolvedImage {
  const picture: Picture = images[key];
  const source = picture.files.find(present);
  if (!source) {
    const names = picture.files.map((f) => f.file).join(", ");
    throw new Error(`No file for image "${key}". Add one of: ${names} to public${IMAGE_DIR}`);
  }
  return resolved(picture, source);
}
