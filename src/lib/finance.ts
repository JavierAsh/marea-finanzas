import {
  addDays,
  addMonths,
  addYears,
  differenceInCalendarDays,
  endOfMonth,
  format,
  getDaysInMonth,
  isValid,
  parseISO,
  setDate,
  startOfMonth,
  startOfYear,
  subDays,
  subMonths,
} from 'date-fns';
import { es } from 'date-fns/locale';
import type {
  Account,
  AppData,
  Budget,
  Category,
  Currency,
  Debt,
  Frequency,
  Goal,
  RateSnapshot,
  Recurring,
  Transaction,
  TxType,
  Warranty,
} from '../types';
import { convert, formatMoney, getCurrency, roundTo } from './utils';

/* ------------------------------- Fechas ------------------------------- */

export function toISO(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function todayISO(): string {
  return toISO(new Date());
}

export function parseDateSafe(value: string | undefined | null): Date | null {
  if (!value) return null;
  const d = parseISO(value);
  return isValid(d) ? d : null;
}

export function formatDateShort(iso: string | undefined | null, fallback = '—'): string {
  const d = parseDateSafe(iso);
  if (!d) return fallback;
  return format(d, 'd MMM yyyy', { locale: es }).replace('.', '');
}

export function formatDateMedium(iso: string | undefined | null, fallback = '—'): string {
  const d = parseDateSafe(iso);
  if (!d) return fallback;
  return format(d, "d 'de' MMM yyyy", { locale: es }).replace('.', '');
}

export function formatDayLabel(iso: string): string {
  const d = parseDateSafe(iso);
  if (!d) return iso;
  const today = new Date();
  const diff = differenceInCalendarDays(d, today);
  if (diff === 0) return 'Hoy';
  if (diff === -1) return 'Ayer';
  if (diff === 1) return 'Mañana';
  const sameYear = d.getFullYear() === today.getFullYear();
  return format(d, sameYear ? "EEEE, d 'de' MMM" : "d 'de' MMM yyyy", { locale: es }).replace(
    '.',
    '',
  );
}

export function monthShortLabel(date: Date): string {
  const s = format(date, 'MMM', { locale: es }).replace('.', '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function monthLongLabel(date: Date): string {
  const s = format(date, 'MMMM yyyy', { locale: es }).replace('.', '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function daysUntil(iso: string, today = new Date()): number {
  const d = parseDateSafe(iso);
  if (!d) return 0;
  return differenceInCalendarDays(d, today);
}

export function advanceRecurringDate(
  iso: string,
  frequency: Frequency,
  anchorDay?: number,
): string {
  const d = parseDateSafe(iso);
  if (!d) return iso;
  const anchor = anchorDay ?? d.getDate();
  switch (frequency) {
    case 'daily':
      return toISO(addDays(d, 1));
    case 'weekly':
      return toISO(addDays(d, 7));
    case 'biweekly':
      return toISO(addDays(d, 14));
    case 'monthly': {
      const next = addMonths(startOfMonth(d), 1);
      return toISO(setDate(next, Math.min(anchor, getDaysInMonth(next))));
    }
    case 'yearly': {
      const next = addYears(startOfMonth(d), 1);
      return toISO(setDate(next, Math.min(anchor, getDaysInMonth(next))));
    }
  }
}

/* ------------------------------- Periodos ------------------------------- */

export type PeriodPreset = 'month' | 'prev-month' | '3m' | '6m' | '12m' | 'year';

export interface PeriodInfo {
  preset: PeriodPreset;
  label: string;
  from: string;
  to: string;
  fromDate: Date;
  toDate: Date;
  prevFrom: string;
  prevTo: string;
  monthCount: number;
}

export const PERIOD_OPTIONS: { value: PeriodPreset; label: string }[] = [
  { value: 'month', label: 'Mes actual' },
  { value: 'prev-month', label: 'Mes anterior' },
  { value: '3m', label: 'Últimos 3 meses' },
  { value: '6m', label: 'Últimos 6 meses' },
  { value: '12m', label: 'Últimos 12 meses' },
  { value: 'year', label: 'Este año' },
];

export function getPeriodInfo(preset: PeriodPreset, now = new Date()): PeriodInfo {
  let fromDate: Date;
  let toDate: Date;
  let label: string;
  let monthCount: number;
  let prevFromDate: Date;
  let prevToDate: Date;

  switch (preset) {
    case 'month':
      fromDate = startOfMonth(now);
      toDate = endOfMonth(now);
      label = 'Mes actual';
      monthCount = 1;
      prevFromDate = startOfMonth(subMonths(now, 1));
      prevToDate = endOfMonth(subMonths(now, 1));
      break;
    case 'prev-month':
      fromDate = startOfMonth(subMonths(now, 1));
      toDate = endOfMonth(subMonths(now, 1));
      label = 'Mes anterior';
      monthCount = 1;
      prevFromDate = startOfMonth(subMonths(now, 2));
      prevToDate = endOfMonth(subMonths(now, 2));
      break;
    case '3m':
      fromDate = startOfMonth(subMonths(now, 2));
      toDate = endOfMonth(now);
      label = 'Últimos 3 meses';
      monthCount = 3;
      prevFromDate = startOfMonth(subMonths(now, 5));
      prevToDate = endOfMonth(subMonths(now, 3));
      break;
    case '6m':
      fromDate = startOfMonth(subMonths(now, 5));
      toDate = endOfMonth(now);
      label = 'Últimos 6 meses';
      monthCount = 6;
      prevFromDate = startOfMonth(subMonths(now, 11));
      prevToDate = endOfMonth(subMonths(now, 6));
      break;
    case '12m':
      fromDate = startOfMonth(subMonths(now, 11));
      toDate = endOfMonth(now);
      label = 'Últimos 12 meses';
      monthCount = 12;
      prevFromDate = startOfMonth(subMonths(now, 23));
      prevToDate = endOfMonth(subMonths(now, 12));
      break;
    case 'year':
      fromDate = startOfYear(now);
      toDate = endOfMonth(now);
      label = `Este año (${now.getFullYear()})`;
      monthCount = now.getMonth() + 1;
      prevFromDate = startOfYear(addYears(now, -1));
      prevToDate = endOfMonth(addYears(now, -1));
      break;
  }

  return {
    preset,
    label,
    from: toISO(fromDate),
    to: toISO(toDate),
    fromDate,
    toDate,
    prevFrom: toISO(prevFromDate),
    prevTo: toISO(prevToDate),
    monthCount,
  };
}

/* ------------------------------- Saldos ------------------------------- */

export function txFee(t: Pick<Transaction, 'fee'>): number {
  return typeof t.fee === 'number' && Number.isFinite(t.fee) && t.fee > 0 ? roundTo(t.fee, 2) : 0;
}

export function getAccountBalance(accountId: string, data: AppData): number {
  const account = data.accounts.find((a) => a.id === accountId);
  if (!account) return 0;
  return balanceAtDate(account, data.transactions, '9999-12-31');
}

export function balanceAtDate(
  account: Account,
  transactions: Transaction[],
  endISO: string,
): number {
  let balance = account.initialBalance;
  for (const t of transactions) {
    if (t.date > endISO) continue;
    const fee = txFee(t);
    if (t.type === 'income' && t.accountId === account.id) {
      balance += t.amount;
    } else if (t.type === 'expense' && t.accountId === account.id) {
      balance -= t.amount + fee;
    } else if (t.type === 'transfer') {
      if (t.accountId === account.id) balance -= t.amount + fee;
      if (t.toAccountId === account.id) balance += t.toAmount ?? t.amount;
    }
  }
  return roundTo(balance, 2);
}

export function toBase(amount: number, currency: string, data: AppData): number {
  return convert(amount, currency, data.settings.baseCurrency, data.settings.currencies);
}

export function netWorth(data: AppData): number {
  return financialSummary(data).net;
}

export function totalByCurrency(
  data: AppData,
  opts: { includeArchived?: boolean } = {},
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const a of data.accounts) {
    if (!opts.includeArchived && a.archived) continue;
    totals[a.currency] = (totals[a.currency] ?? 0) + getAccountBalance(a.id, data);
  }
  return totals;
}

export function accountTransactionsCount(accountId: string, data: AppData): number {
  return data.transactions.filter(
    (t) => t.accountId === accountId || (t.type === 'transfer' && t.toAccountId === accountId),
  ).length;
}

/** Saldo total + total de cuentas de crédito expresado en la moneda indicada */
export function financialSummary(data: AppData, targetCurrency = data.settings.baseCurrency) {
  let liquid = 0;
  let debt = 0;
  for (const a of data.accounts) {
    if (a.archived || !a.includeInNetWorth) continue;
    const bal = convert(
      getAccountBalance(a.id, data),
      a.currency,
      targetCurrency,
      data.settings.currencies,
    );
    if (bal < 0) debt += bal;
    else liquid += bal;
  }
  return {
    liquid: roundTo(liquid, 2),
    debt: roundTo(debt, 2),
    net: roundTo(liquid + debt, 2),
    currency: targetCurrency,
  };
}

/* ------------------------------- Transacciones ------------------------------- */

export interface IncomeExpense {
  income: number;
  expense: number;
  net: number;
}

export function incomeExpenseBetween(
  data: AppData,
  fromISO: string,
  toISOStr: string,
): IncomeExpense {
  let income = 0;
  let expense = 0;
  for (const t of data.transactions) {
    if (t.date < fromISO || t.date > toISOStr) continue;
    const fee = txFee(t);
    if (t.type === 'income') income += toBase(t.amount, t.currency, data);
    else if (t.type === 'expense') expense += toBase(t.amount + fee, t.currency, data);
    else if (t.type === 'transfer' && fee > 0) expense += toBase(fee, t.currency, data);
  }
  return {
    income: roundTo(income, 2),
    expense: roundTo(expense, 2),
    net: roundTo(income - expense, 2),
  };
}

export function describeTransaction(
  t: Transaction,
  data: AppData,
): {
  title: string;
  emoji: string;
  color: string;
} {
  if (t.type === 'transfer') {
    const from = data.accounts.find((a) => a.id === t.accountId)?.name ?? 'Cuenta';
    const to = data.accounts.find((a) => a.id === t.toAccountId)?.name ?? 'Cuenta';
    return {
      title: t.note?.trim() || `Transferencia ${from} → ${to}`,
      emoji: 'arrow-left-right',
      color: '#3B82F6',
    };
  }
  const cat = data.categories.find((c) => c.id === t.categoryId);
  return {
    title: t.note?.trim() || cat?.name || (t.type === 'income' ? 'Ingreso' : 'Egreso'),
    emoji: cat?.emoji ?? (t.type === 'income' ? 'plus-circle' : 'package'),
    color: cat?.color ?? '#94A3B8',
  };
}

export function sortTransactionsDesc(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return a.createdAt < b.createdAt ? 1 : -1;
  });
}

/* ------------------------------- Presupuestos ------------------------------- */

export function monthBounds(reference: Date): { from: string; to: string } {
  return { from: toISO(startOfMonth(reference)), to: toISO(endOfMonth(reference)) };
}

export function getBudgetSpent(
  budget: Budget,
  data: AppData,
  reference: Date,
  categoryId = budget.categoryId,
): number {
  const { from, to } = monthBounds(reference);
  let spent = 0;
  for (const t of data.transactions) {
    if (t.type !== 'expense' || t.categoryId !== categoryId) continue;
    if (t.date < from || t.date > to) continue;
    spent += convert(t.amount + txFee(t), t.currency, budget.currency, data.settings.currencies);
  }
  return roundTo(spent, 2);
}

/* ------------------------------- Metas y deudas ------------------------------- */

export function goalSaved(goal: Goal): number {
  return roundTo(
    goal.contributions.reduce((sum, c) => sum + c.amount, 0),
    2,
  );
}

export function goalProgress(goal: Goal): number {
  if (goal.target <= 0) return 0;
  return Math.min(100, Math.max(0, (goalSaved(goal) / goal.target) * 100));
}

export function debtPaid(debt: Debt): number {
  return roundTo(
    debt.payments.reduce((sum, p) => sum + p.amount, 0),
    2,
  );
}

export function debtRemaining(debt: Debt): number {
  return roundTo(Math.max(0, debt.amount - debtPaid(debt)), 2);
}

export function isDebtPaid(debt: Debt): boolean {
  return debtRemaining(debt) <= 0.005;
}

export function isDebtOverdue(debt: Debt): boolean {
  if (isDebtPaid(debt) || !debt.dueDate) return false;
  return daysUntil(debt.dueDate) < 0;
}

/* ------------------------------- Analíticas ------------------------------- */

export interface CashflowPoint {
  key: string;
  label: string;
  income: number;
  expense: number;
}

export function monthlyCashflow(data: AppData, count = 6, now = new Date()): CashflowPoint[] {
  const points: CashflowPoint[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const m = startOfMonth(subMonths(now, i));
    const { from, to } = monthBounds(m);
    const { income, expense } = incomeExpenseBetween(data, from, to);
    points.push({
      key: format(m, 'yyyy-MM'),
      label: monthShortLabel(m),
      income,
      expense,
    });
  }
  return points;
}

export interface CategorySlice {
  category: Category;
  amount: number;
  pct: number;
}

const UNCATEGORIZED: Category = {
  id: 'uncategorized',
  name: 'Sin categoría',
  type: 'expense',
  emoji: 'help-circle',
  color: '#94A3B8',
};

export function categoryBreakdown(
  data: AppData,
  fromISO: string,
  toISOStr: string,
  type: 'expense' | 'income' = 'expense',
): CategorySlice[] {
  const totals = new Map<string, number>();
  let grand = 0;
  for (const t of data.transactions) {
    if (t.type !== type || t.date < fromISO || t.date > toISOStr) continue;
    const key = t.categoryId ?? 'uncategorized';
    const rawTotal = type === 'expense' ? t.amount + txFee(t) : t.amount;
    const value = toBase(rawTotal, t.currency, data);
    totals.set(key, (totals.get(key) ?? 0) + value);
    grand += value;
  }
  const slices: CategorySlice[] = [];
  for (const [catId, amount] of totals) {
    const category = data.categories.find((c) => c.id === catId) ?? { ...UNCATEGORIZED, type };
    if (amount <= 0) continue;
    slices.push({
      category,
      amount: roundTo(amount, 2),
      pct: grand > 0 ? (amount / grand) * 100 : 0,
    });
  }
  return slices.sort((a, b) => b.amount - a.amount);
}

export interface NetWorthPoint {
  key: string;
  label: string;
  value: number;
}

export function netWorthSeries(data: AppData, count = 6, now = new Date()): NetWorthPoint[] {
  const points: NetWorthPoint[] = [];
  const today = toISO(now);
  for (let i = count - 1; i >= 0; i--) {
    const m = startOfMonth(subMonths(now, i));
    const endISO = i === 0 ? today : toISO(endOfMonth(m));
    let total = 0;
    for (const a of data.accounts) {
      if (a.archived || !a.includeInNetWorth) continue;
      total += toBase(balanceAtDate(a, data.transactions, endISO), a.currency, data);
    }
    points.push({ key: format(m, 'yyyy-MM'), label: monthShortLabel(m), value: roundTo(total, 2) });
  }
  return points;
}

/* ------------------------------- Tasas históricas y Bs. ------------------------------- */

export function recordRateSnapshot(
  history: RateSnapshot[] | undefined,
  currencies: Currency[],
  dateISO = todayISO(),
): RateSnapshot[] {
  const rates: Record<string, number> = { USD: 1 };
  for (const c of currencies) {
    if (!c.enabled) continue;
    if (c.usdRate > 0) rates[c.code] = roundTo(c.usdRate, 6);
    if (c.vesRate && c.vesRate > 0) rates[`${c.code}_VES`] = roundTo(c.vesRate, 4);
  }
  const map = new Map<string, Record<string, number>>();
  for (const item of history ?? []) {
    if (item?.date && item.rates) map.set(item.date, { ...item.rates });
  }
  map.set(dateISO, rates);
  return Array.from(map.entries())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .slice(-365)
    .map(([date, snapRates]) => ({ date, rates: snapRates }));
}

export function rateOnDate(data: AppData, targetCode: string, dateISO: string): number {
  const history = (data.rateHistory ?? [])
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  let matched: RateSnapshot | undefined;
  for (const snap of history) {
    if (snap.date <= dateISO) matched = snap;
    else break;
  }

  if (matched) {
    const directVes = matched.rates[`${targetCode}_VES`];
    if (directVes && directVes > 0) {
      return roundTo(directVes, 4);
    }
    const vesRate = matched.rates.VES;
    const targetRate = targetCode === 'USD' ? 1 : matched.rates[targetCode];
    if (vesRate && vesRate > 0 && targetRate && targetRate > 0) {
      return roundTo(vesRate / targetRate, 4);
    }
  }

  return roundTo(convert(1, targetCode, 'VES', data.settings.currencies), 4);
}

export interface VesEvolutionPoint {
  date: string;
  label: string;
  vesBalance: number;
  convertedValue: number;
  rate: number;
}

export function vesEvolutionSeries(
  data: AppData,
  targetCurrencyCode: string,
  fromISO: string,
  toISOStr: string,
  now = new Date(),
): VesEvolutionPoint[] {
  const todayStr = toISO(now);
  const effectiveTo = toISOStr < todayStr ? toISOStr : todayStr;
  const start = parseDateSafe(fromISO) ?? now;
  const end = parseDateSafe(effectiveTo) ?? now;
  if (end < start) return [];

  const totalDays = Math.max(0, differenceInCalendarDays(end, start));
  const maxPoints = 32;
  const dates: string[] = [];

  if (totalDays <= maxPoints) {
    for (let i = 0; i <= totalDays; i++) {
      dates.push(toISO(addDays(start, i)));
    }
  } else {
    for (let i = 0; i < maxPoints - 1; i++) {
      const offset = Math.round((i / (maxPoints - 1)) * totalDays);
      const iso = toISO(addDays(start, offset));
      if (dates[dates.length - 1] !== iso) dates.push(iso);
    }
    if (dates[dates.length - 1] !== effectiveTo) dates.push(effectiveTo);
  }

  const vesAccounts = data.accounts.filter((a) => !a.archived && a.currency === 'VES');

  return dates.map((date) => {
    let vesBalance = 0;
    for (const acc of vesAccounts) {
      vesBalance += balanceAtDate(acc, data.transactions, date);
    }
    vesBalance = roundTo(vesBalance, 2);
    const rate = rateOnDate(data, targetCurrencyCode, date);
    const convertedValue = rate > 0 ? roundTo(vesBalance / rate, 2) : 0;
    const d = parseDateSafe(date);
    const label = d ? format(d, 'd MMM', { locale: es }).replace('.', '') : date;
    return {
      date,
      label,
      vesBalance,
      convertedValue,
      rate: roundTo(rate, 2),
    };
  });
}

/* ------------------------------- Garantías ------------------------------- */

export function computeWarrantyExpiry(purchaseDate: string, months: number): string {
  const d = parseDateSafe(purchaseDate) ?? new Date();
  return toISO(addMonths(d, Math.max(1, Math.round(months))));
}

export function warrantyDaysRemaining(warranty: Warranty, now = new Date()): number {
  return daysUntil(warranty.expiresAt, now);
}

/* ------------------------------- Recurrentes ------------------------------- */

export function processRecurring(
  data: AppData,
  today = todayISO(),
): { data: AppData; created: number } {
  const next = structuredClone(data);
  let created = 0;
  const now = new Date().toISOString();

  for (const r of next.recurring) {
    if (!r.active || !r.autoPost) continue;
    let guard = 0;
    while (r.nextDate <= today && guard < 36) {
      const account = next.accounts.find((a) => a.id === r.accountId);
      if (!account || account.archived) {
        r.active = false;
        break;
      }
      // Id fijo por fecha: si dos dispositivos registran el mismo cobro, al combinar queda uno.
      const id = `auto-${r.id}-${r.nextDate}`;
      if (!next.transactions.some((t) => t.id === id)) {
        next.transactions.push({
          id,
          type: r.type,
          amount: r.amount,
          currency: r.currency,
          accountId: r.accountId,
          categoryId: r.categoryId,
          date: r.nextDate,
          note: r.note?.trim() || r.name,
          createdAt: now,
          recurringId: r.id,
        });
        created++;
      }
      r.nextDate = advanceRecurringDate(r.nextDate, r.frequency, r.anchorDay);
      guard++;
    }
  }
  return { data: next, created };
}

export function nextRecurringDate(r: Recurring): string {
  return advanceRecurringDate(r.nextDate, r.frequency, r.anchorDay);
}

/* ------------------------------- Alertas ------------------------------- */

export interface AlertItem {
  id: string;
  tone: 'danger' | 'warning' | 'info';
  title: string;
  subtitle: string;
  to: string;
}

export function alertsFor(data: AppData, now = new Date()): AlertItem[] {
  const alerts: AlertItem[] = [];
  const amountLabel = (amount: number, currency: string) =>
    data.settings.hideBalances ? '••••••' : formatMoney(amount, currency, data.settings.currencies);

  // Recurrentes
  for (const r of data.recurring) {
    if (!r.active) continue;
    const diff = daysUntil(r.nextDate, now);
    if (diff < 0 || (diff === 0 && !r.autoPost) || r.autoPost === false) {
      if (diff <= 7) {
        alerts.push({
          id: `rec-${r.id}`,
          tone: diff < 0 ? 'danger' : 'warning',
          title: `${r.type === 'income' ? 'Cobro' : 'Pago'} recurrente: ${r.name}`,
          subtitle:
            diff < 0
              ? `Vencido hace ${Math.abs(diff)} día${Math.abs(diff) === 1 ? '' : 's'} · ${amountLabel(r.amount, r.currency)}`
              : diff === 0
                ? `Vence hoy · ${amountLabel(r.amount, r.currency)}`
                : `En ${diff} día${diff === 1 ? '' : 's'} · ${amountLabel(r.amount, r.currency)}`,
          to: '/recurring',
        });
      }
    }
  }

  // Deudas por vencer o vencidas
  for (const d of data.debts) {
    const remaining = debtRemaining(d);
    if (remaining <= 0 || !d.dueDate) continue;
    const diff = daysUntil(d.dueDate, now);
    if (diff > 7) continue;
    const amount = amountLabel(remaining, d.currency);
    alerts.push({
      id: `debt-${d.id}`,
      tone: diff < 0 ? 'danger' : 'warning',
      title: diff < 0 ? `Vencida: ${d.person}` : `Por vencer: ${d.person}`,
      subtitle: `${d.type === 'receivable' ? 'Te deben' : 'Debes'} ${amount} · ${diff < 0 ? `hace ${Math.abs(diff)} día${Math.abs(diff) === 1 ? '' : 's'}` : diff === 0 ? 'vence hoy' : `en ${diff} día${diff === 1 ? '' : 's'}`}`,
      to: '/debts',
    });
  }

  // Cuotas de Cashea por vencer o vencidas
  for (const p of data.cashea?.purchases ?? []) {
    const next = p.installments
      .filter((i) => !i.paid)
      .slice()
      .sort((a, b) =>
        a.dueDate !== b.dueDate ? (a.dueDate < b.dueDate ? -1 : 1) : a.number - b.number,
      )[0];
    if (!next) continue;
    const diff = daysUntil(next.dueDate, now);
    if (diff > 7) continue;
    const amount = amountLabel(next.amount, p.currency);
    alerts.push({
      id: `cashea-${p.id}`,
      tone: diff < 0 ? 'danger' : 'warning',
      title: diff < 0 ? `Cuota Cashea vencida: ${p.store}` : `Cuota Cashea: ${p.store}`,
      subtitle: `Cuota ${next.number}/${p.installmentCount} · ${amount} · ${diff < 0 ? `hace ${Math.abs(diff)} día${Math.abs(diff) === 1 ? '' : 's'}` : diff === 0 ? 'vence hoy' : `en ${diff} día${diff === 1 ? '' : 's'}`}`,
      to: '/cashea',
    });
  }

  // Garantías por vencer o recién vencidas
  for (const w of data.warranties ?? []) {
    const diff = daysUntil(w.expiresAt, now);
    if (diff > 15 || diff < -7) continue;
    alerts.push({
      id: `warranty-${w.id}`,
      tone: diff < 0 ? 'danger' : 'warning',
      title: diff < 0 ? `Garantía vencida: ${w.product}` : `Garantía por vencer: ${w.product}`,
      subtitle:
        diff < 0
          ? `Venció hace ${Math.abs(diff)} día${Math.abs(diff) === 1 ? '' : 's'}${w.store ? ` · ${w.store}` : ''}`
          : diff === 0
            ? `Vence hoy${w.store ? ` · ${w.store}` : ''}`
            : `Vence en ${diff} día${diff === 1 ? '' : 's'}${w.store ? ` · ${w.store}` : ''}`,
      to: '/warranties',
    });
  }

  // Presupuestos al límite
  for (const b of data.budgets) {
    const cat = data.categories.find((c) => c.id === b.categoryId);
    if (!cat || b.limit <= 0) continue;
    const spent = getBudgetSpent(b, data, now);
    const pct = (spent / b.limit) * 100;
    if (pct >= 85) {
      alerts.push({
        id: `budget-${b.id}`,
        tone: spent > b.limit ? 'danger' : 'warning',
        title: `Presupuesto de ${cat.name}`,
        subtitle:
          spent === b.limit
            ? 'Límite alcanzado (100%)'
            : spent > b.limit
              ? `Excedido (${Math.round(pct)}%) · ${amountLabel(spent - b.limit, b.currency)} de más`
              : `Usado al ${Math.round(pct)}% · quedan ${amountLabel(b.limit - spent, b.currency)}`,
        to: '/budgets',
      });
    }
  }

  const order: Record<AlertItem['tone'], number> = { danger: 0, warning: 1, info: 2 };
  return alerts.sort((a, b) => order[a.tone] - order[b.tone]).slice(0, 12);
}

/* ------------------------------- Otros ------------------------------- */

export function txLabel(type: TxType): string {
  if (type === 'income') return 'Ingreso';
  if (type === 'expense') return 'Egreso';
  return 'Transferencia';
}

export function symbolFor(code: string, data: AppData): string {
  return getCurrency(code, data.settings.currencies).symbol;
}

export { subDays };
