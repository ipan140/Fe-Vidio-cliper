export type IconName =
  | 'globe' | 'shield' | 'bolt' | 'inbox' | 'palette' | 'search'
  | 'sun' | 'moon' | 'check' | 'chevron';

export const ICON_PATHS: Record<IconName, string> = {
  globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3.6 9h16.8M3.6 15h16.8M12 3c2.5 2.4 3.8 5.5 3.8 9S14.5 18.6 12 21c-2.5-2.4-3.8-5.5-3.8-9S9.5 5.4 12 3z',
  shield: 'M12 3l7 3v6c0 4.2-2.8 7.6-7 9-4.2-1.4-7-4.8-7-9V6l7-3zM9 12l2 2 4-4',
  bolt: 'M13 3L5 13h6l-1 8 8-10h-6l1-8z',
  inbox: 'M4 13h4l1.5 3h5L16 13h4M4 13l2-8h12l2 8v6H4v-6z',
  palette: 'M12 3a9 9 0 000 18c1 0 1.5-.7 1.5-1.5 0-1.5 1-2 2-2H18a3 3 0 003-3c0-6-4-11.5-9-11.5zM7.5 12h.01M10 8h.01M15 8h.01',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4',
  sun: 'M12 7a5 5 0 100 10 5 5 0 000-10zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z',
  check: 'M5 12.5l4.5 4.5L19 7',
  chevron: 'M6 9l6 6 6-6',
};
