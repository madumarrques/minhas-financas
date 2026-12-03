import { CreditCard, Transaction } from '../types/finance';
import { shiftYearMonth } from './formatters';

export interface CardInvoiceSummary {
  card: CreditCard;
  dueYm: string;
  invoiceKey: string;
  isPaid: boolean;
  dueDateISO: string;
  closingDateISO: string;
  total: number;
  items: Transaction[];
  status: 'open' | 'closed' | 'future';
}

function clampDayInMonth(ym: string, day: number): string {
  const [y, m] = ym.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  const safeDay = Math.min(Math.max(1, day), lastDay);
  return `${y}-${String(m).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

function formatDateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getEasterSundayUTC(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

function addDaysUTC(base: Date, days: number): Date {
  const copy = new Date(base.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

function getBrazilianNationalHolidays(year: number): Set<string> {
  const holidays = new Set<string>([
    `${year}-01-01`,
    `${year}-04-21`,
    `${year}-05-01`,
    `${year}-09-07`,
    `${year}-10-12`,
    `${year}-11-02`,
    `${year}-11-15`,
    `${year}-11-20`,
    `${year}-12-25`,
  ]);

  const easter = getEasterSundayUTC(year);
  holidays.add(formatDateUTC(addDaysUTC(easter, -48)));
  holidays.add(formatDateUTC(addDaysUTC(easter, -47)));
  holidays.add(formatDateUTC(addDaysUTC(easter, -2)));
  holidays.add(formatDateUTC(addDaysUTC(easter, 60)));

  return holidays;
}

export function adjustToNextBusinessDay(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  let cursor = new Date(Date.UTC(y, m - 1, d));
  const holidayCache: Record<number, Set<string>> = {};

  while (true) {
    const dayOfWeek = cursor.getUTCDay();
    const currentYear = cursor.getUTCFullYear();
    if (!holidayCache[currentYear]) {
      holidayCache[currentYear] = getBrazilianNationalHolidays(currentYear);
    }
    const iso = formatDateUTC(cursor);
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const isHoliday = holidayCache[currentYear].has(iso);

    if (!isWeekend && !isHoliday) {
      return iso;
    }
    cursor = addDaysUTC(cursor, 1);
  }
}

export function getEffectiveCardDueDateISO(dueYm: string, dueDay: number): string {
  const nominalDate = clampDayInMonth(dueYm, dueDay);
  return adjustToNextBusinessDay(nominalDate);
}

export function getInvoiceDueYearMonth(purchaseDateISO: string, card: CreditCard): string {
  const [y, m, d] = purchaseDateISO.split('-').map(Number);
  const purchaseYm = `${y}-${String(m).padStart(2, '0')}`;

  let offset = card.dueDay < card.closingDay ? 1 : 0;
  if (d >= card.closingDay) {
    offset += 1;
  }

  return offset === 0 ? purchaseYm : shiftYearMonth(purchaseYm, offset);
}

export function getInstallmentDueDateISO(
  purchaseDateISO: string,
  card: CreditCard,
  installmentIndexZeroBased: number
): string {
  const firstDueYm = getInvoiceDueYearMonth(purchaseDateISO, card);
  const targetDueYm =
    installmentIndexZeroBased === 0
      ? firstDueYm
      : shiftYearMonth(firstDueYm, installmentIndexZeroBased);

  return getEffectiveCardDueDateISO(targetDueYm, card.dueDay);
}

export function getMonthlyInvoices(
  targetDueYm: string,
  transactions: Transaction[],
  cards: CreditCard[],
  todayISO: string,
  paidInvoices: Record<string, boolean> = {}
): CardInvoiceSummary[] {
  const creditTxs = transactions.filter(
    (t) =>
      t.type === 'out' &&
      !t.invoicePayKey &&
      (t.pay === 'Crédito' || Boolean(t.cardId))
  );

  const results: CardInvoiceSummary[] = cards.map((card) => {
    const dueDateISO = getEffectiveCardDueDateISO(targetDueYm, card.dueDay);
    const effectiveDueYm = dueDateISO.slice(0, 7);
    const invoiceKey = `${card.id}__${targetDueYm}`;

    const items = creditTxs
      .filter(
        (t) =>
          t.cardId === card.id &&
          (t.date.startsWith(effectiveDueYm) || t.date.startsWith(targetDueYm))
      )
      .sort((a, b) => b.date.localeCompare(a.date));

    const total = items.reduce((sum, t) => sum + t.val, 0);

    const closingYm =
      card.dueDay < card.closingDay ? shiftYearMonth(targetDueYm, -1) : targetDueYm;
    const closingDateISO = clampDayInMonth(closingYm, card.closingDay);

    let status: 'open' | 'closed' | 'future' = 'open';
    if (todayISO >= closingDateISO) {
      status = 'closed';
    } else if (
      targetDueYm > todayISO.slice(0, 7) &&
      todayISO < shiftYearMonth(closingDateISO.slice(0, 7), -1) + '-01'
    ) {
      status = 'future';
    }

    return {
      card,
      dueYm: targetDueYm,
      invoiceKey,
      isPaid: Boolean(paidInvoices[invoiceKey]),
      dueDateISO,
      closingDateISO,
      total,
      items,
      status,
    };
  });

  const unassignedItems = creditTxs
    .filter((t) => !t.cardId && t.date.startsWith(targetDueYm))
    .sort((a, b) => b.date.localeCompare(a.date));

  if (unassignedItems.length > 0) {
    const invoiceKey = `__unassigned__${targetDueYm}`;
    results.push({
      card: {
        id: '__unassigned__',
        name: cards.length > 0 ? 'Crédito (sem cartão vinculado)' : 'Cartão de Crédito',
        closingDay: 1,
        dueDay: 10,
        color: '#d3cabb',
      },
      dueYm: targetDueYm,
      invoiceKey,
      isPaid: Boolean(paidInvoices[invoiceKey]),
      dueDateISO: adjustToNextBusinessDay(`${targetDueYm}-10`),
      closingDateISO: `${targetDueYm}-01`,
      total: unassignedItems.reduce((sum, t) => sum + t.val, 0),
      items: unassignedItems,
      status: 'open',
    });
  }

  return results;
}
