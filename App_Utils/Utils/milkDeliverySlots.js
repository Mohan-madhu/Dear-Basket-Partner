const key = value => String(value || '').trim().toLowerCase();
function slot(value) {
  const text = key(value);
  return text === 'morning' || text === 'evening' ? text : null;
}
function readLines(value) {
  try { return typeof value === 'string' ? readLines(JSON.parse(value)) : Array.isArray(value) ? value : value && typeof value === 'object' ? [value] : []; }
  catch (_) { return []; }
}

// Resolve pure milk deliveries by the exact booking, never registration/customer
// alone: renewals and multiple products may have different delivery rounds.
function resolveMilkDeliverySlots(order, bookings) {
  if (Number(order?.isdailymilkuser) !== 3) return order;
  const byId = new Map((Array.isArray(bookings) ? bookings : [])
    .filter(booking => booking && key(booking.transid || booking.dailymilkbookingid))
    .map(booking => [key(booking.transid || booking.dailymilkbookingid), booking]));
  const lines = readLines(order.dailymilk_json);
  const slots = new Set();
  let unresolved = lines.length === 0;
  for (const line of lines) {
    const booking = byId.get(key(line?.dailymilkbookingid || line?.bookingid));
    const sameUser = booking && key(booking.userid) && key(booking.userid) === key(order.userid || order.user_id);
    const samePartner = booking && key(booking.mappedpartnerid) && key(booking.mappedpartnerid) === key(order.mappedpartnerid);
    const round = slot(booking?.deliverytype);
    if (!sameUser || !samePartner || Number(booking.status) !== 1 || !round) unresolved = true;
    else slots.add(round);
  }
  return {
    ...order,
    // An explicit empty list prevents falling back to stale freeform orderdata.
    milkDeliverySlots: unresolved ? [] : [...slots],
    milkShiftNeedsReview: unresolved || slots.size !== 1,
  };
}

module.exports = { resolveMilkDeliverySlots };
