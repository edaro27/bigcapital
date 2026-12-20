export interface BillAmountLike {
  total?: number | string | null;
  totalLocal?: number | string | null;
  currencyCode?: string | null;
}

export interface BillsAmountSummary {
  amount: number;
  count: number;
  currencyCode: string;
  isMixedCurrency: boolean;
}

const SCALE = 10000;

export function toSafeNumber(value: unknown): number {
  if (value === null || value === undefined || value === '') {
    return 0;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

export function summarizeBillsAmounts(
  bills: readonly BillAmountLike[] | undefined | null,
  baseCurrency = '',
): BillsAmountSummary {
  if (!bills || bills.length === 0) {
    return {
      amount: 0,
      count: 0,
      currencyCode: baseCurrency || '',
      isMixedCurrency: false,
    };
  }

  const currencies = new Set<string>();
  for (const bill of bills) {
    const code = bill.currencyCode?.trim();
    if (code) {
      currencies.add(code);
    }
  }

  const isMixedCurrency = currencies.size > 1;
  const currencyCode = isMixedCurrency
    ? baseCurrency || ''
    : Array.from(currencies)[0] || baseCurrency || '';

  let scaledTotal = 0;
  for (const bill of bills) {
    const rawValue = isMixedCurrency
      ? (bill.totalLocal ?? bill.total)
      : bill.total;
    scaledTotal += Math.round(toSafeNumber(rawValue) * SCALE);
  }

  return {
    amount: scaledTotal / SCALE,
    count: bills.length,
    currencyCode,
    isMixedCurrency,
  };
}
