export type RecommendedMode = 'dropdown' | 'hidden' | 'shown';
export type ThemeSetting = 'auto' | 'light' | 'dark';

export interface Settings {
  recommendedMode: RecommendedMode;
  askGroupOnBookmark: boolean;
  theme: ThemeSetting;
}

export interface Group {
  id: string;
  name: string;
  color: string; // CSS colour, e.g. "#fde68a"
  order: number;
}

export interface Bookmark {
  placeId: string;
  universeId?: string;
  name: string;
  thumb?: string;
  groupId: string | null;
  addedAt: number;
}

export const DEFAULT_SETTINGS: Settings = {
  recommendedMode: 'dropdown',
  askGroupOnBookmark: true,
  theme: 'auto',
};

export const PRESET_COLORS = [
  '#fde68a', '#fecaca', '#fbcfe8', '#ddd6fe',
  '#bfdbfe', '#a7f3d0', '#d9f99d', '#fed7aa',
];

export const isHexColor = (c: string): boolean => /^#[0-9a-f]{6}$/i.test(c);