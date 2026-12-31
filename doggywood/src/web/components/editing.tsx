// The pieces the owner's editing pages share: rows with an Edit button, boxes
// for money and amounts, saving, and words with details the app fills in.
import { useRef, useState, type ReactNode } from "react";

export const pounds = (p: number) => (p / 100).toFixed(p % 100 ? 2 : 0);
/** Whole numbers only. Anything else goes to the server as null, which says what's wrong. */
export const whole = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s) : null);

export function Head({ id, title, add, onAdd }: { id: string; title: string; add: string; onAdd: () => void }) {
  return (
    <div className="row row--between wrap">
      <h2 id={id} className="h6">{title}</h2>
      <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={onAdd}>{add}</button>
    </div>
  );
}

/** `off` is what to say in place of the value when it's switched off. */
export function Row({ name, value, off, warn, onEdit, children }: { name: string; value: string; off?: string | false; warn?: string | false; onEdit: () => void; children: ReactNode }) {
  return (
    <div className={`dw-post dw-post--line${off ? " dw-post--off" : ""}`}>
      <span className="dw-post__text">{name}<span>{children}</span>{warn && <b className="dw-tag dw-tag--mini dw-tag--error" style={{ alignSelf: "flex-start", marginTop: 4 }}>{warn}</b>}</span>
      <span className="dw-post__actions">
        {off ? <span className="dw-tag dw-tag--mini dw-tag--outline">{off}</span> : <b className="tnum">{value}</b>}
        <button className="dw-btn dw-btn--outline dw-btn--sm" aria-label={`Edit ${name}`} onClick={onEdit}>Edit</button>
      </span>
    </div>
  );
}

export function Money({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="dw-field">{label}
      <span className="dw-input-group"><span className="dw-prefix">£</span><input className="dw-input" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} /></span>
    </label>
  );
}
export function Amount({ label, unit, value, onChange }: { label: string; unit: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="dw-field">{label}
      <span className="input-suffix"><input className="dw-input" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} /><span aria-hidden="true">{unit}</span></span>
    </label>
  );
}

/** Saving with one error message underneath, shared by every form. */
export function useSave(onSaved: () => void) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (send: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await send();
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return { error, busy, save };
}

/** Words with buttons that put [a detail] where the cursor is. */
export function WordsBox({ label, words, onChange, details, rows = 6, max = 2000 }: { label: string; words: string; onChange: (words: string) => void; details: readonly string[]; rows?: number; max?: number }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const add = (detail: string) => {
    const el = box.current!;
    const [from, to] = [el.selectionStart, el.selectionEnd];
    const put = `[${detail}]`;
    onChange(words.slice(0, from) + put + words.slice(to));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(from + put.length, from + put.length); });
  };
  return (
    <>
      <label className="dw-field">{label}
        <textarea ref={box} className="dw-input dw-textarea" rows={rows} maxLength={max} value={words} onChange={(e) => onChange(e.target.value)} />
      </label>
      <div className="stack-sm">
        <span className="label">Add a detail for the app to fill in</span>
        <div className="row wrap" style={{ gap: 8 }}>{details.map((d) => <button key={d} type="button" className="dw-chip" onClick={() => add(d)}>{d[0].toUpperCase() + d.slice(1)}</button>)}</div>
      </div>
    </>
  );
}

export function Example({ children }: { children: ReactNode }) {
  return (
    <div className="stack-sm">
      <span className="label">How it could look</span>
      <p className="fb-example">{children}</p>
    </div>
  );
}
