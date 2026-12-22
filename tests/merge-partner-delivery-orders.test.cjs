const test=require('node:test'),assert=require('node:assert/strict');
const {mergePartnerDeliveryOrders:merge}=require('../App_Utils/Utils/mergePartnerDeliveryOrders');
test('claimed Foodie order returned by both endpoints renders once with the dedicated data',()=>{
  for(const orderstatus of ['Assigned','Picked','Delivered']){
    const combined={productorderid:'FOOD-A',isdailymilkuser:4,orderstatus};
    const dedicated={orderid:'food-a',isdailymilkuser:4,orderstatus,slottime:'21:30'};
    assert.deepEqual(merge([combined],[dedicated]),[dedicated]);
  }
});
test('separate milk, grocery and Foodie orders remain separate',()=>{
  const milk={productorderid:'milk',isdailymilkuser:3};
  const grocery={productorderid:'a',isdailymilkuser:0};
  const food={orderid:'a',isdailymilkuser:4};
  assert.deepEqual(merge([milk,grocery],[food]),[milk,grocery,food]);
});
test('combined endpoint remains a fallback if the kitchen read fails',()=>{
  const combined={productorderid:'food-a',isdailymilkuser:4};
  assert.deepEqual(merge([combined],null),[combined]);
  assert.deepEqual(merge(null,[{orderid:'a'},{orderid:'A',orderstatus:'Picked'}]),[{orderid:'A',orderstatus:'Picked'}]);
});
