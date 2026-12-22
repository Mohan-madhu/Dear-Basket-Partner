function mergePartnerDeliveryOrders(productOrders, kitchenOrders) {
  const rows = new Map();
  const add = (order, kitchenSource = false) => {
    if (!order) return;
    const id = String(order.orderid || order.productorderid || '').trim().toLowerCase();
    const kitchen = kitchenSource || Number(order.isdailymilkuser) === 4 ||
      String(order.order_type || order.ordertype || '').toLowerCase() === 'kitchen_order';
    const key = id ? `${kitchen ? 'kitchen' : 'product'}:${id}` : Symbol();
    rows.set(key, order);
  };
  (Array.isArray(productOrders) ? productOrders : []).forEach(order => add(order));
  // Prefer the dedicated kitchen response when the combined orders endpoint
  // also returns the same assigned Foodie order.
  (Array.isArray(kitchenOrders) ? kitchenOrders : []).forEach(order => add(order, true));
  return [...rows.values()];
}
module.exports = { mergePartnerDeliveryOrders };
