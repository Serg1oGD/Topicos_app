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
import {
  findBestProductPriceWithLive,
  saveCustomProductPrice,
  searchProductPricesWithLive,
} from './productPriceService';
import {
  addGoal,
  deleteGoal,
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

export interface AssistantConversationState {
  pendingProductName?: string;
  lastEvaluatedProduct?: {
    name: string;
    price: number;
    category: GoalCategory;
    isEstimatedPrice: boolean;
  };
}

export interface AssistantResponse {
  text: string;
  budgetUpdate?: BudgetUpdateSummary;
  createdGoal?: SavingsGoal;
  goalSuggestion?: GoalCreationSuggestion;
  navigateToGoals?: boolean;
  webSearchQuery?: string;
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
    goals,
    totalSavedInGoals: goalsSummary.totalSaved,
    freeBalance,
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
    /(?:comprar(?:me)?|adquirir|tener|ahorrar\s+para|meta\s+(?:de|para)|precio\s+(?:de|del)|cuesta\s+(?:el|la|un|una)?|vale\s+(?:el|la|un|una)?|busca(?:r|me)?\s+(?:el\s+precio\s+de\s+)?|para)\s+(.+)/i
  );
  if (!match) return '';
  return cleanProductName(match[1]);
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

/**
 * Procesa una consulta del usuario usando exclusivamente sus propios datos financieros,
 * incluyendo consultas casuales de compra, metas de ahorro y presupuestos.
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

  // 1. Modificación de presupuesto (categoría específica o presupuesto completo)
  if (isBudgetMutationRequest(normalized)) {
    const targetCategory = detectCategory(normalized);
    const amount = extractSimpleAmount(prompt);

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

      return {
        text:
          `🎯 ¡Listo! Creé tu meta **"${createdGoal.name}"** por ${formatMoney(
            createdGoal.targetAmount
          )} en la sección **Metas y Ahorros**.\n\n` +
          `Puedes ir abonando poco a poco desde esa pantalla y ver tu avance en tiempo real.`,
        createdGoal,
        navigateToGoals: true,
      };
    }

    if (targetName && !targetPrice) {
      return {
        text:
          `No encontré el precio de **"${targetName}"** en el catálogo local. Puedes buscar su precio en tiendas con el botón de abajo o escribirme cuánto cuesta (ej. *"Cuesta 4500"*) para crear la meta al instante.`,
        webSearchQuery: targetName,
        conversationState: {
          pendingProductName: targetName,
        },
        navigateToGoals: true,
      };
    }

    return {
      text:
        'Con gusto te creo la meta de ahorro. Dime el nombre del producto u objetivo y su precio, por ejemplo:\n' +
        '• *"Crea una meta para iPhone 18 Pro Max"*\n' +
        '• *"Crea una meta para freidora de aire"*\n' +
        '• *"Quiero ahorrar para un viaje de 15000"*',
      navigateToGoals: true,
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

      return {
        text:
          `🧮 Con ${formatMoney(monthlySave)} al mes para **${product.name}** (${formatMoney(
            product.price
          )}):\n` +
          `• Faltante actual sobre tu balance: ${formatMoney(remaining)}\n` +
          `• Tiempo estimado: **${formatDurationFromMonths(months)}** (${formatMoney(
            monthlySave / 2
          )} por quincena).\n` +
          (alreadyAvailable === 0
            ? '• Si empiezas desde $0, el cálculo considera el precio total.'
            : ''),
        goalSuggestion: matchingGoal
          ? undefined
          : {
              name: product.name,
              targetAmount: product.price,
              category: product.category,
            },
        conversationState,
      };
    }
  }

  // 4. Seguimiento de precio cuando el asistente pidió el costo de un producto desconocido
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

  // 5. Seguimiento de precio nuevo sobre el último producto consultado ("cuesta 31000")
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

  // 6. Consultas casuales de compra / producto / búsqueda de precio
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

      return buildPurchaseResponse({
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
    }

    const freeformName = extractFreeformProductName(prompt);
    const displayLabel = freeformName || 'ese producto';
    return {
      text:
        `Tu balance disponible es de ${formatMoney(ctx.balance)}, pero no tengo el precio exacto de **${displayLabel}** en mi catálogo local.\n\n` +
        `Puedes tocar **"Buscar precio en tiendas"** para verlo en línea, o decirme cuánto cuesta (ej. *"Cuesta 4500"*) para guardar el precio, analizar si te alcanza y crear tu meta.`,
      webSearchQuery: freeformName || prompt,
      conversationState: {
        pendingProductName: freeformName || 'Producto',
      },
      navigateToGoals: true,
    };
  }

  // 7. Estado de metas y ahorros
  if (isGoalsStatusQuery(normalized)) {
    return buildGoalsSummaryResponse(ctx);
  }

  // 8. Consulta de gasto por categoría específica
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

  // 9. Análisis de presupuesto
  if (normalized.includes('presupuesto') || normalized.includes('limite')) {
    return { text: buildBudgetAnalysis(ctx) };
  }

  // 10. ¿En qué gasto más?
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

  // 11. Balance / Ingresos / Gastos / Movimientos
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
        `• Gastos totales: ${formatMoney(ctx.totalExpense)}\n` +
        `• Ahorrado en metas: ${formatMoney(ctx.totalSavedInGoals)}` +
        recentLines,
    };
  }

  // 12. Consejos y ahorro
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

  // 13. Respuesta general contextualizada
  return {
    text:
      `Hola ${ctx.userLabel}, tu balance actual es ${formatMoney(ctx.balance)} ` +
      `(Ingresos: ${formatMoney(ctx.totalIncome)} | Gastos: ${formatMoney(ctx.totalExpense)}).\n\n` +
      'Puedo ayudarte con:\n' +
      '• Consultas casuales de compra (ej. *"¿Puedo comprar el iPhone 18 Pro Max con el dinero que tengo?"*).\n' +
      '• Tus metas y ahorros (ej. *"Crea una meta para iPhone 18 Pro Max"* o *"¿Cómo van mis metas?"*).\n' +
      '• Preguntas sobre tus gastos, ingresos o consejos para ahorrar más.\n' +
      '• Crear o ajustar tu presupuesto (ej. *"Crea mi presupuesto"* o *"Pon Comida en 2500"*).',
    quickReplies: [
      {
        label: '¿Puedo comprar el iPhone 18 Pro Max?',
        prompt: '¿Puedo comprar el iPhone 18 Pro Max con el dinero que tengo?',
      },
      { label: '¿Cómo van mis metas?', prompt: '¿Cómo van mis metas?' },
    ],
  };
}
