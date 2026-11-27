import { auth } from './firebaseConfig';
import {
  BUDGET_CATEGORIES,
  BudgetCategory,
  getUserBudgets,
  getUserTransactions,
  setCategoryBudget,
  setMultipleCategoryBudgets,
  Transaction,
} from './firestoreService';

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
}

export interface BudgetUpdateSummary {
  applied: Record<string, number>;
  previous: Record<string, number>;
}

export interface AssistantResponse {
  text: string;
  budgetUpdate?: BudgetUpdateSummary;
}

const DEFAULT_WEIGHTS: Record<BudgetCategory, number> = {
  Comida: 0.30,
  Servicios: 0.22,
  Transporte: 0.15,
  Salud: 0.10,
  Entretenimiento: 0.10,
  Otros: 0.13,
};

const CATEGORY_KEYWORDS: Record<BudgetCategory, string[]> = {
  Comida: ['comida', 'alimento', 'alimentos', 'super', 'supermercado', 'restaurante', 'despensa'],
  Transporte: ['transporte', 'uber', 'didi', 'taxi', 'gasolina', 'camion', 'metro', 'pasaje'],
  Entretenimiento: ['entretenimiento', 'ocio', 'cine', 'streaming', 'netflix', 'juego', 'salida'],
  Servicios: ['servicios', 'servicio', 'luz', 'agua', 'internet', 'telefono', 'renta', 'gas'],
  Salud: ['salud', 'medico', 'doctor', 'farmacia', 'medicina', 'hospital', 'consulta'],
  Otros: ['otros', 'otro', 'varios', 'ropa', 'compras'],
};

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function formatMoney(amount: number): string {
  return `$${amount.toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function roundTo50(value: number): number {
  return Math.max(100, Math.round(value / 50) * 50);
}

function getAuthenticatedUser(): { uid: string; label: string } {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Debes iniciar sesión para que el asistente consulte tus datos financieros.');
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
  const [transactions, budgets] = await Promise.all([
    getUserTransactions(uid, 200),
    getUserBudgets(uid),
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
  };
}

function detectCategory(normalizedPrompt: string): BudgetCategory | null {
  for (const category of BUDGET_CATEGORIES) {
    const keywords = CATEGORY_KEYWORDS[category];
    if (keywords.some((kw) => normalizedPrompt.includes(kw))) {
      return category;
    }
  }
  return null;
}

function extractAmount(prompt: string): number | null {
  const match = prompt.replace(/,/g, '').match(/\b(\d+(?:\.\d{1,2})?)\b/);
  if (!match) return null;
  const parsed = parseFloat(match[1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function isOtherUserDataRequest(normalizedPrompt: string): boolean {
  const patterns = [
    'otro usuario',
    'otra persona',
    'otra cuenta',
    'demas usuarios',
    'todos los usuarios',
    'otros usuarios',
    'de mi amigo',
    'de otro',
  ];
  return patterns.some((p) => normalizedPrompt.includes(p));
}

function isBudgetMutationRequest(normalizedPrompt: string): boolean {
  const hasBudgetWord =
    normalizedPrompt.includes('presupuesto') ||
    normalizedPrompt.includes('limite') ||
    normalizedPrompt.includes('tope');
  const hasActionVerb = [
    'crea',
    'dame',
    'genera',
    'haz',
    'arma',
    'calcula',
    'sugiere',
    'modifica',
    'ajusta',
    'actualiza',
    'cambia',
    'pon',
    'asigna',
    'establece',
    'fija',
    'optimiza',
    'configura',
  ].some((verb) => normalizedPrompt.includes(verb));

  const hasCategoryAndAmount =
    detectCategory(normalizedPrompt) !== null && extractAmount(normalizedPrompt) !== null;

  return hasActionVerb && (hasBudgetWord || hasCategoryAndAmount);
}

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

  // Combinar pesos saludables (50%) con hábitos reales del usuario (50%) si tiene gastos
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

/**
 * Restaura los presupuestos previos del usuario autenticado (deshacer cambio del asistente).
 */
export async function restoreUserBudgets(previousBudgets: Record<string, number>): Promise<void> {
  const { uid } = getAuthenticatedUser();
  await setMultipleCategoryBudgets(uid, previousBudgets);
}

/**
 * Procesa una consulta del usuario usando exclusivamente sus propios datos en Firestore
 * y permite modificar la sección de Presupuesto cuando lo solicita.
 */
export async function askFinancialAssistant(prompt: string): Promise<AssistantResponse> {
  const { uid, label } = getAuthenticatedUser();
  const normalized = normalizeText(prompt);

  if (isOtherUserDataRequest(normalized)) {
    return {
      text:
        `Por privacidad y seguridad, solo tengo acceso a tus propios datos financieros (${label}). ` +
        'No puedo consultar ni modificar cuentas o movimientos de otros usuarios.',
    };
  }

  const ctx = await loadUserFinancialContext();

  // 1. Modificación de presupuesto (categoría específica o presupuesto completo)
  if (isBudgetMutationRequest(normalized)) {
    const targetCategory = detectCategory(normalized);
    const amount = extractAmount(prompt);

    if (targetCategory && amount) {
      const previous: Record<string, number> = {};
      if (ctx.budgetsByCategory[targetCategory] > 0) {
        previous[targetCategory] = ctx.budgetsByCategory[targetCategory];
      }
      await setCategoryBudget(uid, targetCategory, amount);

      return {
        text:
          `✅ Listo, actualicé tu presupuesto de ${targetCategory} a ${formatMoney(amount)} en la sección Presupuesto.` +
          `\nGasto actual en ${targetCategory}: ${formatMoney(ctx.spentByCategory[targetCategory] || 0)}.`,
        budgetUpdate: {
          applied: { [targetCategory]: amount },
          previous,
        },
      };
    }

    const { plan, budgetTotal, savingsGoal, sourceLabel } = buildRecommendedBudgets(ctx, amount);
    const previous = { ...ctx.budgetsByCategory };
    await setMultipleCategoryBudgets(uid, plan);

    const breakdown = BUDGET_CATEGORIES.map((cat) => `• ${cat}: ${formatMoney(plan[cat])}`).join('\n');

    return {
      text:
        `✅ Creé y guardé tu presupuesto en la sección Presupuesto basado en ${sourceLabel}:\n\n` +
        `${breakdown}\n\n` +
        `Total asignado a gastos: ${formatMoney(budgetTotal)}\n` +
        `Meta de ahorro sugerida (~20%): ${formatMoney(savingsGoal)}`,
      budgetUpdate: {
        applied: plan,
        previous,
      },
    };
  }

  // 2. Consulta de gasto por categoría específica
  const mentionedCategory = detectCategory(normalized);
  if (
    mentionedCategory &&
    (normalized.includes('cuanto') || normalized.includes('gast') || normalized.includes('categoria'))
  ) {
    const spent = ctx.spentByCategory[mentionedCategory] || 0;
    const share = ctx.totalExpense > 0 ? (spent / ctx.totalExpense) * 100 : 0;
    const limit = ctx.budgetsByCategory[mentionedCategory];
    const limitNote = limit
      ? `\nTu límite configurado es ${formatMoney(limit)} (${((spent / limit) * 100).toFixed(0)}% utilizado).`
      : '\nAún no tienes un límite definido para esta categoría.';

    return {
      text: `En ${mentionedCategory} llevas ${formatMoney(spent)} (${share.toFixed(1)}% de tus gastos totales).${limitNote}`,
    };
  }

  // 3. Análisis de presupuesto
  if (normalized.includes('presupuesto') || normalized.includes('limite')) {
    return { text: buildBudgetAnalysis(ctx) };
  }

  // 4. ¿En qué gasto más?
  if (normalized.includes('en que gasto mas') || normalized.includes('mayor gasto') || normalized.includes('top')) {
    if (!ctx.topExpenseCategory) {
      return { text: 'Aún no tienes gastos registrados en tu cuenta.' };
    }
    const share = ctx.totalExpense > 0 ? (ctx.topExpenseCategory.amount / ctx.totalExpense) * 100 : 0;
    return {
      text:
        `Tu categoría con mayor gasto es ${ctx.topExpenseCategory.category} con ${formatMoney(ctx.topExpenseCategory.amount)} ` +
        `(${share.toFixed(1)}% de tus ${formatMoney(ctx.totalExpense)} en gastos).`,
    };
  }

  // 5. Balance / Ingresos / Gastos / Movimientos
  if (
    normalized.includes('balance') ||
    normalized.includes('saldo') ||
    normalized.includes('resumen') ||
    normalized.includes('ingreso') ||
    normalized.includes('gasto') ||
    normalized.includes('movimiento')
  ) {
    const recentLines =
      ctx.recentTransactions.length > 0
        ? '\n\nÚltimos movimientos:\n' +
          ctx.recentTransactions
            .map((tx) => `• ${tx.title} (${tx.category}): ${tx.type === 'income' ? '+' : '-'}${formatMoney(tx.amount)}`)
            .join('\n')
        : '\n\nNo tienes movimientos recientes.';

    return {
      text:
        `Resumen financiero de ${ctx.userLabel}:\n` +
        `• Balance actual: ${formatMoney(ctx.balance)}\n` +
        `• Ingresos totales: ${formatMoney(ctx.totalIncome)}\n` +
        `• Gastos totales: ${formatMoney(ctx.totalExpense)}` +
        recentLines,
    };
  }

  // 6. Consejos y ahorro
  if (
    normalized.includes('ahorr') ||
    normalized.includes('consejo') ||
    normalized.includes('tip') ||
    normalized.includes('recomend') ||
    normalized.includes('salud') ||
    normalized.includes('ayuda')
  ) {
    return { text: buildAdviceResponse(ctx) };
  }

  // 7. Respuesta general contextualizada
  return {
    text:
      `Hola ${ctx.userLabel}, tu balance actual es ${formatMoney(ctx.balance)} ` +
      `(Ingresos: ${formatMoney(ctx.totalIncome)} | Gastos: ${formatMoney(ctx.totalExpense)}).\n\n` +
      'Puedo ayudarte con:\n' +
      '• Preguntas sobre tus gastos, ingresos o categorías.\n' +
      '• Consejos personalizados para ahorrar más.\n' +
      '• Crear o ajustar tu presupuesto (ej. "Crea mi presupuesto" o "Pon Comida en 2500").',
  };
}
