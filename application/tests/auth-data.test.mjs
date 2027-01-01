import test from 'node:test';
import assert from 'node:assert/strict';
import { createDataClient } from '../src/lib/data.js';

function fakeClient({ userId = 'user-1', error = null, rows = {} } = {}) {
  const calls = [];
  const state = { userId, error, rows, maxRows: 100 };
  class Query {
    constructor(table) { this.table = table; this.filters = []; this.operation = 'select'; }
    select() { return this; }
    insert(payload, options) { this.operation = 'insert'; this.payload = payload; this.options = options; return this; }
    update(payload) { this.operation = 'update'; this.payload = payload; return this; }
    delete() { this.operation = 'delete'; return this; }
    upsert(payload, options) { this.operation = 'upsert'; this.payload = payload; this.options = options; return this; }
    eq(key, value) { this.filters.push([key, value]); return this; }
    order() { return this; }
    range(from, to) { this.rangeArgs = [from, to]; return this; }
    maybeSingle() { this.cardinality = 'maybe'; return this; }
    single() { this.cardinality = 'one'; return this; }
    then(resolve, reject) {
      calls.push(this);
      let data = state.rows[this.table] || [];
      if (this.operation !== 'select') data = this.payload || { id: 'deleted' };
      if (this.operation === 'select') {
        if (this.rangeArgs) {
          const [from, to] = this.rangeArgs;
          data = data.slice(from, Math.min(to + 1, from + state.maxRows));
        }
        if (this.cardinality) data = data[0] || null;
      }
      if (state.switchDuringQuery) state.userId = 'user-2';
      return Promise.resolve({ data, error: state.error }).then(resolve, reject);
    }
  }
  return { calls, state, client: {
    auth: { getSession: async () => ({ data: { session: state.userId ? { user: { id: state.userId } } : null } }) },
    from: (table) => new Query(table),
    rpc: async (fn) => { calls.push({ operation: 'rpc', fn }); return { data: true, error: state.error }; },
  } };
}

test('loadData reads six owned collections, including the account balance view, with bounded pages', async () => {
  const rows = { transactions: Array.from({ length: 350 }, (_, i) => ({ id: i, user_id: 'user-1' })) };
  const mock = fakeClient({ rows });
  const data = await createDataClient(mock.client).loadData('user-1');
  assert.deepEqual(Object.keys(data), ['profile', 'preferences', 'accounts', 'categories', 'customers', 'transactions']);
  assert.equal(data.profile, null);
  assert.equal(data.transactions.length, 350);
  assert.equal(mock.calls.filter(c => c.table === 'transactions').length, 5);
  assert.ok(mock.calls.some(c => c.table === 'account_balances'));
  assert.ok(mock.calls.every(c => c.filters.some(([key, value]) => key === 'user_id' && value === 'user-1')));
});

test('creates one owned record and strips unapproved fields', async () => {
  const mock = fakeClient();
  const data = await createDataClient(mock.client).createRecord('accounts', {
    name: 'Savings', opening_balance_minor: 12345, user_id: 'victim', id: 'stable-id', role: 'admin',
  }, 'user-1');
  assert.deepEqual(data, { name: 'Savings', opening_balance_minor: 12345, user_id: 'user-1', id: 'stable-id' });
});

test('batch insert is one request with ownership added to every row', async () => {
  const mock = fakeClient();
  const batch = await createDataClient(mock.client).createRecord('transactions', [{ name: 'A' }, { name: 'B', user_id: 'victim' }]);
  assert.equal(mock.calls.length, 1);
  assert.equal(batch.length, 2);
  assert.equal(mock.calls[0].options.defaultToNull, false);
  assert.ok(batch.every(r => r.user_id === 'user-1'));
});

test('update filters by owner and id without permitting identity reassignment', async () => {
  const mock = fakeClient();
  await createDataClient(mock.client).updateRecord('customers', 'c-id', { name: 'New', user_id: 'victim', id: 'changed' });
  assert.deepEqual(mock.calls[0].filters, [['user_id', 'user-1'], ['id', 'c-id']]);
  assert.deepEqual(mock.calls[0].payload, { name: 'New' });
});

test('delete filters for owner and row identifier', async () => {
  const mock = fakeClient();
  await createDataClient(mock.client).deleteRecord('accounts', 'a-id');
  assert.deepEqual(mock.calls[0].filters, [['user_id', 'user-1'], ['id', 'a-id']]);
});

test('profile and preferences use owner-conflict upserts and strip extraneous fields', async () => {
  const mock = fakeClient();
  const data = createDataClient(mock.client);
  await data.saveProfile({ full_name: 'Real Name', phone: '123', email: 'new@email' });
  await data.savePreferences({ timezone: 'UTC', currency: 'USD', user_id: 'other' });
  assert.deepEqual(mock.calls.map(c => c.payload), [
    { full_name: 'Real Name', phone: '123', user_id: 'user-1' },
    { timezone: 'UTC', user_id: 'user-1' },
  ]);
  assert.ok(mock.calls.every(c => c.options.onConflict === 'user_id'));
});

test('authentication missing or mismatched prevents any request', async () => {
  const mock = fakeClient({ userId: null });
  await assert.rejects(createDataClient(mock.client).loadData(), /session changed/i);
  mock.state.userId = 'user-1';
  await assert.rejects(createDataClient(mock.client).loadData('stale-user'), /session changed/i);
  assert.equal(mock.calls.length, 0);
});

test('identity switch during a query discards stale results', async () => {
  const mock = fakeClient();
  mock.state.switchDuringQuery = true;
  await assert.rejects(createDataClient(mock.client).loadData('user-1'), /session changed/i);
});

test('unsupported table rejects before database access', async () => {
  const mock = fakeClient();
  await assert.rejects(createDataClient(mock.client).createRecord('auth.users', {}), /unsupported/i);
  assert.equal(mock.calls.length, 0);
});

test('foreign key, duplicate, permission, and missing-row failures are surfaced', async () => {
  const mock = fakeClient();
  for (const [code, pattern] of [
    ['23503', /linked/i], ['23505', /matching/i], ['42501', /permission/i], ['PGRST116', /not found/i],
  ]) {
    mock.state.error = { code, message: 'db failure' };
    await assert.rejects(createDataClient(mock.client).deleteRecord('accounts', 'a-id'), pattern);
  }
});

test('demo seed requires a valid session and uses the documented RPC', async () => {
  const mock = fakeClient();
  assert.equal(await createDataClient(mock.client).seedDemoData('user-1'), true);
  assert.deepEqual(mock.calls, [{ operation: 'rpc', fn: 'seed_demo_data' }]);
  await assert.rejects(createDataClient(mock.client).seedDemoData('wrong'), /session changed/i);
});
