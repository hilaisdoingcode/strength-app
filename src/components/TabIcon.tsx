/** Simple line icons for the tab bar (stroke = current text color). */
const PATHS: Record<string, string[]> = {
  home: ['M4 11.5 12 5l8 6.5', 'M6.5 10v8.5a1 1 0 0 0 1 1h3v-5h3v5h3a1 1 0 0 0 1-1V10'],
  history: ['M5.5 6h13a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6Z', 'M4 10.5h16', 'M8.5 4v4', 'M15.5 4v4', 'M8.5 14.5h.01', 'M12 14.5h.01', 'M15.5 14.5h.01', 'M8.5 17.5h.01', 'M12 17.5h.01'],
  progress: ['M4 19.5h16', 'M5.5 16l4-5 3.5 3 5.5-7', 'M15 7h3.5v3.5'],
  body: ['M12 20v-7', 'M12 13c0-3.5 2.5-6 6.5-6 0 3.5-2.5 6-6.5 6Z', 'M12 15.5c0-3-2-5-5.5-5 0 3 2 5 5.5 5Z'],
  settings: [
    'M12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Z',
    'M12 3.5l1.4 2.3 2.6-.6.6 2.6 2.3 1.4-1.2 2.4 1.2 2.4-2.3 1.4-.6 2.6-2.6-.6L12 20.5l-1.4-2.3-2.6.6-.6-2.6-2.3-1.4 1.2-2.4-1.2-2.4 2.3-1.4.6-2.6 2.6.6Z',
  ],
};

export function TabIcon({ name }: { name: keyof typeof PATHS | string }) {
  return (
    <svg className="tab-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {(PATHS[name] ?? []).map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
