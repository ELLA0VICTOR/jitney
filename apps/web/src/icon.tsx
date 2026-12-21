const artwork = {
  arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
  left: <><path d="M19 12H5M11 6l-6 6 6 6"/></>,
  up: <><path d="M7 17 17 7M8 7h9v9"/></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/></>,
  check: <><path d="m5 12.5 4.5 4.5L19 7.5"/></>,
  x: <><path d="M7 7l10 10M17 7 7 17"/></>,
  lock: <><rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></>,
  spark: <><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></>,
  plus: <><path d="M12 5v14M5 12h14"/></>,
  minus: <><path d="M5 12h14"/></>,
  down: <><path d="m6 9 6 6 6-6"/></>,
  seat: <><path d="M7 4.5h5a2 2 0 0 1 2 2V13H7z"/><path d="M5 13h12.5a1.5 1.5 0 0 1 1.5 1.5V17H5zM7 17v3M17 17v3"/></>,
  clock: <><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></>,
  back: <><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></>,
  wallet: <><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3"/><rect x="4" y="8" width="16" height="11" rx="2.5"/><path d="M16 13.5h.01"/></>,
  reset: <><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/></>,
  logo: <><rect x="2.5" y="6.5" width="27" height="19" rx="5" fill="none" stroke="currentColor" strokeWidth="2"/><path d="M23.5 7v18" stroke="currentColor" strokeWidth="2"/><rect x="6.5" y="10" width="5" height="4.6" rx="1.3" fill="currentColor"/><rect x="14" y="10" width="5" height="4.6" rx="1.3" fill="currentColor"/><rect x="6.5" y="17.4" width="5" height="4.6" rx="1.3" fill="currentColor"/><rect x="14" y="17.4" width="5" height="4.6" rx="1.3" fill="#F5C400"/></>,
  gh: <><path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/></>,
  flag: <><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></>,
  shield: <><path d="M12 3 5 6v5.5c0 4.3 3 7.7 7 9.5 4-1.8 7-5.2 7-9.5V6z"/><path d="m9 12 2 2 4-4"/></>,
  right: <><path d="m9 6 6 6-6 6"/></>,
  grid: <><rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/></>,
  newtrip: <><circle cx="12" cy="12" r="8.5"/><path d="M12 8v8M8 12h8"/></>,
  receipt: <><path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></>,
  info: <><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/></>,
  users: <><circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.5a3.2 3.2 0 0 1 0 6.2M17.5 14a5.5 5.5 0 0 1 3 5"/></>,
  list: <><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/></>,
  activity: <><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8.5"/></>,
  drop: <><path d="M12 3.5c3 4 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2.5-6 5.5-10z"/></>,
};

export type IconName = keyof typeof artwork;

export function Icon({ name, className = "", size }: { name: IconName; className?: string; size?: number }) {
  return <svg aria-hidden="true" className={`ico ${className}`} viewBox={name === "logo" ? "0 0 32 32" : "0 0 24 24"}
    style={size ? { width: size, height: size } : undefined}>
    {artwork[name]}
  </svg>;
}
