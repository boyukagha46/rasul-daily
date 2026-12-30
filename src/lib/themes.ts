export type ThemeId = 'amber' | 'cobalt' | 'emerald' | 'coral' | 'paper';

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  isLight: boolean;
  swatchBg: string;
  swatchAccent: string;
  themeColor: string;
}

export const APP_THEMES: ThemeMeta[] = [
  {
    id: 'amber',
    name: 'Янтарь',
    isLight: false,
    swatchBg: '#08090C',
    swatchAccent: '#F5B000',
    themeColor: '#08090C',
  },
  {
    id: 'cobalt',
    name: 'Кобальт',
    isLight: false,
    swatchBg: '#070A12',
    swatchAccent: '#4D8BFF',
    themeColor: '#070A12',
  },
  {
    id: 'emerald',
    name: 'Изумруд',
    isLight: false,
    swatchBg: '#070C0A',
    swatchAccent: '#20D48C',
    themeColor: '#070C0A',
  },
  {
    id: 'coral',
    name: 'Коралл',
    isLight: false,
    swatchBg: '#0C0809',
    swatchAccent: '#FF5C60',
    themeColor: '#0C0809',
  },
  {
    id: 'paper',
    name: 'Светлая',
    isLight: true,
    swatchBg: '#F5F5F1',
    swatchAccent: '#D98A00',
    themeColor: '#F5F5F1',
  },
];

export function isValidThemeId(val: unknown): val is ThemeId {
  return APP_THEMES.some((t) => t.id === val);
}

export function applyThemeToDocument(themeId: ThemeId): void {
  if (typeof document === 'undefined') return;
  const meta = APP_THEMES.find((t) => t.id === themeId) ?? APP_THEMES[0];
  const root = document.documentElement;
  root.dataset.theme = meta.id;
  root.style.colorScheme = meta.isLight ? 'light' : 'dark';

  const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.content = meta.themeColor;
  }
}
