import { Ionicons } from '@expo/vector-icons';
import { Platform, ViewStyle } from 'react-native';

export const AppColors = {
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
} as const;

export const cardShadow: ViewStyle = Platform.select({
  ios: {
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  android: {
    elevation: 2,
  },
  default: {
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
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

const CATEGORY_META_MAP: Record<string, CategoryMeta> = {
  Comida: { icon: 'restaurant-outline', color: '#F97316', bg: '#FFF7ED' },
  Alimentación: { icon: 'restaurant-outline', color: '#F97316', bg: '#FFF7ED' },
  Transporte: { icon: 'car-outline', color: '#3B82F6', bg: '#EFF6FF' },
  Entretenimiento: { icon: 'game-controller-outline', color: '#EC4899', bg: '#FDF2F8' },
  Servicios: { icon: 'flash-outline', color: '#EAB308', bg: '#FEFCE8' },
  Salud: { icon: 'medkit-outline', color: '#10B981', bg: '#ECFDF5' },
  Salario: { icon: 'cash-outline', color: '#10B981', bg: '#ECFDF5' },
  Sueldo: { icon: 'cash-outline', color: '#10B981', bg: '#ECFDF5' },
  Freelance: { icon: 'laptop-outline', color: '#6366F1', bg: '#EEF2FF' },
  Inversiones: { icon: 'trending-up-outline', color: '#059669', bg: '#ECFDF5' },
  Regalos: { icon: 'gift-outline', color: '#A855F7', bg: '#FAF5FF' },
  Otros: { icon: 'pricetag-outline', color: '#6B7280', bg: '#F3F4F6' },
};

export function getCategoryMeta(category: string, type?: 'income' | 'expense'): CategoryMeta {
  if (CATEGORY_META_MAP[category]) {
    return CATEGORY_META_MAP[category];
  }
  return type === 'income'
    ? { icon: 'arrow-down-circle-outline', color: AppColors.income, bg: AppColors.incomeSoft }
    : { icon: 'wallet-outline', color: AppColors.primary, bg: AppColors.primarySoft };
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
