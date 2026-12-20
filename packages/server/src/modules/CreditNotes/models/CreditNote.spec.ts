import { CreditNote } from './CreditNote';
import { VendorCredit } from '@/modules/VendorCredit/models/VendorCredit';

describe('CreditNote and VendorCredit decimal string coercion', () => {
  it('computes numeric totals and open state when mysql2 returns DECIMAL strings on CreditNote', () => {
    const cn = new CreditNote();
    Object.assign(cn, {
      amount: '13.48000000',
      taxAmountWithheld: '0.00000000',
      refundedAmount: '0.00000000',
      invoicesAmount: '0.00000000',
      discount: null,
      adjustment: null,
      exchangeRate: '1.000000000',
      isInclusiveTax: 0,
      openedAt: new Date('2026-12-19T06:00:00.000Z'),
    });

    expect(cn.subtotal).toBe(13.48);
    expect(cn.localAmount).toBe(13.48);
    expect(cn.total).toBe(13.48);
    expect(cn.totalLocal).toBe(13.48);
    expect(cn.creditsUsed).toBe(0);
    expect(cn.creditsRemaining).toBe(13.48);
    expect(cn.isOpen).toBe(true);
    expect(cn.isClosed).toBe(false);
  });

  it('computes numeric totals and open state when mysql2 returns DECIMAL strings on VendorCredit', () => {
    const vc = new VendorCredit();
    Object.assign(vc, {
      amount: '25.50000000',
      taxAmountWithheld: '0.00000000',
      refundedAmount: '0.00000000',
      invoicedAmount: '0.00000000',
      discount: null,
      adjustment: null,
      exchangeRate: '1.000000000',
      isInclusiveTax: 0,
      openedAt: new Date('2026-12-19T06:00:00.000Z'),
    });

    expect(vc.subtotal).toBe(25.5);
    expect(vc.localAmount).toBe(25.5);
    expect(vc.total).toBe(25.5);
    expect(vc.totalLocal).toBe(25.5);
    expect(vc.creditsRemaining).toBe(25.5);
    expect(vc.isOpen).toBe(true);
  });
});
