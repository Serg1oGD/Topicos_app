import {
  estimateMonthlyCapacity,
  extractGoalName,
  monthsToGoal,
} from '../src/services/assistant/goalsPlanning';
import type { UserFinancialContext } from '../src/services/assistant/types';

function contextWith(dates: string[], income: number, expense: number): UserFinancialContext {
  const transactions = dates.map((date, index) => ({
    userId: 'u1',
    title: index % 2 === 0 ? 'Ingreso' : 'Gasto',
    amount: 100,
    type: index % 2 === 0 ? ('income' as const) : ('expense' as const),
    category: 'Otros',
    date,
  }));

  return {
    userId: 'u1',
    userLabel: 'Usuario',
    totalIncome: income,
    totalExpense: expense,
    balance: income - expense,
    savingsRate: income > 0 ? ((income - expense) / income) * 100 : 0,
    spentByCategory: {},
    budgetsByCategory: {},
    topExpenseCategory: null,
    recentTransactions: [],
    transactions,
    budgets: [],
    goals: [],
  };
}

describe('goalsPlanning', () => {
  test('estima la capacidad mensual promediando los meses con actividad', () => {
    const ctx = contextWith(
      ['2026-01-10', '2026-01-20', '2026-02-05', '2026-02-18'],
      12000,
      4000
    );

    expect(estimateMonthlyCapacity(ctx)).toBe(4000);
  });

  test('sin movimientos usa el balance disponible', () => {
    const ctx = contextWith([], 1500, 0);
    expect(estimateMonthlyCapacity(ctx)).toBe(1500);
  });

  test('calcula meses restantes redondeando hacia arriba', () => {
    expect(monthsToGoal(18000, 3000, 1500)).toBe(10);
    expect(monthsToGoal(1000, 1000, 0)).toBe(0);
    expect(monthsToGoal(1000, 0, 0)).toBeNull();
  });

  test.each([
    ['Quiero ahorrar para un iPhone 16 de 18000', 'iPhone 16'],
    ['quiero ahorrar para una computadora de 15000', 'Computadora'],
    ['Junta para un viaje a Cancún', 'Viaje a Cancún'],
    ['Ahorrar para un PS5', 'PS5'],
  ])('extrae el nombre de la meta de "%s"', (prompt, expected) => {
    expect(extractGoalName(prompt)).toBe(expected);
  });

  test('devuelve null cuando no hay nombre identificable', () => {
    expect(extractGoalName('quiero ahorrar')).toBeNull();
  });
});
