const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../App/DearKitchen/Screens/TimeslotsScreen.js'),'utf8');
const begin=source.indexOf('  const updateWebTime = (field, text) => {')+'  const updateWebTime = (field, text) => {'.length;
const body=source.slice(begin,source.indexOf('  };',begin));
const atTime=(hours,minutes)=>{const d=new Date();d.setHours(hours,minutes,0,0);return d;};
test('web slot picker preserves 9:30 PM and 10:30 PM independently and clears a field',()=>{
let from,to;
const change=Function('field','text','atTime','setFromTime','setToTime',body);
for(const [field,value]of [['from','21:30'],['to','22:30']])change(field,value,atTime,v=>from=v,v=>to=v);
assert.equal(from.getHours(),21);assert.equal(from.getMinutes(),30);assert.equal(to.getHours(),22);assert.equal(to.getMinutes(),30);
change('from','',atTime,v=>from=v,v=>to=v);assert.equal(from,null);assert.equal(to.getHours(),22);
});
test('partner slot labels distinguish AM, PM, midnight, noon and a time range',()=>{
const functions=source.slice(source.indexOf('const formatTime12 ='),source.indexOf('const atTime =')).replace('export const formatSlotLabel','const formatSlotLabel');
const format=Function(functions+';return formatSlotLabel;')();
for(const [value,label]of [['06:00','6:00 AM'],['18:00','6:00 PM'],['00:00','12:00 AM'],['12:00','12:00 PM'],['21:30 - 22:30','9:30 PM – 10:30 PM']])assert.equal(format(value),label);
});
