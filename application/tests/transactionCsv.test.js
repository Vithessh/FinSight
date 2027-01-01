import test from 'node:test';
import assert from 'node:assert/strict';
import { CSV_HEADER, parseCsv, prepareImport } from '../src/lib/transactionCsv.js';
import {csvCell} from '../src/lib/management.js';
const data={accounts:[{id:'a',name:'Primary'}],categories:[{id:'c',name:'Food',kind:'expense'},{id:'i',name:'Salary',kind:'income'}],customers:[{id:'x',name:'Alice'}],transactions:[]};
const owner='user-one';
const row=(...values)=>values.map((v,i)=>csvCell(v,i===5)).join(',');
const raw=(...rows)=>[CSV_HEADER.join(','),...rows].join('\r\n');
const expense=()=>row('','Lunch, "client"','Primary','Food','2027-01-01','-10.29','Completed','Alice');
const income=()=>row('','Salary','Primary','Salary','2027-01-01','100.01','Pending','');
test('strict CSV supports quotes, quoted commas, newlines and BOM',()=>{
  assert.deepEqual(parseCsv('\uFEFF"a,b","quote ""here"""\r\n"x\ny",z'),[['a,b','quote "here"'],['x\ny','z']]);
  assert.throws(()=>parseCsv('"incomplete'));
  assert.throws(()=>parseCsv('"closed"x,z'));
  assert.throws(()=>parseCsv('a"b,z'));
});
test('validates signed decimal amounts and maps expense/income without floats',async()=>{
  const {records}=await prepareImport(raw(expense(),income()),data,owner);
  assert.equal(records[0].name,'Lunch, "client"');
  assert.equal(records[0].amount_minor,1029);
  assert.equal(records[0].kind,'expense');
  assert.equal(records[0].customer_id,'x');
  assert.equal(records[1].amount_minor,10001);
  assert.equal(records[1].kind,'income');
  assert.equal(records[1].customer_id,null);
});
test('invalid or missing account, wrong category, malformed date and negative precision reject all',async()=>{
  for(const values of [
    ['','A','Missing','Food','2027-01-01','-1','Completed',''],
    ['','A','Primary','Salary','2027-01-01','-1','Completed',''],
    ['','A','Primary','Food','2027-02-29','-1','Completed',''],
    ['','A','Primary','Food','2027-01-01','-0.001','Completed',''],
    ['','A','Primary','Food','2027-01-01','0','Completed',''],
    ['not-id','A','Primary','Food','2027-01-01','-1','Completed',''],
  ]) await assert.rejects(()=>prepareImport(raw(expense(),row(...values)),data,owner),/Row 3/);
});
test('malicious CSV content stays inert and spreadsheet formula export is protected',async()=>{
  const attack='"", "=HYPERLINK(""x"")",Primary,Food,2027-01-01,-1,Completed,';
  await assert.rejects(()=>prepareImport(raw(attack),data,owner),/unexpected quote/);
  const injected='=HYPERLINK("x")';
  const {records}=await prepareImport(raw(['',injected,'Primary','Food','2027-01-01','-1','Completed',''].map(v=>'"'+v.replaceAll('"','""')+'"').join(',')),data,owner);
  assert.equal(records[0].name,injected);
  assert.equal(csvCell(injected),'"\'=HYPERLINK(""x"")"');
});
test('same file produces deterministic IDs and repeat import skips existing identical transactions',async()=>{
  const first=await prepareImport(raw(expense()),data,owner);
  const second=await prepareImport(raw(expense()),data,owner);
  assert.equal(first.records[0].id,second.records[0].id);
  const otherOwner=await prepareImport(raw(expense()),data,'user-two');
  assert.notEqual(first.records[0].id,otherOwner.records[0].id);
  const replay=await prepareImport(raw(expense()),{...data,transactions:first.records},owner);
  assert.equal(replay.records.length,0);
  assert.equal(replay.skipped.length,1);
  await assert.rejects(()=>prepareImport(raw(expense(),expense()),data,owner),/Duplicate transaction ID/);
});
test('supplied UUID conflict aborts; identical UUID replay skipped',async()=>{
  const id='43785459-88f1-420f-88bf-f3af3e139ce6';
  const existing=row(id,'A','Primary','Food','2027-01-01','-1','Completed','');
  const first=await prepareImport(raw(existing),data,owner);
  const copy={...data,transactions:first.records};
  assert.equal((await prepareImport(raw(existing),copy,owner)).skipped.length,1);
  await assert.rejects(()=>prepareImport(raw(row(id,'A','Primary','Food','2027-01-01','-2','Completed','')),copy,owner),/different values/);
});
