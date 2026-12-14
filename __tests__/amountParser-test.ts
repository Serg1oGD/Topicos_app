import { parseAmount } from '../src/services/assistant/amountParser';

describe('parseAmount', () => {
  test.each([
    ['$2,500.50', 2500.5],
    ['2.5k', 2500],
    ['20 mil', 20000],
    ['1.5 millones', 1500000],
    ['dos mil quinientos', 2500],
    ['pon comida en 2500', 2500],
    ['presupuesto de $10,000', 10000],
  ])('extrae el monto de %s', (input, expected) => {
    expect(parseAmount(input)).toBe(expected);
  });

  test('ignora fechas y porcentajes', () => {
    expect(parseAmount('ahorra el 20% de tus ingresos')).toBeNull();
    expect(parseAmount('gaste el 03/12/2026 en comida')).toBeNull();
    expect(parseAmount('movimiento del 2026-12-03')).toBeNull();
  });

  test('no confunde artículos con montos', () => {
    expect(parseAmount('crea un presupuesto')).toBeNull();
    expect(parseAmount('pon una meta')).toBeNull();
  });
});
