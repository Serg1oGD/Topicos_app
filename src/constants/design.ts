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
  primary: '#5B3DF5',
  primaryDark: '#3E22C8',
  primaryLight: '#7E65FF',
  primarySoft: '#EFEBFF',
  background: '#F4F6FB',
  surface: '#FFFFFF',
  surfaceAlt: '#ECEFF8',
  border: '#E2E6F3',
  text: '#0F172A',
  textSecondary: '#5B6478',
  textMuted: '#94A3B8',
  income: '#059669',
  incomeSoft: '#E7F9F2',
  expense: '#E11D48',
  expenseSoft: '#FFF1F3',
  warning: '#D97706',
  warningSoft: '#FEF6E7',
  info: '#0284C7',
  infoSoft: '#EBF8FF',
};

export const DarkColors: AppThemeColors = {
  primary: '#7E65FF',
  primaryDark: '#5B3DF5',
  primaryLight: '#A290FF',
  primarySoft: '#221C47',
  background: '#0B0E17',
  surface: '#141826',
  surfaceAlt: '#1E2336',
  border: '#282F47',
  text: '#F8FAFC',
  textSecondary: '#9CA6BC',
  textMuted: '#64708A',
  income: '#10D994',
  incomeSoft: '#0D2E25',
  expense: '#FB7185',
  expenseSoft: '#371824',
  warning: '#FBBF24',
  warningSoft: '#342710',
  info: '#38BDF8',
  infoSoft: '#102942',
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
  Apuestas: { icon: 'dice-outline', color: '#F59E0B', bg: '#FFFBEB', darkBg: '#342710' },
  Regalos: { icon: 'gift-outline', color: '#A855F7', bg: '#FAF5FF', darkBg: '#2C1B3E' },
  Suscripciones: { icon: 'repeat-outline', color: '#0EA5E9', bg: '#E0F2FE', darkBg: '#102942' },
  Educación: { icon: 'school-outline', color: '#8B5CF6', bg: '#F5F3FF', darkBg: '#251D44' },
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
