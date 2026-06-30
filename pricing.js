// pricing.js — discount resolution logic shared by storefront + admin.

/**
 * A discount can be attached to a product in two ways:
 *  1. product.discount = { type: 'percent'|'fixed', value, startsAt, endsAt, active }
 *     (a discount baked directly onto the product)
 *  2. A standalone discount in db.discounts with { code, type, value, appliesTo: 'all'|productId[], ... }
 *     (a coupon code applied at checkout)
 *
 * computeProductPrice() handles case 1 (automatic, no code needed).
 * applyCoupon() handles case 2 (cart-level, requires a code).
 */

function isDiscountCurrentlyActive(discount) {
  if (!discount) return false;
  if (discount.active === false) return false;
  const now = Date.now();
  if (discount.startsAt && now < new Date(discount.startsAt).getTime()) return false;
  if (discount.endsAt && now > new Date(discount.endsAt).getTime()) return false;
  return true;
}

function computeProductPrice(product) {
  const base = Number(product.price) || 0;
  const d = product.discount;
  if (!d || !isDiscountCurrentlyActive(d)) {
    return { finalPrice: round2(base), originalPrice: round2(base), discountApplied: null };
  }
  let finalPrice = base;
  if (d.type === 'percent') {
    finalPrice = base - (base * (Number(d.value) || 0)) / 100;
  } else if (d.type === 'fixed') {
    finalPrice = base - (Number(d.value) || 0);
  }
  finalPrice = Math.max(0, finalPrice);
  return {
    finalPrice: round2(finalPrice),
    originalPrice: round2(base),
    discountApplied: { type: d.type, value: d.value, label: d.label || null }
  };
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function findCoupon(discounts, code) {
  if (!code) return null;
  const norm = String(code).trim().toUpperCase();
  return discounts.find(d => d.code && d.code.toUpperCase() === norm) || null;
}

function applyCoupon(coupon, cartItemsWithPrices) {
  // cartItemsWithPrices: [{ productId, qty, unitPrice }]
  const subtotal = cartItemsWithPrices.reduce((s, i) => s + i.unitPrice * i.qty, 0);

  if (!coupon || !isDiscountCurrentlyActive(coupon)) {
    return { valid: false, reason: 'الكوبون غير صالح أو منتهي', discountAmount: 0, subtotal: round2(subtotal), total: round2(subtotal) };
  }

  if (coupon.minOrderValue && subtotal < coupon.minOrderValue) {
    return {
      valid: false,
      reason: `الحد الأدنى للطلب ${coupon.minOrderValue} جنيه لاستخدام هذا الكوبون`,
      discountAmount: 0,
      subtotal: round2(subtotal),
      total: round2(subtotal)
    };
  }

  let eligibleSubtotal = subtotal;
  if (Array.isArray(coupon.appliesTo) && coupon.appliesTo.length) {
    eligibleSubtotal = cartItemsWithPrices
      .filter(i => coupon.appliesTo.includes(i.productId))
      .reduce((s, i) => s + i.unitPrice * i.qty, 0);
  }

  let discountAmount = 0;
  if (coupon.type === 'percent') {
    discountAmount = (eligibleSubtotal * (Number(coupon.value) || 0)) / 100;
  } else if (coupon.type === 'fixed') {
    discountAmount = Number(coupon.value) || 0;
  }
  discountAmount = Math.min(discountAmount, subtotal);

  return {
    valid: true,
    code: coupon.code,
    discountAmount: round2(discountAmount),
    subtotal: round2(subtotal),
    total: round2(Math.max(0, subtotal - discountAmount))
  };
}

module.exports = { computeProductPrice, isDiscountCurrentlyActive, findCoupon, applyCoupon, round2 };
