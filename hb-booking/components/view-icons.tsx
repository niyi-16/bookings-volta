// Icons for switching between list and table views. Decorative (aria-hidden); the link carries the label.
type P = { size?: number };

function Svg({ size = 20, children }: P & { children: React.ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

/** Stacked cards. */
export const ListViewIcon = (p: P) => (
  <Svg {...p}><rect x="3" y="4" width="18" height="6" rx="1.5" /><rect x="3" y="14" width="18" height="6" rx="1.5" /></Svg>
);

/** A grid of rows and columns. */
export const TableViewIcon = (p: P) => (
  <Svg {...p}><rect x="3" y="4" width="18" height="16" rx="1.5" /><path d="M3 10h18M3 15h18M9 4v16" /></Svg>
);
