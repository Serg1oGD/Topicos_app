import type { AssistantAction, BudgetCategory } from '../../../shared/assistantContract';
import type { Intent } from './intents';

export interface PendingAction {
  action: AssistantAction;
  previousBudgets: Record<string, number>;
}

export interface GoalDraft {
  name?: string;
  targetAmount?: number;
  monthlyContribution?: number;
}

interface SessionState {
  userId: string | null;
  lastIntent: Intent | null;
  lastCategory: BudgetCategory | null;
  pending: PendingAction | null;
  pendingGoal: GoalDraft | null;
}

function createState(userId: string | null): SessionState {
  return {
    userId,
    lastIntent: null,
    lastCategory: null,
    pending: null,
    pendingGoal: null,
  };
}

let state = createState(null);

export function resetAssistantSession(): void {
  state = createState(null);
}

export function getAssistantSession(userId: string): SessionState {
  if (state.userId !== userId) {
    state = createState(userId);
  }
  return state;
}

export function clearPendingAction(session: SessionState): void {
  session.pending = null;
}
