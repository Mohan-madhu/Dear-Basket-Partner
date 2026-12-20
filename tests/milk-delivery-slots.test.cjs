const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { resolveMilkDeliverySlots } = require('../App_Utils/Utils/milkDeliverySlots');
const source = fs.readFileSync(require.resolve('../App/PartnerApp/Screens/PartnerLanding.js'), 'utf8');
const selectors = Function(source.slice(source.indexOf('const normalizeMilkDeliverySlot ='), source.indexOf('const getMilkDeliverySlotMeta =')) + ';return {getMilkDeliverySlots,getPrimaryMilkDeliverySlot};')();
const booking = { transid: 'BOOKING-A', userid: 'u', mappedpartnerid: 'p', status: 1, deliverytype: 'Evening' };
const order = { isdailymilkuser: 3, userid: 'u', mappedpartnerid: 'p', orderdata: '{"morning":1}', dailymilk_json: '[{"dailymilkbookingid":"booking-a"}]' };

test('canonical Evening booking overrides stale Morning data and passes the actual Evening filter', () => {
  const resolved = resolveMilkDeliverySlots(order, [booking]);
  assert.equal(selectors.getPrimaryMilkDeliverySlot(resolved), 'evening');
  assert.equal(selectors.getMilkDeliverySlots(resolved).has('morning'), false);
  assert.equal([resolved].filter(item => selectors.getMilkDeliverySlots(item).has('evening')).length, 1);
  assert.equal(resolved.milkShiftNeedsReview, false);
});

test('renewals sharing a customer or registration cannot replace the exact booking shift', () => {
  const renewed = { ...booking, transid: 'renewal', deliverytype: 'Morning' };
  assert.deepEqual(resolveMilkDeliverySlots(order, [renewed, booking]).milkDeliverySlots, ['evening']);
  assert.deepEqual(resolveMilkDeliverySlots(order, [renewed]).milkDeliverySlots, []);
});

test('failed lookups, invalid JSON, wrong owner/partner and inactive bookings need review without a Morning guess', () => {
  const cases = [
    [order, []], [order, [{ ...booking, userid: 'someone-else' }]], [order, [{ ...booking, mappedpartnerid: 'other-route' }]],
    [order, [{ ...booking, status: 0 }]], [order, [{ ...booking, deliverytype: 'Not Configured' }]],
    [{ ...order, dailymilk_json: '{broken' }, [booking]],
  ];
  for (const [item, bookings] of cases) {
    const resolved = resolveMilkDeliverySlots(item, bookings);
    assert.equal(resolved.milkShiftNeedsReview, true);
    assert.equal(selectors.getPrimaryMilkDeliverySlot(resolved), null);
    assert.equal(selectors.getMilkDeliverySlots(resolved).size, 0);
  }
});

test('mixed rounds require review instead of silently permitting a combined delivery', () => {
  const mixed = { ...order, dailymilk_json: [{ dailymilkbookingid: 'booking-a' }, { dailymilkbookingid: 'booking-b' }] };
  const result = resolveMilkDeliverySlots(mixed, [booking, { ...booking, transid: 'booking-b', deliverytype: 'Morning' }]);
  assert.deepEqual(new Set(result.milkDeliverySlots), new Set(['morning', 'evening']));
  assert.equal(result.milkShiftNeedsReview, true);
});

test('grocery, demo and Foodie order slot handling is unchanged', () => {
  for (const type of [0, 1, 2, 4]) {
    const item = { ...order, isdailymilkuser: type };
    assert.equal(resolveMilkDeliverySlots(item, [booking]), item);
  }
});
