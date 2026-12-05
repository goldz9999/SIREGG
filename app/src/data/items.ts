import type { Expense, ExpenseItem } from './types';

const STORAGE_KEY = 'siregg_expense_items_';

export function getExpenseItems(expense: Expense): ExpenseItem[] {
  // 1. Si el backend ya devolvió items estructurados
  if (expense.items && expense.items.length > 0 && expense.items.some((i) => i.costo != null && i.costo > 0)) {
    return expense.items;
  }

  // 2. Si hay items guardados localmente para este gasto
  try {
    const saved = localStorage.getItem(STORAGE_KEY + expense.id);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    /* ignore storage error */
  }

  // 3. Sin ítems: el gasto completo es un único ítem
  return [
    {
      producto: expense.desc || 'Gasto registrado',
      cantidad: 1,
      costo: expense.amt,
      prioridad: expense.prioridad ?? null,
    },
  ];
}

export function saveExpenseItems(expenseId: string, items: ExpenseItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY + expenseId, JSON.stringify(items));
  } catch {
    /* ignore storage error */
  }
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
  const prioritarios: ExpenseItem[] = [];
  const adicionales: ExpenseItem[] = [];
  const sinClasificar: ExpenseItem[] = [];

  for (const it of items) {
    if (it.prioridad === 'prioritario') {
      prioritarios.push(it);
    } else if (it.prioridad === 'adicional') {
      adicionales.push(it);
    } else {
      sinClasificar.push(it);
    }
  }

  const calcSubtotal = (list: ExpenseItem[]) =>
    list.reduce((sum, it) => {
      const costo = it.costo ?? totalExpenseAmt / (items.length || 1);
      return sum + costo * (it.cantidad || 1);
    }, 0);

  return {
    prioritarios,
    subtotalPrioritarios: calcSubtotal(prioritarios),
    adicionales,
    subtotalAdicionales: calcSubtotal(adicionales),
    sinClasificar,
    subtotalSinClasificar: calcSubtotal(sinClasificar),
    hasClassification: prioritarios.length > 0 || adicionales.length > 0,
  };
}
