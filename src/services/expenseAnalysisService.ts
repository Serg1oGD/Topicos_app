import {
  summarizeBettingAndInvesting,
  type BettingAndInvestingMetrics,
} from './bettingAndInvestmentsService';
import type { Budget, Transaction } from './firestoreService';

export type ExpensePeriod = 'month' | '30d' | 'all';

export interface CategoryExpenseBreakdown {
  category: string;
  total: number;
  percentage: number;
  count: number;
  budgetLimit: number;
  budgetUsedPct: number;
}

export interface DailySpendBar {
  key: string;
  label: string;
  amount: number;
  isToday: boolean;
}

export interface ExpenseInsight {
  id: string;
  tone: 'positive' | 'warning' | 'danger' | 'info';
  title: string;
  description: string;
  assistantPrompt?: string;
}

export interface ExpenseAnalysisReport {
  period: ExpensePeriod;
  totalExpense: number;
  totalIncome: number;
  netCashflow: number;
  expenseToIncomePct: number | null;
  expenseCount: number;
  dailyAverage: number;
  projectedMonthlyExpense: number;
  avgTicket: number;
  smallExpenseCount: number;
  smallExpenseTotal: number;
  maxExpense: Transaction | null;
  categories: CategoryExpenseBreakdown[];
  topExpenses: Transaction[];
  dailySeries: DailySpendBar[];
  bettingAndInvesting: BettingAndInvestingMetrics;
  insights: ExpenseInsight[];
}

const SHORT_WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const SMALL_EXPENSE_THRESHOLD = 300;

function resolveTxDate(tx: Transaction): Date | null {
  if (tx.createdAt && typeof tx.createdAt.toDate === 'function') {
    const d = tx.createdAt.toDate();
    if (!Number.isNaN(d.getTime())) return d;
  }
  const parsed = new Date(tx.date);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatMoneySimple(amount: number): string {
  return `$${amount.toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildExpenseAnalysisReport(
  transactions: Transaction[],
  budgets: Budget[],
  period: ExpensePeriod
): ExpenseAnalysisReport {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const daysElapsedInMonth = Math.max(1, now.getDate());

  const thirtyDaysAgo = new Date(now);
  thirtyDaysAgo.setHours(0, 0, 0, 0);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);

  const filtered = transactions.filter((tx) => {
    if (period === 'all') return true;
    const d = resolveTxDate(tx);
    if (!d) return false;
    if (period === 'month') {
      return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
    }
    return d.getTime() >= thirtyDaysAgo.getTime();
  });

  const expenses = filtered.filter((t) => t.type === 'expense');
  const incomes = filtered.filter((t) => t.type === 'income');

  const totalExpense = expenses.reduce((sum, t) => sum + t.amount, 0);
  const totalIncome = incomes.reduce((sum, t) => sum + t.amount, 0);
  const netCashflow = totalIncome - totalExpense;
  const expenseToIncomePct = totalIncome > 0 ? (totalExpense / totalIncome) * 100 : null;

  const budgetMap: Record<string, number> = {};
  for (const b of budgets) {
    budgetMap[b.category] = b.limit;
  }

  const grouped: Record<string, { total: number; count: number }> = {};
  let smallExpenseCount = 0;
  let smallExpenseTotal = 0;
  let maxExpense: Transaction | null = null;

  for (const tx of expenses) {
    if (!grouped[tx.category]) {
      grouped[tx.category] = { total: 0, count: 0 };
    }
    grouped[tx.category].total += tx.amount;
    grouped[tx.category].count += 1;

    if (tx.amount <= SMALL_EXPENSE_THRESHOLD) {
      smallExpenseCount += 1;
      smallExpenseTotal += tx.amount;
    }
    if (!maxExpense || tx.amount > maxExpense.amount) {
      maxExpense = tx;
    }
  }

  const categories: CategoryExpenseBreakdown[] = Object.entries(grouped)
    .map(([category, info]) => {
      const budgetLimit = budgetMap[category] || 0;
      return {
        category,
        total: info.total,
        percentage: totalExpense > 0 ? (info.total / totalExpense) * 100 : 0,
        count: info.count,
        budgetLimit,
        budgetUsedPct: budgetLimit > 0 ? (info.total / budgetLimit) * 100 : 0,
      };
    })
    .sort((a, b) => b.total - a.total);

  const topExpenses = [...expenses].sort((a, b) => b.amount - a.amount).slice(0, 5);

  const periodDays =
    period === 'month' ? daysElapsedInMonth : period === '30d' ? 30 : Math.max(1, expenses.length > 0 ? 30 : 1);
  const dailyAverage = totalExpense / periodDays;
  const projectedMonthlyExpense = dailyAverage * daysInMonth;
  const avgTicket = expenses.length > 0 ? totalExpense / expenses.length : 0;

  // Serie últimos 7 días (sobre todas las transacciones para tener continuidad visual)
  const dailyTotals: Record<string, number> = {};
  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    const d = resolveTxDate(tx);
    if (!d) continue;
    const key = dayKey(d);
    dailyTotals[key] = (dailyTotals[key] || 0) + tx.amount;
  }

  const todayStr = dayKey(now);
  const dailySeries: DailySpendBar[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now);
    d.setDate(now.getDate() - offset);
    const key = dayKey(d);
    dailySeries.push({
      key,
      label: offset === 0 ? 'Hoy' : SHORT_WEEKDAYS[d.getDay()],
      amount: dailyTotals[key] || 0,
      isToday: key === todayStr,
    });
  }

  const bettingAndInvesting = summarizeBettingAndInvesting(filtered);

  const insights: ExpenseInsight[] = [];
  if (expenses.length === 0) {
    insights.push({
      id: 'empty',
      tone: 'info',
      title: 'Sin gastos en este periodo',
      description:
        'Registra tus compras, pagos, inversiones o apuestas para descubrir patrones y oportunidades de ahorro.',
      assistantPrompt: '¿Cómo puedo empezar a organizar mis gastos?',
    });
  } else {
    const topCat = categories[0];
    if (topCat && topCat.percentage >= 35) {
      insights.push({
        id: 'concentration',
        tone: 'warning',
        title: `Alta concentración en ${topCat.category}`,
        description: `${topCat.category} concentra el ${topCat.percentage.toFixed(0)}% de tus gastos (${formatMoneySimple(topCat.total)}). Reducir 15% liberaría ${formatMoneySimple(topCat.total * 0.15)}.`,
        assistantPrompt: `¿Cómo puedo reducir mi gasto en ${topCat.category}?`,
      });
    }

    if (smallExpenseCount >= 3 && totalExpense > 0) {
      const smallPct = (smallExpenseTotal / totalExpense) * 100;
      insights.push({
        id: 'hormiga',
        tone: smallPct >= 25 ? 'warning' : 'info',
        title: `Gastos hormiga detectados (${smallExpenseCount})`,
        description: `Acumulas ${formatMoneySimple(smallExpenseTotal)} (${smallPct.toFixed(0)}% del gasto) en compras pequeñas menores a $${SMALL_EXPENSE_THRESHOLD}.`,
        assistantPrompt: 'Dame tips para reducir mis gastos hormiga',
      });
    }

    const exceeded = categories.filter((c) => c.budgetLimit > 0 && c.total > c.budgetLimit);
    if (exceeded.length > 0) {
      const names = exceeded.map((c) => c.category).join(', ');
      insights.push({
        id: 'budget-exceeded',
        tone: 'danger',
        title: `Presupuesto rebasado en ${names}`,
        description: `Superaste el límite mensual en ${exceeded.length} ${exceeded.length === 1 ? 'categoría' : 'categorías'}. Conviene ajustar o pausar gastos discrecionales.`,
        assistantPrompt: 'Analiza mi presupuesto y dime cómo ajustarlo',
      });
    }

    if (bettingAndInvesting.betting.txCount > 0) {
      const { totalStaked, netResult, roiPct } = bettingAndInvesting.betting;
      insights.push({
        id: 'betting',
        tone: netResult < 0 ? 'warning' : 'info',
        title: `Actividad en Apuestas (${netResult >= 0 ? 'Positiva' : 'Negativa'})`,
        description: `Has destinado ${formatMoneySimple(totalStaked)} con un resultado neto de ${netResult >= 0 ? '+' : ''}${formatMoneySimple(netResult)} (ROI ${roiPct.toFixed(1)}%). Mantén un límite estricto de bankroll.`,
        assistantPrompt: 'Ayúdame a calcular un bankroll seguro para mis apuestas',
      });
    }

    if (bettingAndInvesting.investing.txCount > 0) {
      const { totalInvested, totalReturns } = bettingAndInvesting.investing;
      insights.push({
        id: 'investing',
        tone: 'positive',
        title: 'Capital destinado a Inversiones',
        description: `Registras ${formatMoneySimple(totalInvested)} invertidos y ${formatMoneySimple(totalReturns)} en rendimientos o retiros. La constancia potencia el interés compuesto.`,
        assistantPrompt: '¿Cómo puedo diversificar mejor mis inversiones?',
      });
    }

    if (totalIncome > 0 && totalExpense > totalIncome) {
      insights.push({
        id: 'overspend',
        tone: 'danger',
        title: 'Gastos superiores a ingresos',
        description: `Gastaste ${formatMoneySimple(totalExpense - totalIncome)} más de lo que ingresaste en este periodo.`,
        assistantPrompt: 'No me alcanza el dinero, ¿cómo ordeno mis gastos?',
      });
    } else if (totalIncome > 0 && expenseToIncomePct !== null && expenseToIncomePct <= 70) {
      insights.push({
        id: 'healthy-margin',
        tone: 'positive',
        title: 'Buen margen disponible para invertir o ahorrar',
        description: `Solo consumes el ${expenseToIncomePct.toFixed(0)}% de tus ingresos. Puedes destinar parte del excedente a metas o CETES/ETFs.`,
        assistantPrompt: '¿En qué me conviene invertir mi dinero libre?',
      });
    }
  }

  return {
    period,
    totalExpense,
    totalIncome,
    netCashflow,
    expenseToIncomePct,
    expenseCount: expenses.length,
    dailyAverage,
    projectedMonthlyExpense,
    avgTicket,
    smallExpenseCount,
    smallExpenseTotal,
    maxExpense,
    categories,
    topExpenses,
    dailySeries,
    bettingAndInvesting,
    insights,
  };
}
