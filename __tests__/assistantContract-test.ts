import {
  ASSISTANT_RESPONSE_SCHEMA,
  isAssistantAction,
  parseAssistantPayload,
} from '../shared/assistantContract';

describe('assistantContract', () => {
  test('acepta un payload válido con acciones', () => {
    const payload = parseAssistantPayload({
      reply: 'Listo',
      actions: [
        { type: 'budget.set', category: 'Comida', limit: 2500, requiresConfirmation: true },
        { type: 'navigate', route: '/goals' },
      ],
    });

    expect(payload).not.toBeNull();
    expect(payload?.reply).toBe('Listo');
    expect(payload?.actions).toHaveLength(2);
  });

  test('descarta acciones inválidas sin perder las válidas', () => {
    const payload = parseAssistantPayload({
      reply: 'Propuesta',
      actions: [
        { type: 'budget.set', category: 'Cripto', limit: 100, requiresConfirmation: true },
        { type: 'goal.create', name: 'Viaje', targetAmount: 0, requiresConfirmation: true },
        { type: 'goal.create', name: 'Viaje', targetAmount: 12000, requiresConfirmation: true },
      ],
    });

    expect(payload?.actions).toEqual([
      {
        type: 'goal.create',
        name: 'Viaje',
        targetAmount: 12000,
        requiresConfirmation: true,
      },
    ]);
  });

  test('parsea strings JSON y devuelve null con texto inválido', () => {
    expect(parseAssistantPayload('{ "reply": "Hola", "actions": [] }')).toEqual({
      reply: 'Hola',
      actions: [],
    });
    expect(parseAssistantPayload('no es json')).toBeNull();
    expect(parseAssistantPayload({ actions: [] })).toBeNull();
  });

  test('valida cada tipo de acción', () => {
    expect(
      isAssistantAction({
        type: 'budget.setMany',
        budgets: [{ category: 'Salud', limit: 900 }],
        requiresConfirmation: true,
      })
    ).toBe(true);

    expect(
      isAssistantAction({
        type: 'budget.setMany',
        budgets: [],
        requiresConfirmation: true,
      })
    ).toBe(false);

    expect(isAssistantAction({ type: 'navigate', route: '/no-existe' })).toBe(false);
    expect(isAssistantAction({ type: 'budget.set', category: 'Comida', limit: -5 })).toBe(false);
  });

  test('el esquema de Gemini describe las categorías canónicas', () => {
    expect(ASSISTANT_RESPONSE_SCHEMA.required).toEqual(['reply', 'actions']);
    expect(ASSISTANT_RESPONSE_SCHEMA.properties.actions.items.properties.category.enum).toEqual([
      'Comida',
      'Transporte',
      'Entretenimiento',
      'Servicios',
      'Salud',
      'Otros',
    ]);
  });
});
