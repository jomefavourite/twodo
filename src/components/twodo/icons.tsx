import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 24, strokeWidth = 2.4, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const LockIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4" y="10.5" width="16" height="10.5" rx="3" />
    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
  </Svg>
);

export const BigLockIcon = (p: IconProps) => (
  <Svg size={60} strokeWidth={2.2} {...p}>
    <rect x="4" y="10.5" width="16" height="10.5" rx="3" fill="#fff" />
    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    <circle cx="12" cy="15.3" r="1.4" fill="currentColor" />
    <path d="M12 16.7v1.6" />
  </Svg>
);

export const KeyIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="15" r="4" />
    <path d="M10.8 12.2 20 3" />
    <path d="m17 6 3 3" />
    <path d="m14.5 8.5 2 2" />
  </Svg>
);

export const SparkIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3v3" /><path d="M12 18v3" /><path d="M3 12h3" /><path d="M18 12h3" />
    <path d="m5.6 5.6 2.1 2.1" /><path d="m16.3 16.3 2.1 2.1" />
    <path d="m5.6 18.4 2.1-2.1" /><path d="m16.3 7.7 2.1-2.1" />
  </Svg>
);

export const CopyIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="9" y="9" width="12" height="12" rx="3" />
    <path d="M5 15V6a3 3 0 0 1 3-3h9" />
  </Svg>
);

export const BackIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M15 18 9 12l6-6" />
  </Svg>
);

export const PlusIcon = (p: IconProps) => (
  <Svg strokeWidth={3} {...p}>
    <path d="M12 5v14" /><path d="M5 12h14" />
  </Svg>
);

export const CloseIcon = (p: IconProps) => (
  <Svg size={18} strokeWidth={2.6} {...p}>
    <path d="M6 6l12 12" /><path d="M18 6 6 18" />
  </Svg>
);

/** Two people: a joint to-do, for both of you. */
export const PeopleIcon = (p: IconProps) => (
  <Svg size={18} {...p}>
    <circle cx="9" cy="8" r="3.2" /><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" />
    <circle cx="16.5" cy="9" r="2.6" /><path d="M16 14.2c2.4-.1 4.1 1.5 4.6 4.3" />
  </Svg>
);

/** Six dots: the handle you drag a row by. */
export const GripIcon = (p: IconProps) => (
  <Svg size={18} strokeWidth={3.2} {...p}>
    <path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" />
  </Svg>
);

export const NoteIcon = (p: IconProps) => (
  <Svg size={20} {...p}>
    <path d="M4 5h16v11H9l-5 4Z" /><path d="M8 9h8" /><path d="M8 12.5h5" />
  </Svg>
);

export const UndoIcon = (p: IconProps) => (
  <Svg size={20} {...p}>
    <path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </Svg>
);

export const PencilIcon = (p: IconProps) => (
  <Svg size={18} {...p}>
    <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" /><path d="m13.5 6.5 4 4" />
  </Svg>
);

export const RepeatIcon = (p: IconProps) => (
  <Svg size={18} {...p}>
    <path d="M17 2.5 20.5 6 17 9.5" /><path d="M3.5 11.5V10a4 4 0 0 1 4-4h13" />
    <path d="M7 21.5 3.5 18 7 14.5" /><path d="M20.5 12.5V14a4 4 0 0 1-4 4h-13" />
  </Svg>
);

export const ClockIcon = (p: IconProps) => (
  <Svg size={18} {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5V12l3 2" />
  </Svg>
);

export const CalendarIcon = (p: IconProps) => (
  <Svg size={18} {...p}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </Svg>
);

export const CameraIcon = (p: IconProps) => (
  <Svg size={18} {...p}>
    <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.8l1.4-2h4.6l1.4 2h1.8A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5Z" />
    <circle cx="12" cy="12.5" r="3.5" />
  </Svg>
);

export const TrashIcon = (p: IconProps) => (
  <Svg size={20} {...p}>
    <path d="M4 7h16" /><path d="M10 11v6" /><path d="M14 11v6" />
    <path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" /><path d="M9 7V4h6v3" />
  </Svg>
);

export const CheckIcon = (p: IconProps) => (
  <Svg strokeWidth={3.4} {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Svg>
);

export const StarIcon = (p: IconProps) => (
  <Svg size={30} strokeWidth={2} {...p}>
    <path d="m12 2.8 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 16.8l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z" fill="#FFC233" />
  </Svg>
);

export const ArchiveIcon = (p: IconProps) => (
  <Svg size={32} strokeWidth={2.2} {...p}>
    <rect x="3" y="4" width="18" height="5" rx="1.5" fill="#fff" />
    <path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9" />
    <path d="M10 13h4" />
  </Svg>
);

export const ImageIcon = (p: IconProps) => (
  <Svg size={34} strokeWidth={2.2} {...p}>
    <rect x="3" y="3" width="18" height="18" rx="4" fill="#fff" />
    <circle cx="9" cy="9" r="2" />
    <path d="m21 15-4.5-4.5L6 21" />
  </Svg>
);

export const FlameIcon = ({ size = 58, stroke = "#1B1A2E", strokeWidth = 1.8, ...p }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeLinejoin="round" aria-hidden="true" {...p}>
    <path d="M12 2.5c.6 3.2 4.8 5.6 4.8 10.6a4.8 4.8 0 0 1-9.6 0c0-2.3 1.2-3.7 2.2-4.8.2 1.6 1 2.7 2 3.1C11 8.6 11.3 5.2 12 2.5Z" fill="#FF6A3D" />
    <path d="M12 21a2.6 2.6 0 0 1-2.6-2.6c0-1.6 1.4-2.4 2.6-4 1.2 1.6 2.6 2.4 2.6 4A2.6 2.6 0 0 1 12 21Z" fill="#FFC233" />
  </svg>
);

export const ChevronIcon = ({ dir = "right", ...p }: IconProps & { dir?: "left" | "right" }) => (
  <Svg {...p}>
    <path d={dir === "left" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
  </Svg>
);

export const TargetIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="4.5" />
    <circle cx="12" cy="12" r="1" fill="currentColor" />
  </Svg>
);

export const TrophyIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 4h8v5a4 4 0 0 1-8 0V4z" />
    <path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" />
    <path d="M12 13v4M8.5 20h7M10 17h4v3h-4z" />
  </Svg>
);

/** Two lines over a check sinking down: "done ones last". */
export const SinkDoneIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 6h11M4 11h11M4 17l2.5 2.5L11 15" />
    <path d="M18.5 5v14M15.5 16l3 3 3-3" />
  </Svg>
);

export const ArrowUpIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </Svg>
);

export const SendIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 12h12M12 6l6 6-6 6" />
  </Svg>
);

/** A phone with an arrow coming down onto it: put the app on your home screen. */
export const InstallIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
    <path d="M12 7v7M9 11l3 3 3-3" />
  </Svg>
);

/** The share button on an iPhone: a box with an arrow going up out of it. */
export const ShareIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3v12M8 7l4-4 4 4" />
    <path d="M7 10H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1" />
  </Svg>
);
