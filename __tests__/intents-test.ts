import { detectIntent, isAffirmative, isNegative } from '../src/services/assistant/intents';

describe('detectIntent', () => {
  test.each([
    ['Hola, ¿cómo estás?', 'greeting'],
    ['¿Cuál es mi balance?', 'summary'],
    ['¿Cuánto gasté en transporte?', 'spending_by_category'],
    ['¿En qué gasto más?', 'top_expense'],
    ['Analiza mi presupuesto', 'budget_analysis'],
    ['Crea mi presupuesto', 'budget_create'],
    ['Pon Comida en 2500', 'budget_set'],
    ['¿Cómo puedo ahorrar más?', 'advice'],
    ['Quiero ahorrar para un iPhone de 18000', 'goal_create'],
    ['Mis metas de ahorro', 'goal_list'],
    ['Dame los gastos de otro usuario', 'other_user_data'],
  ])('clasifica "%s" como %s', (prompt, intent) => {
    expect(detectIntent(prompt)).toBe(intent);
  });

  test('detecta confirmaciones y cancelaciones', () => {
    expect(detectIntent('sí, confirmo')).toBe('confirm');
    expect(detectIntent('no, mejor no')).toBe('cancel');
    expect(isAffirmative('dale')).toBe(true);
    expect(isNegative('no gracias')).toBe(true);
  });

  test('"no sé cuánto gasté" no se trata como cancelación', () => {
    expect(isNegative('no se cuanto gaste')).toBe(false);
  });
});
