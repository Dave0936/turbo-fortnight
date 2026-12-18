// Turns the design system's tokens.json into src/styles/tokens.css.
// Run after updating tokens.json from the Clarion Care App design system: node scripts/build-tokens.mjs
import { readFileSync, writeFileSync } from "node:fs";

const t = JSON.parse(readFileSync(new URL("../src/styles/design-tokens.json", import.meta.url)));
const lines = [];
const themed = { "good-day": [], "high-contrast": [] };

for (const tok of t.color.tokens) for (const k of Object.keys(themed)) themed[k].push(`  --${tok.name}: ${tok.value[k]};`);
for (const tok of t.shadow.tokens) for (const k of Object.keys(themed)) themed[k].push(`  --${tok.name}: ${tok.value[k]};`);

const flat = [];
for (const group of ["spacing", "radius", "size"]) for (const tok of t[group].tokens) flat.push(`  --${tok.name}: ${tok.value};`);
flat.push(`  --font-display: ${t.type.families.display};`);
flat.push(`  --font-ui: ${t.type.families.ui};`);
flat.push(`  --font-mono: ${t.type.families.mono};`);

lines.push("/* Generated from design-tokens.json by scripts/build-tokens.mjs. Do not edit by hand. */");
for (const f of t.type.fonts) {
  const file = f.file.replace("fonts/", "/fonts/");
  lines.push(`@font-face{font-family:"${f.family}";font-style:normal;font-weight:${f.weight};font-display:swap;src:url("${file}") format("woff2")}`);
}
lines.push(":root, [data-theme=\"good-day\"] {", ...flat, ...themed["good-day"], "}");
lines.push("[data-theme=\"high-contrast\"] {", ...themed["high-contrast"], "}");
writeFileSync(new URL("../src/styles/tokens.css", import.meta.url), lines.join("\n") + "\n");
console.log("tokens.css written");
