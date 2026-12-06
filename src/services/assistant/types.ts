import type { AssistantAction } from '../../../shared/assistantContract';
import type { Budget, Transaction } from '../firestoreService';
import type { SavingsGoal } from '../goalsService';

export interface UserFinancialContext {
  userId: string;
  userLabel: string;
  totalIncome: number;
  totalExpense: number;
  balance: number;
  savingsRate: number;
  spentByCategory: Record<string, number>;
  budgetsByCategory: Record<string, number>;
  topExpenseCategory: { category: string; amount: number } | null;
  recentTransactions: Transaction[];
  /** Datos completos cargados (no enviar al Worker: contienen detalle sensible). */
  transactions: Transaction[];
  budgets: Budget[];
  goals: SavingsGoal[];
}

export interface BudgetUpdateSummary {
  applied: Record<string, number>;
  previous: Record<string, number>;
}

export interface GoalUpdateSummary {
  goalId?: string;
  name: string;
  targetAmount: number;
  monthlyContribution: number;
}

export interface AssistantResponse {
  text: string;
  budgetUpdate?: BudgetUpdateSummary;
  goalUpdate?: GoalUpdateSummary;
  /** Acciones estructuradas que la UI puede ofrecer confirmar/ejecutar. */
  actions?: AssistantAction[];
  /** Acción pendiente de confirmación explícita del usuario. */
  pendingAction?: AssistantAction;
}

export interface ConversationMessage {
  role: 'user' | 'assistant';
  text: string;
}

export interface AssistantRequest {
  prompt: string;
  history?: ConversationMessage[];
}

/**
 * Contrato interno del motor. Permite cambiar entre el motor de reglas y el
 * motor remoto (LLM) sin tocar la UI.
 */
export interface AssistantEngine {
  readonly name: 'rules' | 'remote';
  ask(request: AssistantRequest): Promise<AssistantResponse>;
}
