// Words the owner writes with details for the app to fill in: "[dog name]" in
// a Facebook post, "[day and time]" in a text.

export interface Detail {
  word: string;
  /** What it says when there's nothing to fill in. */
  otherwise: string;
}

const BRACKETS = /\[([^[\]]*)\]/g;
const find = (details: readonly Detail[], typed: string) => details.find((d) => d.word === typed.trim().replace(/\s+/g, " ").toLowerCase());

/** The first thing in square brackets that the app can't fill in, or null. */
export const unknownIn = (words: string, details: readonly Detail[]): string | null => [...words.matchAll(BRACKETS)].find((m) => !find(details, m[1]))?.[0] ?? null;

/** Whether the words mention a detail. */
export const mentions = (words: string, detail: string): boolean => [...words.matchAll(BRACKETS)].some((m) => find([{ word: detail, otherwise: "" }], m[1]));

/** The words with their details filled in. */
export const fillIn = (words: string, details: readonly Detail[], values: Record<string, string | undefined>): string =>
  words.replace(BRACKETS, (as: string, typed: string, at: number) => {
    const d = find(details, typed);
    if (!d) return as;
    const value = values[d.word] || d.otherwise;
    // "This gorgeous pup", if it starts the sentence. Links stay as they are.
    const starts = /(^|[.!?\n])[^\p{L}\p{N}]*$/u.test(words.slice(0, at)) && !value.startsWith("http");
    return starts ? value[0].toUpperCase() + value.slice(1) : value;
  });
