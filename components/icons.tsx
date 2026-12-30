/** Drawn for this app on a 16px grid with square ends. */
const Svg = ({ children, size = 16 }: { children: React.ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">{children}</svg>
);
export const Mark = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
    <path d="M1 1h18v5H1z" fill="var(--blue)" /><path d="M5 8h14v4H5z" fill="var(--blue)" opacity=".55" /><path d="M9 14h10v5H9z" fill="var(--blue)" opacity=".25" />
  </svg>
);
export const SearchIcon = () => <Svg><path d="M2 2h8v8H2zM10 10l4.5 4.5" /></Svg>;
export const ReplyIcon = () => <Svg size={14}><path d="M2 2.5h12v8H7L3.5 14v-3.5H2z" /></Svg>;
export const ScoreIcon = () => <Svg size={14}><path d="M8 14V3M3 8l5-5 5 5" /></Svg>;
export const OutIcon = () => <Svg size={12}><path d="M4 3h9v9M13 3L3 13" /></Svg>;
export const DownIcon = () => <Svg size={14}><path d="M8 1v9M4 6.5L8 10.5l4-4M2 14h12" /></Svg>;
