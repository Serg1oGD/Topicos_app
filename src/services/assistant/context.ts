import { auth } from '../firebaseConfig';
import { getUserBudgets, getUserTransactions } from '../firestoreService';
import { getUserGoals } from '../goalsService';
import type { UserFinancialContext } from './types';

export function getAuthenticatedUser(): { uid: string; label: string } {
  const user = auth.currentUser;
  if (!user) {
    throw new Error(
      'Debes iniciar sesión para que el asistente consulte tus datos financieros.'
    );
  }
  return {
    uid: user.uid,
    label: user.displayName || user.email || 'Usuario',
  };
}

/**
 * Carga exclusivamente los movimientos y presupuestos del usuario autenticado.
 */
export async function loadUserFinancialContext(): Promise<UserFinancialContext> {
  const { uid, label } = getAuthenticatedUser();
  const [transactions, budgets, goals] = await Promise.all([
    getUserTransactions(uid, 200),
    getUserBudgets(uid),
    getUserGoals(uid),
  ]);

  let totalIncome = 0;
  let totalExpense = 0;
  const spentByCategory: Record<string, number> = {};

  for (const tx of transactions) {
    if (tx.userId !== uid) continue;
    if (tx.type === 'income') {
      totalIncome += tx.amount;
    } else if (tx.type === 'expense') {
      totalExpense += tx.amount;
      spentByCategory[tx.category] = (spentByCategory[tx.category] || 0) + tx.amount;
    }
  }

  const budgetsByCategory: Record<string, number> = {};
  for (const b of budgets) {
    if (b.userId !== uid) continue;
    budgetsByCategory[b.category] = b.limit;
  }

  let topExpenseCategory: { category: string; amount: number } | null = null;
  for (const [category, amount] of Object.entries(spentByCategory)) {
    if (!topExpenseCategory || amount > topExpenseCategory.amount) {
      topExpenseCategory = { category, amount };
    }
  }

  const balance = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome) * 100 : 0;

  return {
    userId: uid,
    userLabel: label,
    totalIncome,
    totalExpense,
    balance,
    savingsRate,
    spentByCategory,
    budgetsByCategory,
    topExpenseCategory,
    recentTransactions: transactions.slice(0, 5),
    transactions,
    budgets,
    goals,
  };
}
