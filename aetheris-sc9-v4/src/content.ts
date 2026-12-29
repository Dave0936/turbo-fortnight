/**
 * Every line of copy that departs from the brief is listed here with the
 * original beside it, so any of them can be put back in one edit.
 */
export const headings = {
  aero: ['Sculpted by air.', 'Held by gravity.'],
  // Brief: "A physical manifestation of velocity."
  kinetic: 'Velocity, given a body.',
  structure: 'Absolute structural purity.',
  // Brief: "Direct neural link."
  cockpit: 'Hands never leave the yoke.',
  commission: 'Limited to 24 commissions globally.',
};

export const nav = [
  { label: 'SC-9', href: '#sc-9' },
  { label: 'Aerodynamics', href: '#aerodynamics' },
  { label: 'Monocoque', href: '#monocoque' },
  { label: 'Telemetry', href: '#telemetry' },
];

/** Figures shown beside the front fascia. */
export const figures = [
  { term: '0 to 100 km/h', value: '2.1', unit: 's' },
  { term: 'Engine speed limit', value: '11,500', unit: 'rpm' },
  { term: 'Downforce at 250 km/h', value: '820', unit: 'kg' },
  { term: 'V12 hybrid output', value: '1,250', unit: 'hp' },
];

export const aeroPoints = [
  { name: 'Front outlets', text: 'Air leaves the front wheels through the top of each fender.' },
  { name: 'Canopy', text: 'The glass narrows toward the tail, so the flow closes cleanly behind the cabin.' },
  { name: 'Dorsal intake', text: 'A single duct feeds the V12 from the undisturbed air above the roof.' },
  { name: 'Active rear wing', text: 'Pitch is adjusted automatically as speed rises.' },
];

export const tub = [
  ['Construction', 'Pre-preg carbon fiber'],
  ['Suspension', 'Inboard pushrod'],
  ['Dampers', 'Öhlins adaptive'],
  ['Dry weight', '1,180 kg'],
];

export const powertrain = [
  ['Engine', '6.5-liter naturally aspirated V12'],
  ['Front axle', 'Two electric motors'],
  ['Exhaust', '3D-printed titanium'],
  ['Heat shielding', 'Gold foil'],
  ['Combined output', '1,250 hp'],
];

export const ledger = [
  ['Output', '1,250 hp'],
  ['Dry weight', '1,180 kg'],
  ['Redline', '11,500 rpm'],
  ['Production', '24 units'],
];
