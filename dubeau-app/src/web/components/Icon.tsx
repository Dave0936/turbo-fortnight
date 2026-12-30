// Thin line icons, 24px. Same names and props as Doggywood's filled set, so every
// screen picks them up unchanged. The second group is new for Du Beau.
const paths = {
  home: "M4 11l8-7 8 7v9h-5.5v-6h-5v6H4z",
  calendar: "M4 6.5h16v13.5H4zM4 10.5h16M8.5 3.5v5M15.5 3.5v5",
  paw: "M12 19.5c-3 0-4.8-1.2-4.8-3 0-2.2 2.6-4.5 4.8-4.5s4.8 2.3 4.8 4.5c0 1.8-1.8 3-4.8 3zM5 12.2a1.5 1.9 0 1 0 0-3.8 1.5 1.9 0 0 0 0 3.8zM19 12.2a1.5 1.9 0 1 0 0-3.8 1.5 1.9 0 0 0 0 3.8zM9.2 8.3a1.5 2 0 1 0 0-4 1.5 2 0 0 0 0 4zM14.8 8.3a1.5 2 0 1 0 0-4 1.5 2 0 0 0 0 4z",
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.6-4 3.7-6 7.5-6s6.9 2 7.5 6",
  search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.3 15.3L20.5 20.5",
  tune: "M4 7h9M17 7h3M15 4.8v4.4M4 17h3M11 17h9M9 14.8v4.4",
  "arrow-forward": "M4 12h15M13.5 6.5L19 12l-5.5 5.5",
  "arrow-back": "M20 12H5M10.5 6.5L5 12l5.5 5.5",
  "north-east": "M6.5 17.5l11-11M9 6.5h8.5V15",
  check: "M4.5 12.5l5 5 10-11",
  plus: "M12 5v14M5 12h14",
  info: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 11v5.5M12 7.5v.6",
  location: "M12 21s6.5-6.3 6.5-11.3a6.5 6.5 0 0 0-13 0C5.5 14.7 12 21 12 21zM12 12a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z",
  phone: "M6 3.5h3.2l1.6 4.4-2.2 1.6a12 12 0 0 0 5.9 5.9l1.6-2.2 4.4 1.6V18a2.5 2.5 0 0 1-2.7 2.5A16 16 0 0 1 3.5 6.2 2.5 2.5 0 0 1 6 3.5z",
  "chevron-down": "M6 9.5l6 6 6-6",
  chat: "M4 5h16v11.5H9.5L5.5 20v-3.5H4z",
  close: "M5.5 5.5l13 13M18.5 5.5l-13 13",
  share: "M12 15V3.5M8 7l4-3.5L16 7M7.5 10.5H5v10h14v-10h-2.5",
  "add-box": "M4 4h16v16H4zM12 8v8M8 12h8",
  "more-vert": "M12 5.5v.6M12 11.7v.6M12 17.9v.6",
  refresh: "M19.5 12a7.5 7.5 0 1 1-2.2-5.3L19.5 9M19.5 4v5h-5",

  alert: "M12 4L2.8 20h18.4zM12 10v4.5M12 17v.6",
  card: "M3 6h18v12.5H3zM3 10h18M6.5 15h4",
  clock: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 7.5V12l3 2",
  cup: "M5 8.5h12v5.5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 10h1.5a2.3 2.3 0 0 1 0 4.6H17M8.5 3.5v2M12.5 3.5v2",
  drop: "M12 3.5s6 6.6 6 10.8a6 6 0 0 1-12 0C6 10.1 12 3.5 12 3.5z",
  eye: "M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12zM12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z",
  lock: "M5.5 11h13v9.5h-13zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  scissors: "M7 9.5a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4zM7 19.9a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4zM9.2 8.5L20 18M9.2 15.5L20 6",
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 24, label }: { name: IconName; size?: number; label?: string }) {
  return (
    <svg data-line="" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden={label ? undefined : true} role={label ? "img" : undefined} aria-label={label}>
      <path d={paths[name]} />
    </svg>
  );
}
