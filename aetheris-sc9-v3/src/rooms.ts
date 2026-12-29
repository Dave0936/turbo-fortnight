import type { Look } from './scripts/world';

/**
 * The seven rooms, in walking order. `wall`, `floor` and `ceil` are paint; the light does the rest.
 * `bright` is the exposure, `k` how low the sun stands, `ink` the lettering and `lit` the wall
 * where the sun falls on it (used by the buttons and by the flat version).
 */
const floor = '#a99c8e', ceil = '#ddd6ca';
const noon: Look['sun'] = [1, 0.9, 0.74], low: Look['sun'] = [1, 0.78, 0.5];
const day = { sky: [1.05, 1.2, 1.42], show: [1.3, 1.6, 2.0] } satisfies Partial<Look>;
const dusk = { sky: [1.1, 1.05, 1.25], show: [0.5, 0.62, 1.1] } satisfies Partial<Look>;

export const rooms: (Look & { name: string; href: string; ink: string; lit: string })[] = [
  { name: 'Entrance', href: '#top', wall: '#c23a1c', floor, ceil, ...day, sun: noon, power: 18, k: 2.0, bright: 0.76, ink: '#fff3e6', lit: '#ffb27a' },
  { name: 'The SC-9', href: '#sc-9', wall: '#1d46b4', floor, ceil, ...day, sun: noon, power: 5, k: 1.0, bright: 1.15, ink: '#f2f5ff', lit: '#b9cbff' },
  { name: 'Aerodynamics', href: '#aerodynamics', wall: '#a9cdbb', floor, ceil, ...day, sun: noon, power: 3.2, k: 0.9, bright: 1.25, ink: '#11231c', lit: '#f1fff6' },
  { name: 'Dynamics', href: '#dynamics', wall: '#c92c63', floor, ceil, ...day, sun: noon, power: 5, k: 1.0, bright: 0.9, ink: '#fff7f9', lit: '#ffc2d4' },
  { name: 'Monocoque and V12', href: '#monocoque', wall: '#ece6da', floor, ceil, ...day, sun: low, power: 3, k: 1.0, bright: 1.45, ink: '#1d1a16', lit: '#c23a1c' },
  { name: 'Cockpit and telemetry', href: '#cockpit', wall: '#0f5a45', floor, ceil, ...day, sun: low, power: 6, k: 1.3, bright: 1.25, ink: '#effff7', lit: '#a9e6c8' },
  { name: 'Commission', href: '#commission', wall: '#f09a55', floor, ceil, ...dusk, sun: low, power: 0, k: 1.0, bright: 1.3, court: true, sunOn: 0, ink: '#2a1408', lit: '#fff0e0' },
];
