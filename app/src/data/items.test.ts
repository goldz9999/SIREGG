import { describe, expect, it } from 'vitest';
import { getExpenseItems, groupItemsByPriority, splitByPriority, withLineTotals } from './items';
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

describe('withLineTotals y groupItemsByPriority', () => {
  it('reparte lo que falta entre los ítems sin costo, sin volver a multiplicar por la cantidad', () => {
    const items = [
      { producto: 'A', cantidad: 1, costo: 40, prioridad: 'prioritario' as const },
      { producto: 'B', cantidad: 2, costo: null },
    ];
    expect(withLineTotals(items, 100).map((i) => i.total)).toEqual([40, 60]);
    const g = groupItemsByPriority(items, 100);
    expect(g.subtotalPrioritarios).toBe(40);
    expect(g.subtotalSinClasificar).toBe(60);
    expect(g.total).toBe(100);
  });

  it('conserva ítems del backend aunque no tengan costo', () => {
    const items = [{ id: 1, producto: 'X', costo: null }, { id: 2, producto: 'Y', costo: null }];
    expect(getExpenseItems(gasto({ items }))).toBe(items);
    expect(withLineTotals(items, 50).map((i) => i.total)).toEqual([25, 25]);
  });
});

describe('splitByPriority', () => {
  it('la prioridad del gasto manda sobre la de sus ítems', () => {
    const items = [{ id: 1, producto: 'X', costo: 30, prioridad: 'adicional' as const }];
    expect(splitByPriority(gasto({ amt: 30, prioridad: 'prioritario', items }))).toEqual({ prioritario: 30, adicional: 0, sinClasificar: 0 });
  });

  it('cuenta los ítems sin clasificar de un gasto clasificado a medias', () => {
    const items = [
      { id: 1, producto: 'X', costo: 40, prioridad: 'prioritario' as const },
      { id: 2, producto: 'Y', costo: 60 },
    ];
    expect(splitByPriority(gasto({ amt: 100, items }))).toEqual({ prioritario: 40, adicional: 0, sinClasificar: 60 });
  });
});
