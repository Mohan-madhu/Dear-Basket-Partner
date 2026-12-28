const {test}=require('node:test');
const assert=require('node:assert/strict');
const {getProductMinimumQuantity:min}=require('../App_Utils/Utils/milkMinimum');
test('booking minimum is independent of small increments and respects higher product minimums',()=>{
  assert.equal(min({increment:0.25}),0.5);
  assert.equal(min({minimumquantity:'0.25',increment:0.25}),0.5);
  assert.equal(min({minimumquantity:'1.5',increment:0.5}),1.5);
  assert.equal(min({increment:1}),1);
  assert.equal(min({}),0.5);
});

const fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../App_Utils/Services/apiConfig.js'),'utf8').replaceAll('export ','');
const resolver=(env={},dev=false)=>Function('process','__DEV__',source+';return resolvePartnerImage')({env},dev);
test('relative upload paths and migrated image URLs use the configured backend',()=>{
  const resolve=resolver({EXPO_PUBLIC_API_BASE_URL:'https://qa.invalid/shop/API/DEARBASKET/'});
  for(const path of ['~/uploads/a.jpg','/uploads/a.jpg','uploads/a.jpg','https://git-pipeline.metatronhost.in/node/uploads/a.jpg']){
    assert.equal(resolve(path),'https://qa.invalid/shop/uploads/a.jpg');
  }
  assert.equal(resolver()('~/milk.jpg'),'https://api.hextorq.tech/dear-basket/milk.jpg');
  assert.equal(resolver({EXPO_PUBLIC_BACKEND_BASE_URL:'https://images.invalid/'})('/a'),'https://images.invalid/a');
  assert.equal(resolver({EXPO_PUBLIC_USE_LOCAL_API:'true'},true)('/a'),'http://localhost:15000/a');
});
test('existing CDN links and local uploads retain their URI',()=>{
  const resolve=resolver();
  for(const path of ['https://cdn.invalid/a?t=123','file:///tmp/image.png','content://photos/123','data:image/png;base64,abc'])assert.equal(resolve(path),path);
  for(const value of [null,undefined,'No Image Uploaded',''])assert.equal(resolve(value),null);
});
