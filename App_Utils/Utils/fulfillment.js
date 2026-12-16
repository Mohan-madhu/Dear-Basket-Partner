function canFulfill(order) {
  return /^(cod|cash on delivery)$/i.test(String(order?.paymentmode || '').trim()) ||
    /^paid$/i.test(String(order?.paymentstatus || '').trim());
}

module.exports = { canFulfill };
