// Validation for client and dog records edited by the owner or the client.

import { HTTPException } from "hono/http-exception";
import type { SalonSettings } from "../../shared/settings";
import type { Dog, Temperament } from "../../shared/types";

const temperaments: Temperament[] = ["nervous", "senior", "rescue", "reactive", "first_groom", "hates_ears"];
export function cleanDog(body: Partial<Dog>, { sizes }: Pick<SalonSettings, "sizes">): Partial<Dog> {
  const out: Partial<Dog> = {};
  if (body.name !== undefined) out.name = body.name.trim().slice(0, 40);
  if (body.breed !== undefined) out.breed = body.breed.trim().slice(0, 60);
  if (body.size !== undefined) {
    if (!sizes.some((z) => z.id === body.size)) throw new HTTPException(400, { message: "Choose a size" });
    out.size = body.size;
  }
  if (body.sex !== undefined) out.sex = body.sex === "male" || body.sex === "female" ? body.sex : undefined;
  if (body.birthDate !== undefined) out.birthDate = /^\d{4}-\d{2}-\d{2}$/.test(body.birthDate) ? body.birthDate : undefined;
  if (body.weightKg !== undefined) out.weightKg = Number(body.weightKg) > 0 && Number(body.weightKg) < 120 ? Number(body.weightKg) : undefined;
  if (body.temperament !== undefined) out.temperament = body.temperament.filter((x) => temperaments.includes(x));
  for (const k of ["coatNotes", "vaccinationNotes", "vetNotes"] as const) if (body[k] !== undefined) out[k] = body[k]!.trim().slice(0, 1000) || undefined;
  if (body.socialPhotoConsent !== undefined) out.socialPhotoConsent = !!body.socialPhotoConsent;
  return out;
}

