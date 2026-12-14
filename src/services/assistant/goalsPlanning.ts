import type { UserFinancialContext } from './types';
import type { Transaction } from '../firestoreService';

const PRODUCT_PATTERN =
  /\b(iphone|ipad|macbook|imac|airpods|apple\s?watch|samsung|galaxy|pixel|huawei|xiaomi|redmi|laptop|computadora|celular|tel[eé]fono|tablet|consola|playstation|ps5|xbox|nintendo|switch|televisor|moto|motocicleta|carro|auto|bicicleta|bici|viaje|vacaciones|departamento|casa)\b/i;

const LEADING_STOPWORDS = new Set([
  'de',
  'del',
  'la',
  'el',
  'los',
  'las',
  'un',
  'una',
  'unos',
  'unas',
  'mi',
  'mis',
  'por',
  'favor',
  'gracias',
  'con',
  'para',
  'comprar',
  'comprarme',
]);

function transactionDate(tx: Transaction): Date | null {
  if (tx.createdAt && typeof tx.createdAt.toDate === 'function') {
    const date = tx.createdAt.toDate();
    if (!Number.isNaN(date.getTime())) return date;
  }
  const parsed = new Date(tx.date);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Capacidad de ahorro mensual aproximada: promedio de (ingresos - gastos)
 * por mes con actividad registrada.
 */
export function estimateMonthlyCapacity(ctx: UserFinancialContext): number {
  if (ctx.transactions.length === 0) return Math.max(0, ctx.balance);

  const months = new Set<string>();
  for (const tx of ctx.transactions) {
    const date = transactionDate(tx);
    if (!date) continue;
    months.add(`${date.getFullYear()}-${date.getMonth()}`);
  }

  const span = Math.max(1, months.size);
  return Math.max(0, (ctx.totalIncome - ctx.totalExpense) / span);
}

export function monthsToGoal(
  targetAmount: number,
  savedAmount: number,
  monthlyContribution: number
): number | null {
  const remaining = Math.max(0, targetAmount - savedAmount);
  if (remaining === 0) return 0;
  if (monthlyContribution <= 0) return null;
  return Math.ceil(remaining / monthlyContribution);
}

function capitalize(value: string): string {
  if (!value) return value;
  const firstWord = value.split(/\s+/)[0] ?? value;
  // Respeta marcas con mayúsculas internas (iPhone) o ya capitalizadas.
  if (/[A-Z]/.test(firstWord.slice(1)) || /^[A-Z]/.test(firstWord)) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * Extrae un nombre de meta razonable ("iPhone 16", "Viaje a Cancún").
 * Se apoya en la última aparición de "para" y, si no existe, en un producto conocido.
 */
export function extractGoalName(prompt: string): string | null {
  const paraMatches = [...prompt.matchAll(/\bpara\s+(.+)/gi)];
  let raw = paraMatches.length > 0 ? paraMatches[paraMatches.length - 1][1] : null;

  if (!raw) {
    const product = prompt.match(PRODUCT_PATTERN);
    raw = product ? product[0] : null;
  }
  if (!raw) return null;

  // Corta en conectores ("de 18000", "por 5000") que no forman parte del nombre.
  raw = raw.split(/\s+(de|del|por|para|con|que|porque|y|o)\s+/i)[0];

  const words = raw
    .replace(/[?!¡¿]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  while (words.length > 0 && LEADING_STOPWORDS.has(words[0].toLowerCase())) {
    words.shift();
  }

  const clean: string[] = [];
  for (const word of words) {
    if (/[.,;!?]/.test(word)) break;
    if (['para', 'porque', 'que', 'y', 'o'].includes(word.toLowerCase())) break;
    // Un número grande suelto suele ser el precio, no parte del nombre.
    const numeric = Number(word.replace(/[$,]/g, ''));
    if (clean.length > 0 && Number.isFinite(numeric) && numeric >= 1000) break;
    clean.push(word);
    if (clean.length >= 4) break;
  }

  const name = clean.join(' ').replace(/[.,;!?]+$/g, '').trim();
  return name.length >= 2 ? capitalize(name) : null;
}
