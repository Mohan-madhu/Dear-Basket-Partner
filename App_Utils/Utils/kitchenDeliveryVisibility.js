const normalize = value => String(value || '').trim().toLowerCase();

function isKitchenDeliveryVisible(order, partnerId) {
  const partner = normalize(partnerId);
  if (!partner || !order) return false;
  const status = normalize(order.orderstatus);
  if (['cancelled', 'rejected', 'delivered'].includes(status) ||
      ['ordercancelled', 'orderrejected', 'orderdelivered'].some(key => Number(order[key] ?? order[`dk_${key}`]) === 1)) return false;
  const assigned = normalize(order.mappedpartnerid);
  if (assigned) return assigned === partner;
  // A paid, ready pickup must be visible before a driver can claim it.
  // The server still owns assignment and rejects simultaneous claims.
  const ready = ['ready', 'ready for pickup'].includes(status);
  const payable = normalize(order.paymentstatus) === 'paid' ||
    ['cod', 'cash on delivery'].includes(normalize(order.paymentmode));
  return ready && payable;
}

module.exports = { isKitchenDeliveryVisible };
