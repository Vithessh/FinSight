import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRupees,minorAsRupees,formatRupees,dateToday,formatDate,csvCell,customerMetrics,accountTotals} from '../src/lib/management.js';

test('paise parsing is exact and disallows rounding, exponent, zero and excessive amounts',()=>{
  assert.equal(parseRupees('0.29'),29);
  assert.equal(parseRupees('1.2'),120);
  assert.equal(parseRupees('10000000000.00'),1e12);
  for(const bad of ['0','-1','1.001','10e6','10000000000.01','bad','NaN','']) assert.throws(()=>parseRupees(bad));
  assert.equal(parseRupees('-0.31',{allowNegative:true,allowZero:true}),-31);
  assert.equal(parseRupees('0',{allowZero:true}),0);
});
test('money display keeps exact decimals and signs',()=>{
  assert.equal(minorAsRupees(-1),'-0.01');
  assert.equal(formatRupees('10000001'),'₹1,00,000.01');
  assert.equal(formatRupees(-5),'-₹0.05');
});
test('dates respect configured timezone and do not shift date-only records',()=>{
  const instant=new Date('2026-12-31T21:00:00Z');
  assert.equal(dateToday('Asia/Kolkata',instant),'2027-01-01');
  assert.equal(dateToday('UTC',instant),'2026-12-31');
  assert.match(formatDate('2026-12-31'),/31 Dec 2026/);
});
test('CSV protects text formulas and quotes, with safe generated numeric fields',()=>{
  assert.equal(csvCell('=HYPERLINK("x")'),'"\'=HYPERLINK(""x"")"');
  assert.equal(csvCell('  +cmd'),'"\'  +cmd"');
  assert.equal(csvCell('@cmd'),'"\'@cmd"');
  assert.equal(csvCell('-123.20',true),'"-123.20"');
  assert.equal(csvCell('a,b'),'"a,b"');
});
test('customer metrics use actual rows and current month, not static values',()=>{
  const rows=[{status:'Active',category:'Premium',joined_on:'2026-12-31'},{status:'Inactive',category:'New',joined_on:'2027-01-01'},{status:'Active',category:'Regular',joined_on:'2027-01-02'}];
  const metrics=customerMetrics(rows,'2027-01-01');
  assert.equal(metrics.active,2);
  assert.equal(metrics.newThisMonth,1);
  assert.equal(metrics.activityRate,'66.7');
  assert.equal(metrics.premiumRate,'33.3');
  assert.equal(customerMetrics([],'2027-01-01').activityRate,'0.0');
});
test('account totals permit negative available and preserve exact integer precision',()=>{
  assert.deepEqual(accountTotals([{balance_minor:'100',reserved_minor:'150'},{balance_minor:'20',reserved_minor:'5'}]),{balance:120n,reserved:155n,available:-35n});
  assert.deepEqual(accountTotals([]),{balance:0n,reserved:0n,available:0n});
});
