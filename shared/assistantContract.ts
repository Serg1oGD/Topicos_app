/**
 * Contrato compartido entre la app (Expo) y el Worker del asistente.
 *
 * Este archivo NO debe importar nada de `src/`: el Worker lo consume fuera del
 * bundle de React Native. Mantenerlo sin dependencias lo hace portable.
 */

export const BUDGET_CATEGORIES = [
  'Comida',
  'Transporte',
  'Entretenimiento',
  'Servicios',
  'Salud',
  'Otros',
] as const;

export type BudgetCategory = (typeof BUDGET_CATEGORIES)[number];

export const NAVIGABLE_ROUTES = ['/tabs/budget', '/goals', '/ai-analysis'] as const;
export type NavigableRoute = (typeof NAVIGABLE_ROUTES)[number];

export interface BudgetSetAction {
  type: 'budget.set';
  category: BudgetCategory;
  limit: number;
  requiresConfirmation: boolean;
}

export interface BudgetSetManyAction {
  type: 'budget.setMany';
  budgets: Array<{ category: BudgetCategory; limit: number }>;
  requiresConfirmation: boolean;
}

export interface GoalCreateAction {
  type: 'goal.create';
  name: string;
  targetAmount: number;
  monthlyContribution?: number;
  targetDate?: string;
  requiresConfirmation: boolean;
}

export interface NavigateAction {
  type: 'navigate';
  route: NavigableRoute;
}

export type AssistantAction =
  | BudgetSetAction
  | BudgetSetManyAction
  | GoalCreateAction
  | NavigateAction;

/** Respuesta que produce el Worker y consume la app. */
export interface AssistantPayload {
  reply: string;
  actions: AssistantAction[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFinitePositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function isBudgetCategory(value: unknown): value is BudgetCategory {
  return (
    typeof value === 'string' &&
    (BUDGET_CATEGORIES as readonly string[]).includes(value)
  );
}

export function isNavigableRoute(value: unknown): value is NavigableRoute {
  return (
    typeof value === 'string' &&
    (NAVIGABLE_ROUTES as readonly string[]).includes(value)
  );
}

export function isAssistantAction(value: unknown): value is AssistantAction {
  if (!isRecord(value)) return false;

  const type = value.type;
  if (typeof type !== 'string') return false;

  switch (type) {
    case 'budget.set':
      return (
        isBudgetCategory(value.category) &&
        isFinitePositive(value.limit) &&
        typeof value.requiresConfirmation === 'boolean'
      );

    case 'budget.setMany':
      return (
        Array.isArray(value.budgets) &&
        value.budgets.length > 0 &&
        value.budgets.every(
          (item) =>
            isRecord(item) &&
            isBudgetCategory(item.category) &&
            isFinitePositive(item.limit)
        ) &&
        typeof value.requiresConfirmation === 'boolean'
      );

    case 'goal.create':
      return (
        typeof value.name === 'string' &&
        value.name.trim().length > 0 &&
        isFinitePositive(value.targetAmount) &&
        (value.monthlyContribution === undefined ||
          isFinitePositive(value.monthlyContribution)) &&
        (value.targetDate === undefined || typeof value.targetDate === 'string') &&
        typeof value.requiresConfirmation === 'boolean'
      );

    case 'navigate':
      return isNavigableRoute(value.route);

    default:
      return false;
  }
}

/**
 * Normaliza la respuesta cruda del LLM. Descarta acciones inválidas en lugar
 * de rechazar todo el payload, para degradar de forma segura.
 */
export function parseAssistantPayload(raw: unknown): AssistantPayload | null {
  let data: unknown = raw;

  if (typeof raw === 'string') {
    try {
      data = JSON.parse(raw);
    } catch {
      return null;
    }
  }

  if (!isRecord(data) || typeof data.reply !== 'string') {
    return null;
  }

  const actions = Array.isArray(data.actions)
    ? data.actions.filter(isAssistantAction)
    : [];

  return { reply: data.reply, actions };
}

/**
 * JSON Schema para `responseSchema` de Gemini (salida estructurada).
 * Solo usa el subconjunto soportado por la API.
 */
export const ASSISTANT_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description: 'Respuesta conversacional en español para el usuario.',
    },
    actions: {
      type: 'array',
      description: 'Acciones que la app debe ejecutar. Puede ir vacío.',
      items: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: ['budget.set', 'budget.setMany', 'goal.create', 'navigate'],
          },
          category: {
            type: 'string',
            enum: [...BUDGET_CATEGORIES],
          },
          limit: { type: 'number' },
          budgets: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                category: { type: 'string', enum: [...BUDGET_CATEGORIES] },
                limit: { type: 'number' },
              },
              required: ['category', 'limit'],
            },
          },
          name: { type: 'string' },
          targetAmount: { type: 'number' },
          monthlyContribution: { type: 'number' },
          targetDate: { type: 'string' },
          route: { type: 'string', enum: [...NAVIGABLE_ROUTES] },
          requiresConfirmation: { type: 'boolean' },
        },
        required: ['type'],
      },
    },
  },
  required: ['reply', 'actions'],
} as const;
