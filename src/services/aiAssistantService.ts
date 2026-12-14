import { containsKeyword } from './assistant/text';
import {
  AppNavRoute,
  buildActivityOrOrderingResponse,
  CreatedTransactionSummary,
  detectNavigationOrder,
  executeTransactionOrder,
  GoalDepositSummary,
  isActivityOrOrderingQuery,
  parseTransactionOrder,
  tryExecuteGoalDepositOrder,
  undoAssistantTransaction,
} from './assistantOrdersAndActivity';
import { auth } from './firebaseConfig';
import {
  calculateCompoundProjection,
  isBettingQuery,
  isInvestingQuery,
  parseAndAnalyzeOdds,
  summarizeBettingAndInvesting,
} from './bettingAndInvestmentsService';
import { buildExpenseAnalysisReport } from './expenseAnalysisService';
import {
  BUDGET_CATEGORIES,
  Budget,
  BudgetCategory,
  getUserBudgets,
  getUserTransactions,
  setCategoryBudget,
  setMultipleCategoryBudgets,
  Transaction,
} from './firestoreService';
import {
  findBestProductPriceWithLive,
  ProductPriceResult,
  saveCustomProductPrice,
  searchProductPricesWithLive,
} from './productPriceService';
import {
  addGoal,
  deleteGoal,
  depositToGoal,
  findMatchingGoal,
  getGoalsSummary,
  GoalCategory,
  inferGoalCategory,
  loadGoals,
  SavingsGoal,
} from './savingsGoalsService';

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
  allTransactions: Transaction[];
  allBudgets: Budget[];
  goals: SavingsGoal[];
  totalSavedInGoals: number;
  freeBalance: number;
}

export interface BudgetUpdateSummary {
  applied: Record<string, number>;
  previous: Record<string, number>;
}

export interface GoalCreationSuggestion {
  name: string;
  targetAmount: number;
  category: GoalCategory;
}

export interface AssistantQuickAction {
  label: string;
  prompt: string;
}

export type AssistantTopic =
  | 'betting'
  | 'investing'
  | 'price_lookup'
  | 'expenses'
  | 'budget'
  | 'goals';

export interface AssistantHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AssistantConversationState {
  pendingProductName?: string;
  lastCategory?: BudgetCategory;
  lastTopic?: AssistantTopic;
  history?: AssistantHistoryTurn[];
  lastEvaluatedProduct?: {
    name: string;
    price: number;
    category: GoalCategory;
    isEstimatedPrice: boolean;
  };
}

export type {
  AppNavRoute,
  CreatedTransactionSummary,
  GoalDepositSummary,
};
export { undoAssistantTransaction };

export interface AssistantResponse {
  text: string;
  budgetUpdate?: BudgetUpdateSummary;
  createdGoal?: SavingsGoal;
  createdTransaction?: CreatedTransactionSummary;
  goalDeposit?: GoalDepositSummary;
  goalSuggestion?: GoalCreationSuggestion;
  navigateToGoals?: boolean;
  navigateToAnalysis?: boolean;
  navigateRoute?: { route: AppNavRoute; label: string };
  webSearchQuery?: string;
  priceResults?: ProductPriceResult[];
  quickReplies?: AssistantQuickAction[];
  conversationState?: AssistantConversationState;
}

const USD_TO_MXN_RATE = 18.5;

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

function formatMoney(amount: number, currency: 'MXN' | 'USD' = 'MXN'): string {
  if (currency === 'USD') {
    return `$${amount.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} USD`;
  }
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
 * Carga exclusivamente los movimientos, presupuestos y metas del usuario autenticado.
 */
export async function loadUserFinancialContext(): Promise<UserFinancialContext> {
  const { uid, label } = getAuthenticatedUser();
  const [transactions, budgets, goals] = await Promise.all([
    getUserTransactions(uid, 200),
    getUserBudgets(uid),
    loadGoals(uid),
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

  const grossBalance = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome) * 100 : 0;
  const goalsSummary = getGoalsSummary(goals);
  const balance = grossBalance - goalsSummary.totalSaved;
  const freeBalance = balance;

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
    allTransactions: transactions,
    allBudgets: budgets,
    goals,
    totalSavedInGoals: goalsSummary.totalSaved,
    freeBalance,
  };
}

function detectCategory(normalizedPrompt: string): BudgetCategory | null {
  for (const category of BUDGET_CATEGORIES) {
    const keywords = CATEGORY_KEYWORDS[category];
    if (keywords.some((kw) => containsKeyword(normalizedPrompt, kw))) {
      return category;
    }
  }
  return null;
}

function isTraitProductSearch(normalized: string): boolean {
  const traitTriggers = [
    'busco ',
    'buscame ',
    'recomiendame ',
    'que me recomiendas',
    'necesito un',
    'necesito una',
    'algo para',
    'rasgos',
    'caracteristicas',
    'cancelacion de ruido',
    'buena camara',
    'buena bateria',
    'pantalla grande',
    'para programar',
    'para estudiar',
    'para correr',
    'sin aceite',
    'menos de ',
    'economico',
    'barato',
    'barata',
    'gama alta',
    'calidad precio',
  ];
  return traitTriggers.some((p) => normalized.includes(p));
}

function extractSimpleAmount(prompt: string): number | null {
  const cleaned = prompt.replace(/,/g, '');
  const match = cleaned.match(/\b(\d+(?:\.\d{1,2})?)\s*(mil|k)?\b/i);
  if (!match) return null;
  const base = parseFloat(match[1]);
  if (!Number.isFinite(base) || base <= 0) return null;
  const multiplier = match[2] ? 1000 : 1;
  return base * multiplier;
}

/**
 * Extrae precios explícitos evitando confundir números de modelo (ej. "iPhone 18", "PS5", "Switch 2").
 */
function extractExplicitPriceMxn(
  prompt: string
): { amountMxn: number; originalUsd?: number } | null {
  const normalized = normalizeText(prompt);

  // 1. Monto con símbolo $ explícito: "$34,999", "$1800 usd", "$25 mil"
  const dollarMatch = prompt.match(
    /\$\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(mil|k)?\s*(usd|dolares|dólares|dlls|mxn|pesos)?/i
  );
  if (dollarMatch) {
    const base = parseFloat(dollarMatch[1].replace(/,/g, ''));
    if (Number.isFinite(base) && base > 0) {
      const mult = dollarMatch[2] ? 1000 : 1;
      const raw = base * mult;
      const isUsd = Boolean(dollarMatch[3] && /usd|dolar|dlls/i.test(dollarMatch[3]));
      return isUsd
        ? { amountMxn: Math.round(raw * USD_TO_MXN_RATE), originalUsd: raw }
        : { amountMxn: raw };
    }
  }

  // 2. Monto seguido de unidad explícita: "35 mil", "35k", "3500 pesos", "1200 usd"
  const unitMatch = normalized.match(
    /\b(\d[\d,]*(?:\.\d{1,2})?)\s*(mil|k|pesos|mxn|usd|dolares|dlls)\b/i
  );
  if (unitMatch) {
    const base = parseFloat(unitMatch[1].replace(/,/g, ''));
    if (Number.isFinite(base) && base > 0) {
      const unit = unitMatch[2].toLowerCase();
      if (unit === 'mil' || unit === 'k') {
        return { amountMxn: base * 1000 };
      }
      if (unit === 'usd' || unit === 'dolares' || unit === 'dlls') {
        return { amountMxn: Math.round(base * USD_TO_MXN_RATE), originalUsd: base };
      }
      return { amountMxn: base };
    }
  }

  // 3. Preposición de precio ("cuesta 32000", "vale 15000", "de 4500", "en 12000")
  // Evita confundir capacidades/especificaciones ("de 256 gb", "de 512 gb", "de 120 hz") con precios.
  const contextMatch = normalized.match(
    /(?:cuesta|vale|son|precio(?:\s+de)?|de|en|por|unos|aprox(?:imadamente)?)\s+(\d[\d,]*(?:\.\d{1,2})?)(?!\s*(?:gb|tb|mb|hz|pulgadas|mp|w|ram|generacion|gen|anos|meses|dias|horas)\b)\b/i
  );
  if (contextMatch) {
    const base = parseFloat(contextMatch[1].replace(/,/g, ''));
    // Evitar confundir números de versión cortos ("de 2", "18") cuando no tienen unidad
    if (Number.isFinite(base) && base >= 100) {
      return { amountMxn: base };
    }
  }

  return null;
}

function cleanProductName(raw: string): string {
  const trimmed = raw
    .replace(/[¿?¡!.,]/g, ' ')
    .replace(/\b(?:con el dinero que tengo|con lo que tengo|con mi dinero|con mi balance|con mi saldo|ahora mismo|actualmente|hoy)\b/gi, '')
    .replace(/\b(?:que cuesta|que vale|cuesta|vale|aprox(?:imadamente)?)\b.*$/i, '')
    .replace(/\b(?:de|por|en)\s+\$?\s*\d[\d,]*(?:\.\d{1,2})?\s*(?:mil|k|pesos|mxn|usd|dolares|dólares|dlls)?\b.*$/i, '')
    .replace(/^(?:el|la|los|las|un|una|unos|unas)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function extractFreeformProductName(prompt: string): string {
  const match = prompt.match(
    /(?:comprar(?:me)?|adquirir|tener|ahorrar\s+para|meta\s+(?:de|para)|precios?\s+(?:de|del)|cuesta\s+(?:el|la|un|una)?|vale\s+(?:el|la|un|una)?|sale\s+(?:el|la|un|una)?|busca(?:r|me)?\s+(?:el\s+precio\s+(?:de|del)\s+|precios?\s+(?:de|del)\s+)?|cotiza(?:r|me)?\s+|para)\s+(.+)/i
  );
  if (!match) return '';
  return cleanProductName(match[1]);
}

function isPriceLookupQuery(normalized: string): boolean {
  const pricePatterns = [
    'busca el precio',
    'busca precio',
    'busca precios',
    'buscame el precio',
    'buscame precio',
    'buscame precios',
    'buscar precio',
    'buscar el precio',
    'cuanto cuesta',
    'cuanto vale',
    'cuanto sale',
    'que precio tiene',
    'dime el precio',
    'precio de',
    'precio del',
    'precios de',
    'cotiza',
    'en cuanto anda',
    'en cuanto esta',
  ];
  return pricePatterns.some((p) => normalized.includes(p));
}

function isExpenseAnalysisQuery(normalized: string): boolean {
  const patterns = [
    'analiza mis gastos',
    'analisis de gastos',
    'analisis de mis gastos',
    'en que se me va',
    'donde se va mi dinero',
    'gastos hormiga',
    'gasto diario',
    'promedio de gasto',
    'como van mis gastos',
    'patrones de gasto',
  ];
  return patterns.some((p) => normalized.includes(p));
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

function isCasualBuyQuery(normalized: string): boolean {
  const casualPatterns = [
    'puedo comprar',
    'me puedo comprar',
    'podria comprar',
    'me alcanza',
    'tengo suficiente',
    'me da el dinero',
    'con el dinero que tengo',
    'con lo que tengo',
    'con mi dinero',
    'con mi balance',
    'con mi saldo',
    'quiero comprar',
    'me gustaria comprar',
    'quisiera comprar',
    'pienso comprar',
    'planeo comprar',
    'cuanto me falta para',
    'como compro',
    'como puedo comprar',
    'me conviene comprar',
    'cuanto cuesta',
    'cuanto vale',
    'cuanto sale',
    'busca el precio',
    'busca precios',
    'buscame el precio',
    'buscame precios',
    'buscar precio',
    'precio de',
    'precio del',
    'precios de',
    'precio',
    'producto',
  ];
  return casualPatterns.some((p) => normalized.includes(p));
}

function isGoalsStatusQuery(normalized: string): boolean {
  if (
    normalized.includes('crea') ||
    normalized.includes('genera') ||
    normalized.includes('agrega') ||
    normalized.includes('nueva meta')
  ) {
    return false;
  }
  return (
    normalized.includes('mis metas') ||
    normalized.includes('como van mis metas') ||
    normalized.includes('como voy con mis metas') ||
    normalized.includes('metas de ahorro') ||
    normalized.includes('mis ahorros') ||
    normalized.includes('apartado de ahorro')
  );
}

function isGoalCreationRequest(
  normalized: string,
  conversationState?: AssistantConversationState
): boolean {
  const hasGoalNoun =
    normalized.includes('meta') ||
    normalized.includes('objetivo') ||
    normalized.includes('ahorrar para');
  const hasCreateVerb = [
    'crea',
    'crear',
    'genera',
    'generar',
    'agrega',
    'agregar',
    'guarda',
    'guardar',
    'anade',
    'nueva',
    'nuevo',
    'pon',
    'haz',
    'arma',
    'quiero ahorrar para',
  ].some((v) => normalized.includes(v));

  if (hasGoalNoun && hasCreateVerb) return true;

  if (
    conversationState?.lastEvaluatedProduct &&
    ['si', 'si por favor', 'creala', 'crealo', 'hazla', 'guardala', 'crea la meta', 'si crea la meta'].some(
      (phrase) => normalized === phrase || normalized.includes(phrase)
    )
  ) {
    return true;
  }

  return false;
}

function isBudgetMutationRequest(normalizedPrompt: string): boolean {
  if (normalizedPrompt.includes('meta')) return false;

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
    detectCategory(normalizedPrompt) !== null && extractSimpleAmount(normalizedPrompt) !== null;

  return hasActionVerb && (hasBudgetWord || hasCategoryAndAmount);
}

function isMonthlySavingsSimulation(normalized: string): boolean {
  return (
    (normalized.includes('si ahorro') || normalized.includes('ahorrando')) &&
    extractSimpleAmount(normalized) !== null
  );
}

function buildSpendingCutSuggestions(ctx: UserFinancialContext): {
  lines: string[];
  potentialMonthlyGain: number;
} {
  const discretionaryPriority: BudgetCategory[] = [
    'Entretenimiento',
    'Comida',
    'Otros',
    'Transporte',
  ];
  const candidates = discretionaryPriority
    .map((cat) => ({ category: cat, amount: ctx.spentByCategory[cat] || 0 }))
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 2);

  if (candidates.length === 0) {
    return { lines: [], potentialMonthlyGain: 0 };
  }

  let totalGain = 0;
  const lines = candidates.map((c) => {
    const save20 = Math.round(c.amount * 0.2);
    totalGain += save20;
    return `  - Reducir 20% en ${c.category} (llevas ${formatMoney(c.amount)}): liberarías ~${formatMoney(save20)} al mes.`;
  });

  return { lines, potentialMonthlyGain: totalGain };
}

function formatDurationFromMonths(months: number): string {
  if (months <= 1) return 'menos de 1 mes';
  if (months < 12) {
    const rounded = Math.ceil(months);
    return `${rounded} ${rounded === 1 ? 'mes' : 'meses'}`;
  }
  const years = months / 12;
  return `${years.toFixed(1)} años (~${Math.ceil(months)} meses)`;
}

function buildPurchaseResponse(params: {
  productName: string;
  priceMxn: number;
  priceRange?: { min: number; max: number };
  priceSource?: 'custom' | 'catalog' | 'live';
  category: GoalCategory;
  isEstimatedPrice: boolean;
  originalUsd?: number;
  alternativeHint?: string;
  extraOptions?: { displayName: string; estimatedMxn: number }[];
  matchingGoal: SavingsGoal | null;
  ctx: UserFinancialContext;
}): AssistantResponse {
  const {
    productName,
    priceMxn,
    priceRange,
    priceSource,
    category,
    isEstimatedPrice,
    originalUsd,
    alternativeHint,
    extraOptions,
    matchingGoal,
    ctx,
  } = params;

  const goalSaved = matchingGoal ? matchingGoal.currentAmount : 0;
  const otherGoalsSaved = Math.max(0, ctx.totalSavedInGoals - goalSaved);
  const usableForProduct = Math.max(0, ctx.balance + goalSaved);
  const shortfall = Math.max(0, priceMxn - usableForProduct);

  const rangeNote =
    priceRange && isEstimatedPrice && priceRange.max > priceRange.min
      ? ` (rango habitual: ${formatMoney(priceRange.min)} – ${formatMoney(priceRange.max)})`
      : '';

  const sourceTag =
    priceSource === 'live'
      ? 'Mercado Libre en vivo'
      : priceSource === 'custom'
        ? 'precio guardado'
        : 'precio de referencia MXN';

  const priceNote = originalUsd
    ? ` (equiv. a ${formatMoney(originalUsd, 'USD')})`
    : isEstimatedPrice
      ? ` (${sourceTag}${rangeNote})`
      : '';

  const lines: string[] = [];

  // Encabezado con veredicto directo
  if (usableForProduct >= priceMxn) {
    const remaining = usableForProduct - priceMxn;
    const usagePct = usableForProduct > 0 ? (priceMxn / usableForProduct) * 100 : 100;

    lines.push(`✅ ¡Sí! Con el dinero que tienes actualmente sí te alcanza para comprar **${productName}**.`);
    lines.push('');
    lines.push(`• Precio${isEstimatedPrice ? ' estimado' : ''}: ${formatMoney(priceMxn)}${priceNote}`);
    lines.push(`• Tu balance disponible: ${formatMoney(ctx.balance)}`);
    if (goalSaved > 0 && matchingGoal) {
      lines.push(`• Ya apartado en tu meta "${matchingGoal.name}": ${formatMoney(goalSaved)}`);
    }
    if (otherGoalsSaved > 0) {
      lines.push(`• En otras metas (ya descontado de tu balance): ${formatMoney(otherGoalsSaved)}`);
    }
    lines.push(`• Te quedaría libre después de comprarlo: ${formatMoney(remaining)}`);

    lines.push('');
    if (usagePct > 70) {
      lines.push(
        `🟡 Consejo responsable: esta compra consumiría el ${usagePct.toFixed(0)}% de tu dinero disponible.`
      );
      lines.push('Opciones para proteger tu estabilidad:');
      lines.push('1. Verifica antes que tus gastos fijos del mes (renta, comida, servicios) estén cubiertos.');
      lines.push(`2. Puedes seguir apartando el monto en una meta para conservar un colchón de emergencia.`);
    } else {
      lines.push('👍 Es una compra saludable dentro de tu balance actual y te deja buen margen libre.');
    }

    return {
      text: lines.join('\n'),
      goalSuggestion: matchingGoal
        ? undefined
        : { name: productName, targetAmount: priceMxn, category },
      quickReplies: [
        { label: '¿Cómo van mis metas?', prompt: '¿Cómo van mis metas?' },
        { label: 'Analiza mi presupuesto', prompt: 'Analiza mi presupuesto' },
      ],
      conversationState: {
        lastEvaluatedProduct: {
          name: productName,
          price: priceMxn,
          category,
          isEstimatedPrice,
        },
      },
    };
  }

  // Caso: NO le alcanza actualmente -> ofrecer opciones reales y accionables
  lines.push(
    `❌ Por ahora no te alcanza para comprar **${productName}** con el dinero que tienes.`
  );
  lines.push('');
  lines.push(`📊 Tu situación actual:`);
  lines.push(`• Precio${isEstimatedPrice ? ' estimado' : ''}: ${formatMoney(priceMxn)}${priceNote}`);
  lines.push(`• Tu balance disponible: ${formatMoney(ctx.balance)}`);
  if (matchingGoal) {
    lines.push(
      `• Ya tienes apartado en tu meta "${matchingGoal.name}": ${formatMoney(matchingGoal.currentAmount)}`
    );
  } else if (otherGoalsSaved > 0) {
    lines.push(`• Apartado en tus otras metas: ${formatMoney(otherGoalsSaved)} (ya descontado de tu balance)`);
  }
  lines.push(`• Te faltan: **${formatMoney(shortfall)}**`);

  lines.push('');
  lines.push('💡 Opciones para ayudarte a conseguirlo:');

  // Opción 1: Meta de ahorro
  if (matchingGoal) {
    lines.push(
      `1. Sigue abonando a tu meta "${matchingGoal.name}": si apartas ${formatMoney(
        Math.ceil(shortfall / 6)
      )} al mes, cubrirías el faltante en 6 meses.`
    );
  } else {
    const suggestedStart =
      ctx.balance > 1000 ? Math.round((ctx.balance * 0.3) / 50) * 50 : 0;
    const startNote =
      suggestedStart > 0
        ? ` (podrías iniciarla apartando ${formatMoney(suggestedStart)} de tu balance actual sin quedarte en ceros)`
        : '';
    lines.push(
      `1. **Crea una meta de ahorro** para "${productName}"${startNote} y ve registrando tus abonos.`
    );
  }

  // Opción 2: Plan realista según su capacidad de ahorro
  const monthlySurplus = ctx.totalIncome - ctx.totalExpense;
  if (ctx.totalIncome > 0 && monthlySurplus > 0) {
    const recommendedMonthly = Math.max(500, Math.round(monthlySurplus * 0.6));
    const monthsAtRecommended = shortfall / recommendedMonthly;
    const biweekly = recommendedMonthly / 2;
    lines.push(
      `2. **Plan a tu ritmo actual**: tu excedente es de ${formatMoney(
        monthlySurplus
      )}. Si ahorras ${formatMoney(recommendedMonthly)} al mes (${formatMoney(
        biweekly
      )} por quincena), lo lograrías en **${formatDurationFromMonths(monthsAtRecommended)}**.`
    );
  } else if (ctx.totalIncome > 0) {
    const targetMonthly = Math.max(500, Math.round((ctx.totalIncome * 0.2) / 50) * 50);
    const monthsAt20 = shortfall / targetMonthly;
    lines.push(
      `2. **Plan sugerido (20% de tus ingresos)**: actualmente tus gastos igualan o superan tus ingresos. Ajustando tus gastos para ahorrar ${formatMoney(
        targetMonthly
      )}/mes, juntarías el faltante en **${formatDurationFromMonths(monthsAt20)}**.`
    );
  } else {
    const plan6m = Math.ceil(shortfall / 6);
    const plan12m = Math.ceil(shortfall / 12);
    lines.push(
      `2. **Plan de ahorro**: aún no registras ingresos en la app. Como referencia, necesitas ${formatMoney(
        plan6m
      )}/mes para lograrlo en 6 meses o ${formatMoney(plan12m)}/mes en 12 meses.`
    );
  }

  // Opción 3: Recortes reales basados en sus gastos por categoría
  const cuts = buildSpendingCutSuggestions(ctx);
  if (cuts.lines.length > 0) {
    lines.push('3. **Recortes inteligentes en tus gastos actuales**:');
    lines.push(...cuts.lines);
    if (cuts.potentialMonthlyGain > 0) {
      const monthsOnlyCuts = shortfall / cuts.potentialMonthlyGain;
      lines.push(
        `  - Solo con ese ajuste extra juntarías ${formatMoney(
          cuts.potentialMonthlyGain
        )}/mes adicionales (~${formatDurationFromMonths(monthsOnlyCuts)}).`
      );
    }
  } else {
    lines.push(
      '3. **Optimiza tu presupuesto**: pídeme "Optimiza mi presupuesto" y configuro tus límites por categoría para liberar ahorro.'
    );
  }

  // Opción 4: Alternativas prácticas
  const optionNum = 4;
  if (alternativeHint) {
    lines.push(
      `${optionNum}. **Alternativa más accesible**: considera ${alternativeHint} para no comprometer tus finanzas.`
    );
  } else if (ctx.totalIncome > 0) {
    const maxSafeInstallment = ctx.totalIncome * 0.15;
    const msi12 = priceMxn / 12;
    if (msi12 <= maxSafeInstallment && monthlySurplus >= msi12) {
      lines.push(
        `${optionNum}. **Meses sin intereses (con cautela)**: a 12 MSI sería ~${formatMoney(
          msi12
        )}/mes, lo cual cabe dentro del 15% de tus ingresos si mantienes estable tu flujo.`
      );
    } else {
      lines.push(
        `${optionNum}. **Evita endeudarte**: a 12 meses serían ${formatMoney(
          msi12
        )}/mes, lo que presionaría tus finanzas. Es mejor ahorrar primero o buscar una opción más económica.`
      );
    }
  }

  if (isEstimatedPrice) {
    lines.push('');
    if (extraOptions && extraOptions.length > 0) {
      lines.push('🔎 Otras opciones encontradas:');
      for (const opt of extraOptions) {
        lines.push(`• ${opt.displayName}: ${formatMoney(opt.estimatedMxn)}`);
      }
    }
    lines.push(
      '💬 Si ya viste un precio distinto en tienda, escríbeme por ejemplo: *"Cuesta 31000"* y recalculo al instante.'
    );
  }

  const quickReplies: AssistantQuickAction[] = [
    ...(extraOptions ?? []).slice(0, 2).map((opt) => ({
      label: `Meta: ${opt.displayName.slice(0, 24)}`,
      prompt: `Crea una meta para ${opt.displayName} de ${opt.estimatedMxn}`,
    })),
    { label: 'Optimiza mi presupuesto', prompt: 'Optimiza mi presupuesto' },
    { label: '¿Cómo ahorrar más?', prompt: '¿Cómo puedo ahorrar más?' },
  ];

  return {
    text: lines.join('\n'),
    goalSuggestion: matchingGoal
      ? undefined
      : {
          name: productName,
          targetAmount: priceMxn,
          category,
        },
    navigateToGoals: Boolean(matchingGoal),
    webSearchQuery: isEstimatedPrice ? productName : undefined,
    quickReplies,
    conversationState: {
      lastEvaluatedProduct: {
        name: productName,
        price: priceMxn,
        category,
        isEstimatedPrice,
      },
    },
  };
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
    lines.push(
      `\n⚠️ Superaste el límite en: ${exceeded.join(', ')}. Te conviene reducir gastos ahí o pedirme ajustar el límite.`
    );
  } else if (nearLimit.length > 0) {
    lines.push(`\n💡 Estás cerca del tope en: ${nearLimit.join(', ')}.`);
  } else {
    lines.push('\n✅ Todas tus categorías presupuestadas van dentro del límite.');
  }

  return lines.join('\n');
}

function buildGoalsSummaryResponse(ctx: UserFinancialContext): AssistantResponse {
  if (ctx.goals.length === 0) {
    return {
      text:
        'Aún no tienes metas de ahorro registradas.\n\n' +
        'Puedes crear metas para productos o proyectos (ej. *"Crea una meta para iPhone 18 Pro Max"* o *"Quiero ahorrar para un viaje de 15000"*), o abrir la sección **Metas y Ahorros**.',
      navigateToGoals: true,
      quickReplies: [
        { label: 'Meta iPhone 18 Pro Max', prompt: 'Crea una meta para iPhone 18 Pro Max' },
        { label: '¿Puedo comprar un iPhone 18 Pro Max?', prompt: '¿Puedo comprar el iPhone 18 Pro Max con el dinero que tengo?' },
      ],
    };
  }

  const summary = getGoalsSummary(ctx.goals);
  const lines: string[] = [
    `🎯 Resumen de tus Metas y Ahorros (${ctx.goals.length}):`,
    `• Total ahorrado en metas: ${formatMoney(summary.totalSaved)} / ${formatMoney(summary.totalTarget)} (${summary.overallProgress.toFixed(0)}%)`,
    `• Balance general disponible: ${formatMoney(ctx.balance)}`,
    '',
  ];

  for (const goal of ctx.goals.slice(0, 6)) {
    const pct = goal.targetAmount > 0 ? Math.min((goal.currentAmount / goal.targetAmount) * 100, 100) : 0;
    const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
    const statusIcon = remaining === 0 ? '✅' : '⏳';
    lines.push(
      `${statusIcon} **${goal.name}**: ${formatMoney(goal.currentAmount)} / ${formatMoney(
        goal.targetAmount
      )} (${pct.toFixed(0)}%)${remaining > 0 ? ` — faltan ${formatMoney(remaining)}` : ' — ¡Lograda!'}`
    );
  }

  return {
    text: lines.join('\n'),
    navigateToGoals: true,
  };
}

function buildAdviceResponse(ctx: UserFinancialContext): string {
  const tips: string[] = [];

  if (ctx.totalIncome === 0 && ctx.totalExpense === 0) {
    return (
      'Todavía no tienes ingresos ni gastos registrados en tu cuenta.\n\n' +
      'Consejos para empezar:\n' +
      '1. Registra tus ingresos y gastos diarios en Movimientos.\n' +
      '2. Crea una meta en **Metas y Ahorros** para mantener motivación.\n' +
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
        `• ¡Buen trabajo! Mantienes una tasa de ahorro del ${ctx.savingsRate.toFixed(1)}% (${formatMoney(ctx.balance)}). Considera destinar una parte a tus metas o fondo de emergencia.`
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

function withHistory(
  prevState: AssistantConversationState | undefined,
  userPrompt: string,
  replyText: string,
  extra?: Partial<AssistantConversationState>
): AssistantConversationState {
  const prevHistory = prevState?.history ?? [];
  const nextHistory: AssistantHistoryTurn[] = [
    ...prevHistory,
    { role: 'user' as const, text: userPrompt },
    { role: 'assistant' as const, text: replyText },
  ].slice(-8);

  return {
    ...prevState,
    ...extra,
    history: nextHistory,
  };
}

function buildPriceLookupResponse(params: {
  queryName: string;
  hits: ProductPriceResult[];
  ctx: UserFinancialContext;
  prevState?: AssistantConversationState;
  prompt: string;
}): AssistantResponse {
  const { queryName, hits, ctx, prevState, prompt } = params;

  if (hits.length === 0) {
    const label = queryName || 'ese artículo';
    const text =
      `Busqué **"${label}"** por nombre, pero no encontré una referencia exacta en el catálogo ni en resultados en vivo.\n\n` +
      `Puedes abrir la búsqueda directa en **Google Shopping**, **Mercado Libre** o **Amazon** con los botones de abajo, o decirme el precio (por ejemplo: *"Cuesta 2800"*) para ver si te alcanza con tu balance actual (${formatMoney(ctx.balance)}).`;

    return {
      text,
      webSearchQuery: label,
      quickReplies: [
        { label: 'Ver mi balance', prompt: '¿Cuál es mi balance?' },
        { label: '¿Cómo van mis metas?', prompt: '¿Cómo van mis metas?' },
      ],
      conversationState: withHistory(prevState, prompt, text, {
        pendingProductName: label,
        lastTopic: 'price_lookup',
      }),
    };
  }

  const top = hits[0];
  const isAsset = top.assetType === 'crypto' || top.assetType === 'fx' || top.assetType === 'stock';
  const sourceLabel =
    top.source === 'live'
      ? 'en vivo'
      : top.source === 'custom'
        ? 'precio guardado'
        : 'referencia MXN';

  const canAfford = ctx.balance >= top.estimatedMxn;
  const affordabilityLine = isAsset
    ? top.assetType === 'crypto'
      ? `Con tu balance disponible (${formatMoney(ctx.balance)}), recuerda que puedes comprar fracciones sin tener que adquirir 1 unidad completa.`
      : `Tu balance disponible actual es de ${formatMoney(ctx.balance)}.`
    : canAfford
      ? `Con tu balance actual (${formatMoney(ctx.balance)}) **sí te alcanza** y te sobrarían ${formatMoney(ctx.balance - top.estimatedMxn)}.`
      : `Con tu balance actual (${formatMoney(ctx.balance)}) aún te faltarían ${formatMoney(top.estimatedMxn - ctx.balance)}, pero puedes crear una meta para lograrlo poco a poco.`;

  const lines = [
    `🔎 Esto es lo que encontré para **${top.displayName}** (${sourceLabel}):`,
    `• Precio estimado: **${formatMoney(top.estimatedMxn)}** (rango habitual: ${formatMoney(top.minMxn)} – ${formatMoney(top.maxMxn)})`,
  ];

  if (top.specsSummary) {
    lines.push(`• Rasgos clave: ${top.specsSummary}`);
  }
  if (top.matchedTraits && top.matchedTraits.length > 0) {
    lines.push(`• Coincide con lo que buscas: *${top.matchedTraits.join(', ')}*`);
  }
  if (hits.length > 1) {
    lines.push(`• Además encontré ${hits.length - 1} ${hits.length - 1 === 1 ? 'alternativa' : 'alternativas'} abajo para comparar.`);
  }
  lines.push('');
  lines.push(affordabilityLine);
  if (top.alternativeHint) {
    lines.push(`💡 Tip: ${top.alternativeHint}.`);
  }

  const text = lines.join('\n');
  const matchingGoal = findMatchingGoal(ctx.goals, top.displayName);

  return {
    text,
    priceResults: hits,
    webSearchQuery: top.displayName,
    goalSuggestion:
      !isAsset && !matchingGoal
        ? { name: top.displayName, targetAmount: top.estimatedMxn, category: top.category }
        : undefined,
    quickReplies: isAsset
      ? [
          { label: 'Consejos de inversión', prompt: '¿Cómo me recomiendas invertir mi dinero?' },
          { label: 'Simular inversión mensual', prompt: 'Si invierto 2000 al mes por 3 años, ¿cuánto tendría?' },
        ]
      : [
          { label: '¿Cómo ahorrar más?', prompt: '¿Cómo puedo ahorrar más?' },
          { label: 'Si ahorro 1500 al mes', prompt: '¿Y si ahorro 1500 al mes?' },
        ],
    conversationState: withHistory(prevState, prompt, text, {
      lastTopic: 'price_lookup',
      lastEvaluatedProduct: isAsset
        ? undefined
        : {
            name: top.displayName,
            price: top.estimatedMxn,
            category: top.category,
            isEstimatedPrice: top.source !== 'custom',
          },
    }),
  };
}

function buildExpenseAnalysisChatResponse(
  ctx: UserFinancialContext,
  prevState: AssistantConversationState | undefined,
  prompt: string
): AssistantResponse {
  const report = buildExpenseAnalysisReport(ctx.allTransactions, ctx.allBudgets, 'month');
  const effectiveReport =
    report.expenseCount > 0
      ? report
      : buildExpenseAnalysisReport(ctx.allTransactions, ctx.allBudgets, 'all');

  if (effectiveReport.expenseCount === 0) {
    const text =
      `Todavía no tienes gastos registrados en tu cuenta, ${ctx.userLabel}. ` +
      'En cuanto empieces a anotar tus compras en **Movimientos**, aquí mismo o en la pestaña **Análisis** te mostraré tu gasto diario promedio, gastos hormiga y categorías con mayor fuga.';
    return {
      text,
      navigateToAnalysis: true,
      conversationState: withHistory(prevState, prompt, text, { lastTopic: 'expenses' }),
    };
  }

  const topCat = effectiveReport.categories[0];
  const lines = [
    `📊 Así se están moviendo tus gastos, ${ctx.userLabel}:`,
    `• Total analizado: **${formatMoney(effectiveReport.totalExpense)}** en ${effectiveReport.expenseCount} movimientos`,
    `• Promedio diario: ${formatMoney(effectiveReport.dailyAverage)}/día · Ticket promedio: ${formatMoney(effectiveReport.avgTicket)}`,
  ];

  if (topCat) {
    lines.push(
      `• Tu mayor categoría es **${topCat.category}** con ${formatMoney(topCat.total)} (${topCat.percentage.toFixed(0)}% del total)`
    );
  }
  if (effectiveReport.smallExpenseCount > 0) {
    lines.push(
      `• Gastos hormiga (≤ $300): ${effectiveReport.smallExpenseCount} compras que suman ${formatMoney(effectiveReport.smallExpenseTotal)}`
    );
  }
  if (effectiveReport.bettingAndInvesting.betting.txCount > 0) {
    lines.push(
      `• En **Apuestas**: llevas ${formatMoney(effectiveReport.bettingAndInvesting.betting.totalStaked)} apostados (neto ${formatMoney(effectiveReport.bettingAndInvesting.betting.netResult)})`
    );
  }
  if (effectiveReport.bettingAndInvesting.investing.txCount > 0) {
    lines.push(
      `• En **Inversiones**: registras ${formatMoney(effectiveReport.bettingAndInvesting.investing.totalInvested)} invertidos`
    );
  }

  const text = lines.join('\n');
  return {
    text,
    navigateToAnalysis: true,
    quickReplies: [
      { label: 'Recortar gastos', prompt: '¿Cómo puedo ahorrar más?' },
      { label: 'Optimiza mi presupuesto', prompt: 'Optimiza mi presupuesto' },
    ],
    conversationState: withHistory(prevState, prompt, text, { lastTopic: 'expenses' }),
  };
}

function buildBettingResponse(
  prompt: string,
  normalized: string,
  ctx: UserFinancialContext,
  prevState: AssistantConversationState | undefined
): AssistantResponse {
  const { betting } = summarizeBettingAndInvesting(ctx.allTransactions);
  const stakeAmount = extractExplicitPriceMxn(prompt)?.amountMxn ?? extractSimpleAmount(prompt) ?? undefined;
  const odds = parseAndAnalyzeOdds(prompt, stakeAmount);

  const safeMaxBankroll =
    ctx.balance > 0 ? Math.max(100, Math.round((ctx.balance * 0.08) / 50) * 50) : 0;
  const unit2Pct = Math.max(20, Math.round(safeMaxBankroll * 0.02));

  const lines: string[] = [];

  if (odds) {
    lines.push(
      `🎲 Análisis del momio **${odds.rawLabel}** (cuota decimal ${odds.decimalOdds.toFixed(2)}):`
    );
    lines.push(
      `• Probabilidad implícita de la casa: **${odds.impliedProbabilityPct.toFixed(1)}%** (necesitas acertar más que eso a largo plazo para tener valor positivo EV+).`
    );
    if (odds.stake && odds.netProfit !== undefined && odds.totalReturn !== undefined) {
      lines.push(
        `• Si apuestas ${formatMoney(odds.stake)}: ganancia neta de **${formatMoney(odds.netProfit)}** (cobro total ${formatMoney(odds.totalReturn)}).`
      );
    }
    if (safeMaxBankroll > 0) {
      lines.push(
        `• Con tu balance actual (${formatMoney(ctx.balance)}), un bankroll recreativo sano sería de hasta ${formatMoney(safeMaxBankroll)} y tu unidad ideal (2%) rondaría **${formatMoney(unit2Pct)}** por jugada.`
      );
    }
  } else if (normalized.includes('parlay')) {
    lines.push('🎯 Sobre los **parlays** te hablo claro:');
    lines.push(
      '• Aunque multiplican el pago, cada selección adicional también multiplica el margen de la casa (*vig*). Un parlay de 4 o 5 piernas tiene una probabilidad real mucho menor de la que parece.'
    );
    lines.push(
      '• Si juegas parlays, úsalos solo con **0.5% a 1% de tu bankroll** como diversión, y deja el grueso de tus unidades (1%-3%) en apuestas simples con mejor valor.'
    );
  } else {
    lines.push('🎲 Para manejar **apuestas** con cabeza fría y sin afectar tus finanzas:');
    if (safeMaxBankroll > 0) {
      lines.push(
        `• **Bankroll sugerido**: con tu balance disponible (${formatMoney(ctx.balance)}), destina como máximo un **5%–8%** (${formatMoney(safeMaxBankroll)}) solo si tus gastos fijos ya están cubiertos.`
      );
      lines.push(
        `• **Tamaño de unidad (stake)**: juega entre 1% y 2% del bankroll por apuesta (~${formatMoney(Math.max(10, Math.round(safeMaxBankroll * 0.01)))} a ${formatMoney(unit2Pct)}), y fija un stop-loss diario del 5%.`
      );
    } else {
      lines.push(
        '• Actualmente tu balance disponible está en $0 o negativo. En este punto lo más sano es **pausar apuestas** hasta estabilizar tus ingresos y tu colchón de emergencia.'
      );
    }
    lines.push(
      '• **Regla de oro**: nunca persigas pérdidas subiendo el monto después de perder y evita apostar dinero de renta, comida o metas.'
    );
  }

  if (betting.txCount > 0) {
    lines.push('');
    lines.push(
      `📌 En tus movimientos llevas ${formatMoney(betting.totalStaked)} apostados y un neto de **${betting.netResult >= 0 ? '+' : ''}${formatMoney(betting.netResult)}** (ROI ${betting.roiPct.toFixed(1)}%).`
    );
  }

  const text = lines.join('\n');
  return {
    text,
    quickReplies: [
      { label: 'Analizar momio +150 con $500', prompt: 'Analiza apostar 500 a momio +150' },
      { label: 'Apuestas vs Inversiones', prompt: 'Compárame apuestas vs inversiones' },
      { label: '¿Dónde invertir mejor?', prompt: '¿En qué me conviene invertir?' },
    ],
    conversationState: withHistory(prevState, prompt, text, { lastTopic: 'betting' }),
  };
}

function buildInvestingResponse(
  prompt: string,
  normalized: string,
  ctx: UserFinancialContext,
  prevState: AssistantConversationState | undefined
): AssistantResponse {
  const { investing } = summarizeBettingAndInvesting(ctx.allTransactions);
  const explicitAmount = extractExplicitPriceMxn(prompt)?.amountMxn ?? extractSimpleAmount(prompt);

  const yearsMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(?:anos|año|años)/i);
  const monthsMatch = normalized.match(/(\d+)\s*(?:mes|meses)/i);
  const rateMatch = prompt.match(/(\d+(?:\.\d+)?)\s*%/);

  const years = yearsMatch
    ? parseFloat(yearsMatch[1])
    : monthsMatch
      ? Math.max(1 / 12, parseInt(monthsMatch[1], 10) / 12)
      : 3;
  const annualRatePct = rateMatch ? parseFloat(rateMatch[1]) : 10.5;

  const isMonthlySim =
    normalized.includes('al mes') ||
    normalized.includes('mensual') ||
    normalized.includes('cada mes');

  const wantsSimulation =
    explicitAmount !== null &&
    (normalized.includes('simul') ||
      normalized.includes('cuanto') ||
      normalized.includes('si invierto') ||
      normalized.includes('proyeccion') ||
      normalized.includes('interes compuesto') ||
      normalized.includes('rendimiento'));

  const lines: string[] = [];

  if (wantsSimulation && explicitAmount) {
    const sim = calculateCompoundProjection({
      initialAmount: isMonthlySim ? 0 : explicitAmount,
      monthlyContribution: isMonthlySim ? explicitAmount : 0,
      annualRatePct,
      years,
    });
    const yearLabel = years >= 1 ? `${years} ${years === 1 ? 'año' : 'años'}` : `${Math.round(years * 12)} meses`;

    lines.push(
      `📈 Simulación de interés compuesto a **${yearLabel}** con tasa estimada de **${annualRatePct}% anual**:`
    );
    lines.push(
      isMonthlySim
        ? `• Aportando **${formatMoney(explicitAmount)} al mes**:`
        : `• Invirtiendo **${formatMoney(explicitAmount)}** de capital inicial:`
    );
    lines.push(`• Capital total aportado: ${formatMoney(sim.totalContributed)}`);
    lines.push(`• Rendimiento generado: **+${formatMoney(sim.interestEarned)}**`);
    lines.push(`• Total estimado al final: **${formatMoney(sim.finalAmount)}**`);
    lines.push('');
    lines.push(
      '💡 Como referencia, en renta fija mexicana (CETES/BONDDIA/Sofipos) la tasa suele rondar 9%–12% anual, mientras un ETF indexado (S&P 500) promedia ~8%–10% en dólares a largo plazo con mayor volatilidad.'
    );
  } else {
    lines.push(`📈 Guía práctica de **inversiones** adaptada a tu situación, ${ctx.userLabel}:`);

    if (ctx.balance <= 0) {
      lines.push(
        '• Primero estabiliza tu flujo: tu balance actual está en $0 o negativo. Antes de invertir en bolsa o cripto, arma un fondo de emergencia básico.'
      );
    } else {
      const safeToInvest = Math.round((ctx.balance * 0.4) / 100) * 100;
      lines.push(
        `• Con tu balance disponible (${formatMoney(ctx.balance)}), podrías destinar ~**${formatMoney(Math.max(100, safeToInvest))}** conservando liquidez para imprevistos.`
      );
    }

    lines.push('• **Nivel Conservador (liquidez / bajo riesgo)**: CETES, BONDDIA o cuentas reguladas/Sofipos (ideal para fondo de emergencia o metas de corto plazo).');
    lines.push('• **Nivel Moderado (3–5+ años)**: combina 60% renta fija + 40% ETFs diversificados como S&P 500 (VOO / IVVPESO) o Fibras.');
    lines.push('• **Alto Riesgo (cripto / acciones individuales)**: Bitcoin, Ethereum o acciones puntuales; mantenlas en un 5%–15% máximo de tu portafolio total.');
  }

  if (investing.txCount > 0) {
    lines.push('');
    lines.push(
      `📌 En ControlFin ya registras ${formatMoney(investing.totalInvested)} invertidos y ${formatMoney(investing.totalReturns)} en retornos.`
    );
  }

  const text = lines.join('\n');
  return {
    text,
    quickReplies: [
      { label: 'Simular $2,000/mes a 3 años', prompt: 'Si invierto 2000 al mes por 3 años, ¿cuánto tendría?' },
      { label: 'Precio de Bitcoin hoy', prompt: 'Busca el precio de bitcoin' },
      { label: 'Precio ETF S&P 500', prompt: 'Busca el precio de sp500' },
    ],
    conversationState: withHistory(prevState, prompt, text, { lastTopic: 'investing' }),
  };
}

function buildBettingVsInvestingResponse(
  prompt: string,
  ctx: UserFinancialContext,
  prevState: AssistantConversationState | undefined
): AssistantResponse {
  const { betting, investing } = summarizeBettingAndInvesting(ctx.allTransactions);
  const baseRef = ctx.balance > 0 ? Math.min(2000, Math.round(ctx.balance * 0.25)) : 1000;
  const sim3y = calculateCompoundProjection({
    initialAmount: 0,
    monthlyContribution: Math.max(500, baseRef),
    annualRatePct: 10,
    years: 3,
  });

  const text =
    `⚖️ **Apuestas vs Inversiones** (hablando claro):\n\n` +
    `• **Apuestas**: tienen varianza alta y ventaja matemática de la casa (*vig* ~4%–10%). Son válidas únicamente como **entretenimiento** con un presupuesto pequeño y tope fijo (1%–2% por jugada).\n` +
    `• **Inversiones**: ponen el **interés compuesto** a tu favor. Por ejemplo, si destinaras ${formatMoney(Math.max(500, baseRef))}/mes a inversión al 10% anual, en 3 años acumularías **${formatMoney(sim3y.finalAmount)}** (+${formatMoney(sim3y.interestEarned)} de ganancia).\n\n` +
    (betting.txCount > 0 || investing.txCount > 0
      ? `📌 Tu historial actual: Apuestas neto ${formatMoney(betting.netResult)} · Invertido ${formatMoney(investing.totalInvested)}.`
      : '💡 Regla práctica: 90%+ de tu excedente para ahorro/inversión y, si apuestas, máximo 5%–10% como entretenimiento.');

  return {
    text,
    quickReplies: [
      { label: 'Calcular bankroll seguro', prompt: 'Ayúdame a calcular un bankroll seguro para apuestas' },
      { label: 'Opciones para invertir', prompt: '¿En qué me conviene invertir mi dinero?' },
    ],
    conversationState: withHistory(prevState, prompt, text, { lastTopic: 'investing' }),
  };
}

function buildGreetingResponse(
  ctx: UserFinancialContext,
  prevState: AssistantConversationState | undefined,
  prompt: string
): AssistantResponse {
  const balanceStatus =
    ctx.balance > 0
      ? `traes un balance disponible de **${formatMoney(ctx.balance)}**`
      : ctx.balance === 0
        ? 'tienes tu balance en **$0.00**'
        : `traes un saldo ajustado de **${formatMoney(ctx.balance)}**`;

  const text =
    `¡Hola ${ctx.userLabel}! Qué gusto saludarte 👋\n\n` +
    `Ahora mismo ${balanceStatus}. Podemos platicar con toda confianza sobre:\n` +
    `• Buscar precios de cualquier producto, cripto o acción por su nombre.\n` +
    `• Analizar tus gastos, fugas y presupuesto.\n` +
    `• Estrategias de **inversiones** (CETES, ETFs, interés compuesto) o gestión responsable de **apuestas** y momios.`;

  return {
    text,
    quickReplies: [
      { label: 'Analiza mis gastos', prompt: 'Analiza mis gastos' },
      { label: 'Buscar precio de producto', prompt: 'Busca el precio de unos airpods pro' },
      { label: '¿Dónde invertir?', prompt: '¿En qué me conviene invertir?' },
      { label: 'Gestión de apuestas', prompt: '¿Cómo manejo mi bankroll en apuestas?' },
    ],
    conversationState: withHistory(prevState, prompt, text),
  };
}

async function tryOptionalRemoteGemini(params: {
  prompt: string;
  ctx: UserFinancialContext;
  history?: AssistantHistoryTurn[];
  priceLookup?: ProductPriceResult[];
}): Promise<string | null> {
  const apiUrl = process.env.EXPO_PUBLIC_ASSISTANT_API_URL?.trim();
  const user = auth.currentUser;
  if (!apiUrl || !user) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);

  try {
    const token = await user.getIdToken();
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        prompt: params.prompt,
        history: params.history?.slice(-6),
        context: {
          totals: {
            income: params.ctx.totalIncome,
            expense: params.ctx.totalExpense,
            balance: params.ctx.balance,
            savingsRate: params.ctx.savingsRate,
          },
          spentByCategory: params.ctx.spentByCategory,
          budgetsByCategory: params.ctx.budgetsByCategory,
          topExpenseCategory: params.ctx.topExpenseCategory,
          recentTransactions: params.ctx.recentTransactions.slice(0, 6).map((tx) => ({
            title: tx.title,
            category: tx.category,
            type: tx.type,
            amount: tx.amount,
            date: tx.date,
          })),
          goals: params.ctx.goals.map((g) => ({
            name: g.name,
            targetAmount: g.targetAmount,
            savedAmount: g.currentAmount,
            monthlyContribution: 0,
          })),
          priceLookup: params.priceLookup?.slice(0, 4).map((p) => ({
            name: p.displayName,
            estimatedMxn: p.estimatedMxn,
            minMxn: p.minMxn,
            maxMxn: p.maxMxn,
            source: p.source,
          })),
        },
      }),
      signal: controller.signal,
    });

    if (!res.ok) return null;
    const data = (await res.json()) as { reply?: unknown };
    return typeof data?.reply === 'string' && data.reply.trim() ? data.reply.trim() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Restaura los presupuestos previos del usuario autenticado (deshacer cambio del asistente).
 */
export async function restoreUserBudgets(previousBudgets: Record<string, number>): Promise<void> {
  const { uid } = getAuthenticatedUser();
  await setMultipleCategoryBudgets(uid, previousBudgets);
}

/**
 * Crea una meta de ahorro directamente desde una sugerencia del asistente.
 */
export async function createGoalFromAssistant(
  suggestion: GoalCreationSuggestion
): Promise<SavingsGoal> {
  const { uid } = getAuthenticatedUser();
  return addGoal(
    {
      name: suggestion.name,
      targetAmount: suggestion.targetAmount,
      currentAmount: 0,
      category: suggestion.category,
    },
    uid
  );
}

/**
 * Elimina una meta recién creada desde el asistente (deshacer).
 */
export async function undoGoalFromAssistant(goalId: string): Promise<void> {
  const { uid } = getAuthenticatedUser();
  await deleteGoal(goalId, uid);
}

export async function undoGoalDepositFromAssistant(
  goalId: string,
  deltaAmount: number
): Promise<void> {
  const { uid } = getAuthenticatedUser();
  await depositToGoal(goalId, -Math.abs(deltaAmount), uid);
}

/**
 * Procesa una consulta del usuario usando exclusivamente sus propios datos financieros,
 * incluyendo órdenes directas (registrar gastos/ingresos, abonar metas, navegar),
 * actividad/ordenamiento, búsqueda por rasgos o nombre, apuestas e inversiones.
 */
export async function askFinancialAssistant(
  prompt: string,
  conversationState?: AssistantConversationState
): Promise<AssistantResponse> {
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

  // 0. Saludos y agradecimientos naturales
  if (
    /^(hola|hey|buenas|buenos dias|buenas tardes|buenas noches|que tal|que onda|saludos)\b/.test(
      normalized
    ) &&
    normalized.length <= 40
  ) {
    return buildGreetingResponse(ctx, conversationState, prompt);
  }

  if (/^(gracias|muchas gracias|te lo agradezco|mil gracias|va gracias|ok gracias)\b/.test(normalized)) {
    const text =
      `¡Con mucho gusto, ${ctx.userLabel}! 🙌 Aquí estoy para anotar movimientos, revisar tu actividad, buscar productos por rasgos o ayudarte con tus metas e inversiones.`;
    return {
      text,
      conversationState: withHistory(conversationState, prompt, text),
    };
  }

  // 1. Orden directa: registrar gasto o ingreso ("Anota 250 en comida", "Gasté 180 en tacos", "Me pagaron 8000")
  const txOrder = parseTransactionOrder(prompt);
  if (txOrder) {
    const createdTransaction = await executeTransactionOrder(uid, txOrder);
    const updatedBalance =
      createdTransaction.type === 'income'
        ? ctx.balance + createdTransaction.amount
        : ctx.balance - createdTransaction.amount;
    const typeLabel = createdTransaction.type === 'income' ? 'ingreso' : 'gasto';
    const sign = createdTransaction.type === 'income' ? '+' : '-';
    const text =
      `✅ Registré tu ${typeLabel}: **${createdTransaction.title}** (${createdTransaction.category}) por **${sign}${formatMoney(createdTransaction.amount)}**.\n` +
      `• Tu balance disponible ahora es **${formatMoney(updatedBalance)}**.`;

    return {
      text,
      createdTransaction,
      quickReplies: [
        { label: 'Analiza mis gastos', prompt: 'Analiza mis gastos' },
        { label: 'Actividad reciente', prompt: 'Muéstrame mi actividad reciente' },
      ],
      conversationState: withHistory(conversationState, prompt, text, { lastTopic: 'expenses' }),
    };
  }

  // 2. Orden directa: abonar a una meta de ahorro ("Abona 500 a mi meta iPhone")
  const depositResult = await tryExecuteGoalDepositOrder({
    prompt,
    userId: uid,
    goals: ctx.goals,
  });
  if (depositResult.matched) {
    return {
      text: depositResult.message,
      goalDeposit: depositResult.deposit,
      navigateToGoals: true,
      conversationState: withHistory(conversationState, prompt, depositResult.message, {
        lastTopic: 'goals',
      }),
    };
  }

  // 3. Modificación de presupuesto (categoría específica o presupuesto completo)
  if (isBudgetMutationRequest(normalized)) {
    const targetCategory = detectCategory(normalized);
    const amount = extractSimpleAmount(prompt);

    if (targetCategory && amount) {
      const previous: Record<string, number> = {};
      if (ctx.budgetsByCategory[targetCategory] > 0) {
        previous[targetCategory] = ctx.budgetsByCategory[targetCategory];
      }
      await setCategoryBudget(uid, targetCategory, amount);

      const text =
        `✅ Listo, actualicé tu presupuesto de ${targetCategory} a ${formatMoney(amount)} en la sección Presupuesto.` +
        `\nGasto actual en ${targetCategory}: ${formatMoney(ctx.spentByCategory[targetCategory] || 0)}.`;

      return {
        text,
        budgetUpdate: {
          applied: { [targetCategory]: amount },
          previous,
        },
        conversationState: withHistory(conversationState, prompt, text, {
          lastCategory: targetCategory,
          lastTopic: 'budget',
        }),
      };
    }

    const { plan, budgetTotal, savingsGoal, sourceLabel } = buildRecommendedBudgets(ctx, amount);
    const previous = { ...ctx.budgetsByCategory };
    await setMultipleCategoryBudgets(uid, plan);

    const breakdown = BUDGET_CATEGORIES.map((cat) => `• ${cat}: ${formatMoney(plan[cat])}`).join('\n');
    const text =
      `✅ Creé y guardé tu presupuesto en la sección Presupuesto basado en ${sourceLabel}:\n\n` +
      `${breakdown}\n\n` +
      `Total asignado a gastos: ${formatMoney(budgetTotal)}\n` +
      `Meta de ahorro sugerida (~20%): ${formatMoney(savingsGoal)}`;

    return {
      text,
      budgetUpdate: {
        applied: plan,
        previous,
      },
      conversationState: withHistory(conversationState, prompt, text, {
        lastTopic: 'budget',
      }),
    };
  }

  // 2. Creación de meta de ahorro desde el chat
  if (isGoalCreationRequest(normalized, conversationState)) {
    const catalogHit = await findBestProductPriceWithLive(prompt);
    const explicitPrice = extractExplicitPriceMxn(prompt);
    const extractedName = catalogHit?.displayName || extractFreeformProductName(prompt);

    const targetName =
      extractedName || conversationState?.lastEvaluatedProduct?.name || '';
    const targetPrice =
      explicitPrice?.amountMxn ??
      catalogHit?.estimatedMxn ??
      conversationState?.lastEvaluatedProduct?.price ??
      null;

    if (targetName && targetPrice && targetPrice > 0) {
      const category =
        catalogHit?.category ??
        conversationState?.lastEvaluatedProduct?.category ??
        inferGoalCategory(targetName);

      if (explicitPrice) {
        await saveCustomProductPrice(targetName, targetPrice, category);
      }

      const createdGoal = await addGoal(
        {
          name: targetName,
          targetAmount: targetPrice,
          currentAmount: 0,
          category,
        },
        uid
      );

      const text =
        `🎯 ¡Listo! Creé tu meta **"${createdGoal.name}"** por ${formatMoney(
          createdGoal.targetAmount
        )} en la sección **Metas y Ahorros**.\n\n` +
        `Puedes ir abonando poco a poco desde esa pantalla y ver tu avance en tiempo real.`;

      return {
        text,
        createdGoal,
        navigateToGoals: true,
        conversationState: withHistory(conversationState, prompt, text, {
          lastTopic: 'goals',
        }),
      };
    }

    if (targetName && !targetPrice) {
      const text =
        `No encontré el precio de **"${targetName}"** en el catálogo local. Puedes buscar su precio en tiendas con el botón de abajo o escribirme cuánto cuesta (ej. *"Cuesta 4500"*) para crear la meta al instante.`;
      return {
        text,
        webSearchQuery: targetName,
        conversationState: withHistory(conversationState, prompt, text, {
          pendingProductName: targetName,
          lastTopic: 'goals',
        }),
        navigateToGoals: true,
      };
    }

    const text =
      'Con gusto te creo la meta de ahorro. Dime el nombre del producto u objetivo y su precio, por ejemplo:\n' +
      '• *"Crea una meta para iPhone 18 Pro Max"*\n' +
      '• *"Crea una meta para freidora de aire"*\n' +
      '• *"Quiero ahorrar para un viaje de 15000"*';

    return {
      text,
      navigateToGoals: true,
      conversationState: withHistory(conversationState, prompt, text, { lastTopic: 'goals' }),
    };
  }

  // 3. Simulación de ahorro mensual ("y si ahorro 2500 al mes?") sobre último producto evaluado
  if (isMonthlySavingsSimulation(normalized) && conversationState?.lastEvaluatedProduct) {
    const monthlySave = extractSimpleAmount(prompt);
    const product = conversationState.lastEvaluatedProduct;
    if (monthlySave && monthlySave > 0) {
      const matchingGoal = findMatchingGoal(ctx.goals, product.name);
      const goalSaved = matchingGoal ? matchingGoal.currentAmount : 0;
      const alreadyAvailable = Math.max(0, ctx.balance + goalSaved);
      const remaining = Math.max(0, product.price - alreadyAvailable);
      const months = remaining / monthlySave;

      const text =
        `🧮 Con ${formatMoney(monthlySave)} al mes para **${product.name}** (${formatMoney(
          product.price
        )}):\n` +
        `• Faltante actual sobre tu balance: ${formatMoney(remaining)}\n` +
        `• Tiempo estimado: **${formatDurationFromMonths(months)}** (${formatMoney(
          monthlySave / 2
        )} por quincena).\n` +
        (alreadyAvailable === 0
          ? '• Si empiezas desde $0, el cálculo considera el precio total.'
          : '');

      return {
        text,
        goalSuggestion: matchingGoal
          ? undefined
          : {
              name: product.name,
              targetAmount: product.price,
              category: product.category,
            },
        conversationState: withHistory(conversationState, prompt, text),
      };
    }
  }

  // 4. Orden directa de navegación ("Abre análisis de gastos", "Ver movimientos")
  const navOrder = detectNavigationOrder(normalized);
  if (navOrder) {
    const text = `Con gusto, aquí tienes el acceso directo a **${navOrder.label}**.`;
    return {
      text,
      navigateRoute: navOrder,
      conversationState: withHistory(conversationState, prompt, text),
    };
  }

  // 5. Consultas de actividad y ordenamiento ("¿Qué gasté hoy?", "Ordena mis gastos de mayor a menor", "¿Último gasto?")
  if (isActivityOrOrderingQuery(normalized)) {
    const activityRes = buildActivityOrOrderingResponse(prompt, ctx.allTransactions, ctx.userLabel);
    return {
      text: activityRes.text,
      navigateToAnalysis: activityRes.navigateToAnalysis,
      quickReplies: [
        { label: 'Ordenar por categoría', prompt: 'Ordena mis categorías de mayor a menor' },
        { label: 'Gastos de esta semana', prompt: '¿Cuál fue mi actividad esta semana?' },
      ],
      conversationState: withHistory(conversationState, prompt, activityRes.text, {
        lastTopic: 'expenses',
      }),
    };
  }

  // 6. Comparativa directa Apuestas vs Inversiones
  const asksBetting = isBettingQuery(normalized);
  const asksInvesting = isInvestingQuery(normalized);
  if (asksBetting && asksInvesting) {
    return buildBettingVsInvestingResponse(prompt, ctx, conversationState);
  }

  // 7. Búsqueda por nombre o por rasgos/características del producto
  if (
    (isPriceLookupQuery(normalized) || isTraitProductSearch(normalized)) &&
    !asksBetting
  ) {
    const cleanQuery = isTraitProductSearch(normalized)
      ? prompt
      : extractFreeformProductName(prompt) || prompt;
    const hits = await searchProductPricesWithLive(cleanQuery, 5);
    return buildPriceLookupResponse({
      queryName: cleanQuery,
      hits,
      ctx,
      prevState: conversationState,
      prompt,
    });
  }

  // 6. Temas de Apuestas (bankroll, momios, parlays, control de pérdidas)
  if (asksBetting) {
    const remoteText = await tryOptionalRemoteGemini({
      prompt,
      ctx,
      history: conversationState?.history,
    });
    const fallback = buildBettingResponse(prompt, normalized, ctx, conversationState);
    if (remoteText) {
      return {
        ...fallback,
        text: remoteText,
        conversationState: withHistory(conversationState, prompt, remoteText, {
          lastTopic: 'betting',
        }),
      };
    }
    return fallback;
  }

  // 7. Temas de Inversiones (CETES, ETFs, interés compuesto, acciones, cripto)
  if (asksInvesting && !normalized.includes('precio')) {
    const remoteText = await tryOptionalRemoteGemini({
      prompt,
      ctx,
      history: conversationState?.history,
    });
    const fallback = buildInvestingResponse(prompt, normalized, ctx, conversationState);
    if (remoteText) {
      return {
        ...fallback,
        text: remoteText,
        conversationState: withHistory(conversationState, prompt, remoteText, {
          lastTopic: 'investing',
        }),
      };
    }
    return fallback;
  }

  // 8. Seguimiento de precio cuando el asistente pidió el costo de un producto desconocido
  const explicitPrice = extractExplicitPriceMxn(prompt);
  const priceHits = await searchProductPricesWithLive(prompt, 4);
  const catalogHit = priceHits[0] ?? null;

  if (
    conversationState?.pendingProductName &&
    explicitPrice &&
    !catalogHit
  ) {
    const productName = conversationState.pendingProductName;
    const category = inferGoalCategory(productName);
    await saveCustomProductPrice(productName, explicitPrice.amountMxn, category);
    const matchingGoal = findMatchingGoal(ctx.goals, productName);
    return buildPurchaseResponse({
      productName,
      priceMxn: explicitPrice.amountMxn,
      category,
      isEstimatedPrice: false,
      originalUsd: explicitPrice.originalUsd,
      matchingGoal,
      ctx,
    });
  }

  // 9. Seguimiento de precio nuevo sobre el último producto consultado ("cuesta 31000")
  if (
    conversationState?.lastEvaluatedProduct &&
    explicitPrice &&
    (normalized.includes('cuesta') ||
      normalized.includes('vale') ||
      normalized.includes('precio') ||
      normalized.startsWith('son ') ||
      /^\$?\s*\d/.test(normalized))
  ) {
    const last = conversationState.lastEvaluatedProduct;
    await saveCustomProductPrice(last.name, explicitPrice.amountMxn, last.category);
    const matchingGoal = findMatchingGoal(ctx.goals, last.name);
    return buildPurchaseResponse({
      productName: last.name,
      priceMxn: explicitPrice.amountMxn,
      category: last.category,
      isEstimatedPrice: false,
      originalUsd: explicitPrice.originalUsd,
      matchingGoal,
      ctx,
    });
  }

  // 10. Consultas casuales de compra / producto
  const matchingGoal = findMatchingGoal(ctx.goals, prompt);

  if (isCasualBuyQuery(normalized) || catalogHit) {
    if (catalogHit || matchingGoal || explicitPrice) {
      const productName =
        matchingGoal?.name ||
        catalogHit?.displayName ||
        extractFreeformProductName(prompt) ||
        'este producto';

      const priceMxn =
        explicitPrice?.amountMxn ??
        matchingGoal?.targetAmount ??
        catalogHit?.estimatedMxn ??
        0;

      const category: GoalCategory =
        matchingGoal?.category ??
        catalogHit?.category ??
        inferGoalCategory(productName);

      const isEstimatedPrice = !explicitPrice && !matchingGoal;

      if (explicitPrice && productName !== 'este producto') {
        await saveCustomProductPrice(productName, priceMxn, category);
      }

      const res = buildPurchaseResponse({
        productName,
        priceMxn,
        priceRange: catalogHit
          ? { min: catalogHit.minMxn, max: catalogHit.maxMxn }
          : undefined,
        priceSource: catalogHit?.source,
        category,
        isEstimatedPrice,
        originalUsd: explicitPrice?.originalUsd,
        alternativeHint: catalogHit?.alternativeHint,
        extraOptions: priceHits.slice(1, 3).map((item) => ({
          displayName: item.displayName,
          estimatedMxn: item.estimatedMxn,
        })),
        matchingGoal,
        ctx,
      });
      return {
        ...res,
        priceResults: priceHits.length > 0 ? priceHits : undefined,
      };
    }

    const freeformName = extractFreeformProductName(prompt);
    const displayLabel = freeformName || 'ese producto';
    const text =
      `Tu balance disponible es de ${formatMoney(ctx.balance)}, pero no tengo el precio exacto de **${displayLabel}** en mi catálogo local.\n\n` +
      `Puedes tocar **"Buscar en tiendas"** para verlo en línea, o decirme cuánto cuesta (ej. *"Cuesta 4500"*) para guardar el precio, analizar si te alcanza y crear tu meta.`;
    return {
      text,
      webSearchQuery: freeformName || prompt,
      conversationState: withHistory(conversationState, prompt, text, {
        pendingProductName: freeformName || 'Producto',
      }),
      navigateToGoals: true,
    };
  }

  // 11. Análisis detallado de gastos en lenguaje natural
  if (isExpenseAnalysisQuery(normalized)) {
    return buildExpenseAnalysisChatResponse(ctx, conversationState, prompt);
  }

  // 12. Estado de metas y ahorros
  if (isGoalsStatusQuery(normalized)) {
    return buildGoalsSummaryResponse(ctx);
  }

  // 13. Consulta de gasto por categoría específica (y seguimiento "¿y en comida?" / "¿y en apuestas?")
  if (
    (normalized.includes('apuesta') || normalized.includes('inversion')) &&
    (normalized.includes('cuanto') || normalized.includes('gast') || normalized.startsWith('y en '))
  ) {
    const bi = summarizeBettingAndInvesting(ctx.allTransactions);
    const isBet = normalized.includes('apuesta');
    const text = isBet
      ? `En **Apuestas** registras ${formatMoney(bi.betting.totalStaked)} apostados, ${formatMoney(bi.betting.totalWinnings)} en retornos y un neto de **${bi.betting.netResult >= 0 ? '+' : ''}${formatMoney(bi.betting.netResult)}** (${bi.betting.txCount} movimientos).`
      : `En **Inversiones** registras ${formatMoney(bi.investing.totalInvested)} invertidos y ${formatMoney(bi.investing.totalReturns)} en rendimientos o retiros (${bi.investing.txCount} movimientos).`;
    return {
      text,
      navigateToAnalysis: true,
      conversationState: withHistory(conversationState, prompt, text, {
        lastTopic: isBet ? 'betting' : 'investing',
      }),
    };
  }

  const mentionedCategory = detectCategory(normalized);
  if (
    mentionedCategory &&
    (normalized.includes('cuanto') ||
      normalized.includes('gast') ||
      normalized.includes('categoria') ||
      normalized.startsWith('y en ') ||
      normalized.startsWith('y de '))
  ) {
    const spent = ctx.spentByCategory[mentionedCategory] || 0;
    const share = ctx.totalExpense > 0 ? (spent / ctx.totalExpense) * 100 : 0;
    const limit = ctx.budgetsByCategory[mentionedCategory];
    const limitNote = limit
      ? `\nTu límite configurado es ${formatMoney(limit)} (${((spent / limit) * 100).toFixed(0)}% utilizado).`
      : '\nAún no tienes un límite definido para esta categoría.';

    const text = `En ${mentionedCategory} llevas ${formatMoney(spent)} (${share.toFixed(1)}% de tus gastos totales).${limitNote}`;
    return {
      text,
      conversationState: withHistory(conversationState, prompt, text, {
        lastCategory: mentionedCategory,
        lastTopic: 'expenses',
      }),
    };
  }

  // 14. Análisis de presupuesto
  if (normalized.includes('presupuesto') || normalized.includes('limite')) {
    const text = buildBudgetAnalysis(ctx);
    return {
      text,
      conversationState: withHistory(conversationState, prompt, text, { lastTopic: 'budget' }),
    };
  }

  // 15. ¿En qué gasto más?
  if (normalized.includes('en que gasto mas') || normalized.includes('mayor gasto') || normalized.includes('top')) {
    if (!ctx.topExpenseCategory) {
      return { text: 'Aún no tienes gastos registrados en tu cuenta.' };
    }
    const share = ctx.totalExpense > 0 ? (ctx.topExpenseCategory.amount / ctx.totalExpense) * 100 : 0;
    const text =
      `Tu categoría con mayor gasto es **${ctx.topExpenseCategory.category}** con ${formatMoney(ctx.topExpenseCategory.amount)} ` +
      `(${share.toFixed(1)}% de tus ${formatMoney(ctx.totalExpense)} en gastos).`;
    return {
      text,
      navigateToAnalysis: true,
      conversationState: withHistory(conversationState, prompt, text, { lastTopic: 'expenses' }),
    };
  }

  // 16. Expresiones de preocupación ("no me alcanza", "gasto mucho", "se me va el dinero")
  if (
    normalized.includes('no me alcanza') ||
    normalized.includes('gasto mucho') ||
    normalized.includes('me quede sin') ||
    normalized.includes('se me va el dinero')
  ) {
    const topNote = ctx.topExpenseCategory
      ? `donde más se te está yendo es en **${ctx.topExpenseCategory.category}** (${formatMoney(ctx.topExpenseCategory.amount)})`
      : 'conviene empezar clasificando tus gastos diarios';
    const text =
      `Te entiendo perfectamente, ${ctx.userLabel}. Cuando la quincena se aprieta lo mejor es atacar el problema sin culpa y con números claros:\n\n` +
      `• Hoy ${topNote}.\n` +
      `• Tu balance libre está en ${formatMoney(ctx.balance)}.\n` +
      `• Si quieres, dime **"Optimiza mi presupuesto"** o abre **Análisis de Gastos** para detectar gastos hormiga al instante.`;
    return {
      text,
      navigateToAnalysis: true,
      quickReplies: [
        { label: 'Analiza mis gastos', prompt: 'Analiza mis gastos' },
        { label: 'Optimiza mi presupuesto', prompt: 'Optimiza mi presupuesto' },
      ],
      conversationState: withHistory(conversationState, prompt, text, { lastTopic: 'expenses' }),
    };
  }

  // 17. Balance / Ingresos / Gastos / Movimientos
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

    const text =
      `Así va tu resumen financiero, ${ctx.userLabel}:\n` +
      `• Balance disponible: **${formatMoney(ctx.balance)}**\n` +
      `• Ingresos totales: ${formatMoney(ctx.totalIncome)}\n` +
      `• Gastos totales: ${formatMoney(ctx.totalExpense)}\n` +
      `• Ahorrado en metas: ${formatMoney(ctx.totalSavedInGoals)}` +
      recentLines;

    return {
      text,
      conversationState: withHistory(conversationState, prompt, text),
    };
  }

  // 18. Consejos y ahorro
  if (
    normalized.includes('ahorr') ||
    normalized.includes('consejo') ||
    normalized.includes('tip') ||
    normalized.includes('recomend') ||
    normalized.includes('salud') ||
    normalized.includes('ayuda')
  ) {
    const remoteText = await tryOptionalRemoteGemini({
      prompt,
      ctx,
      history: conversationState?.history,
    });
    const text = remoteText || buildAdviceResponse(ctx);
    return {
      text,
      conversationState: withHistory(conversationState, prompt, text),
    };
  }

  // 19. Conversación libre -> intentar Gemini remoto si está configurado, o respuesta natural contextualizada
  const remoteReply = await tryOptionalRemoteGemini({
    prompt,
    ctx,
    history: conversationState?.history,
    priceLookup: priceHits,
  });
  if (remoteReply) {
    return {
      text: remoteReply,
      priceResults: priceHits.length > 0 ? priceHits : undefined,
      conversationState: withHistory(conversationState, prompt, remoteReply),
    };
  }

  const fallbackText =
    `Aquí estoy para ayudarte, ${ctx.userLabel}. Hoy tienes un balance de **${formatMoney(ctx.balance)}** ` +
    `(Ingresos: ${formatMoney(ctx.totalIncome)} | Gastos: ${formatMoney(ctx.totalExpense)}).\n\n` +
    'Puedes preguntarme con confianza cosas como:\n' +
    '• *"Busca el precio de una freidora de aire"* o *"¿Cuánto vale el Bitcoin?"*\n' +
    '• *"Analiza mis gastos"* o *"¿Puedo comprar el iPhone 18 Pro Max?"*\n' +
    '• *"¿En qué me conviene invertir $5,000?"* o *"Analiza apostar $500 a momio +150"*\n' +
    '• *"Crea mi presupuesto"* o *"Pon Comida en 2500"*';

  return {
    text: fallbackText,
    quickReplies: [
      { label: 'Analiza mis gastos', prompt: 'Analiza mis gastos' },
      { label: 'Busca precio de AirPods Pro', prompt: 'Busca el precio de unos AirPods Pro' },
      { label: 'Simular inversión', prompt: 'Si invierto 2000 al mes por 3 años, ¿cuánto tendría?' },
      { label: 'Bankroll de apuestas', prompt: 'Ayúdame a calcular un bankroll seguro para apuestas' },
    ],
    conversationState: withHistory(conversationState, prompt, fallbackText),
  };
}
