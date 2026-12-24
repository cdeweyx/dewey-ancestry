import type { JSX } from 'preact'
const D: Record<string, JSX.Element> = {
  find: <><circle cx="10.5" cy="10.5" r="6.2" /><path d="M15.2 15.2 20.5 20.5" /></>,
  list: <><path d="M9 6h11M9 12h11M9 18h11" /><g fill="currentColor" stroke="none"><circle cx="4.6" cy="6" r="1.3" /><circle cx="4.6" cy="12" r="1.3" /><circle cx="4.6" cy="18" r="1.3" /></g></>,
  everyone: <><circle cx="12" cy="18" r="2.6" /><circle cx="6" cy="6" r="2.6" /><circle cx="18" cy="6" r="2.6" /><path d="M12 15.4c0-4-6-3-6-6.8M12 15.4c0-4 6-3 6-6.8" /></>,
  more: <g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="19" cy="12" r="1.9" /></g>,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  back: <path d="M10.5 5.5 4 12l6.5 6.5M4.5 12H20" />,
  next: <path d="M13.5 5.5 20 12l-6.5 6.5M19.5 12H4" />,
  down: <path d="M12 4v15M5.5 12.8 12 19.3l6.5-6.5" />,
  up: <path d="M12 20V5M5.5 11.2 12 4.7l6.5 6.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  page: <><path d="M6 3.5h8.5L19 8v12.5H6z" /><path d="M9.5 12h6M9.5 15.5h6" /></>,
  screen: <><rect x="3" y="4.5" width="18" height="12" rx="1.8" /><path d="M8.5 20h7" /></>,
  phone: <><rect x="7" y="2.8" width="10" height="18.4" rx="2.4" /><path d="M11 18.2h2" /></>,
  open: <path d="m7 10 5 5 5-5" />,
}
export const Icon = ({ name }: { name: keyof typeof D | string }) => <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">{D[name]}</svg>
