import type { ThemeId } from '../types';

export interface Theme {
  id: ThemeId;
  label: string;
  /** Row of emojis under the greeting. */
  greeting: string;
  /** Emoji after "כל הכבוד!" and on the welcome card. */
  mark: string;
  /** What falls after finishing a workout. */
  falling: string[];
  /** Browser / status bar color. */
  themeColor: string;
  /** A few colors for the picker preview. */
  swatches: string[];
}

export const THEMES: Theme[] = [
  {
    id: 'default',
    label: 'ברירת המחדל',
    greeting: '🏋️‍♀️🔮✨💪💜🧘‍♀️',
    mark: '✨',
    falling: ['✨'],
    themeColor: '#FFFBEE',
    swatches: ['#8F1563', '#540036', '#1f3a6b', '#FFFBEE'],
  },
  {
    id: 'spring',
    label: 'אביבי',
    greeting: '🌷🌼🌸🌿🦋',
    mark: '🌸',
    falling: ['🌸', '🌷', '🌼', '🌸', '💮', '🌸'],
    themeColor: '#FBF4DE',
    swatches: ['#F27D9B', '#C3A6CD', '#C6E35A', '#98DDDE', '#FC642D', '#FBF4DE'],
  },
  {
    id: 'autumn',
    label: 'סתווי',
    greeting: '🍂☕💪🤎🍁🏋️‍♀️',
    mark: '🍁',
    falling: ['🍁', '🍂', '🍁', '🍂', '🍃'],
    themeColor: '#f6f1ec',
    swatches: ['#6a1a1e', '#4b2a20', '#5b5b2e', '#3d2533', '#c8dced'],
  },
];

export const themeOf = (id: ThemeId | undefined): Theme => THEMES.find((t) => t.id === id) ?? THEMES[0];

const KEY = 'strength-theme';

/** Put the theme on the page (colors + status bar). Also remembered locally so the next launch has no flash. */
export function applyTheme(id: ThemeId | undefined) {
  const t = themeOf(id);
  if (t.id === 'default') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t.id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.themeColor);
  try {
    localStorage.setItem(KEY, t.id);
  } catch {
    /* private mode: fine */
  }
}

/** Early, before data loads. */
export function applyStoredTheme() {
  try {
    applyTheme((localStorage.getItem(KEY) as ThemeId | null) ?? undefined);
  } catch {
    /* ignore */
  }
}
