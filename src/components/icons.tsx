export type IconProps = { className?: string };

const svgBase = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

const tint = { fill: "currentColor", stroke: "none", opacity: 0.18 } as const;

export function BusIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" {...svgBase} className={className} aria-hidden="true">
      <rect x="11" y="15" width="26" height="11" rx="2" {...tint} />
      <rect x="8" y="9" width="32" height="26" rx="6" />
      <path d="M8 26h32M8 15h32M15 35v4M33 35v4" />
      <circle cx="15.5" cy="30.5" r="1.6" />
      <circle cx="32.5" cy="30.5" r="1.6" />
    </svg>
  );
}

export function HotelIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" {...svgBase} className={className} aria-hidden="true">
      <rect x="13" y="12" width="14" height="27" {...tint} />
      <path d="M10 39V11a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v28M28 21h8a2 2 0 0 1 2 2v16M6 39h36M16 16h2M21 16h2M16 22h2M21 22h2M16 28h2M21 28h2M32 27h2M32 33h2M17 39v-5h4v5" />
    </svg>
  );
}

export function PlaneIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" {...svgBase} className={className} aria-hidden="true">
      <path d="M6 28l10-3 5 3-9 3z" {...tint} />
      <path d="M41 9c-2.5-1.4-5.6-.4-8 1.7l-6.3 5.6L12 13l-3.5 3 12 6-6.5 6.3-5.5-1-2.5 2.5 7.5 3.7 3.7 7.5 2.5-2.5-1-5.5L25 26.5l6 12 3-3.5-3.3-14.7 5.6-6.3C38.4 11.6 42 9.6 41 9z" />
    </svg>
  );
}

export function TrainIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" {...svgBase} className={className} aria-hidden="true">
      <rect x="14" y="13" width="20" height="10" rx="2" {...tint} />
      <rect x="11" y="8" width="26" height="26" rx="6" />
      <path d="M11 23h26M17 34l-4 6M31 34l4 6M15 40h18M20 8V5h8v3" />
      <circle cx="17.5" cy="28.5" r="1.6" />
      <circle cx="30.5" cy="28.5" r="1.6" />
    </svg>
  );
}

export function TourIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" {...svgBase} className={className} aria-hidden="true">
      <path d="M6 38l10-16 10 16z" {...tint} />
      <path d="M6 38l10-16 10 16M20.5 29.2L30 13l12 25M4 38h40" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function GiftIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" {...svgBase} className={className} aria-hidden="true">
      <path d="M20 12v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" />
    </svg>
  );
}

export function BookIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" {...svgBase} className={className} aria-hidden="true">
      <path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z" />
    </svg>
  );
}

export function HeadsetIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" {...svgBase} className={className} aria-hidden="true">
      <path d="M3 14v-2a9 9 0 0 1 18 0v2" />
      <path d="M21 15.5a2.5 2.5 0 0 1-2.5 2.5H18v-6h.5A2.5 2.5 0 0 1 21 14.5zM3 15.5A2.5 2.5 0 0 0 5.5 18H6v-6h-.5A2.5 2.5 0 0 0 3 14.5z" />
      <path d="M12 21h3a3 3 0 0 0 3-3" />
    </svg>
  );
}

export function UserIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" {...svgBase} className={className} aria-hidden="true">
      <circle cx="12" cy="8" r="3.6" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </svg>
  );
}

export function MapPinIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" {...svgBase} className={className} aria-hidden="true">
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

export function CalendarIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" {...svgBase} className={className} aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M8 3v4M16 3v4M3 11h18" />
    </svg>
  );
}

export function ChevronDownIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" {...svgBase} className={className} aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function BoltIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M13 2 4.5 13.5H11l-1 8.5 8.5-11.5H12z" />
    </svg>
  );
}

export function LockIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5zm3 8H9V7a3 3 0 0 1 6 0z" />
    </svg>
  );
}

export function ArrowRightIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" {...svgBase} className={className} aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export function SwapIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" {...svgBase} className={className} aria-hidden="true">
      <path d="M4 8h13l-3-3M20 16H7l3 3" />
    </svg>
  );
}

export function SearchIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" {...svgBase} className={className} aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

export function MenuIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" {...svgBase} className={className} aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

export function InstagramIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2zm-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6zm9.65 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
    </svg>
  );
}

export function XIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.47 6.18c.6-.05 1.38-.38 1.84-.61l.44-.24c-.26.7-.61 1.24-1.16 1.66-.12.09-.24.22-.4.27.78 0 1.42-.34 2.04-.53a5.63 5.63 0 0 1-1.22 1.39l-.56.43c.01.82-.01 1.59-.17 2.27-.9 3.97-3.27 6.67-7.03 7.82-1.35.41-3.53.58-5.08.2-.77-.18-1.46-.4-2.11-.68a8.3 8.3 0 0 1-1.02-.51l-.31-.19c.35.01.76.1 1.15.04.35-.05.7-.04 1.02-.11.82-.17 1.54-.4 2.16-.76.3-.18.76-.38.97-.63a3.08 3.08 0 0 1-1.07-.19c-1.16-.4-1.83-1.14-2.27-2.26.35.04 1.36.13 1.6-.07-.44-.02-.87-.27-1.17-.46-.94-.58-1.7-1.54-1.69-3.03l.37.17c.23.1.47.15.75.2.12.03.35.1.49.05-.2-.21-.49-.35-.68-.57-.6-.73-1.16-1.86-.8-3.2.09-.34.23-.65.38-.92.09.15.24.26.34.38.31.37.68.71 1.07 1 .131 1.01 2.49 1.63 4.39 2.09a7 7 0 0 0 1.61.2c-.16-.46-.11-1.21.02-1.65.32-1.13 1.01-1.94 2.03-2.37a4.4 4.4 0 0 1 .8-.24l.44-.06c1.39-.02 2.13.48 2.84 1.11z" />
    </svg>
  );
}

export function FacebookIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm13 2h-2.5A3.5 3.5 0 0 0 12 8.5V11H10v3h2v7h3v-7h3v-3h-3V9a1 1 0 0 1 1-1h2V5z" />
    </svg>
  );
}

export function BusHeroArt({ className }: IconProps) {
  return (
    <svg viewBox="0 0 320 320" xmlns="http://www.w3.org/2000/svg" focusable="false" className={className} aria-hidden="true">
      <defs>
        <linearGradient x1="0" y1="0" x2="0" y2="1" id="bhdSky">
          <stop offset="0" stopColor="#2b1f5c" />
          <stop offset="0.55" stopColor="#b8306b" />
          <stop offset="1" stopColor="#f6a35a" />
        </linearGradient>
        <linearGradient x1="0" y1="0" x2="0" y2="1" id="bhdBus">
          <stop offset="0" stopColor="#e2407f" />
          <stop offset="1" stopColor="#cf2264" />
        </linearGradient>
        <clipPath id="bhdClip">
          <circle cx="160" cy="160" r="160" />
        </clipPath>
      </defs>
      <g clipPath="url(#bhdClip)">
        <rect width="320" height="320" fill="url(#bhdSky)" />
        <circle cx="222" cy="104" r="38" fill="#ffd166" opacity="0.95" />
        <path d="M0 160 C60 136 110 142 160 152 S260 182 320 158 V320 H0 Z" fill="#5a2a66" opacity="0.9" />
        <path d="M0 180 C70 164 140 170 200 182 S290 196 320 186 V320 H0 Z" fill="#3b1d4f" />
        <rect y="212" width="320" height="108" fill="#1f1733" />
        <path d="M0 246 H320" stroke="#f8e8a0" strokeWidth="3" strokeDasharray="22 16" opacity="0.8" />
        <g transform="translate(58 146)">
          <rect x="0" y="0" width="212" height="74" rx="14" fill="url(#bhdBus)" />
          <rect x="0" y="52" width="212" height="22" rx="8" fill="#a9174f" />
          <rect x="14" y="12" width="40" height="28" rx="5" fill="#e9f2ff" />
          <rect x="62" y="12" width="40" height="28" rx="5" fill="#e9f2ff" />
          <rect x="110" y="12" width="40" height="28" rx="5" fill="#e9f2ff" />
          <rect x="158" y="12" width="42" height="28" rx="5" fill="#e9f2ff" />
          <rect x="178" y="46" width="22" height="6" rx="3" fill="#ffd166" />
          <rect x="12" y="46" width="22" height="6" rx="3" fill="#ffd166" />
          <circle cx="46" cy="76" r="15" fill="#1f1733" />
          <circle cx="46" cy="76" r="6" fill="#cbd5e1" />
          <circle cx="170" cy="76" r="15" fill="#1f1733" />
          <circle cx="170" cy="76" r="6" fill="#cbd5e1" />
        </g>
      </g>
      <circle cx="160" cy="160" r="156" fill="none" stroke="#f0b429" strokeWidth="5" opacity="0.85" />
    </svg>
  );
}
