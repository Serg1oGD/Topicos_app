import {
  BUDGET_CATEGORIES,
  type AssistantAction,
  type BudgetCategory,
} from '../../../shared/assistantContract';
import { setMultipleCategoryBudgets } from '../firestoreService';
import type { SavingsGoal } from '../goalsService';
import { parseAmount } from './amountParser';
import { getAuthenticatedUser, loadUserFinancialContext } from './context';
import { estimateMonthlyCapacity, extractGoalName, monthsToGoal } from './goalsPlanning';
import { detectIntent } from './intents';
import {
  clearPendingAction,
  getAssistantSession,
  type GoalDraft,
} from './session';
import { cancelPendingAction, confirmPendingAction, stagePendingAction } from './actions';
import { tryRemoteAssistant } from './remoteEngine';
import { normalizeText } from './text';
import type { AssistantResponse, UserFinancialContext } from './types';
import { detectCategory, formatMoney, roundTo50 } from './utils';

const DEFAULT_WEIGHTS: Record<BudgetCategory, number> = {
  Comida: 0.30,
  Servicios: 0.22,
  Transporte: 0.15,
  Salud: 0.10,
  Entretenimiento: 0.10,
  Otros: 0.13,
};

// ==========================================================
// Plantillas de respuesta
// ==========================================================

function buildRecommendedBudgets(
  ctx: UserFinancialContext,
  explicitBaseAmount: number | null
): { plan: Record<string, number>; budgetTotal: number; savingsGoal: number; sourceLabel: string } {
  let referenceIncome = explicitBaseAmount ?? ctx.totalIncome;
  let sourceLabel = 'tus ingresos registrados';

  if (explicitBaseAmount) {
    sourceLabel = `el monto base de ${formatMoney(explicitBaseAmount)}`;
  } else if (referenceIncome <= 0) {
    referenceIncome = ctx.totalExpense > 0 ? ctx.totalExpense * 1.15 : 8000;
    sourceLabel =
      ctx.totalExpense > 0
        ? 'tus gastos actuales (como referencia al no tener ingresos registrados)'
        : 'un presupuesto inicial sugerido';
  }

  const savingsGoal = Math.round(referenceIncome * 0.2);
  const budgetTotal = referenceIncome - savingsGoal;

  // Combinar pesos saludables (55%) con hábitos reales del usuario (45%).
  const plan: Record<string, number> = {};
  const rawWeights: Record<string, number> = {};
  let weightSum = 0;

  for (const cat of BUDGET_CATEGORIES) {
    const realShare = ctx.totalExpense > 0 ? (ctx.spentByCategory[cat] || 0) / ctx.totalExpense : 0;
    const blended =
      ctx.totalExpense > 0 ? DEFAULT_WEIGHTS[cat] * 0.55 + realShare * 0.45 : DEFAULT_WEIGHTS[cat];
    rawWeights[cat] = blended;
    weightSum += blended;
  }

  for (const cat of BUDGET_CATEGORIES) {
    plan[cat] = roundTo50((budgetTotal * rawWeights[cat]) / weightSum);
  }

  return { plan, budgetTotal, savingsGoal, sourceLabel };
}

function buildBudgetAnalysis(ctx: UserFinancialContext): string {
  const configuredCategories = BUDGET_CATEGORIES.filter((cat) => (ctx.budgetsByCategory[cat] || 0) > 0);
  if (configuredCategories.length === 0) {
    return (
      'Aún no tienes límites configurados en la sección de Presupuesto.\n\n' +
      'Si quieres, pídeme: "Crea mi presupuesto" y lo configuro automáticamente según tus movimientos.'
    );
  }

  const lines: string[] = ['📊 Análisis de tu presupuesto actual:'];
  const exceeded: string[] = [];
  const nearLimit: string[] = [];

  for (const cat of configuredCategories) {
    const limit = ctx.budgetsByCategory[cat];
    const spent = ctx.spentByCategory[cat] || 0;
    const pct = limit > 0 ? (spent / limit) * 100 : 0;
    const icon = pct > 100 ? '🔴' : pct >= 80 ? '🟡' : '🟢';
    lines.push(`${icon} ${cat}: ${formatMoney(spent)} / ${formatMoney(limit)} (${pct.toFixed(0)}%)`);
    if (pct > 100) exceeded.push(cat);
    else if (pct >= 80) nearLimit.push(cat);
  }

  const unbudgeted = BUDGET_CATEGORIES.filter(
    (cat) => !(ctx.budgetsByCategory[cat] > 0) && (ctx.spentByCategory[cat] || 0) > 0
  );
  if (unbudgeted.length > 0) {
    lines.push(`\nCategorías con gastos sin límite: ${unbudgeted.join(', ')}.`);
  }
  if (exceeded.length > 0) {
    lines.push(`\n⚠️ Superaste el límite en: ${exceeded.join(', ')}. Te conviene reducir gastos ahí o pedirme ajustar el límite.`);
  } else if (nearLimit.length > 0) {
    lines.push(`\n💡 Estás cerca del tope en: ${nearLimit.join(', ')}.`);
  } else {
    lines.push('\n✅ Todas tus categorías presupuestadas van dentro del límite.');
  }

  return lines.join('\n');
}

function buildAdviceResponse(ctx: UserFinancialContext): string {
  const tips: string[] = [];

  if (ctx.totalIncome === 0 && ctx.totalExpense === 0) {
    return (
      'Todavía no tienes ingresos ni gastos registrados en tu cuenta.\n\n' +
      'Consejos para empezar:\n' +
      '1. Registra tus ingresos y gastos diarios en Movimientos.\n' +
      '2. Aplica la regla 50/30/20 (50% necesidades, 30% gustos, 20% ahorro).\n' +
      '3. Pídeme "Crea un presupuesto de 10000" para dejar listos tus límites iniciales.'
    );
  }

  if (ctx.totalIncome > 0) {
    if (ctx.savingsRate < 10) {
      tips.push(
        `• Tu margen de ahorro actual es del ${ctx.savingsRate.toFixed(1)}% (${formatMoney(ctx.balance)}). Intenta llevarlo al menos al 15%-20% separando el ahorro al recibir tus ingresos.`
      );
    } else if (ctx.savingsRate < 20) {
      tips.push(
        `• Ahorras un ${ctx.savingsRate.toFixed(1)}% de tus ingresos (${formatMoney(ctx.balance)}). Estás muy cerca de la meta ideal del 20%.`
      );
    } else {
      tips.push(
        `• ¡Buen trabajo! Mantienes una tasa de ahorro del ${ctx.savingsRate.toFixed(1)}% (${formatMoney(ctx.balance)}). Considera destinar una parte a un fondo de emergencia (3-6 meses de gastos).`
      );
    }
  } else {
    tips.push(
      `• Tienes ${formatMoney(ctx.totalExpense)} en gastos registrados pero aún no registras ingresos; agrégalos para calcular tu capacidad real de ahorro.`
    );
  }

  if (ctx.topExpenseCategory) {
    const potentialSave = ctx.topExpenseCategory.amount * 0.15;
    tips.push(
      `• Tu mayor gasto está en ${ctx.topExpenseCategory.category} (${formatMoney(ctx.topExpenseCategory.amount)}). Reducir un 15% ahí te liberaría ${formatMoney(potentialSave)} al mes.`
    );
  }

  const exceeded = BUDGET_CATEGORIES.filter(
    (cat) => (ctx.budgetsByCategory[cat] || 0) > 0 && (ctx.spentByCategory[cat] || 0) > ctx.budgetsByCategory[cat]
  );
  if (exceeded.length > 0) {
    tips.push(`• Revisa ${exceeded.join(', ')}, donde ya superaste el límite presupuestado.`);
  } else {
    tips.push('• Si quieres, puedo ajustar automáticamente tus límites diciendo: "Optimiza mi presupuesto".');
  }

  return `💡 Consejos personalizados para ${ctx.userLabel}:\n\n${tips.join('\n')}`;
}

function buildSummaryResponse(ctx: UserFinancialContext): string {
  const recentLines =
    ctx.recentTransactions.length > 0
      ? '\n\nÚltimos movimientos:\n' +
        ctx.recentTransactions
          .map((tx) => `• ${tx.title} (${tx.category}): ${tx.type === 'income' ? '+' : '-'}${formatMoney(tx.amount)}`)
          .join('\n')
      : '\n\nNo tienes movimientos recientes.';

  return (
    `Resumen financiero de ${ctx.userLabel}:\n` +
    `• Balance actual: ${formatMoney(ctx.balance)}\n` +
    `• Ingresos totales: ${formatMoney(ctx.totalIncome)}\n` +
    `• Gastos totales: ${formatMoney(ctx.totalExpense)}` +
    recentLines
  );
}

function buildSpendingResponse(ctx: UserFinancialContext, category: BudgetCategory): string {
  const spent = ctx.spentByCategory[category] || 0;
  const share = ctx.totalExpense > 0 ? (spent / ctx.totalExpense) * 100 : 0;
  const limit = ctx.budgetsByCategory[category];
  const limitNote = limit
    ? `\nTu límite configurado es ${formatMoney(limit)} (${((spent / limit) * 100).toFixed(0)}% utilizado).`
    : '\nAún no tienes un límite definido para esta categoría.';

  return `En ${category} llevas ${formatMoney(spent)} (${share.toFixed(1)}% de tus gastos totales).${limitNote}`;
}

function buildTopExpenseResponse(ctx: UserFinancialContext): string {
  if (!ctx.topExpenseCategory) {
    return 'Aún no tienes gastos registrados en tu cuenta.';
  }
  const share = ctx.totalExpense > 0 ? (ctx.topExpenseCategory.amount / ctx.totalExpense) * 100 : 0;
  return (
    `Tu categoría con mayor gasto es ${ctx.topExpenseCategory.category} con ${formatMoney(ctx.topExpenseCategory.amount)} ` +
    `(${share.toFixed(1)}% de tus ${formatMoney(ctx.totalExpense)} en gastos).`
  );
}

function buildGreeting(ctx: UserFinancialContext): string {
  return (
    `¡Hola ${ctx.userLabel}! Soy tu asistente financiero.\n\n` +
    `Tu balance actual es ${formatMoney(ctx.balance)}.\n` +
    'Puedo ayudarte a consultar tus gastos, analizar tu presupuesto, darte consejos para ahorrar o ajustar tus límites.'
  );
}

function buildFallback(ctx: UserFinancialContext): string {
  return (
    `Hola ${ctx.userLabel}, tu balance actual es ${formatMoney(ctx.balance)} ` +
    `(Ingresos: ${formatMoney(ctx.totalIncome)} | Gastos: ${formatMoney(ctx.totalExpense)}).\n\n` +
    'Puedo ayudarte con:\n' +
    '• Preguntas sobre tus gastos, ingresos o categorías.\n' +
    '• Consejos personalizados para ahorrar más.\n' +
    '• Crear o ajustar tu presupuesto (ej. "Crea mi presupuesto" o "Pon Comida en 2500").\n' +
    '• Crear metas de ahorro (ej. "Quiero ahorrar para un iPhone de 18000").'
  );
}

// ==========================================================
// Propuestas de acción (requieren confirmación)
// ==========================================================

function proposeBudgetSet(
  ctx: UserFinancialContext,
  prompt: string
): AssistantResponse {
  const category = detectCategory(normalizeText(prompt));
  const amount = parseAmount(prompt);

  if (!category || amount === null) {
    return {
      text:
        'Para ajustar un límite necesito la categoría y el monto. ' +
        'Por ejemplo: "Pon Comida en 2500".',
    };
  }

  const previous: Record<string, number> = {};
  if ((ctx.budgetsByCategory[category] || 0) > 0) {
    previous[category] = ctx.budgetsByCategory[category];
  }

  const action: AssistantAction = {
    type: 'budget.set',
    category,
    limit: amount,
    requiresConfirmation: true,
  };
  stagePendingAction(action, previous);

  const currentSpent = ctx.spentByCategory[category] || 0;
  const previousLine = previous[category]
    ? `\nLímite anterior: ${formatMoney(previous[category])}.`
    : '\nAún no tenías un límite en esta categoría.';

  return {
    text:
      `Voy a ajustar el presupuesto de ${category} a ${formatMoney(amount)}.` +
      `\nGasto actual en ${category}: ${formatMoney(currentSpent)}.` +
      previousLine +
      '\n\n¿Confirmas el cambio?',
    pendingAction: action,
  };
}

function proposeBudgetCreate(
  ctx: UserFinancialContext,
  prompt: string
): AssistantResponse {
  const explicitBase = parseAmount(prompt);
  const { plan, budgetTotal, savingsGoal, sourceLabel } = buildRecommendedBudgets(ctx, explicitBase);

  const action: AssistantAction = {
    type: 'budget.setMany',
    budgets: BUDGET_CATEGORIES.map((category) => ({ category, limit: plan[category] })),
    requiresConfirmation: true,
  };
  stagePendingAction(action, { ...ctx.budgetsByCategory });

  const breakdown = BUDGET_CATEGORIES.map((cat) => `• ${cat}: ${formatMoney(plan[cat])}`).join('\n');

  return {
    text:
      `Propuesta de presupuesto basada en ${sourceLabel}:\n\n` +
      `${breakdown}\n\n` +
      `Total asignado a gastos: ${formatMoney(budgetTotal)}\n` +
      `Meta de ahorro sugerida (~20%): ${formatMoney(savingsGoal)}\n\n` +
      '¿Confirmas que guarde este presupuesto?',
    pendingAction: action,
  };
}

// ==========================================================
// Metas de ahorro
// ==========================================================

function buildGoalListResponse(goals: SavingsGoal[]): string {
  if (goals.length === 0) {
    return (
      'Aún no tienes metas de ahorro.\n\n' +
      'Puedes crear una diciendo, por ejemplo: "Quiero ahorrar para un iPhone de 18000".'
    );
  }

  const lines = goals.map((goal) => {
    const pct = goal.targetAmount > 0
      ? Math.min(100, (goal.savedAmount / goal.targetAmount) * 100)
      : 0;
    const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
    return (
      `• ${goal.name}: ${formatMoney(goal.savedAmount)} / ${formatMoney(goal.targetAmount)} (${pct.toFixed(0)}%)\n` +
      `  Faltan ${formatMoney(remaining)}.`
    );
  });

  return `🎯 Tus metas de ahorro:\n\n${lines.join('\n')}`;
}

function proposeGoalFromDraft(
  draft: GoalDraft,
  ctx: UserFinancialContext
): AssistantResponse {
  if (!draft.name && draft.targetAmount === undefined) {
    return { text: '¿Para qué quieres ahorrar y cuál es el precio aproximado?' };
  }

  if (!draft.name) {
    return { text: '¿Cómo quieres llamar a esta meta? (por ejemplo, "iPhone 16")' };
  }

  if (draft.targetAmount === undefined) {
    return {
      text:
        'No tengo acceso a precios en tiempo real. ' +
        `¿Cuál es el precio aproximado de ${draft.name}?`,
    };
  }

  const capacity = estimateMonthlyCapacity(ctx);
  const contribution = draft.monthlyContribution ?? Math.round(capacity);
  const months = monthsToGoal(draft.targetAmount, 0, contribution);

  const action: AssistantAction = {
    type: 'goal.create',
    name: draft.name,
    targetAmount: draft.targetAmount,
    monthlyContribution: contribution,
    requiresConfirmation: true,
  };
  stagePendingAction(action);

  const planLine =
    contribution > 0 && months !== null
      ? `Con una aportación de ${formatMoney(contribution)}/mes llegarías en ~${months} ${months === 1 ? 'mes' : 'meses'}.`
      : 'No detecto capacidad de ahorro positiva este periodo; puedes asignar una aportación manual más adelante.';

  return {
    text:
      `Voy a crear la meta "${draft.name}" de ${formatMoney(draft.targetAmount)}.\n` +
      `${planLine}\n\n¿Confirmas la meta?`,
    pendingAction: action,
  };
}

function handleGoalCreate(
  prompt: string,
  ctx: UserFinancialContext,
  session: ReturnType<typeof getAssistantSession>
): AssistantResponse {
  const draft = session.pendingGoal ?? {};
  const detectedName = extractGoalName(prompt);
  const detectedAmount = parseAmount(prompt);

  const nextDraft: GoalDraft = {
    name: detectedName ?? draft.name,
    targetAmount: detectedAmount ?? draft.targetAmount,
    monthlyContribution: draft.monthlyContribution,
  };
  session.pendingGoal = nextDraft;

  return proposeGoalFromDraft(nextDraft, ctx);
}

// ==========================================================
// Deshacer cambios de presupuesto
// ==========================================================

/**
 * Restaura los presupuestos previos del usuario autenticado (deshacer cambio del asistente).
 */
export async function restoreUserBudgets(previousBudgets: Record<string, number>): Promise<void> {
  const { uid } = getAuthenticatedUser();
  await setMultipleCategoryBudgets(uid, previousBudgets);
}

// ==========================================================
// Punto de entrada
// ==========================================================

export async function askFinancialAssistant(prompt: string): Promise<AssistantResponse> {
  const { uid, label } = getAuthenticatedUser();
  const session = getAssistantSession(uid);
  const normalized = normalizeText(prompt);

  if (session.pending) {
    const intent = detectIntent(prompt);
    if (intent === 'confirm') return confirmPendingAction();
    if (intent === 'cancel') return cancelPendingAction();
    // Cualquier otra intención descarta la propuesta anterior.
    clearPendingAction(session);
  }

  const previousIntent = session.lastIntent;
  const intent = detectIntent(prompt);

  if (intent === 'other_user_data') {
    return {
      text:
        `Por privacidad y seguridad, solo tengo acceso a tus propios datos financieros (${label}). ` +
        'No puedo consultar ni modificar cuentas o movimientos de otros usuarios.',
    };
  }

  if (intent === 'confirm') {
    return { text: 'No hay ninguna acción pendiente por confirmar.' };
  }
  if (intent === 'cancel') {
    if (session.pendingGoal) {
      session.pendingGoal = null;
      return { text: 'De acuerdo, cancelé la meta.' };
    }
    return { text: 'No hay nada que cancelar.' };
  }

  const ctx = await loadUserFinancialContext();
  session.lastIntent = intent;

  // Continuidad del flujo de metas: el usuario responde con el precio o el modelo.
  if (session.pendingGoal) {
    if (intent === 'goal_create' || intent === 'unknown') {
      return handleGoalCreate(prompt, ctx, session);
    }
    if (intent !== 'goal_list') {
      session.pendingGoal = null;
    }
  }

  const category = detectCategory(normalized);
  if (category) session.lastCategory = category;

  // El motor remoto (Gemini) enriquece la conversación libre; las mutaciones
  // de presupuesto/metas siguen siendo deterministas y locales.
  const isFollowUp =
    category !== null &&
    (previousIntent === 'spending_by_category' || previousIntent === 'budget_set');
  const remoteEligible =
    !isFollowUp &&
    (intent === 'budget_analysis' ||
      intent === 'spending_by_category' ||
      intent === 'top_expense' ||
      intent === 'summary' ||
      intent === 'advice' ||
      intent === 'greeting' ||
      intent === 'unknown');

  if (remoteEligible) {
    const remote = await tryRemoteAssistant(prompt, ctx);
    if (remote) return remote;
  }

  switch (intent) {
    case 'goal_create':
      return handleGoalCreate(prompt, ctx, session);

    case 'goal_list': {
      const goals = ctx.goals;
      return { text: buildGoalListResponse(goals) };
    }

    case 'budget_set':
      return proposeBudgetSet(ctx, prompt);

    case 'budget_create':
      return proposeBudgetCreate(ctx, prompt);

    case 'budget_analysis':
      return { text: buildBudgetAnalysis(ctx) };

    case 'spending_by_category':
      return {
        text: buildSpendingResponse(ctx, category ?? session.lastCategory ?? 'Otros'),
      };

    case 'top_expense':
      return { text: buildTopExpenseResponse(ctx) };

    case 'summary':
      return { text: buildSummaryResponse(ctx) };

    case 'advice':
      return { text: buildAdviceResponse(ctx) };

    case 'greeting':
      return { text: buildGreeting(ctx) };

    default:
      // Memoria corta: "¿y en comida?" continúa la última consulta.
      if (
        (previousIntent === 'spending_by_category' || previousIntent === 'budget_set') &&
        category
      ) {
        return { text: buildSpendingResponse(ctx, category) };
      }
      return { text: buildFallback(ctx) };
  }
}
