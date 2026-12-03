import { CustomCategoryConfig, PaymentMethod } from '../types/finance';

export const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
] as const;

export const DEFAULT_CATEGORIES: Record<string, string> = {
  Casa: '#a8c39a',
  Mercado: '#ead9a0',
  Lazer: '#eaaea0',
  Transporte: '#9dbfe0',
  Assinaturas: '#c3b5e6',
  Delivery: '#f0c8a0',
  Saúde: '#a5d3c8',
  'Cuidado pessoal': '#e8b8d0',
  Estudos: '#a8c4e8',
  Roupas: '#d4b5d8',
  Outros: '#d3cabb',
};

export const CATEGORIES = DEFAULT_CATEGORIES;

export const DEFAULT_PAYMENT_METHODS: PaymentMethod[] = [
  'Pix',
  'Crédito',
  'Débito',
  'Dinheiro',
  'A prazo',
];

export const PAYMENT_METHODS: PaymentMethod[] = DEFAULT_PAYMENT_METHODS;

export function buildPaymentMethodsList(
  customPaymentMethods: string[] = []
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  [...DEFAULT_PAYMENT_METHODS, ...(customPaymentMethods || [])].forEach((m) => {
    const clean = (m || '').trim();
    if (!clean) return;
    if (clean.toLowerCase() === 'fiado') return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
  });

  return result;
}

export const CARD_COLORS = [
  '#c3b5e6',
  '#f0c8a0',
  '#9dbfe0',
  '#a8c39a',
  '#eaaea0',
  '#a5d3c8',
];

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export function clampRgbChannel(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(255, Math.max(0, Math.round(value)));
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clampRgbChannel(n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToRgb(hex: string): RgbColor {
  const clean = (hex || '').replace('#', '').trim();
  if (clean.length === 3) {
    return {
      r: clampRgbChannel(parseInt(clean[0] + clean[0], 16)),
      g: clampRgbChannel(parseInt(clean[1] + clean[1], 16)),
      b: clampRgbChannel(parseInt(clean[2] + clean[2], 16)),
    };
  }
  if (clean.length === 6 && /^[0-9a-fA-F]{6}$/.test(clean)) {
    return {
      r: clampRgbChannel(parseInt(clean.slice(0, 2), 16)),
      g: clampRgbChannel(parseInt(clean.slice(2, 4), 16)),
      b: clampRgbChannel(parseInt(clean.slice(4, 6), 16)),
    };
  }
  return { r: 211, g: 202, b: 187 };
}

export function buildCategoryMap(
  customCategories: CustomCategoryConfig[] = [],
  colorOverrides: Record<string, string> = {},
  hiddenDefaultCategories: string[] = []
): Record<string, string> {
  const hiddenSet = new Set(hiddenDefaultCategories || []);
  const map: Record<string, string> = {};

  Object.entries(DEFAULT_CATEGORIES).forEach(([name, color]) => {
    if (!hiddenSet.has(name)) {
      map[name] = color;
    }
  });

  customCategories.forEach((c) => {
    if (c.name && c.color) {
      map[c.name] = c.color;
    }
  });

  Object.entries(colorOverrides || {}).forEach(([name, color]) => {
    if (name && color && !hiddenSet.has(name)) {
      map[name] = color;
    }
  });

  if (Object.keys(map).length === 0) {
    map.Outros = DEFAULT_CATEGORIES.Outros;
  }

  return map;
}

export function getCategoryColor(
  catName: string,
  customCategories: CustomCategoryConfig[] = [],
  colorOverrides: Record<string, string> = {},
  hiddenDefaultCategories: string[] = []
): string {
  const map = buildCategoryMap(
    customCategories,
    colorOverrides,
    hiddenDefaultCategories
  );
  return map[catName] || DEFAULT_CATEGORIES.Outros;
}
