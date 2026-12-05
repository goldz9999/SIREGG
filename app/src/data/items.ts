import type { Expense, ExpenseItem } from './types';

export type Prioridad = 'prioritario' | 'adicional' | null;

/** Ítem con su importe de línea ya resuelto (cantidad × costo, o la parte que le toca del gasto). */
export type ItemConTotal = ExpenseItem & { total: number };

// Solo se guardan en el navegador las prioridades elegidas, nunca montos: así un cambio de
// monto del gasto no queda tapado por un valor viejo. Clave por ítem: "id:<id>" o "i:<posición>".
const PRIO_KEY = 'siregg_item_prioridad_';
const OLD_KEY = 'siregg_expense_items_';

const keyOf = (it: ExpenseItem, i: number) => (it.id != null ? 'id:' + it.id : 'i:' + i);

function readOverrides(expenseId: string): Record<string, Prioridad> {
  try {
    const raw = localStorage.getItem(PRIO_KEY + expenseId);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    }
    // Formato anterior: la lista completa de ítems. Solo se rescata la prioridad de cada uno.
    const old = localStorage.getItem(OLD_KEY + expenseId);
    if (old) {
      const list = JSON.parse(old);
      if (Array.isArray(list)) {
        const out: Record<string, Prioridad> = {};
        list.forEach((it: ExpenseItem, i: number) => { if (it && it.prioridad !== undefined) out[keyOf(it, i)] = it.prioridad ?? null; });
        return out;
      }
    }
  } catch {
    /* almacenamiento no disponible o dañado: sin prioridades locales */
  }
  return {};
}

/** Ítems del gasto: los del backend si los hay; si no, el gasto completo como un único ítem. */
export function getExpenseItems(expense: Expense): ExpenseItem[] {
  const base: ExpenseItem[] = expense.items && expense.items.length > 0
    ? expense.items
    : [{ producto: expense.desc || 'Gasto registrado', cantidad: 1, costo: expense.amt, prioridad: expense.prioridad ?? null }];
  const ov = readOverrides(expense.id);
  if (Object.keys(ov).length === 0) return base;
  return base.map((it, i) => {
    const k = keyOf(it, i);
    return k in ov ? { ...it, prioridad: ov[k] } : it;
  });
}

/** Recuerda en este navegador la prioridad elegida para un ítem. */
export function saveItemPriority(expenseId: string, item: ExpenseItem, index: number, prioridad: Prioridad): void {
  try {
    const ov = readOverrides(expenseId);
    ov[keyOf(item, index)] = prioridad;
    localStorage.setItem(PRIO_KEY + expenseId, JSON.stringify(ov));
    localStorage.removeItem(OLD_KEY + expenseId);
  } catch {
    /* ignore storage error */
  }
}

/**
 * Importe de cada línea con una sola regla para filas, subtotales y totales:
 * con costo conocido es cantidad × costo; sin costo, se reparte en partes iguales lo que
 * falta para llegar al monto del gasto (ese reparto ya es el total de la línea).
 */
export function withLineTotals(items: ExpenseItem[], totalExpenseAmt: number): ItemConTotal[] {
  const known = (it: ExpenseItem) => it.costo != null && Number.isFinite(it.costo);
  const knownSum = items.reduce((s, it) => s + (known(it) ? it.costo! * (it.cantidad || 1) : 0), 0);
  const unknownCount = items.filter((it) => !known(it)).length;
  const share = unknownCount > 0 ? Math.max(0, totalExpenseAmt - knownSum) / unknownCount : 0;
  return items.map((it) => ({ ...it, total: known(it) ? it.costo! * (it.cantidad || 1) : share }));
}

export type ExpensePriority = 'prioritario' | 'adicional' | 'mixto' | 'sin_clasificar';

export function getExpensePriority(expense: Expense): ExpensePriority {
  if (expense.prioridad) {
    return expense.prioridad;
  }
  const items = getExpenseItems(expense);
  const prios = items
    .map((i) => i.prioridad)
    .filter((p): p is 'prioritario' | 'adicional' => p === 'prioritario' || p === 'adicional');
  if (prios.length === 0) return 'sin_clasificar';
  const hasPrio = prios.includes('prioritario');
  const hasAdic = prios.includes('adicional');
  if (hasPrio && hasAdic) return 'mixto';
  if (hasPrio) return 'prioritario';
  if (hasAdic) return 'adicional';
  return 'sin_clasificar';
}

export function groupItemsByPriority(items: ExpenseItem[], totalExpenseAmt: number) {
  const lines = withLineTotals(items, totalExpenseAmt);
  const prioritarios = lines.filter((it) => it.prioridad === 'prioritario');
  const adicionales = lines.filter((it) => it.prioridad === 'adicional');
  const sinClasificar = lines.filter((it) => it.prioridad !== 'prioritario' && it.prioridad !== 'adicional');
  const sum = (list: ItemConTotal[]) => list.reduce((s, it) => s + it.total, 0);

  return {
    prioritarios,
    subtotalPrioritarios: sum(prioritarios),
    adicionales,
    subtotalAdicionales: sum(adicionales),
    sinClasificar,
    subtotalSinClasificar: sum(sinClasificar),
    total: sum(lines),
    hasClassification: prioritarios.length > 0 || adicionales.length > 0,
  };
}

/**
 * Reparte el monto de un gasto entre prioritario, adicional y sin clasificar. La prioridad del
 * gasto manda sobre la de sus ítems (igual que getExpensePriority, que usan filtros y reportes).
 */
export function splitByPriority(expense: Expense): { prioritario: number; adicional: number; sinClasificar: number } {
  if (expense.prioridad === 'prioritario') return { prioritario: expense.amt, adicional: 0, sinClasificar: 0 };
  if (expense.prioridad === 'adicional') return { prioritario: 0, adicional: expense.amt, sinClasificar: 0 };
  const g = groupItemsByPriority(getExpenseItems(expense), expense.amt);
  return { prioritario: g.subtotalPrioritarios, adicional: g.subtotalAdicionales, sinClasificar: g.subtotalSinClasificar };
}
