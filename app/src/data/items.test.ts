import { describe, expect, it } from 'vitest';
import { getExpenseItems } from './items';
import type { Expense } from './types';

const gasto = (over: Partial<Expense> = {}): Expense => ({
  id: '1', date: new Date(2026, 10, 10), desc: 'Cemento', prov: 'Sodimac', cat: 'Materiales', type: 'Empresarial',
  proj: '', pay: 'Yape', amt: 16.5, st: 'ok', user: 'Ana', channel: 'Web', op: '', dupOf: null, conf: 'alta',
  ...over,
} as Expense);

describe('getExpenseItems', () => {
  it('usa los ítems del backend cuando tienen costo', () => {
    const items = [{ id: 7, producto: 'Bolsa', cantidad: 2, costo: 30 }];
    expect(getExpenseItems(gasto({ items }))).toBe(items);
  });

  it('no inventa ítems a partir de la descripción', () => {
    expect(getExpenseItems(gasto({ desc: 'Pasaje, Halls, Almuerzo' }))).toEqual([
      { producto: 'Pasaje, Halls, Almuerzo', cantidad: 1, costo: 16.5, prioridad: null },
    ]);
    expect(getExpenseItems(gasto({ desc: 'Cemento - Sodimac', amt: 100, prioridad: 'prioritario' }))).toEqual([
      { producto: 'Cemento - Sodimac', cantidad: 1, costo: 100, prioridad: 'prioritario' },
    ]);
  });
});
