import { BUDGET_CATEGORIES, type BudgetCategory } from '../../../shared/assistantContract';
import { parseAmount } from './amountParser';
import { containsAny, containsKeyword } from './text';

export function formatMoney(amount: number): string {
  return `$${amount.toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function roundTo50(value: number): number {
  return Math.max(100, Math.round(value / 50) * 50);
}

export const CATEGORY_KEYWORDS: Record<BudgetCategory, string[]> = {
  Comida: ['comida', 'alimento', 'alimentos', 'super', 'supermercado', 'restaurante', 'despensa'],
  Transporte: ['transporte', 'uber', 'didi', 'taxi', 'gasolina', 'camion', 'metro', 'pasaje'],
  Entretenimiento: ['entretenimiento', 'ocio', 'cine', 'streaming', 'netflix', 'juego', 'salida'],
  Servicios: ['servicios', 'servicio', 'luz', 'agua', 'internet', 'telefono', 'renta', 'gas'],
  Salud: ['salud', 'medico', 'doctor', 'farmacia', 'medicina', 'hospital', 'consulta'],
  Otros: ['otros', 'otro', 'varios', 'ropa', 'compras'],
};

export function detectCategory(normalizedPrompt: string): BudgetCategory | null {
  for (const category of BUDGET_CATEGORIES) {
    const keywords = CATEGORY_KEYWORDS[category];
    if (keywords.some((kw) => containsKeyword(normalizedPrompt, kw))) {
      return category;
    }
  }
  return null;
}

export function isOtherUserDataRequest(normalizedPrompt: string): boolean {
  const patterns = [
    'otro usuario',
    'otra persona',
    'otra cuenta',
    'demas usuarios',
    'todos los usuarios',
    'otros usuarios',
    'de mi amigo',
    'de otro',
  ];
  return patterns.some((p) => normalizedPrompt.includes(p));
}

export function isBudgetMutationRequest(normalizedPrompt: string): boolean {
  const hasBudgetWord = containsAny(normalizedPrompt, [
    'presupuesto',
    'presupuestos',
    'limite',
    'limites',
    'tope',
  ]);

  const hasActionVerb = containsAny(normalizedPrompt, [
    'crea',
    'crear',
    'dame',
    'genera',
    'generar',
    'haz',
    'hacer',
    'arma',
    'armar',
    'calcula',
    'calcular',
    'sugiere',
    'sugerir',
    'modifica',
    'modificar',
    'ajusta',
    'ajustar',
    'actualiza',
    'actualizar',
    'cambia',
    'cambiar',
    'pon',
    'asigna',
    'asignar',
    'establece',
    'establecer',
    'fija',
    'fijar',
    'optimiza',
    'optimizar',
    'configura',
    'configurar',
  ]);

  const hasCategoryAndAmount = detectCategory(normalizedPrompt) !== null && parseAmount(normalizedPrompt) !== null;

  return hasActionVerb && (hasBudgetWord || hasCategoryAndAmount);
}
