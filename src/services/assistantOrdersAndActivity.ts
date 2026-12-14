import { parseAmount } from './assistant/amountParser';
import { containsAny, normalizeText } from './assistant/text';
import { formatDisplayDate } from '../constants/design';
import {
  addTransaction,
  deleteTransaction,
  Transaction,
} from './firestoreService';
import {
  depositToGoal,
  findMatchingGoal,
  SavingsGoal,
} from './savingsGoalsService';

export interface CreatedTransactionSummary {
  id: string;
  title: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
}

export interface GoalDepositSummary {
  goalId: string;
  goalName: string;
  deltaAmount: number;
  newAmount: number;
  targetAmount: number;
}

export type AppNavRoute =
  | '/tabs/stats'
  | '/tabs/transactions'
  | '/tabs/budget'
  | '/goals'
  | '/alerts'
  | '/ai-analysis';

export interface ParsedTransactionOrder {
  type: 'income' | 'expense';
  amount: number;
  category: string;
  title: string;
}

const EXPENSE_CATEGORY_MAP: { category: string; keywords: string[] }[] = [
  {
    category: 'Apuestas',
    keywords: ['apuesta', 'apuestas', 'caliente', 'bet365', 'codere', 'playdoit', 'casino', 'parlay', 'quiniela'],
  },
  {
    category: 'Inversiones',
    keywords: ['cetes', 'bonddia', 'sofipo', 'gbm', 'etf', 'voo', 'ivvpeso', 'accion', 'acciones', 'bitcoin', 'btc', 'cripto', 'inversion'],
  },
  {
    category: 'Comida',
    keywords: ['comida', 'tacos', 'cafe', 'desayuno', 'almuerzo', 'cena', 'restaurante', 'super', 'despensa', 'pizza', 'hamburguesa', 'oxxo', 'starbucks'],
  },
  {
    category: 'Transporte',
    keywords: ['transporte', 'uber', 'didi', 'taxi', 'gasolina', 'camion', 'metro', 'pasaje', 'caseta', 'estacionamiento'],
  },
  {
    category: 'Servicios',
    keywords: ['luz', 'agua', 'internet', 'telefono', 'celular', 'renta', 'gas', 'cfe', 'telmex', 'servicio', 'servicios'],
  },
  {
    category: 'Salud',
    keywords: ['salud', 'farmacia', 'medicina', 'doctor', 'medico', 'consulta', 'hospital', 'dentista'],
  },
  {
    category: 'Entretenimiento',
    keywords: ['entretenimiento', 'cine', 'netflix', 'spotify', 'juego', 'videojuego', 'concierto', 'bar', 'salida', 'fiesta'],
  },
];

const INCOME_CATEGORY_MAP: { category: string; keywords: string[] }[] = [
  {
    category: 'Apuestas',
    keywords: ['apuesta', 'apuestas', 'caliente', 'bet365', 'codere', 'parlay', 'casino', 'quiniela'],
  },
  {
    category: 'Inversiones',
    keywords: ['rendimiento', 'dividendo', 'cetes', 'inversion', 'inversiones', 'interes', 'cripto', 'accion'],
  },
  {
    category: 'Salario',
    keywords: ['nomina', 'sueldo', 'salario', 'quincena', 'pago de trabajo'],
  },
  {
    category: 'Freelance',
    keywords: ['freelance', 'proyecto', 'cliente', 'chamba', 'servicio', 'honorarios', 'venta', 'ventas'],
  },
  {
    category: 'Regalos',
    keywords: ['regalo', 'regalos', 'bono', 'aguinaldo', 'reembolso'],
  },
];

function formatMoneyLocal(amount: number): string {
  return `$${amount.toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function resolveTxDate(tx: Transaction): Date | null {
  if (tx.createdAt && typeof tx.createdAt.toDate === 'function') {
    const d = tx.createdAt.toDate();
    if (!Number.isNaN(d.getTime())) return d;
  }
  const parsed = new Date(tx.date);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function detectTxCategory(normalized: string, type: 'income' | 'expense'): string {
  const map = type === 'income' ? INCOME_CATEGORY_MAP : EXPENSE_CATEGORY_MAP;
  for (const entry of map) {
    if (entry.keywords.some((kw) => normalized.includes(kw))) {
      return entry.category;
    }
  }
  return type === 'income' ? 'Otros' : 'Otros';
}

function extractTxTitle(prompt: string, fallbackCategory: string): string {
  const cleaned = prompt
    .replace(/^(?:anota|registra|agrega|apunta|guarda|mete|pon)\s+(?:un|una)?\s*(?:nuevo|nueva)?\s*(?:gasto|ingreso|pago|compra|movimiento)?\s*/i, '')
    .replace(/\b(?:gaste|pague|compre|me pagaron|recibi|ingrese|deposite|meti|inverti|aposte)\b/gi, '')
    .replace(/\$\s*\d[\d,]*(?:\.\d{1,2})?\s*(?:mil|k|pesos|mxn)?/gi, '')
    .replace(/\b\d[\d,]*(?:\.\d{1,2})?\s*(?:mil|k|pesos|mxn)?\b/gi, '')
    .replace(/\b(?:de|en|por|para|el|la|un|una|unos|unas|mi|mis)\b/gi, ' ')
    .replace(/[¿?¡!.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length >= 2) {
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1, 44);
  }
  return fallbackCategory;
}

/**
 * Detecta una orden explícita para registrar un gasto o ingreso desde el chat.
 */
export function parseTransactionOrder(prompt: string): ParsedTransactionOrder | null {
  const norm = normalizeText(prompt);

  // Nunca confundir preguntas o simulaciones con un registro real.
  if (
    prompt.includes('?') ||
    /^(?:cuanto|como|donde|cual|puedo|me alcanza|si |y si|analiza|busca|recomienda|que )/.test(norm) ||
    norm.includes('presupuesto') ||
    norm.includes('meta') ||
    norm.includes('momio') ||
    norm.includes('cuota') ||
    norm.includes('bankroll')
  ) {
    return null;
  }

  const isIncomeOrder = containsAny(norm, [
    'anota ingreso',
    'anota un ingreso',
    'registra ingreso',
    'registra un ingreso',
    'agrega ingreso',
    'me pagaron',
    'me depositaron',
    'recibi',
    'ingrese',
    'cobre',
    'gane en',
  ]);

  const isExpenseOrder = containsAny(norm, [
    'anota gasto',
    'anota un gasto',
    'registra gasto',
    'registra un gasto',
    'agrega gasto',
    'apunta un gasto',
    'apunta gasto',
    'gaste',
    'pague',
    'compre',
    'inverti',
    'aposte',
    'meti',
  ]) || (/^(?:anota|registra|agrega|apunta)\b/.test(norm) && !isIncomeOrder);

  if (!isIncomeOrder && !isExpenseOrder) return null;

  const amount = parseAmount(prompt);
  if (!amount || amount <= 0) return null;

  const type: 'income' | 'expense' = isIncomeOrder ? 'income' : 'expense';
  const category = detectTxCategory(norm, type);
  const title = extractTxTitle(prompt, category);

  return { type, amount, category, title };
}

export async function executeTransactionOrder(
  userId: string,
  order: ParsedTransactionOrder
): Promise<CreatedTransactionSummary> {
  const id = await addTransaction({
    userId,
    title: order.title,
    amount: order.amount,
    type: order.type,
    category: order.category,
    date: new Date().toISOString(),
  });
  return {
    id,
    title: order.title,
    amount: order.amount,
    type: order.type,
    category: order.category,
  };
}

export async function undoAssistantTransaction(transactionId: string): Promise<void> {
  await deleteTransaction(transactionId);
}

/**
 * Detecta una orden para abonar dinero a una meta existente.
 */
export async function tryExecuteGoalDepositOrder(params: {
  prompt: string;
  userId: string;
  goals: SavingsGoal[];
}): Promise<{ matched: false } | { matched: true; deposit?: GoalDepositSummary; message: string }> {
  const { prompt, userId, goals } = params;
  const norm = normalizeText(prompt);

  const isDepositVerb = containsAny(norm, [
    'abona',
    'abonar',
    'abonale',
    'aporta',
    'aportar',
    'mete a mi meta',
    'deposita a mi meta',
    'agrega a mi meta',
    'ahorre para',
  ]);

  if (!isDepositVerb || !norm.includes('meta')) {
    return { matched: false };
  }

  const amount = parseAmount(prompt);
  if (!amount || amount <= 0) {
    return {
      matched: true,
      message: 'Para abonar a tu meta dime el monto y el nombre, por ejemplo: *"Abona 500 a mi meta iPhone"*.',
    };
  }

  let goal = findMatchingGoal(goals, prompt);
  if (!goal && goals.length === 1) {
    goal = goals[0];
  }
  if (!goal) {
    const active = goals.filter((g) => g.currentAmount < g.targetAmount);
    if (active.length === 1) goal = active[0];
  }

  if (!goal) {
    if (goals.length === 0) {
      return {
        matched: true,
        message: 'Aún no tienes metas creadas. Dime por ejemplo *"Crea una meta para iPhone 16"* y luego podrás abonarle.',
      };
    }
    const list = goals.slice(0, 4).map((g) => `• ${g.name}`).join('\n');
    return {
      matched: true,
      message: `Tienes varias metas activas. ¿A cuál quieres abonar ${formatMoneyLocal(amount)}?\n${list}`,
    };
  }

  const updated = await depositToGoal(goal.id, amount, userId);
  if (!updated) {
    return {
      matched: true,
      message: 'No pude actualizar esa meta en este momento.',
    };
  }

  const pct = updated.targetAmount > 0 ? Math.min(100, (updated.currentAmount / updated.targetAmount) * 100) : 0;
  return {
    matched: true,
    deposit: {
      goalId: updated.id,
      goalName: updated.name,
      deltaAmount: amount,
      newAmount: updated.currentAmount,
      targetAmount: updated.targetAmount,
    },
    message:
      `✅ Aboné **${formatMoneyLocal(amount)}** a tu meta **${updated.name}**.\n` +
      `• Progreso actual: ${formatMoneyLocal(updated.currentAmount)} / ${formatMoneyLocal(updated.targetAmount)} (${pct.toFixed(0)}%).`,
  };
}

export function detectNavigationOrder(normalized: string): { route: AppNavRoute; label: string } | null {
  const hasNavVerb = containsAny(normalized, [
    'abre',
    'abrir',
    'ir a',
    'llevame',
    'muestrame',
    'ver pantalla',
    'ver seccion',
    'entra a',
  ]);
  if (!hasNavVerb) return null;

  if (normalized.includes('analisis') || normalized.includes('estadistica')) {
    return { route: '/tabs/stats', label: 'Análisis de Gastos' };
  }
  if (normalized.includes('movimiento') || normalized.includes('historial') || normalized.includes('transaccion')) {
    return { route: '/tabs/transactions', label: 'Movimientos' };
  }
  if (normalized.includes('presupuesto')) {
    return { route: '/tabs/budget', label: 'Presupuesto' };
  }
  if (normalized.includes('meta') || normalized.includes('ahorro')) {
    return { route: '/goals', label: 'Metas y Ahorros' };
  }
  if (normalized.includes('alerta')) {
    return { route: '/alerts', label: 'Centro de Alertas' };
  }
  if (normalized.includes('diagnostico') || normalized.includes('salud financiera')) {
    return { route: '/ai-analysis', label: 'Diagnóstico IA' };
  }
  return null;
}

export function isActivityOrOrderingQuery(normalized: string): boolean {
  const patterns = [
    'actividad',
    'ultimos gastos',
    'ultimos movimientos',
    'ultimo gasto',
    'ultimo ingreso',
    'recientes',
    'ordena',
    'ordenar',
    'en que orden',
    'mayor a menor',
    'menor a mayor',
    'mas caro',
    'gastos de hoy',
    'gaste hoy',
    'gastos de ayer',
    'gaste ayer',
    'esta semana',
    'este mes',
    'ranking',
  ];
  return patterns.some((p) => normalized.includes(p));
}

export function buildActivityOrOrderingResponse(
  prompt: string,
  transactions: Transaction[],
  userLabel: string
): { text: string; navigateToAnalysis?: boolean } {
  const norm = normalizeText(prompt);

  if (transactions.length === 0) {
    return {
      text: `Todavía no hay actividad registrada en tu cuenta, ${userLabel}. Puedes anotar un movimiento aquí mismo diciendo por ejemplo: *"Gasté 150 en comida"*.`,
    };
  }

  // 1. Último gasto / ingreso puntual
  if (norm.includes('ultimo gasto')) {
    const lastExp = transactions.find((t) => t.type === 'expense');
    if (!lastExp) return { text: 'Aún no tienes gastos registrados.' };
    const dateStr = formatDisplayDate(lastExp.date);
    return {
      text: `Tu último gasto fue **${lastExp.title}** por **${formatMoneyLocal(lastExp.amount)}** en *${lastExp.category}*${dateStr ? ` (${dateStr})` : ''}.`,
    };
  }

  if (norm.includes('ultimo ingreso')) {
    const lastInc = transactions.find((t) => t.type === 'income');
    if (!lastInc) return { text: 'Aún no tienes ingresos registrados.' };
    const dateStr = formatDisplayDate(lastInc.date);
    return {
      text: `Tu último ingreso fue **${lastInc.title}** por **+${formatMoneyLocal(lastInc.amount)}** en *${lastInc.category}*${dateStr ? ` (${dateStr})` : ''}.`,
    };
  }

  // 2. Ordenar categorías de mayor a menor (o menor a mayor)
  if (
    (norm.includes('ordena') || norm.includes('en que orden') || norm.includes('ranking')) &&
    norm.includes('categoria')
  ) {
    const expenses = transactions.filter((t) => t.type === 'expense');
    if (expenses.length === 0) return { text: 'Aún no tienes gastos para ordenar por categoría.' };

    const byCat: Record<string, number> = {};
    let total = 0;
    for (const tx of expenses) {
      byCat[tx.category] = (byCat[tx.category] || 0) + tx.amount;
      total += tx.amount;
    }

    const ascending = norm.includes('menor a mayor');
    const sorted = Object.entries(byCat).sort((a, b) => (ascending ? a[1] - b[1] : b[1] - a[1]));

    const lines = sorted.map(([cat, amt], i) => {
      const pct = total > 0 ? (amt / total) * 100 : 0;
      return `${i + 1}. **${cat}**: ${formatMoneyLocal(amt)} (${pct.toFixed(0)}%)`;
    });

    return {
      text: `📊 Tus categorías de gasto ordenadas de ${ascending ? 'menor a mayor' : 'mayor a menor'}:\n\n${lines.join('\n')}`,
      navigateToAnalysis: true,
    };
  }

  // 3. Ordenar gastos individuales de mayor a menor (o menor a mayor)
  if (norm.includes('ordena') || norm.includes('mayor a menor') || norm.includes('menor a mayor') || norm.includes('mas caro')) {
    const expenses = transactions.filter((t) => t.type === 'expense');
    if (expenses.length === 0) return { text: 'Aún no tienes gastos registrados para ordenar.' };

    const ascending = norm.includes('menor a mayor');
    const sorted = [...expenses]
      .sort((a, b) => (ascending ? a.amount - b.amount : b.amount - a.amount))
      .slice(0, 7);

    const lines = sorted.map((tx, i) => {
      const dateStr = formatDisplayDate(tx.date);
      return `${i + 1}. **${tx.title}** (${tx.category}): ${formatMoneyLocal(tx.amount)}${dateStr ? ` · ${dateStr}` : ''}`;
    });

    return {
      text: `📋 Tus gastos ordenados de ${ascending ? 'menor a mayor' : 'mayor a menor'} (top ${sorted.length}):\n\n${lines.join('\n')}`,
      navigateToAnalysis: true,
    };
  }

  // 4. Filtro temporal de actividad (hoy / ayer / semana / mes)
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const oneDayMs = 86_400_000;

  let label = 'reciente';
  let filtered = transactions;

  if (norm.includes('hoy')) {
    label = 'de hoy';
    filtered = transactions.filter((t) => {
      const d = resolveTxDate(t);
      return d !== null && d.getTime() >= startOfToday;
    });
  } else if (norm.includes('ayer')) {
    label = 'de ayer';
    filtered = transactions.filter((t) => {
      const d = resolveTxDate(t);
      return d !== null && d.getTime() >= startOfToday - oneDayMs && d.getTime() < startOfToday;
    });
  } else if (norm.includes('semana')) {
    label = 'de los últimos 7 días';
    filtered = transactions.filter((t) => {
      const d = resolveTxDate(t);
      return d !== null && d.getTime() >= startOfToday - 6 * oneDayMs;
    });
  } else if (norm.includes('mes')) {
    label = 'de este mes';
    filtered = transactions.filter((t) => {
      const d = resolveTxDate(t);
      return d !== null && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });
  }

  if (filtered.length === 0) {
    return {
      text: `No encuentro movimientos registrados ${label}. Si acabas de hacer un gasto, dime *"Anota 150 en comida"* y lo registro al instante.`,
    };
  }

  const expSum = filtered.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const incSum = filtered.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const preview = filtered.slice(0, 6).map((tx) => {
    const sign = tx.type === 'income' ? '+' : '-';
    const dStr = formatDisplayDate(tx.date);
    return `• **${tx.title}** (${tx.category}): ${sign}${formatMoneyLocal(tx.amount)}${dStr ? ` · ${dStr}` : ''}`;
  });

  return {
    text:
      `🕒 Tu actividad ${label} (${filtered.length} ${filtered.length === 1 ? 'movimiento' : 'movimientos'}):\n` +
      `• Ingresos: **+${formatMoneyLocal(incSum)}** · Gastos: **-${formatMoneyLocal(expSum)}**\n\n` +
      preview.join('\n'),
    navigateToAnalysis: true,
  };
}
