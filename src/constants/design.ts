import { Ionicons } from '@expo/vector-icons';
import { Platform, ViewStyle } from 'react-native';

export interface AppThemeColors {
  primary: string;
  primaryDark: string;
  primaryLight: string;
  primarySoft: string;
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  income: string;
  incomeSoft: string;
  expense: string;
  expenseSoft: string;
  warning: string;
  warningSoft: string;
  info: string;
  infoSoft: string;
}

export const LightColors: AppThemeColors = {
  primary: '#5E42E2',
  primaryDark: '#472EC4',
  primaryLight: '#7C65ED',
  primarySoft: '#F1EEFF',
  background: '#F5F6FA',
  surface: '#FFFFFF',
  surfaceAlt: '#F0F1F7',
  border: '#E8EAF2',
  text: '#111827',
  textSecondary: '#6B7280',
  textMuted: '#9CA3AF',
  income: '#10B981',
  incomeSoft: '#ECFDF5',
  expense: '#EF4444',
  expenseSoft: '#FEF2F2',
  warning: '#F59E0B',
  warningSoft: '#FFFBEB',
  info: '#6366F1',
  infoSoft: '#EEF2FF',
};

export const DarkColors: AppThemeColors = {
  primary: '#7C65ED',
  primaryDark: '#5E42E2',
  primaryLight: '#9D8AF5',
  primarySoft: '#251F47',
  background: '#0E1017',
  surface: '#171A24',
  surfaceAlt: '#222636',
  border: '#2C3144',
  text: '#F3F4F6',
  textSecondary: '#A4AAB8',
  textMuted: '#6E7588',
  income: '#10B981',
  incomeSoft: '#0E2D24',
  expense: '#F87171',
  expenseSoft: '#351B20',
  warning: '#FBBF24',
  warningSoft: '#332812',
  info: '#818CF8',
  infoSoft: '#1D2245',
};

export const AppColors = LightColors;

export const cardShadow: ViewStyle = Platform.select({
  ios: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  android: {
    elevation: 2,
  },
  default: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
  },
}) as ViewStyle;

export const heroShadow: ViewStyle = Platform.select({
  ios: {
    shadowColor: '#5E42E2',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.28,
    shadowRadius: 20,
  },
  android: {
    elevation: 8,
  },
  default: {
    shadowColor: '#5E42E2',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.24,
    shadowRadius: 18,
  },
}) as ViewStyle;

export interface CategoryMeta {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  bg: string;
}

const CATEGORY_META_MAP: Record<string, CategoryMeta & { darkBg: string }> = {
  Comida: { icon: 'restaurant-outline', color: '#F97316', bg: '#FFF7ED', darkBg: '#362214' },
  Alimentación: { icon: 'restaurant-outline', color: '#F97316', bg: '#FFF7ED', darkBg: '#362214' },
  Transporte: { icon: 'car-outline', color: '#3B82F6', bg: '#EFF6FF', darkBg: '#16253E' },
  Entretenimiento: { icon: 'game-controller-outline', color: '#EC4899', bg: '#FDF2F8', darkBg: '#35182C' },
  Servicios: { icon: 'flash-outline', color: '#EAB308', bg: '#FEFCE8', darkBg: '#332C12' },
  Salud: { icon: 'medkit-outline', color: '#10B981', bg: '#ECFDF5', darkBg: '#0E2D24' },
  Salario: { icon: 'cash-outline', color: '#10B981', bg: '#ECFDF5', darkBg: '#0E2D24' },
  Sueldo: { icon: 'cash-outline', color: '#10B981', bg: '#ECFDF5', darkBg: '#0E2D24' },
  Freelance: { icon: 'laptop-outline', color: '#6366F1', bg: '#EEF2FF', darkBg: '#1D2245' },
  Inversiones: { icon: 'trending-up-outline', color: '#059669', bg: '#ECFDF5', darkBg: '#0E2D24' },
  Regalos: { icon: 'gift-outline', color: '#A855F7', bg: '#FAF5FF', darkBg: '#2C1B3E' },
  Otros: { icon: 'pricetag-outline', color: '#9CA3AF', bg: '#F3F4F6', darkBg: '#252936' },
};

export function getCategoryMeta(
  category: string,
  type?: 'income' | 'expense',
  isDark = false
): CategoryMeta {
  const found = CATEGORY_META_MAP[category];
  if (found) {
    return {
      icon: found.icon,
      color: found.color,
      bg: isDark ? found.darkBg : found.bg,
    };
  }
  const palette = isDark ? DarkColors : LightColors;
  return type === 'income'
    ? { icon: 'arrow-down-circle-outline', color: palette.income, bg: palette.incomeSoft }
    : { icon: 'wallet-outline', color: palette.primary, bg: palette.primarySoft };
}

export function formatDisplayDate(rawDate?: string): string {
  if (!rawDate) return '';
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return rawDate;
  return parsed.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short',
  });
}
