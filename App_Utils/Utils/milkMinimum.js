// A booking covers one product. Smaller increments are allowed above the floor.
function getProductMinimumQuantity(product) {
  const minimum = Number(product?.minimumquantity ?? product?.minimumqty ?? product?.minquantity);
  const step = Number(product?.increment);
  const configured = Number.isFinite(minimum) && minimum > 0 ? minimum : step;
  return Number.isFinite(configured) ? Math.max(0.5, configured) : 0.5;
}
module.exports = { getProductMinimumQuantity };
