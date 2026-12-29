// Repeats each tape's text so it runs past the viewport. The pull itself is a CSS scroll timeline.
export function tapes() {
  for (const p of document.querySelectorAll('[data-tape]')) p.textContent = p.dataset.tape.repeat(14)
}
