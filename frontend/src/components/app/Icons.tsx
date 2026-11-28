/* 1.6px stroke line icons, 20px grid, currentColor. Drawn for Turbo, no icon lib. */
type P = { size?: number; className?: string };

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: "0 0 20 20",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
});

export const IconGrid = ({ size = 18, className }: P) => (
  <svg {...base(size)} className={className}>
    <rect x="3" y="3" width="5.5" height="5.5" rx="1.6" />
    <rect x="11.5" y="3" width="5.5" height="5.5" rx="1.6" />
    <rect x="3" y="11.5" width="5.5" height="5.5" rx="1.6" />
    <rect x="11.5" y="11.5" width="5.5" height="5.5" rx="1.6" />
  </svg>
);

export const IconRocket = ({ size = 18, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M11.8 3.2c2.4-.6 4.4-.4 5 .1.5.6.7 2.6.1 5-.7 2.6-3.1 5-5.6 6.4l-3-3-3-3c1.4-2.5 3.8-4.9 6.5-5.5Z" />
    <circle cx="12.6" cy="7.4" r="1.4" />
    <path d="M5.3 8.7 3 9.4l2.4 2.4M11.3 14.7l-.7 2.3-2.4-2.4M5.6 16.6c-1 .4-2.1.5-2.3.3-.2-.2-.1-1.3.3-2.3.4-1 1.4-1.4 2.1-.7.7.7.3 1.7-.1 2.7Z" />
  </svg>
);

export const IconPulse = ({ size = 18, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M2.5 10h3l2-5 3.5 10 2-5h4.5" />
  </svg>
);

export const IconDatabase = ({ size = 18, className }: P) => (
  <svg {...base(size)} className={className}>
    <ellipse cx="10" cy="4.8" rx="6" ry="2.3" />
    <path d="M4 4.8v10.4c0 1.3 2.7 2.3 6 2.3s6-1 6-2.3V4.8M4 10c0 1.3 2.7 2.3 6 2.3s6-1 6-2.3" />
  </svg>
);

export const IconVault = ({ size = 18, className }: P) => (
  <svg {...base(size)} className={className}>
    <rect x="2.8" y="4" width="14.4" height="12" rx="2.4" />
    <circle cx="10" cy="10" r="2.6" />
    <path d="M10 7.4V6.2M12.6 10h1.2" />
  </svg>
);

export const IconSettings = ({ size = 18, className }: P) => (
  <svg {...base(size)} className={className}>
    <circle cx="10" cy="10" r="2.4" />
    <path d="M10 2.8v1.8M10 15.4v1.8M17.2 10h-1.8M4.6 10H2.8M15.1 4.9l-1.3 1.3M6.2 13.8l-1.3 1.3M15.1 15.1l-1.3-1.3M6.2 6.2 4.9 4.9" />
  </svg>
);

export const IconSearch = ({ size = 16, className }: P) => (
  <svg {...base(size)} className={className}>
    <circle cx="9" cy="9" r="5.2" />
    <path d="m13 13 3.6 3.6" />
  </svg>
);

export const IconBell = ({ size = 18, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M5 13.6V9a5 5 0 0 1 10 0v4.6l1.4 1.6H3.6L5 13.6ZM8.2 17.2a2 2 0 0 0 3.6 0" />
  </svg>
);

export const IconArrowUpRight = ({ size = 16, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M6.5 13.5 13.5 6.5M7.5 6.5h6v6" />
  </svg>
);

export const IconPlus = ({ size = 16, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="M10 4.5v11M4.5 10h11" />
  </svg>
);

export const IconCheck = ({ size = 14, className }: P) => (
  <svg {...base(size)} className={className}>
    <path d="m4.5 10.5 3.5 3.5 7.5-8" />
  </svg>
);
