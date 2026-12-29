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

/** x and y are positions on the overhead photograph, in percent. */
export const aeroPoints = [
  { x: 32.0, y: 28.6, side: 'left', name: 'Front outlets', text: 'Air leaves the front wheels through the top of each fender.' },
  { x: 57.4, y: 36.0, side: 'right', name: 'Canopy', text: 'The glass narrows toward the tail, so the flow closes cleanly behind the cabin.' },
  { x: 52.6, y: 55.6, side: 'right', name: 'Dorsal intake', text: 'A single duct feeds the V12 from the undisturbed air above the roof.' },
  { x: 32.6, y: 80.6, side: 'left', name: 'Active rear wing', text: 'Pitch is adjusted automatically as speed rises.' },
] as const;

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

/**
 * AETHERIS SC-9 is twelve characters, the car has twelve cylinders and there are twelve photographs.
 * Each letter stands over one photograph and links to the section that shows it.
 */
export const cylinders = [
  { ch: 'A', photo: 'pavilion', id: '10222494839514447307', label: 'Pavilion', href: '#sc-9', x: 36 },
  { ch: 'E', photo: 'fascia', id: '16695033509752193212', label: 'Front fascia', href: '#figures', x: 70 },
  { ch: 'T', photo: 'overhead', id: '2084714504997360556', label: 'From above', href: '#aerodynamics', x: 50 },
  { ch: 'H', photo: 'vent', id: '743438892240379632', label: 'Side vent', href: '#vent', x: 45 },
  { ch: 'E', photo: 'rear', id: '16022820108864434701', label: 'Active rear wing', href: '#wing', x: 78 },
  { ch: 'R', photo: 'track', id: '8947335265740509425', label: 'On the road', href: '#dynamics', x: 62 },
  { ch: 'I', photo: 'wheel', id: '12727385955935126239', label: 'Wheel and brake', href: '#brakes', x: 50 },
  { ch: 'S', photo: 'tub', id: '17433878795772787644', label: 'Monocoque', href: '#monocoque', x: 12 },
  { ch: 'S', photo: 'engine', id: '4398728065405539376', label: 'V12', href: '#v12', x: 44 },
  { ch: 'C', photo: 'cockpit', id: '16781624656676741281', label: 'Cockpit', href: '#cockpit', x: 45 },
  { ch: '-', photo: 'telemetry', id: '12667661491084140973', label: 'Telemetry', href: '#telemetry', x: 55 },
  { ch: '9', photo: 'villa', id: '16392397668774515035', label: 'Commission', href: '#commission', x: 68 },
] as const;
