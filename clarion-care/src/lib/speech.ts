"use client";

function pickVoice(synth: SpeechSynthesis): SpeechSynthesisVoice | undefined {
  const gb = synth.getVoices().filter((v) => v.lang.replace("_", "-") === "en-GB");
  // Prefer a fuller voice over the compact ones some iPads ship with.
  return gb.find((v) => /enhanced|premium|natural/i.test(v.name)) ?? gb.find((v) => v.localService) ?? gb[0];
}

/** Speaks a line calmly with a British voice if one is available. Silently does nothing otherwise. */
export function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-GB";
  u.rate = 0.88;
  const voice = pickVoice(synth);
  if (voice) u.voice = voice;
  synth.speak(u);
}

let audio: AudioContext | null = null;
let unlocked = false;

/**
 * Tablets only allow sound after the screen has been touched once. Call this from a touch:
 * it wakes the audio engine and the speech engine so later updates can speak on their own.
 */
export function unlockSound(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audio ??= new Ctx();
      void audio.resume();
      // A silent blip, which iPadOS needs inside the touch to let sound play later.
      const g = audio.createGain();
      g.gain.value = 0;
      const o = audio.createOscillator();
      o.connect(g).connect(audio.destination);
      o.start();
      o.stop(audio.currentTime + 0.01);
    }
    if ("speechSynthesis" in window && !unlocked) {
      const u = new SpeechSynthesisUtterance(" ");
      u.volume = 0;
      window.speechSynthesis.speak(u);
    }
    unlocked = true;
  } catch {
    /* sound stays off */
  }
  return unlocked;
}

export function soundUnlocked(): boolean {
  return unlocked && (!audio || audio.state !== "closed");
}

/** A soft two-note chime, like a gentle doorbell, so the voice never starts out of nowhere. Returns its length in ms. */
export function chime(): number {
  if (!audio) return 0;
  void audio.resume();
  const t0 = audio.currentTime + 0.05;
  const master = audio.createGain();
  master.gain.value = 0.22;
  master.connect(audio.destination);
  const note = (freq: number, at: number) => {
    for (const [mult, level] of [[1, 1], [2, 0.18], [3, 0.05]] as const) {
      const o = audio!.createOscillator();
      const g = audio!.createGain();
      o.type = "sine";
      o.frequency.value = freq * mult;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(level, at + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 1.6);
      o.connect(g).connect(master);
      o.start(at);
      o.stop(at + 1.7);
    }
  };
  note(659.25, t0); // E5
  note(523.25, t0 + 0.45); // C5
  return 1500;
}

let pending: ReturnType<typeof setTimeout> | null = null;

/** The chime, then the words. A newer announcement replaces one still waiting. */
export function announce(text: string) {
  if (pending) clearTimeout(pending);
  const wait = chime();
  pending = setTimeout(() => {
    pending = null;
    speak(text);
  }, wait);
}

type Recogniser = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

export function getRecogniser(): Recogniser | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recogniser; webkitSpeechRecognition?: new () => Recogniser };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) return null;
  const r = new Ctor();
  r.lang = "en-GB";
  r.interimResults = true;
  r.continuous = false;
  return r;
}
