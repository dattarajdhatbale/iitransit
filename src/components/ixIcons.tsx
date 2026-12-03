// ─────────────────────────────────────────────────────────────────────────────
// src/components/ixIcons.tsx
//
// The redesign's icons: one stroke style, sized in px, coloured by `currentColor`.
// Decorative by default (aria-hidden); the button or link around an icon carries the label.
// ─────────────────────────────────────────────────────────────────────────────

import type { ReactNode } from "react";

type Props = { size?: number; strokeWidth?: number };

function Svg({ size = 18, strokeWidth = 2, children }: Props & { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export const ArrowIcon = ({ size = 15, strokeWidth = 2.6 }: Props) => (
  <Svg size={size} strokeWidth={strokeWidth}><path d="M5 12h14M13 6l6 6-6 6" /></Svg>
);
export const BackIcon = ({ size = 18 }: Props) => (
  <Svg size={size} strokeWidth={2.2}><path d="M19 12H5M11 6l-6 6 6 6" /></Svg>
);
export const PhoneIcon = ({ size = 15 }: Props) => (
  <Svg size={size}>
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />
  </Svg>
);
export const WhatsAppIcon = ({ size = 16 }: Props) => (
  <Svg size={size}>
    <path d="M3 21l1.7-5A9 9 0 1 1 8 19.3z" />
    <path d="M9 10c.5 1.8 2.2 3.5 4 4l1.2-1.2 2.3 1v1.7c-3.6.5-8-3.9-7.5-7.5h1.7l1 2.3z" />
  </Svg>
);
export const ShareIcon = ({ size = 17 }: Props) => (
  <Svg size={size}>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
  </Svg>
);
export const EyeIcon = ({ size = 15 }: Props) => (
  <Svg size={size}>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </Svg>
);
export const CloseIcon = ({ size = 14 }: Props) => (
  <Svg size={size} strokeWidth={2.4}><path d="M6 6l12 12M18 6 6 18" /></Svg>
);
export const MinusIcon = ({ size = 16 }: Props) => (
  <Svg size={size} strokeWidth={2.4}><path d="M5 12h14" /></Svg>
);
export const PlusIcon = ({ size = 16 }: Props) => (
  <Svg size={size} strokeWidth={2.4}><path d="M12 5v14M5 12h14" /></Svg>
);
export const SearchIcon = ({ size = 18 }: Props) => (
  <Svg size={size} strokeWidth={2.4}><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></Svg>
);
export const BellIcon = ({ size = 18 }: Props) => (
  <Svg size={size}>
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
    <path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" />
  </Svg>
);
export const RefreshIcon = ({ size = 16 }: Props) => (
  <Svg size={size}><path d="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5" /></Svg>
);
export const TrashIcon = ({ size = 18 }: Props) => (
  <Svg size={size}>
    <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6" />
  </Svg>
);
export const CheckIcon = ({ size = 20 }: Props) => (
  <Svg size={size} strokeWidth={2.6}><path d="M20 6 9 17l-5-5" /></Svg>
);
export const SunIcon = ({ size = 17 }: Props) => (
  <Svg size={size}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </Svg>
);
export const MoonIcon = ({ size = 16 }: Props) => (
  <Svg size={size}><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></Svg>
);
export const TrainIcon = ({ size = 18 }: Props) => (
  <Svg size={size}><rect x="5" y="3" width="14" height="14" rx="3" /><path d="M5 10h14M8 21l2-4M16 21l-2-4" /></Svg>
);
export const PlaneIcon = ({ size = 18 }: Props) => (
  <Svg size={size}>
    <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
  </Svg>
);
export const BusIcon = ({ size = 18 }: Props) => (
  <Svg size={size}><rect x="4" y="3" width="16" height="15" rx="3" /><path d="M4 11h16M12 3v8M8 21v-3M16 21v-3" /></Svg>
);
export const AnyHubIcon = ({ size = 18 }: Props) => (
  <Svg size={size}>
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
  </Svg>
);
export const CalendarIcon = ({ size = 17 }: Props) => (
  <Svg size={size}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></Svg>
);
export const ClockIcon = ({ size = 17 }: Props) => (
  <Svg size={size}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Svg>
);
export const SwapIcon = ({ size = 15 }: Props) => (
  <Svg size={size} strokeWidth={2.2}><path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" /></Svg>
);
export const ChevronDownIcon = ({ size = 18 }: Props) => (
  <Svg size={size} strokeWidth={2.2}><path d="m6 9 6 6 6-6" /></Svg>
);
export const ChevronLeftIcon = ({ size = 16 }: Props) => (
  <Svg size={size} strokeWidth={2.2}><path d="m15 18-6-6 6-6" /></Svg>
);
export const ChevronRightIcon = ({ size = 16 }: Props) => (
  <Svg size={size} strokeWidth={2.2}><path d="m9 18 6-6-6-6" /></Svg>
);
export const SignInIcon = ({ size = 18 }: Props) => (
  <Svg size={size}><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" /></Svg>
);
export const SignOutIcon = ({ size = 15 }: Props) => (
  <Svg size={size}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></Svg>
);
export const InstallIcon = ({ size = 18 }: Props) => (
  <Svg size={size} strokeWidth={2.2}><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></Svg>
);
export const FeedbackIcon = ({ size = 15 }: Props) => (
  <Svg size={size}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></Svg>
);
export const LinkedInIcon = ({ size = 15 }: Props) => (
  <Svg size={size}>
    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
    <rect x="2" y="9" width="4" height="12" />
    <circle cx="4" cy="4" r="2" />
  </Svg>
);
