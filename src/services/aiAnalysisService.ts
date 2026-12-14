import { BUDGET_CATEGORIES } from '../../shared/assistantContract';
import { loadUserFinancialContext } from './assistant/context';
import type { UserFinancialContext } from './assistant/types';
import { formatMoney } from './assistant/utils';
import type { Transaction } from './firestoreService';

export type AnalysisTone = 'positive' | 'warning' | 'info' | 'danger';

export interface FinancialInsight {
  id: string;
  tone: AnalysisTone;
  title: string;
  description: string;
}

export interface MonthProjection {
  monthIncome: number;
  monthExpense: number;
  projectedExpense: number;
  projectedBalance: number;
  daysElapsed: number;
  daysLeft: number;
  hasData: boolean;
}

export interface FinancialAnalysis {
  score: number;
  status: 'Saludable' | 'Estable' | 'En riesgo' | 'Crítico';
  summary: string;
  savingsRate: number;
  totalIncome: number;
  totalExpense: number;
  balance: number;
  topExpenseCategory: { category: string; amount: number } | null;
  insights: FinancialInsight[];
  recommendation: string | null;
  projection: MonthProjection;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function transactionDate(tx: Transaction): Date | null {
  if (tx.createdAt && typeof tx.createdAt.toDate === 'function') {
    const date = tx.createdAt.toDate();
    if (!Number.isNaN(date.getTime())) return date;
  }
  const parsed = new Date(tx.date);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function buildProjection(ctx: UserFinancialContext): MonthProjection {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysElapsed = now.getDate();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  let monthIncome = 0;
  let monthExpense = 0;
  let hasData = false;

  for (const tx of ctx.transactions) {
    const date = transactionDate(tx);
    if (!date || date.getFullYear() !== year || date.getMonth() !== month) continue;
    hasData = true;
    if (tx.type === 'income') monthIncome += tx.amount;
    else if (tx.type === 'expense') monthExpense += tx.amount;
  }

  const dailyRate = daysElapsed > 0 ? monthExpense / daysElapsed : 0;
  const projectedExpense = hasData ? dailyRate * daysInMonth : ctx.totalExpense;
  const projectedBalance = hasData ? monthIncome - projectedExpense : ctx.balance;

  return {
    monthIncome,
    monthExpense,
    projectedExpense,
    projectedBalance,
    daysElapsed,
    daysLeft: Math.max(daysInMonth - daysElapsed, 0),
    hasData,
  };
}

function computeScore(ctx: UserFinancialContext): number {
  let score = 0;

  // 1. Tasa de ahorro (25 pts)
  if (ctx.totalIncome > 0) {
    score += clamp(ctx.savingsRate / 20, 0, 1) * 25;
  }

  // 2. Cumplimiento por categoría presupuestada (25 pts)
  const budgeted = BUDGET_CATEGORIES.filter((cat) => (ctx.budgetsByCategory[cat] || 0) > 0);
  if (budgeted.length === 0) {
    score += 12; // neutral: no hay datos para evaluar
  } else {
    const within = budgeted.filter(
      (cat) => (ctx.spentByCategory[cat] || 0) <= (ctx.budgetsByCategory[cat] || 0)
    ).length;
    score += (within / budgeted.length) * 25;
  }

  // 3. Concentración del gasto (20 pts)
  const topShare =
    ctx.totalExpense > 0 && ctx.topExpenseCategory
      ? ctx.topExpenseCategory.amount / ctx.totalExpense
      : 0;
  score += (1 - clamp((topShare - 0.35) / 0.4, 0, 1)) * 20;

  // 4. Cobertura: gastos con presupuesto (15 pts)
  const spendingCategories = BUDGET_CATEGORIES.filter(
    (cat) => (ctx.spentByCategory[cat] || 0) > 0
  );
  if (spendingCategories.length === 0) {
    score += 15;
  } else {
    const covered = spendingCategories.filter(
      (cat) => (ctx.budgetsByCategory[cat] || 0) > 0
    ).length;
    score += (covered / spendingCategories.length) * 15;
  }

  // 5. Colchón financiero (15 pts)
  const monthlyExpenseRef = ctx.totalExpense;
  if (monthlyExpenseRef > 0) {
    score += clamp(ctx.balance / monthlyExpenseRef / 3, 0, 1) * 15;
  } else {
    score += 15;
  }

  return Math.round(clamp(score, 0, 100));
}

function statusForScore(score: number): FinancialAnalysis['status'] {
  if (score >= 80) return 'Saludable';
  if (score >= 60) return 'Estable';
  if (score >= 40) return 'En riesgo';
  return 'Crítico';
}

function summaryForStatus(status: FinancialAnalysis['status'], score: number): string {
  switch (status) {
    case 'Saludable':
      return 'Tus hábitos de consumo están equilibrados y mantienes buen control sobre tus gastos.';
    case 'Estable':
      return 'Vas por buen camino, aunque hay áreas donde puedes mejorar para alcanzar una salud financiera óptima.';
    case 'En riesgo':
      return 'Tu balance es ajustado y algunos gastos están presionando tu presupuesto. Conviene tomar acción.';
    default:
      return `Tu salud financiera está comprometida (${score}/100). Prioriza recortar gastos y ordenar tu presupuesto.`;
  }
}

function buildInsights(
  ctx: UserFinancialContext,
  projection: MonthProjection
): FinancialInsight[] {
  const insights: FinancialInsight[] = [];

  if (ctx.totalIncome === 0 && ctx.totalExpense === 0) {
    insights.push({
      id: 'no-data',
      tone: 'info',
      title: 'Aún no hay datos suficientes',
      description:
        'Registra tus ingresos y gastos en Movimientos para que el análisis sea representativo.',
    });
    return insights;
  }

  const exceeded = BUDGET_CATEGORIES.filter(
    (cat) =>
      (ctx.budgetsByCategory[cat] || 0) > 0 &&
      (ctx.spentByCategory[cat] || 0) > (ctx.budgetsByCategory[cat] || 0)
  );
  for (const cat of exceeded) {
    const limit = ctx.budgetsByCategory[cat] || 0;
    const spent = ctx.spentByCategory[cat] || 0;
    insights.push({
      id: `exceeded-${cat}`,
      tone: 'danger',
      title: `Presupuesto excedido en ${cat}`,
      description: `Llevas ${formatMoney(spent)} de ${formatMoney(limit)} (${((spent / limit) * 100).toFixed(0)}%). Te recomendamos frenar el gasto en esta categoría.`,
    });
  }

  const nearLimit = BUDGET_CATEGORIES.filter(
    (cat) =>
      (ctx.budgetsByCategory[cat] || 0) > 0 &&
      (ctx.spentByCategory[cat] || 0) <= (ctx.budgetsByCategory[cat] || 0) &&
      (ctx.spentByCategory[cat] || 0) >= (ctx.budgetsByCategory[cat] || 0) * 0.8
  );
  for (const cat of nearLimit) {
    const limit = ctx.budgetsByCategory[cat] || 0;
    const spent = ctx.spentByCategory[cat] || 0;
    insights.push({
      id: `near-${cat}`,
      tone: 'warning',
      title: `${cat} cerca del límite`,
      description: `Has usado ${((spent / limit) * 100).toFixed(0)}% de tu límite (${formatMoney(spent)} de ${formatMoney(limit)}).`,
    });
  }

  if (ctx.totalIncome > 0) {
    if (ctx.savingsRate >= 20) {
      insights.push({
        id: 'savings-good',
        tone: 'positive',
        title: 'Ahorro constante',
        description: `Mantienes una tasa de ahorro del ${ctx.savingsRate.toFixed(1)}% (${formatMoney(ctx.balance)}). Considera un fondo de emergencia de 3 a 6 meses de gastos.`,
      });
    } else {
      insights.push({
        id: 'savings-low',
        tone: 'warning',
        title: 'Margen de ahorro bajo',
        description: `Ahorras ${ctx.savingsRate.toFixed(1)}% de tus ingresos. La meta recomendada es al menos 20%.`,
      });
    }
  } else {
    insights.push({
      id: 'no-income',
      tone: 'info',
      title: 'Sin ingresos registrados',
      description:
        'Tienes gastos registrados pero no ingresos; agrégalos para calcular tu capacidad real de ahorro.',
    });
  }

  if (ctx.topExpenseCategory) {
    const share =
      ctx.totalExpense > 0 ? (ctx.topExpenseCategory.amount / ctx.totalExpense) * 100 : 0;
    insights.push({
      id: 'top-expense',
      tone: 'info',
      title: `Mayor gasto: ${ctx.topExpenseCategory.category}`,
      description: `Representa ${share.toFixed(1)}% de tus gastos (${formatMoney(ctx.topExpenseCategory.amount)}). Reducir un 15% liberaría ${formatMoney(ctx.topExpenseCategory.amount * 0.15)}.`,
    });
  }

  if (projection.hasData) {
    insights.push({
      id: 'projection',
      tone: projection.projectedBalance >= 0 ? 'positive' : 'danger',
      title: 'Proyección de cierre de mes',
      description: `Al ritmo actual terminarías el mes con ${formatMoney(projection.projectedBalance)} (gasto proyectado: ${formatMoney(projection.projectedExpense)}).`,
    });
  }

  return insights;
}

function buildRecommendation(
  ctx: UserFinancialContext,
  projection: MonthProjection
): string | null {
  const exceeded = BUDGET_CATEGORIES.find(
    (cat) =>
      (ctx.budgetsByCategory[cat] || 0) > 0 &&
      (ctx.spentByCategory[cat] || 0) > (ctx.budgetsByCategory[cat] || 0)
  );

  if (exceeded) {
    return `Si recortas 15% de tu gasto en ${exceeded}, liberarías cerca de ${formatMoney((ctx.spentByCategory[exceeded] || 0) * 0.15)} al mes. Pídele al asistente: "Pon ${exceeded} en ${Math.round((ctx.budgetsByCategory[exceeded] || 0) * 1.1)}".`;
  }

  if (projection.hasData && projection.projectedBalance < 0) {
    return 'Tu proyección de cierre es negativa. Pide al asistente "Optimiza mi presupuesto" para reasignar tus límites antes de que termine el mes.';
  }

  if (ctx.topExpenseCategory) {
    return `Si rediriges el 10% de tu gasto en ${ctx.topExpenseCategory.category} (${formatMoney(ctx.topExpenseCategory.amount * 0.1)}) a ahorro, en 3 meses acumularías ${formatMoney(ctx.topExpenseCategory.amount * 0.1 * 3)}.`;
  }

  return null;
}

export async function loadFinancialAnalysis(): Promise<FinancialAnalysis> {
  const ctx = await loadUserFinancialContext();
  const projection = buildProjection(ctx);
  const score = computeScore(ctx);
  const status = statusForScore(score);

  return {
    score,
    status,
    summary: summaryForStatus(status, score),
    savingsRate: ctx.savingsRate,
    totalIncome: ctx.totalIncome,
    totalExpense: ctx.totalExpense,
    balance: ctx.balance,
    topExpenseCategory: ctx.topExpenseCategory,
    insights: buildInsights(ctx, projection),
    recommendation: buildRecommendation(ctx, projection),
    projection,
  };
}
