import { Ledger } from './Ledger';
import { AccountTransaction } from '../Accounts/models/AccountTransaction.model';
import { ModelObject } from 'objection';

describe('Ledger', () => {
  it('coerces mysql2 DECIMAL strings when mapping and summing debit-normal transactions', () => {
    const transactions = [
      {
        id: 1,
        accountId: 1170,
        debit: '19.260',
        credit: '0.000',
        exchangeRate: '1.000000000',
        account: { accountNormal: 'debit' },
      },
      {
        id: 2,
        accountId: 1170,
        debit: '5382.000',
        credit: '0.000',
        exchangeRate: '1.000000000',
        account: { accountNormal: 'debit' },
      },
    ] as unknown as Array<ModelObject<AccountTransaction>>;

    const ledger = Ledger.fromTransactions(transactions);

    expect(ledger.getClosingDebit()).toBeCloseTo(5401.26, 6);
    expect(ledger.getClosingCredit()).toBe(0);
    expect(ledger.getClosingBalance()).toBeCloseTo(5401.26, 6);
    expect(ledger.getForeignClosingBalance()).toBeCloseTo(5401.26, 6);
    expect(ledger.entries[0].exchangeRate).toBe(1);
    expect(typeof ledger.entries[0].debit).toBe('number');
    expect(typeof ledger.entries[0].credit).toBe('number');
  });

  it('coerces mysql2 DECIMAL strings when summing credit-normal transactions and getAmount', () => {
    const transactions = [
      {
        id: 3,
        accountId: 1206,
        debit: '10.500',
        credit: '250.250',
        exchangeRate: '2.000000000',
        account: { accountNormal: 'credit' },
      },
      {
        id: 4,
        accountId: 1206,
        debit: '0.000',
        credit: '49.750',
        exchangeRate: '2.000000000',
        account: { accountNormal: 'credit' },
      },
    ] as unknown as Array<ModelObject<AccountTransaction>>;

    const ledger = Ledger.fromTransactions(transactions);

    expect(ledger.getClosingDebit()).toBeCloseTo(10.5, 6);
    expect(ledger.getClosingCredit()).toBeCloseTo(300, 6);
    expect(ledger.getClosingBalance()).toBeCloseTo(289.5, 6);
    expect(ledger.getForeignClosingBalance()).toBeCloseTo(144.75, 6);
    expect(
      Ledger.getAmount(
        '100.500' as unknown as number,
        '25.250' as unknown as number,
        'credit',
      ),
    ).toBeCloseTo(75.25, 6);
    expect(
      Ledger.getAmount(
        '100.500' as unknown as number,
        '25.250' as unknown as number,
        'debit',
      ),
    ).toBeCloseTo(-75.25, 6);
  });
});
