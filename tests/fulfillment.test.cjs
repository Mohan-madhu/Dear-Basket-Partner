const test = require('node:test');
const assert = require('node:assert/strict');
const { canFulfill } = require('../App_Utils/Utils/fulfillment');

test('online orders require confirmed payment, cash orders can proceed', () => {
  for (const paymentstatus of ['Pending', 'Failed', 'Unpaid', null, undefined]) {
    assert.equal(canFulfill({ paymentmode: 'Razorpay', paymentstatus }), false);
  }
  assert.equal(canFulfill({}), false);
  assert.equal(canFulfill({ paymentmode: 'Razorpay', paymentstatus: ' Paid ' }), true);
  assert.equal(canFulfill({ paymentmode: 'COD', paymentstatus: 'Pending' }), true);
  assert.equal(canFulfill({ paymentmode: 'Cash on Delivery' }), true);
});
