import { detectCategory } from './utils';
import { containsAny, containsKeyword, normalizeText } from './text';
import { parseAmount } from './amountParser';

export type Intent =
  | 'other_user_data'
  | 'confirm'
  | 'cancel'
  | 'goal_create'
  | 'goal_list'
  | 'budget_set'
  | 'budget_create'
  | 'budget_analysis'
  | 'spending_by_category'
  | 'top_expense'
  | 'summary'
  | 'advice'
  | 'greeting'
  | 'unknown';

const AFFIRMATIVE = [
  'si',
  'claro',
  'confirmo',
  'confirmar',
  'dale',
  'ok',
  'okay',
  'va',
  'adelante',
  'acepto',
  'hazlo',
  'correcto',
  'exacto',
  'de acuerdo',
  'por supuesto',
  'esta bien',
];

const NEGATIVE = [
  'no',
  'cancelar',
  'cancela',
  'mejor no',
  'olvidalo',
  'no gracias',
  'detente',
  'no lo hagas',
];

function matchesPhrase(text: string, phrase: string): boolean {
  return text === phrase || text.startsWith(`${phrase} `) || text.startsWith(`${phrase},`);
}

export function isAffirmative(normalized: string): boolean {
  return AFFIRMATIVE.some((phrase) => matchesPhrase(normalized, phrase));
}

export function isNegative(normalized: string): boolean {
  // "no sé cuánto gasté" no es una cancelación.
  if (normalized.startsWith('no se')) return false;
  return NEGATIVE.some((phrase) => matchesPhrase(normalized, phrase));
}

export function detectIntent(prompt: string): Intent {
  const text = normalizeText(prompt);

  if (containsAny(text, ['otro usuario', 'otra persona', 'otra cuenta', 'otros usuarios', 'todos los usuarios'])) {
    return 'other_user_data';
  }
  if (isAffirmative(text)) return 'confirm';
  if (isNegative(text)) return 'cancel';

  // Metas de ahorro (se evalúan antes que presupuesto porque frases como
  // "crear un presupuesto para ahorrar para un iPhone" son una meta).
  if (
    containsAny(text, [
      'mis metas',
      'mis objetivos',
      'progreso de',
      'estado de mis metas',
    ]) ||
    (containsKeyword(text, 'cuanto') &&
      containsKeyword(text, 'llevo') &&
      containsKeyword(text, 'para'))
  ) {
    return 'goal_list';
  }

  const wantsGoal =
    containsAny(text, [
      'ahorrar para',
      'ahorrar por',
      'juntar para',
      'meta para',
      'meta de',
      'crear meta',
      'crear una meta',
      'objetivo de',
      'quiero ahorrar para',
      'comprar un',
      'comprar una',
    ]) ||
    (containsKeyword(text, 'ahorr') && containsKeyword(text, 'para'));

  if (wantsGoal) return 'goal_create';

  const category = detectCategory(text);
  const amount = parseAmount(prompt);

  if (
    containsAny(text, [
      'en que gasto mas',
      'donde gasto mas',
      'mayor gasto',
      'categoria gasto mas',
      'top de gastos',
      'top gastos',
    ])
  ) {
    return 'top_expense';
  }

  const hasBudgetWord = containsAny(text, [
    'presupuesto',
    'presupuestos',
    'limite',
    'limites',
    'tope',
  ]);
  const analysisVerb = containsAny(text, [
    'analiza',
    'analizar',
    'revisa',
    'revisar',
    'evalua',
    'evaluar',
    'diagnostica',
    'diagnostico',
    'como va',
    'como estan',
    'estado de',
  ]);
  const createVerb = containsAny(text, [
    'crea',
    'crear',
    'genera',
    'generar',
    'haz',
    'hacer',
    'arma',
    'armar',
    'sugiere',
    'sugerir',
    'optimiza',
    'optimizar',
    'configura',
    'configurar',
    'define',
    'definir',
  ]);

  if (hasBudgetWord && analysisVerb) return 'budget_analysis';
  if (category && amount !== null) return 'budget_set';
  if (hasBudgetWord && (createVerb || amount !== null)) return 'budget_create';
  if (hasBudgetWord) return 'budget_analysis';

  if (category && containsAny(text, ['cuanto', 'gaste', 'gasto', 'llevo', 'gastado', 'consumido'])) {
    return 'spending_by_category';
  }

  if (
    containsAny(text, [
      'balance',
      'saldo',
      'resumen',
      'ingreso',
      'ingresos',
      'gasto',
      'gastos',
      'movimiento',
      'movimientos',
      'cuanto tengo',
      'cuanto me queda',
    ])
  ) {
    return 'summary';
  }

  if (
    containsAny(text, [
      'ahorr',
      'consejo',
      'consejos',
      'tip',
      'tips',
      'recomend',
      'recomendacion',
      'ayuda',
      'salud financiera',
      'mejorar',
    ])
  ) {
    return 'advice';
  }

  if (containsAny(text, ['hola', 'buenos dias', 'buenas tardes', 'buenas noches', 'que tal', 'hey', 'buen dia'])) {
    return 'greeting';
  }

  return 'unknown';
}
