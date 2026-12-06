import {
  parseAssistantPayload,
  type AssistantPayload,
} from '../../../shared/assistantContract';
import { auth } from '../firebaseConfig';
import type { SavingsGoal } from '../goalsService';
import { stagePendingAction } from './actions';
import type { AssistantResponse, UserFinancialContext } from './types';

/**
 * Resumen serializable que se envía al Worker. Nunca incluye IDs de usuario,
 * emails ni el detalle completo de los movimientos.
 */
export interface RemoteFinancialSnapshot {
  totals: {
    income: number;
    expense: number;
    balance: number;
    savingsRate: number;
  };
  spentByCategory: Record<string, number>;
  budgetsByCategory: Record<string, number>;
  topExpenseCategory: { category: string; amount: number } | null;
  recentTransactions: Array<{
    title: string;
    category: string;
    type: 'income' | 'expense';
    amount: number;
    date: string;
  }>;
  goals: Array<Pick<SavingsGoal, 'name' | 'targetAmount' | 'savedAmount' | 'monthlyContribution'>>;
}

export interface RemoteAssistantRequest {
  prompt: string;
  context: RemoteFinancialSnapshot;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
}

const REQUEST_TIMEOUT_MS = 15_000;

export function getAssistantApiUrl(): string | null {
  const url = process.env.EXPO_PUBLIC_ASSISTANT_API_URL;
  return typeof url === 'string' && url.trim().length > 0 ? url.trim() : null;
}

export function buildRemoteSnapshot(ctx: UserFinancialContext): RemoteFinancialSnapshot {
  return {
    totals: {
      income: ctx.totalIncome,
      expense: ctx.totalExpense,
      balance: ctx.balance,
      savingsRate: ctx.savingsRate,
    },
    spentByCategory: ctx.spentByCategory,
    budgetsByCategory: ctx.budgetsByCategory,
    topExpenseCategory: ctx.topExpenseCategory,
    recentTransactions: ctx.recentTransactions.slice(0, 8).map((tx) => ({
      title: tx.title,
      category: tx.category,
      type: tx.type,
      amount: tx.amount,
      date: tx.date,
    })),
    goals: ctx.goals.map((goal) => ({
      name: goal.name,
      targetAmount: goal.targetAmount,
      savedAmount: goal.savedAmount,
      monthlyContribution: goal.monthlyContribution,
    })),
  };
}

function toAssistantResponse(
  payload: AssistantPayload,
  ctx: UserFinancialContext
): AssistantResponse {
  const confirmable = payload.actions.find(
    (action) => action.type !== 'navigate' && action.requiresConfirmation
  );

  if (confirmable && confirmable.type !== 'navigate') {
    stagePendingAction(confirmable, { ...ctx.budgetsByCategory });
  }

  return {
    text: payload.reply,
    actions: payload.actions,
    pendingAction: confirmable ?? undefined,
  };
}

/**
 * Intenta obtener una respuesta del Worker (Gemini). Devuelve `null` cuando el
 * asistente remoto no está configurado, falla o responde algo inválido, para
 * que el motor local pueda degradar de forma segura.
 */
export async function tryRemoteAssistant(
  prompt: string,
  ctx: UserFinancialContext
): Promise<AssistantResponse | null> {
  const apiUrl = getAssistantApiUrl();
  const user = auth.currentUser;
  if (!apiUrl || !user) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const token = await user.getIdToken();
    const body: RemoteAssistantRequest = {
      prompt,
      context: buildRemoteSnapshot(ctx),
    };

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      console.warn('[assistant] Worker respondió', response.status);
      return null;
    }

    const raw: unknown = await response.json();
    const payload = parseAssistantPayload(raw);
    if (!payload) {
      console.warn('[assistant] Respuesta inválida del Worker');
      return null;
    }

    return toAssistantResponse(payload, ctx);
  } catch (error) {
    console.warn('[assistant] Fallback al motor local:', error);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
