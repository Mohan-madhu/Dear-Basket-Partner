const test = require('node:test'), assert = require('node:assert/strict');
const { isKitchenDeliveryVisible: visible } = require('../App_Utils/Utils/kitchenDeliveryVisibility');
const ready = {orderstatus:'Ready',paymentstatus:'Paid',mappedpartnerid:null};
test('a paid unassigned ready pickup is visible before assignment',()=>{
  assert.equal(visible(ready,'369DP-E'),true);
  assert.equal(visible({...ready,orderstatus:' ready for pickup ',paymentstatus:' PAID '},'369DP-E'),true);
});
test('open unpaid or not-ready kitchen orders remain hidden',()=>{
  for(const paymentstatus of ['Pending','Failed','Refunded',null]) assert.equal(visible({...ready,paymentstatus},'driver'),false);
  for(const orderstatus of ['Placed','Accepted','Preparing','Assigned','Picked']) assert.equal(visible({...ready,orderstatus},'driver'),false);
  assert.equal(visible({...ready,paymentstatus:'Pending',paymentmode:'COD'},'driver'),true);
});
test('assigned work remains visible only to its driver, including case variants',()=>{
  for(const orderstatus of ['Assigned','Picked']){
    assert.equal(visible({...ready,orderstatus,mappedpartnerid:'369DP-E'},'369dp-e'),true);
    assert.equal(visible({...ready,orderstatus,mappedpartnerid:'other'},'369DP-E'),false);
  }
});
test('completed, cancelled and rejected rows and missing identities stay hidden',()=>{
  for(const orderstatus of ['Delivered','Cancelled','Rejected']) assert.equal(visible({...ready,orderstatus,mappedpartnerid:'driver'},'driver'),false);
  for(const key of ['orderdelivered','ordercancelled','orderrejected','dk_orderdelivered']) assert.equal(visible({...ready,[key]:1},'driver'),false);
  assert.equal(visible(ready,''),false);assert.equal(visible(null,'driver'),false);
});
