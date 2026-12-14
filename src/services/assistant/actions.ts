import {
  BUDGET_CATEGORIES,
  type AssistantAction,
} from '../../../shared/assistantContract';
import { setCategoryBudget, setMultipleCategoryBudgets } from '../firestoreService';
import { createGoal } from '../goalsService';
import { getAuthenticatedUser } from './context';
import {
  clearPendingAction,
  getAssistantSession,
  type PendingAction,
} from './session';
import type { AssistantResponse } from './types';
import { formatMoney } from './utils';

export function stagePendingAction(
  action: AssistantAction,
  previousBudgets: Record<string, number> = {}
): void {
  const { uid } = getAuthenticatedUser();
  const session = getAssistantSession(uid);
  session.pending = { action, previousBudgets };
  session.pendingGoal = null;
}

async function executePending(pending: PendingAction): Promise<AssistantResponse> {
  const { uid } = getAuthenticatedUser();
  const action = pending.action;

  if (action.type === 'budget.set') {
    await setCategoryBudget(uid, action.category, action.limit);
    return {
      text: `✅ Listo, ${action.category} quedó con un límite de ${formatMoney(action.limit)} en la sección Presupuesto.`,
      budgetUpdate: {
        applied: { [action.category]: action.limit },
        previous: pending.previousBudgets,
      },
    };
  }

  if (action.type === 'budget.setMany') {
    const record: Record<string, number> = {};
    for (const item of action.budgets) {
      record[item.category] = item.limit;
    }
    await setMultipleCategoryBudgets(uid, record);
    const breakdown = BUDGET_CATEGORIES.map(
      (cat) => `• ${cat}: ${formatMoney(record[cat] ?? 0)}`
    ).join('\n');

    return {
      text: `✅ Guardé tu presupuesto en la sección Presupuesto:\n\n${breakdown}`,
      budgetUpdate: { applied: record, previous: pending.previousBudgets },
    };
  }

  if (action.type === 'goal.create') {
    const goalId = await createGoal({
      userId: uid,
      name: action.name,
      targetAmount: action.targetAmount,
      monthlyContribution: action.monthlyContribution ?? 0,
      currency: 'MXN',
      priceSource: 'user',
      targetDate: action.targetDate,
    });

    return {
      text: `✅ Creé la meta "${action.name}" de ${formatMoney(action.targetAmount)}. Puedes verla en Objetivos.`,
      goalUpdate: {
        goalId,
        name: action.name,
        targetAmount: action.targetAmount,
        monthlyContribution: action.monthlyContribution ?? 0,
      },
    };
  }

  if (action.type === 'navigate') {
    return { text: `Abre la sección ${action.route} para ver el detalle.` };
  }

  return { text: 'Esa acción todavía no está disponible.' };
}

export async function confirmPendingAction(): Promise<AssistantResponse> {
  const { uid } = getAuthenticatedUser();
  const session = getAssistantSession(uid);
  const pending = session.pending;

  if (!pending) {
    return { text: 'No hay ninguna acción pendiente por confirmar.' };
  }

  clearPendingAction(session);
  return executePending(pending);
}

export function cancelPendingAction(): AssistantResponse {
  const { uid } = getAuthenticatedUser();
  const session = getAssistantSession(uid);
  clearPendingAction(session);
  return { text: 'De acuerdo, no hice ningún cambio.' };
}
