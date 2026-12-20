import assert from 'node:assert/strict';
import { summarizeBillsAmounts } from '../src/containers/Purchases/Bills/BillsLanding/billsAmountSummary.ts';

// Empty and undefined inputs
assert.deepEqual(summarizeBillsAmounts(undefined, 'USD'), {
  amount: 0,
  count: 0,
  currencyCode: 'USD',
  isMixedCurrency: false,
});
assert.deepEqual(summarizeBillsAmounts([], 'EUR'), {
  amount: 0,
  count: 0,
  currencyCode: 'EUR',
  isMixedCurrency: false,
});

// Single currency float precision (0.1 + 0.2 === 0.3)
assert.deepEqual(
  summarizeBillsAmounts(
    [
      { total: 0.1, currencyCode: 'USD' },
      { total: 0.2, currencyCode: 'USD' },
    ],
    'USD',
  ),
  {
    amount: 0.3,
    count: 2,
    currencyCode: 'USD',
    isMixedCurrency: false,
  },
);

// String DECIMAL inputs coerce numerically instead of concatenating
assert.deepEqual(
  summarizeBillsAmounts(
    [
      { total: '19.260', currencyCode: 'USD' },
      { total: '5382.000', currencyCode: 'USD' },
      { total: '0.140', currencyCode: 'USD' },
    ],
    'USD',
  ),
  {
    amount: 5401.4,
    count: 3,
    currencyCode: 'USD',
    isMixedCurrency: false,
  },
);

// 4-decimal precision
assert.deepEqual(
  summarizeBillsAmounts(
    [
      { total: 0.1234, currencyCode: 'USD' },
      { total: 0.2345, currencyCode: 'USD' },
    ],
    'USD',
  ),
  {
    amount: 0.3579,
    count: 2,
    currencyCode: 'USD',
    isMixedCurrency: false,
  },
);

// Null, undefined, empty string, and NaN totals treated as 0
assert.deepEqual(
  summarizeBillsAmounts(
    [
      { total: null, currencyCode: 'USD' },
      { total: undefined, currencyCode: 'USD' },
      { total: '', currencyCode: 'USD' },
      { total: 'not-a-number', currencyCode: 'USD' },
      { total: 42.5, currencyCode: 'USD' },
    ],
    'USD',
  ),
  {
    amount: 42.5,
    count: 5,
    currencyCode: 'USD',
    isMixedCurrency: false,
  },
);

// Mixed currencies fall back to totalLocal and org baseCurrency
assert.deepEqual(
  summarizeBillsAmounts(
    [
      { total: 100, totalLocal: 100, currencyCode: 'USD' },
      { total: 50, totalLocal: 55.25, currencyCode: 'EUR' },
    ],
    'USD',
  ),
  {
    amount: 155.25,
    count: 2,
    currencyCode: 'USD',
    isMixedCurrency: true,
  },
);

// Running subset selection sum (0, 1, 2, all bills)
const bills = [
  { total: 120.5, currencyCode: 'USD' },
  { total: 80.25, currencyCode: 'USD' },
  { total: 49.25, currencyCode: 'USD' },
];
assert.equal(summarizeBillsAmounts([], 'USD').amount, 0);
assert.equal(summarizeBillsAmounts(bills.slice(0, 1), 'USD').amount, 120.5);
assert.equal(summarizeBillsAmounts(bills.slice(0, 2), 'USD').amount, 200.75);
assert.equal(summarizeBillsAmounts(bills, 'USD').amount, 250);

console.log('Bills amount summary tests passed.');
