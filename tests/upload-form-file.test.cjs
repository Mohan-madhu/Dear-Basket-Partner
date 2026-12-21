const test = require('node:test'), assert = require('node:assert/strict');
const { appendUploadFile } = require('../App_Utils/Utils/uploadFormFile');
test('browser upload contains actual binary data with the selected filename', async () => {
  const form = new FormData();
  await appendUploadFile(form, { uri:'data:image/png;base64,aGVsbG8=', name:'idli.png',type:'image/png' }, 'web');
  const file = form.get('file');
  assert.equal(file.name,'idli.png'); assert.equal(file.type,'image/png');
  assert.equal(await file.text(),'hello'); assert.equal(file.size,5);
});
test('native upload retains the React Native URI descriptor and does not fetch it', async () => {
  let entry;
  const file={uri:'content://selected/image',name:'idli.png',type:'image/png'};
  await appendUploadFile({append:(...args)=>entry=args},file,'android',()=>{throw Error('native URI fetched');});
  assert.deepEqual(entry,['file',file]);
});
test('unreadable or missing files cannot be submitted as empty image uploads', async () => {
  const form = new FormData();
  await assert.rejects(appendUploadFile(form,{},'web'),/Select a file/);
  await assert.rejects(appendUploadFile(form,{uri:'blob:gone'},'web',async()=>({ok:false})),/could not be read/);
  assert.equal(form.get('file'),null);
});
