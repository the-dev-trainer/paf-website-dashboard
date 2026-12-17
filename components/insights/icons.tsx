/** Line icons for PAF Insights: 20px grid, 1.6 stroke, rounded joins. */

type P = { className?: string };

function Svg({ className = "h-[18px] w-[18px]", children }: P & { children: React.ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export const IconOverview = (p: P) => (
  <Svg {...p}>
    <rect x="3" y="3" width="6" height="8" rx="1.5" />
    <rect x="11" y="3" width="6" height="5" rx="1.5" />
    <rect x="11" y="10" width="6" height="7" rx="1.5" />
    <rect x="3" y="13" width="6" height="4" rx="1.5" />
  </Svg>
);
export const IconClients = (p: P) => (
  <Svg {...p}>
    <circle cx="8" cy="7" r="3" />
    <path d="M2.5 16.5c.7-2.8 2.8-4.5 5.5-4.5s4.8 1.7 5.5 4.5" />
    <path d="M13.5 4.3a2.8 2.8 0 0 1 0 5.4M15.5 12.4c1 .7 1.7 2 2 4.1" />
  </Svg>
);
export const IconCalendar = (p: P) => (
  <Svg {...p}>
    <rect x="3" y="4.5" width="14" height="12.5" rx="2" />
    <path d="M3 8.5h14M7 2.75v3.5M13 2.75v3.5" />
  </Svg>
);
export const IconBell = (p: P) => (
  <Svg {...p}>
    <path d="M5 8.5a5 5 0 0 1 10 0c0 3.5 1.5 5 1.5 5h-13S5 12 5 8.5Z" />
    <path d="M8.3 16.5a1.9 1.9 0 0 0 3.4 0" />
  </Svg>
);
export const IconSettings = (p: P) => (
  <Svg {...p}>
    <circle cx="10" cy="10" r="2.5" />
    <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" />
  </Svg>
);
export const IconSearch = (p: P) => (
  <Svg {...p}>
    <circle cx="9" cy="9" r="5.5" />
    <path d="m13.2 13.2 3.8 3.8" />
  </Svg>
);
export const IconPlus = (p: P) => (
  <Svg {...p}>
    <path d="M10 4.5v11M4.5 10h11" />
  </Svg>
);
export const IconCheck = (p: P) => (
  <Svg {...p}>
    <path d="m4.5 10.5 3.5 3.5 7.5-8" />
  </Svg>
);
export const IconChevronRight = (p: P) => (
  <Svg {...p}>
    <path d="m8 5 5 5-5 5" />
  </Svg>
);
export const IconChevronDown = (p: P) => (
  <Svg {...p}>
    <path d="m5 8 5 5 5-5" />
  </Svg>
);
export const IconArrowLeft = (p: P) => (
  <Svg {...p}>
    <path d="M16 10H4M9 5l-5 5 5 5" />
  </Svg>
);
export const IconLogout = (p: P) => (
  <Svg {...p}>
    <path d="M8 17H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3" />
    <path d="M13 14l4-4-4-4M17 10H8" />
  </Svg>
);
export const IconUser = (p: P) => (
  <Svg {...p}>
    <circle cx="10" cy="7" r="3.25" />
    <path d="M3.75 17c.75-3 3.2-5 6.25-5s5.5 2 6.25 5" />
  </Svg>
);
export const IconEdit = (p: P) => (
  <Svg {...p}>
    <path d="M12.5 4.5 15.5 7.5M4 16l.8-3.5L13 4.3a1.5 1.5 0 0 1 2.1 0l.6.6a1.5 1.5 0 0 1 0 2.1L7.5 15.2 4 16Z" />
  </Svg>
);
export const IconUndo = (p: P) => (
  <Svg {...p}>
    <path d="M7.5 7.5H13a4 4 0 0 1 0 8H8" />
    <path d="M10 4.5 7 7.5l3 3" />
  </Svg>
);
export const IconPhone = (p: P) => (
  <Svg {...p}>
    <path d="M5 3h2.5l1.3 3.4-1.7 1.1a9 9 0 0 0 5.4 5.4l1.1-1.7L17 12.5V15a2 2 0 0 1-2 2A12 12 0 0 1 3 5a2 2 0 0 1 2-2Z" />
  </Svg>
);
export const IconMail = (p: P) => (
  <Svg {...p}>
    <rect x="2.75" y="4.5" width="14.5" height="11" rx="2" />
    <path d="m3.5 5.5 6.5 5 6.5-5" />
  </Svg>
);
export const IconMenu = (p: P) => (
  <Svg {...p}>
    <path d="M3.5 6h13M3.5 10h13M3.5 14h13" />
  </Svg>
);
export const IconClose = (p: P) => (
  <Svg {...p}>
    <path d="m5 5 10 10M15 5 5 15" />
  </Svg>
);
export const IconCollapse = (p: P) => (
  <Svg {...p}>
    <rect x="3" y="3.5" width="14" height="13" rx="2" />
    <path d="M8 3.5v13M13.5 8 11.5 10l2 2" />
  </Svg>
);
export const IconExternal = (p: P) => (
  <Svg {...p}>
    <path d="M11 3.5h5.5V9M16.5 3.5 9 11M14 12.5v2.5A1.5 1.5 0 0 1 12.5 16.5h-8A1.5 1.5 0 0 1 3 15V7a1.5 1.5 0 0 1 1.5-1.5H7" />
  </Svg>
);
export const IconAlert = (p: P) => (
  <Svg {...p}>
    <path d="M10 3 2.5 16.5h15L10 3Z" />
    <path d="M10 8.5v3.5M10 14.25v.25" />
  </Svg>
);
export const IconActivity = (p: P) => (
  <Svg {...p}>
    <path d="M2.5 10h3l2-5 5 10 2-5h3" />
  </Svg>
);
export const IconSessions = (p: P) => (
  <Svg {...p}>
    <path d="M3 10h1.5M15.5 10H17M6 6.5v7M14 6.5v7M8.5 10h3" />
    <path d="M4.5 7.75v4.5M15.5 7.75v4.5" />
  </Svg>
);
export const IconVideo = (p: P) => (
  <Svg {...p}>
    <rect x="2.5" y="4.5" width="15" height="11" rx="2" />
    <path d="m8.5 7.75 4 2.25-4 2.25v-4.5Z" />
  </Svg>
);
export const IconBook = (p: P) => (
  <Svg {...p}>
    <path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H16v12H5.5A1.5 1.5 0 0 0 4 16.5v-12Z" />
    <path d="M4 16.5A1.5 1.5 0 0 0 5.5 18H16v-3" />
    <path d="M7.5 6.5h5" />
  </Svg>
);
export const IconDownload = (p: P) => (
  <Svg {...p}>
    <path d="M10 3.5v9m0 0-3.5-3.5M10 12.5l3.5-3.5M4 16.5h12" />
  </Svg>
);
export const IconWallet = (p: P) => (
  <Svg {...p}>
    <rect x="2.5" y="5" width="15" height="11" rx="2" />
    <path d="M2.5 8.5h15M13 12.5h1.5" />
  </Svg>
);
export const IconGift = (p: P) => (
  <Svg {...p}>
    <path d="M3 8h14v3H3zM4.5 11v6h11v-6M10 8v9" />
    <path d="M10 8C8 8 6 7 6 5.25S8.5 3 10 8c1.500-5 4-4.500 4-2.750S12 8 10 8Z" />
  </Svg>
);
