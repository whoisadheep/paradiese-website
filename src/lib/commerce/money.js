/**
 * Financial math utilities in integer paise (1 INR = 100 paise)
 * to eliminate IEEE-754 floating-point precision drift in cart & GST calculations.
 */

const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Convert rupees to integer paise.
 * @param {number} rupees
 * @returns {number}
 */
export function rupeesToPaise(rupees) {
  if (typeof rupees !== 'number' || !Number.isFinite(rupees) || rupees < 0) {
    throw new RangeError('Rupee amount must be a finite non-negative number.');
  }
  return Math.round(rupees * 100);
}

/**
 * Convert integer paise to rupees.
 * @param {number} paise
 * @returns {number}
 */
export function paiseToRupees(paise) {
  if (!Number.isInteger(paise) || paise < 0) {
    throw new RangeError('Paise amount must be a non-negative integer.');
  }
  return paise / 100;
}

/**
 * Format integer paise as Indian Rupee currency string.
 * @param {number} paise
 * @returns {string}
 */
export function formatInr(paise) {
  if (!Number.isInteger(paise) || paise < 0) {
    throw new RangeError('Paise amount must be a non-negative integer.');
  }
  return INR_FORMATTER.format(paise / 100);
}

/**
 * Compute effective price per 100g in integer paise for Anchoring & Unit Economics.
 * @param {number} pricePaise
 * @param {number} weightGrams
 * @returns {number}
 */
export function calculatePer100gPaise(pricePaise, weightGrams) {
  if (!Number.isInteger(pricePaise) || pricePaise < 0) {
    throw new RangeError('pricePaise must be a non-negative integer.');
  }
  if (typeof weightGrams !== 'number' || !Number.isFinite(weightGrams) || weightGrams <= 0) {
    throw new RangeError('weightGrams must be a positive number.');
  }
  return Math.round((pricePaise * 100) / weightGrams);
}

/**
 * Compute line-item totals and GST split in integer paise.
 * Supports GST-inclusive pricing (standard Indian retail MRP convention)
 * and GST-exclusive pricing (common for B2B wholesale quotes).
 *
 * @param {object} params
 * @param {number} params.unitPricePaise
 * @param {number} params.quantity
 * @param {number} [params.gstRatePercent=5]
 * @param {boolean} [params.gstInclusive=true]
 * @param {boolean} [params.isInterState=false]
 */
export function calculateLineItem({
  unitPricePaise,
  quantity,
  gstRatePercent = 5,
  gstInclusive = true,
  isInterState = false,
}) {
  if (!Number.isInteger(unitPricePaise) || unitPricePaise < 0) {
    throw new RangeError('unitPricePaise must be a non-negative integer.');
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new RangeError('quantity must be a positive integer.');
  }
  if (typeof gstRatePercent !== 'number' || !Number.isFinite(gstRatePercent) || gstRatePercent < 0) {
    throw new RangeError('gstRatePercent must be a finite non-negative number.');
  }

  const grossPaise = unitPricePaise * quantity;
  let taxablePaise;
  let gstPaise;
  let totalPaise;

  if (gstInclusive) {
    taxablePaise = Math.round((grossPaise * 100) / (100 + gstRatePercent));
    gstPaise = grossPaise - taxablePaise;
    totalPaise = grossPaise;
  } else {
    taxablePaise = grossPaise;
    gstPaise = Math.round((taxablePaise * gstRatePercent) / 100);
    totalPaise = taxablePaise + gstPaise;
  }

  const cgstPaise = isInterState ? 0 : Math.floor(gstPaise / 2);
  const sgstPaise = isInterState ? 0 : gstPaise - cgstPaise;
  const igstPaise = isInterState ? gstPaise : 0;

  return {
    unitPricePaise,
    quantity,
    taxablePaise,
    gstPaise,
    cgstPaise,
    sgstPaise,
    igstPaise,
    totalPaise,
  };
}

/**
 * Aggregate cart totals safely across line items.
 * Items without assigned pricing (pricePaise === null) are flagged as unpriced
 * so UI can fall back to B2B/enquiry mode instead of displaying ₹0.00.
 *
 * @param {Array<{ unitPricePaise: number | null, quantity: number, gstRatePercent?: number }>} items
 * @param {object} [options]
 * @param {number} [options.shippingPaise=0]
 * @param {number} [options.discountPaise=0]
 * @param {boolean} [options.gstInclusive=true]
 * @param {boolean} [options.isInterState=false]
 */
export function calculateCartSummary(
  items,
  { shippingPaise = 0, discountPaise = 0, gstInclusive = true, isInterState = false } = {}
) {
  if (!Array.isArray(items)) {
    throw new TypeError('items must be an array.');
  }
  if (!Number.isInteger(shippingPaise) || shippingPaise < 0) {
    throw new RangeError('shippingPaise must be a non-negative integer.');
  }
  if (!Number.isInteger(discountPaise) || discountPaise < 0) {
    throw new RangeError('discountPaise must be a non-negative integer.');
  }

  let totalQuantity = 0;
  let subtotalPaise = 0;
  let taxablePaise = 0;
  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;
  let hasUnpricedItems = false;

  for (const item of items) {
    totalQuantity += item.quantity;
    if (item.unitPricePaise === null || item.unitPricePaise === undefined) {
      hasUnpricedItems = true;
      continue;
    }

    const line = calculateLineItem({
      unitPricePaise: item.unitPricePaise,
      quantity: item.quantity,
      gstRatePercent: item.gstRatePercent ?? 5,
      gstInclusive,
      isInterState,
    });

    subtotalPaise += line.totalPaise;
    taxablePaise += line.taxablePaise;
    cgstPaise += line.cgstPaise;
    sgstPaise += line.sgstPaise;
    igstPaise += line.igstPaise;
  }

  const effectiveDiscountPaise = Math.min(discountPaise, subtotalPaise);
  const rawTotalGstPaise = cgstPaise + sgstPaise + igstPaise;
  // Re-split intra-state CGST/SGST from the aggregate order GST so multi-item rounding never drifts by >1 paisa
  const balancedCgstPaise = isInterState ? 0 : Math.floor(rawTotalGstPaise / 2);
  const balancedSgstPaise = isInterState ? 0 : rawTotalGstPaise - balancedCgstPaise;
  const totalGstPaise = isInterState ? igstPaise : balancedCgstPaise + balancedSgstPaise;
  const grandTotalPaise = subtotalPaise - effectiveDiscountPaise + shippingPaise;

  return {
    totalQuantity,
    subtotalPaise,
    taxablePaise,
    cgstPaise: isInterState ? 0 : balancedCgstPaise,
    sgstPaise: isInterState ? 0 : balancedSgstPaise,
    igstPaise,
    totalGstPaise,
    discountPaise: effectiveDiscountPaise,
    shippingPaise,
    grandTotalPaise,
    hasUnpricedItems,
  };
}

/**
 * Unified storefront/server helper computing subtotal, GST split, free-shipping threshold,
 * and final grand total in one pass (eliminates duplicated shipping threshold logic).
 */
export function calculateOrderTotals(
  items,
  {
    freeShippingThresholdPaise = 99900,
    standardShippingPaise = 6000,
    discountPaise = 0,
    gstInclusive = true,
    isInterState = false,
  } = {}
) {
  const base = calculateCartSummary(items, {
    shippingPaise: 0,
    discountPaise,
    gstInclusive,
    isInterState,
  });

  const shippingPaise =
    base.subtotalPaise === 0 || base.subtotalPaise >= freeShippingThresholdPaise
      ? 0
      : standardShippingPaise;

  return {
    ...base,
    shippingPaise,
    grandTotalPaise: base.subtotalPaise - base.discountPaise + shippingPaise,
  };
}
