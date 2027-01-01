import test from 'node:test';
import assert from 'node:assert/strict';
import {
  minor, formatMinor, periodBounds, dateInTimezone, analyzeLedger,
  marginBasisPoints, changeBasisPoints, formatScaled, recentTransactions
} from './finance.js';

const row = (id, occurred_on, kind, amount_minor, status = 'Completed', category_id = 'a') =>
  ({ id, occurred_on, kind, amount_minor, status, category_id });

test('minor-unit aggregation is exact and supports large integer strings', () => {
  assert.equal(minor('900719925474099300'), 900719925474099300n);
  assert.equal(formatMinor(123456789n), '₹12,34,567.89');
  assert.equal(formatMinor(-101n), '−₹1.01');
  assert.equal(formatMinor(0n), '₹0');
  assert.throws(() => minor(9007199254740992), /unsafe/);
});

test('date from timezone is not a UTC date accidentally', () => {
  const now = new Date('2027-01-01T20:00:00Z');
  assert.equal(dateInTimezone('Asia/Kolkata', now), '2027-01-02');
  assert.equal(dateInTimezone('UTC', now), '2027-01-01');
});

test('periods roll across a year and previous period is contiguous', () => {
  const bounds = periodBounds(6, '2027-01-15');
  assert.deepEqual(bounds.keys, ['2026-08','2026-09','2026-10','2026-11','2026-12','2027-01']);
  assert.equal(bounds.start, '2026-08-01');
  assert.equal(bounds.end, '2027-01-15');
  assert.equal(bounds.priorStart, '2026-02-01');
  assert.equal(bounds.priorEnd, '2026-07-31');
  assert.equal(periodBounds(12, '2027-01-15').start, '2026-02-01');
});

test('analytics excludes unposted and future transactions, includes boundaries and zero buckets', () => {
  const rows = [
    row('a','2026-07-31','income','700'),
    row('b','2026-08-01','income','1001'),
    row('c','2027-01-15','expense','301'),
    row('d','2027-01-15','expense','200','Pending'),
    row('e','2027-01-15','income','300','Cancelled'),
    row('f','2027-01-16','income','900'),
    row('g','2026-01-31','income','500'),
    row('h','2026-12-25','expense','100','Completed','b')
  ];
  const a = analyzeLedger(rows, [{id:'a', name:'Rent'}, {id:'b',name:'__proto__'}], 6, '2027-01-15');
  assert.deepEqual(a.current,{totalIncome:1001n,totalExpenses:401n,netProfit:600n,count:3});
  assert.deepEqual(a.previous,{totalIncome:700n,totalExpenses:0n,netProfit:700n,count:1});
  assert.equal(a.series.length, 6);
  assert.equal(a.series[1].incomeMinor,'0');
  assert.equal(a.series[5].profitMinor,'-301');
  assert.equal(a.expenses[0].name,'Rent');
  assert.equal(a.expenses[0].percentage,'75.1');
  assert.equal(a.expenses[1].name,'__proto__');
  assert.equal(a.expenses[1].percentage,'24.9');
});

test('percentages are signed and rounded, zero and negative baselines undefined', () => {
  assert.equal(formatScaled(changeBasisPoints(110n,100n),2,true),'+10.00');
  assert.equal(formatScaled(changeBasisPoints(90n,100n),2,true),'−10.00');
  assert.equal(changeBasisPoints(5n,0n),null);
  assert.equal(changeBasisPoints(5n,-5n),null);
  assert.equal(marginBasisPoints({totalIncome:0n,netProfit:-10n}),null);
  assert.equal(marginBasisPoints({totalIncome:3n,netProfit:-1n}),-3333n);
});

test('recent transactions sorted by date then creation timestamp without mutating source', () => {
  const rows = [
    {id:'1',occurred_on:'2027-01-01',created_at:'2027-01-01T01:00:00Z'},
    {id:'2',occurred_on:'2027-01-01',created_at:'2027-01-01T02:00:00Z'},
    {id:'3',occurred_on:'2026-12-31',created_at:'2027-01-01T03:00:00Z'}
  ];
  assert.deepEqual(recentTransactions(rows,2).map(r=>r.id),['2','1']);
  assert.deepEqual(rows.map(r=>r.id),['1','2','3']);
});
