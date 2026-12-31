import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { offered, sizeFromWeight, sizeRange } from "../../../shared/settings";
import { temperamentTags } from "../../../shared/tenant";
import type { SizeTier, Temperament } from "../../../shared/types";
import { post } from "../../api";
import { BackButton, ErrorText, Notice } from "../../components/ui";
import { useSession } from "../../session";

/** A signed-in client adds another dog to their account. */
export function AddDog() {
  const { actor, salon, toast } = useSession();
  const nav = useNavigate();
  const [f, setF] = useState({ name: "", breed: "", size: "" as SizeTier | "", weightKg: "", sex: "", birthDate: "", temperament: [] as Temperament[], vetNotes: "", socialPhotoConsent: false });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  if (!actor || actor.role !== "client")
    return (
      <div className="phone"><main className="screen"><Notice><Link to="/account?signin=1">Sign in</Link> to add a dog to your account.</Notice></main></div>
    );

  const save = async () => {
    if (!f.name.trim() || !f.breed.trim()) return setError("Please add your dog's name and breed");
    if (!f.size) return setError("Please choose a size");
    setSaving(true);
    setError(null);
    try {
      const { dog } = await post<{ dog: { id: string; name: string } }>("/me/dogs", {
        ...f,
        weightKg: f.weightKg ? Number(f.weightKg) : undefined,
        sex: f.sex || undefined,
        birthDate: f.birthDate || undefined,
        vetNotes: f.vetNotes || undefined,
      });
      toast(`${dog.name} added`);
      nav(`/dogs/${dog.id}`, { replace: true });
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <div className="phone">
      <main className="screen">
        <header className="app-header">
          <BackButton to="/dogs" />
          <h1 className="h5" style={{ flex: 1 }}>Add a dog</h1>
        </header>
        <label className="dw-field">Name
          <input className="dw-input" value={f.name} onChange={(e) => set("name", e.target.value)} autoComplete="off" />
        </label>
        <label className="dw-field">Breed
          <input className="dw-input" value={f.breed} onChange={(e) => set("breed", e.target.value)} placeholder="e.g. Cockapoo" />
        </label>
        <label className="dw-field">Weight, if you know it
          <span className="input-suffix">
            <input
              className="dw-input"
              inputMode="decimal"
              value={f.weightKg}
              onChange={(e) => {
                const v = e.target.value.replace(/[^0-9.]/g, "");
                setF((x) => ({ ...x, weightKg: v, size: Number(v) > 0 ? sizeFromWeight(salon, Number(v)) : x.size }));
              }}
            />
            <span aria-hidden="true">kg</span>
          </span>
        </label>
        <span className="field-label">Size</span>
        <div className="choice-row" role="group" aria-label="Size">
          {offered(salon.sizes).map((s) => (
            <button key={s.id} type="button" className="dw-chip" aria-pressed={f.size === s.id} onClick={() => set("size", s.id)}>
              {s.label} <small>{sizeRange(salon, s)}</small>
            </button>
          ))}
        </div>
        <span className="field-label">Sex</span>
        <div className="choice-row" role="group" aria-label="Sex">
          {[["female", "Female"], ["male", "Male"]].map(([id, label]) => (
            <button key={id} type="button" className="dw-chip" aria-pressed={f.sex === id} onClick={() => set("sex", f.sex === id ? "" : id)}>{label}</button>
          ))}
        </div>
        <label className="dw-field">Date of birth (roughly is fine)
          <input className="dw-input" type="date" value={f.birthDate} onChange={(e) => set("birthDate", e.target.value)} />
        </label>
        <span className="field-label">Anything we should know?</span>
        <div className="choice-row" role="group" aria-label="Temperament">
          {temperamentTags.map((t) => (
            <button key={t.id} type="button" className="dw-chip" aria-pressed={f.temperament.includes(t.id)} onClick={() => set("temperament", f.temperament.includes(t.id) ? f.temperament.filter((x) => x !== t.id) : [...f.temperament, t.id])}>
              {t.label}
            </button>
          ))}
        </div>
        <label className="dw-field">Health or skin notes
          <textarea className="dw-input dw-textarea" rows={3} value={f.vetNotes} onChange={(e) => set("vetNotes", e.target.value)} placeholder="Allergies, lumps, sore spots…" />
        </label>
        <label className="dw-check">
          <input type="checkbox" checked={f.socialPhotoConsent} onChange={(e) => set("socialPhotoConsent", e.target.checked)} />
          Staff can post their makeovers on Facebook
        </label>
        <ErrorText error={error} />
        <button className="dw-btn dw-btn--block" disabled={saving} onClick={save}>{saving ? "Saving…" : "Add dog"}</button>
      </main>
    </div>
  );
}
