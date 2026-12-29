// Bakes the two-colour prints used in the hero and the 2.1 second strip:
// black stays ink, white becomes the page yellow. Sources are the untouched originals.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const INK = [12, 12, 12], YELLOW = [255, 197, 31];
const dir = new URL('../src/assets/', import.meta.url).pathname;
// name: [source id, height, contrast, lift]
const prints = {
  pavilion: ['10222494839514447307', 640, 1.35, 1.12],
  fascia: ['16695033509752193212', 760, 1.35, 1.2],
  overhead: ['2084714504997360556', 900, 1.7, 1.7],
  vent: ['743438892240379632', 760, 1.45, 1.35],
  rear: ['16022820108864434701', 640, 1.45, 1.5],
  track: ['8947335265740509425', 756, 1.35, 1.12],
  wheel: ['12727385955935126239', 760, 1.35, 1.25],
  tub: ['17433878795772787644', 640, 1.3, 0.86],
  engine: ['4398728065405539376', 640, 1.35, 1.45],
  cockpit: ['16781624656676741281', 640, 1.35, 1.55],
  telemetry: ['12667661491084140973', 760, 1.35, 1.45],
  villa: ['16392397668774515035', 640, 1.35, 1.5],
};
await mkdir(dir + 'duo', { recursive: true });
await Promise.all(Object.entries(prints).map(async ([name, [id, height, contrast, lift]]) => {
  const { data, info } = await sharp(`${dir}watermarked_img_${id}.jpg`).resize({ height }).grayscale().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 3);
  for (let i = 0; i < info.width * info.height; i++) {
    const v = Math.min(1, Math.max(0, (data[i * info.channels] / 255 * lift - 0.5) * contrast + 0.5));
    for (let c = 0; c < 3; c++) out[i * 3 + c] = INK[c] + (YELLOW[c] - INK[c]) * v;
  }
  await sharp(out, { raw: { width: info.width, height: info.height, channels: 3 } }).webp({ quality: 54, smartSubsample: true, effort: 6 }).toFile(`${dir}duo/${name}.webp`);
}));
