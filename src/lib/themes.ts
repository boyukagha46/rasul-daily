export type ThemeId =
  | 'mono'
  | 'amber'
  | 'violet'
  | 'cobalt'
  | 'emerald'
  | 'sunset'
  | 'steel'
  | 'paper';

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
    id: 'mono',
    name: 'Ч/Б',
    isLight: false,
    swatchBg: '#000000',
    swatchAccent: '#FFFFFF',
    themeColor: '#000000',
  },
  {
    id: 'amber',
    name: 'Янтарь',
    isLight: false,
    swatchBg: '#08090C',
    swatchAccent: '#F5B000',
    themeColor: '#08090C',
  },
  {
    id: 'violet',
    name: 'Неон',
    isLight: false,
    swatchBg: '#09070F',
    swatchAccent: '#9D7BFF',
    themeColor: '#09070F',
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
    name: 'Матча',
    isLight: false,
    swatchBg: '#070C0A',
    swatchAccent: '#20D48C',
    themeColor: '#070C0A',
  },
  {
    id: 'sunset',
    name: 'Закат',
    isLight: false,
    swatchBg: '#0E0807',
    swatchAccent: '#FF6B4A',
    themeColor: '#0E0807',
  },
  {
    id: 'steel',
    name: 'Титан',
    isLight: false,
    swatchBg: '#101216',
    swatchAccent: '#C6D3E3',
    themeColor: '#101216',
  },
  {
    id: 'paper',
    name: 'Бумага',
    isLight: true,
    swatchBg: '#F5F4EF',
    swatchAccent: '#13151A',
    themeColor: '#F5F4EF',
  },
];

export function isValidThemeId(val: unknown): val is ThemeId {
  return APP_THEMES.some((t) => t.id === val);
}

export function applyThemeToDocument(themeId: ThemeId): void {
  if (typeof document === 'undefined') return;
  const meta = APP_THEMES.find((t) => t.id === themeId) ?? APP_THEMES[1];
  const root = document.documentElement;
  root.dataset.theme = meta.id;
  root.style.colorScheme = meta.isLight ? 'light' : 'dark';

  const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.content = meta.themeColor;
  }
}
