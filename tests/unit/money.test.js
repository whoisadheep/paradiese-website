import { describe, expect, it } from 'vitest';
import {
  calculateCartSummary,
  calculateLineItem,
  calculatePer100gPaise,
  formatInr,
  paiseToRupees,
  rupeesToPaise,
} from '../../src/lib/commerce/money';

describe('Money & GST Integer-Paise Utilities', () => {
  it('converts rupees <-> paise without IEEE-754 drift', () => {
    expect(rupeesToPaise(19.99)).toBe(1999);
    expect(rupeesToPaise(149.5)).toBe(14950);
    expect(paiseToRupees(1999)).toBe(19.99);
    expect(formatInr(125000)).toContain('1,250.00');
  });

  it('rejects negative or non-finite inputs', () => {
    expect(() => rupeesToPaise(-1)).toThrow(RangeError);
    expect(() => rupeesToPaise(Number.NaN)).toThrow(RangeError);
    expect(() => formatInr(12.5)).toThrow(RangeError);
    expect(() => calculateLineItem({ unitPricePaise: 1000, quantity: 0 })).toThrow(RangeError);
  });

  it('computes intra-state (CGST + SGST) and inter-state (IGST) 5% inclusive tax accurately', () => {
    const intra = calculateLineItem({
      unitPricePaise: 21000, // ₹210.00 inclusive of 5% GST -> taxable ₹200.00, GST ₹10.00
      quantity: 1,
      gstRatePercent: 5,
      gstInclusive: true,
      isInterState: false,
    });

    expect(intra.taxablePaise).toBe(20000);
    expect(intra.gstPaise).toBe(1000);
    expect(intra.cgstPaise).toBe(500);
    expect(intra.sgstPaise).toBe(500);
    expect(intra.igstPaise).toBe(0);
    expect(intra.totalPaise).toBe(21000);

    const inter = calculateLineItem({
      unitPricePaise: 21000,
      quantity: 2,
      gstRatePercent: 5,
      gstInclusive: true,
      isInterState: true,
    });

    expect(inter.cgstPaise).toBe(0);
    expect(inter.sgstPaise).toBe(0);
    expect(inter.igstPaise).toBe(2000);
    expect(inter.totalPaise).toBe(42000);
  });

  it('computes GST-exclusive B2B totals and clamps cart discount to subtotal', () => {
    const summary = calculateCartSummary(
      [
        { unitPricePaise: 10000, quantity: 2, gstRatePercent: 5 },
        { unitPricePaise: null, quantity: 3 },
      ],
      { shippingPaise: 5000, discountPaise: 999999, gstInclusive: false, isInterState: false }
    );

    expect(summary.totalQuantity).toBe(5);
    expect(summary.hasUnpricedItems).toBe(true);
    expect(summary.taxablePaise).toBe(20000);
    expect(summary.totalGstPaise).toBe(1000);
    expect(summary.subtotalPaise).toBe(21000);
    expect(summary.discountPaise).toBe(21000);
    expect(summary.grandTotalPaise).toBe(5000); // shipping only when subtotal fully discounted
  });

  it('computes accurate per-100g unit economics across pack weights', () => {
    expect(calculatePer100gPaise(11900, 100)).toBe(11900);
    expect(calculatePer100gPaise(51400, 500)).toBe(10280);
    expect(calculatePer100gPaise(95900, 1000)).toBe(9590);
    expect(() => calculatePer100gPaise(1000, 0)).toThrow(RangeError);
  });
});
