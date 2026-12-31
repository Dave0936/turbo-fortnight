import { startingSettings, type SalonSettings } from "../../shared/settings";
import type { Repository } from "../repo/types";

/** The salon's settings: what the owner has saved, over where the salon starts. */
export async function loadSalon(repo: Repository): Promise<SalonSettings> {
  const s = startingSettings;
  const saved = await repo.settings.get("salon");
  return { ...s, ...saved, rules: { ...s.rules, ...saved?.rules }, contact: { ...s.contact, ...saved?.contact }, dropOff: { ...s.dropOff, ...saved?.dropOff } };
}

/** Saves the parts that changed. The first save writes the whole record. */
export async function saveSalon(repo: Repository, patch: Partial<SalonSettings>): Promise<SalonSettings> {
  const updatedAt = new Date().toISOString();
  if (await repo.settings.get("salon")) await repo.settings.update("salon", { ...patch, updatedAt });
  else await repo.settings.insert({ ...startingSettings, ...patch, updatedAt });
  return loadSalon(repo);
}
